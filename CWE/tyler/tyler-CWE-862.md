# Tyler — CWE-862: Missing Authorization

**CWE:** [CWE-862, Missing Authorization](https://cwe.mitre.org/data/definitions/862.html)

## What it is

The product does not check whether an actor is _allowed_ to access a resource or perform an
action. Authentication answers "who are you?"; authorization answers "are you allowed to do
_this_ to _that_?". An app can verify identity perfectly and still be vulnerable if it skips the
second question. MITRE's own example is a messaging app that signs users in but never checks that
the requested message is addressed to them.

**Mitigations (MITRE):** enforce roles at clear boundaries, tie checks to business logic
(ownership, not just login), enforce on the server for every request, use one central mechanism
instead of ad hoc checks, and default to deny.

## Where it applies in the OU Campus Map

The Node API writes to Supabase with the **service role key**, which bypasses Row Level Security.
That makes the API's own checks the only thing standing between a signed-in user and another
user's data, so a missed check is a real hole.

| Gap                                                                                                                                                   | Fix                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The delete ownership check was written inline in one handler, and routes used `req.user!`. A new route could forget the check and nothing would fail. | Central policy in [`apps/api/src/authz/policy.ts`](../../apps/api/src/authz/policy.ts): `assertSignedIn` and `assertCanDeleteReport`. All three report handlers call it.                       |
| The ownership check and the delete were separate queries, and the `UPDATE` filtered only by report id.                                                | `softDelete(reportId, userId)` in [`apps/api/src/services/supabase.ts`](../../apps/api/src/services/supabase.ts) also filters on `user_id`, so the write itself enforces ownership.            |
| RLS let any signed-in user insert into `report_votes` directly with `supabase-js`, skipping the API's vote rate limit and the active/unexpired check. | New migration [`20261205000001_lock_down_report_votes.sql`](../../supabase/migrations/20261205000001_lock_down_report_votes.sql) drops that policy and revokes client writes on votes/reports. |
| Denied requests left no trace.                                                                                                                        | Every denial goes through one `deny()` helper that logs `[authz] denied <action>` with code, user id and resource id (never tokens).                                                           |
| No tests covered the authorization rules.                                                                                                             | [`apps/api/test/authz.test.ts`](../../apps/api/test/authz.test.ts): anonymous → 401, forged token → 401, non-owner delete → 403 and report untouched, vote identity comes from the token, etc. |

## The AI campus assistant

I checked the assistant path end to end for CWE-862 problems:

- **`POST /api/assistant/chat`** is intentionally usable signed out (design doc). It only reads
  public campus data, so there is nothing to authorize per user.
- **The AI service** (`apps/ai-service`) accepts requests only from the Node API, using the
  `X-Service-Secret` header, and fails closed if the secret is not set. It reads through the
  public `v_*` views, and `v_active_reports` already filters out removed and expired reports, so
  the assistant cannot reveal anything a signed-out user couldn't already see. Reporter user ids
  are not passed to the model.
- **One real bug fixed:** the secret check called `hmac.compare_digest` on `str` values, which
  raises `TypeError` on a non-ASCII header and returned **500 instead of 401**. It now compares
  bytes ([`apps/ai-service/app/main.py`](../../apps/ai-service/app/main.py)), with a test in
  `apps/ai-service/tests/test_main.py`.

## Standalone example

[`cwe862_example.py`](cwe862_example.py) shows the weakness and the fix in a few lines: a
`delete_report` that only checks someone is signed in, next to one that looks up the owner on the
server and denies by default. Run it with `python CWE/tyler/cwe862_example.py`.

## Open questions for the team

1. **Can an author vote on their own report?** Currently yes. That is a business rule, not a
   CWE-862 bug, so it is unchanged.
2. **`v_active_reports` exposes `user_id` publicly**, including to signed-out users. That is a
   privacy question rather than missing authorization; flagged, not changed.
3. **The new migration has to be applied to the hosted Supabase project** (`supabase db push`) by
   someone with access. It has not been run against a database yet.
