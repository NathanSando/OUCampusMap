# Tyler — CWE-862: Missing Authorization

Link: <https://cwe.mitre.org/data/definitions/862.html>

## The problem

The app checks **who** you are, but not **whether you're allowed** to do something.

- **Authentication:** "Are you signed in?"
- **Authorization:** "Is this _your_ report to delete?"

If the second check is missing, any signed-in user can change or delete other people's data.

## Where it showed up in our project

Our API writes to the database with an admin key that skips the database's own security rules.
So the API's checks are the **only** thing protecting user data. We found four weak spots:

1. **The ownership check was copy-paste style.** Only the delete route checked ownership, and a
   new route could easily forget to.
2. **Delete trusted an earlier check.** The database update itself didn't confirm the user owned
   the report.
3. **Votes could skip the API.** A signed-in user could write votes straight to the database,
   getting around the vote limit and the "report is still active" check.
4. **No tests and no logging** for blocked requests.

## How we fixed it

| Problem                | Fix                                                                                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scattered checks       | One shared file, [`policy.ts`](../../apps/api/src/authz/policy.ts), that every report route calls. Denied by default.                                |
| Delete trusted a check | The database update now only changes the row if the user owns it ([`supabase.ts`](../../apps/api/src/services/supabase.ts)).                         |
| Votes skipped the API  | New migration blocks direct database writes to votes and reports ([migration](../../supabase/migrations/20261205000001_lock_down_report_votes.sql)). |
| No tests or logging    | 11 new tests in [`authz.test.ts`](../../apps/api/test/authz.test.ts). Blocked requests are logged (never with tokens).                               |

**What users see now:**

| Situation                           | Result             |
| ----------------------------------- | ------------------ |
| Not signed in, tries to vote/delete | `401 Unauthorized` |
| Deletes someone else's report       | `403 Forbidden`    |
| Report missing or already removed   | `404 Not Found`    |
| Deletes their own report            | `204` (success)    |

## The AI campus assistant

We checked it and it's in good shape:

- It's meant to work without signing in, and it only reads public campus data.
- Only our API can call the AI service (it needs a shared secret).
- **One bug fixed:** a weird secret value crashed the check with a `500` error instead of
  rejecting it with `401`. Now it returns `401` ([`main.py`](../../apps/ai-service/app/main.py)).

## Simple example

[`cwe862_example.py`](cwe862_example.py) shows the idea in a few lines:

```python
def delete_report(current_user, report_id):
    owner = get_report_owner(report_id)  # looked up on the server, not from the request
    if current_user is None or owner is None or current_user != owner:
        print("Access denied.")  # default deny
        return False
    ...
```

Run it: `python CWE/tyler/cwe862_example.py`

## Still to do

- Someone with access to our hosted Supabase project needs to apply the new migration
  (`supabase db push`).
- Team questions (not security bugs): should authors be able to vote on their own reports? Should
  reporter IDs be publicly visible?
