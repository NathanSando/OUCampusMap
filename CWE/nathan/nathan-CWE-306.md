# Nathan - CWE-306: Missing Authentication for Critical Functionality

Link: <https://cwe.mitre.org/data/definitions/306.html>

## The problem

A sensitive action runs without checking who is making the request. Someone could send a request directly to the API without ever signing in through the app.

- **Authentication:** "Have we verified who this user is?"
- **Authorization:** "Is this user allowed to perform this action?"

My CWE focuses on the first question. Tyler's CWE-862 focuses on the second. Both checks are needed for actions such as deleting a report.

## Where it relates to our project

OU Campus Map lets users submit campus reports, vote, and delete their own reports. These actions need an authenticated identity so the app can associate changes with the correct account.

The API uses a server-side service-role key, which bypasses database row-level security. It must verify the caller before performing protected writes. A sign-in screen alone cannot protect these endpoints.

The current `main` branch already requires authentication for report writes through [`auth.ts`](../../apps/api/src/middleware/auth.ts) and [`reports.ts`](../../apps/api/src/routes/reports.ts). This assignment describes a weakness to prevent and the protections I added; it does not claim those existing routes currently allow anonymous writes.

## How we addressed it

My additional account-security implementation is on the **`security-deployment` branch**. This folder documents it without copying those application changes into `main`.

| Protection                             | Implementation                                                                                                                                                                                            |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Require sign-in before opening the map | Protected navigation removes guest browsing and blocks map screens while signed out.                                                                                                                      |
| Verify OU email accounts               | Supabase Auth handles sign-up and email confirmation; the app requires a confirmed `@ou.edu` address. This is a separate app account, not official OU single sign-on.                                     |
| Validate saved sessions                | The AuthProvider asks Supabase to verify the user before granting access; a stored session alone is insufficient.                                                                                         |
| Check identity on the server           | Protected report routes validate access tokens with Supabase. The security branch additionally requires a verified OU account.                                                                            |
| Protect direct database access         | A migration limits sign-up email addresses and adds verified-OU access policies alongside existing ownership rules.                                                                                       |
| Remove access after logout             | Signing out returns users to sign-in and removes protected screens from navigation history.                                                                                                               |
| Recover accounts safely                | Password recovery uses a single-use email code and a separate in-memory session before allowing a new app password. This supports account security; it is not the primary fix for missing authentication. |

Implementation references on `security-deployment`:

- [Protected navigation](https://github.com/NathanSando/OUCampusMap/blob/security-deployment/apps/mobile/app/_layout.tsx)
- [Account and saved-session verification](https://github.com/NathanSando/OUCampusMap/blob/security-deployment/apps/mobile/src/providers/AuthProvider.tsx)
- [Server-side verification](https://github.com/NathanSando/OUCampusMap/blob/security-deployment/apps/api/src/services/supabase.ts)
- [Database access migration](https://github.com/NathanSando/OUCampusMap/blob/security-deployment/supabase/migrations/20261127000005_ou_email_access.sql)
- [Implementation, tests, and setup guide](https://github.com/NathanSando/OUCampusMap/blob/security-deployment/docs/ou-sign-in.md)

**What users see with the security implementation:**

| Situation                                               | Result                                           |
| ------------------------------------------------------- | ------------------------------------------------ |
| Opens the map while signed out                          | Sign-in appears; no guest option.                |
| Calls a protected report endpoint without a valid token | `401 Unauthorized`; the action is not performed. |
| Uses an unconfirmed or non-OU account                   | Protected app access is denied.                  |
| Signs in with a verified OU-email account               | Protected map screens become available.          |
| Signs out and presses Back                              | The map remains inaccessible until sign-in.      |
| Uses a wrong, expired, or already-used recovery code    | Password recovery is rejected.                   |

## The AI campus assistant

The current public assistant route is intentionally available without login and is rate limited. Its availability is a product decision, not automatically CWE-306. The separate AI service requires the API's shared secret. Any future sensitive or costly assistant functionality should be reviewed to decide whether it requires a verified identity.

## Simple example

[`cwe306_example.py`](cwe306_example.py) demonstrates a campus report being submitted without authentication, followed by a version that rejects missing, invalid, expired, unconfirmed, and non-OU sessions before creating the report.

```python
def submit_report(token, title):
    user = verify_demo_token(token)
    if user is None:
        print("401 Unauthorized: sign in with a verified OU account.")
        return False
    REPORTS.append({"title": title, "user_id": user["id"]})
    return True
```

Run it from the repository root:

```bash
python CWE/nathan/cwe306_example.py
```

This is an isolated teaching example with simulated sessions. The real application uses Supabase token validation; it does not use a hardcoded token list or a client-supplied user ID.

## Still to do

- Merge or deploy the account-security application changes separately from this documentation.
- Apply the database migration and configure email confirmation in each intended Supabase environment. Local configuration does not automatically update a hosted project.
- For real email delivery, configure an appropriate sender. Local testing captures confirmation and recovery emails in Mailpit.
- Keep environment files out of Git. Only the public/publishable key belongs in the mobile app; service-role secrets remain server-side.
- Continue testing missing/invalid sessions, logout, and direct API/database requests as features are added.
