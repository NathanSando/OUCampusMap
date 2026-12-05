# OU Campus Map prototype sign-in

This is an app account using a verified `@ou.edu` email address, not official OU single sign-on. Users must create a separate app password. Supabase Auth stores password hashes; the existing profile trigger stores only the account ID and optional display name in `public.profiles`.

## Login and logout behavior

The first screen is sign-in whenever there is no verified session. New users create a map account with an `@ou.edu` address, an app-only password of at least 12 characters, and an optional display name. After email confirmation, signing in unlocks the map and other protected screens. Guest browsing has been removed.

Saved sessions are checked against Supabase before access is granted. Signing out from Profile removes access and protected navigation history, so the Back button cannot reopen the map. Users with unconfirmed emails, non-OU addresses, or invalid sessions are denied access. The API independently verifies OU identity for protected report actions.

## Run locally

1. Start Docker Desktop and run `npm run db:start` from the repository root. Starting a fresh local stack applies the migrations and seed data. For an existing database, apply the pending migration using the project's migration workflow; do not reset a database containing accounts you need to keep.
2. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `apps/mobile/.env`. Use the public/publishable key only. On a physical phone, the URL must use the computer's Wi-Fi address and port 54321, not the phone's localhost. Restart Expo after changing these values.
3. Run `npm run mobile`, then open the QR code in Expo Go on the same Wi-Fi.
4. Create an account and open Mailpit at `http://127.0.0.1:54324` on the computer to find its confirmation email. Local email is captured there instead of delivered to a real inbox. After confirmation, return to the app and sign in. The default confirmation redirect to port 3000 can show a connection error even after confirmation succeeds; a hosted deployment should configure a working redirect.
5. Supabase Studio at `http://127.0.0.1:54323` shows accounts under Authentication > Users and profile data under Table Editor > profiles.

Each teammate's local Supabase database is separate. Accounts are not committed or shared through Git. Stopping the services normally preserves accounts; resetting the database or removing its Docker storage can delete them. No real credentials or `.env` files belong in Git.

## Supabase setup before using real accounts

1. Apply `supabase/migrations/20261127000005_ou_email_access.sql` to the intended project using the Supabase SQL editor, or the normal migration workflow. It restricts new accounts/email changes to OU addresses and adds verified-account access restrictions to the existing tables. It does not delete existing users or data. Existing non-OU users lose access to app data.
2. In Authentication settings, enable email/password sign-up and **Confirm email**, disable anonymous sign-in, and set the minimum password length to 12. The checked-in `supabase/config.toml` configures local development only; it does not change the hosted project's settings.
3. Configure a working email sender/SMTP for the project. Supabase's default sender may restrict delivery to project team addresses, so test delivery to your OU inbox before the demo.
4. Set the confirmation email redirect/Site URL to a working page you control. The user confirms in their browser, then returns to the app and signs in. This prototype does not consume session tokens from email links.
5. Run the updated API as well as the mobile app. API report actions now reject accounts without a verified OU email.

No hosted changes have been applied automatically. Do not disable email confirmation to work around email delivery problems.

## Demo walkthrough

- Open the QR code while signed out: sign-in appears, with no guest option.
- Try a non-OU email: rejected before sending credentials.
- Create an account using your own OU inbox and a unique app password of at least 12 characters.
- Follow the confirmation email, return to the app, and sign in: the map opens.
- Sign out in Profile: the map and protected deep links are unavailable again.
- Restart with a valid saved session: the app verifies the account with Supabase before showing the map.
- Existing sessions without an OU email or confirmation cannot enter the map.

The UI guard protects navigation. The migration protects direct Supabase requests; without applying it, existing public-read database policies remain public. The API separately validates protected report requests. The AI chat endpoint remains intentionally public and rate limited; requiring login there is a separate change.

## App password recovery

Signed-out users can select **Forgot app password?** from sign-in. The flow requests an OU email address, sends a recovery email, verifies its six-digit code in the app, and only then shows the new-password form. New passwords must be at least 12 characters and match the confirmation field. Supabase enforces code validity, expiration, and single use. The UI uses the same email-request message whether or not the account exists.

Recovery uses its own in-memory Supabase client with persistence and automatic refresh disabled. Its session never enters the main AuthProvider or opens the map. Cancelling clears recovery state. Successful password changes clear the recovery client, request global sign-out, and require normal sign-in with the new password. Revoked refresh sessions do not invalidate already-issued access tokens before those tokens expire.

### Local demo

1. Sign out, choose **Forgot app password?**, enter your OU email, and select **Send recovery code**.
2. On the computer, open Mailpit at `http://127.0.0.1:54324`. Open the newest **OU Campus Map password recovery code** email. Enter its code directly in the app; no browser redirect is needed.
3. Try an incorrect code first: the new-password fields remain unavailable.
4. Verify the correct code, enter and confirm a new separate app password, and save.
5. Return to sign-in. The previous password is rejected; the new one opens the map.

The recovery email template is `supabase/templates/recovery.html`, configured by `[auth.email.template.recovery]` in `supabase/config.toml`. Restart a running local stack with `supabase stop` followed by `supabase start` to load template changes. Normal stopping preserves data; do not reset the database for this feature.

### Hosted setup

In the hosted Supabase Authentication email templates, replace the **Reset password** template with the contents of `supabase/templates/recovery.html`. It must include `{{ .Token }}`, because the app expects a code rather than a recovery link. Configure working SMTP and the same six-digit OTP format. Local configuration does not automatically change hosted settings. No secrets, recovery codes, passwords, or session tokens are stored in profiles or source control.

### Recovery validation

The mobile suite now includes recovery-client and recovery-screen tests for wrong/expired codes, account mismatch, verification requirements, session cleanup, short/mismatched passwords, and successful updates. All 36 mobile tests pass along with lint/type checks. A temporary local Supabase account was also used to verify the real recovery email template, wrong-code rejection, single use, successful password change, rejection of the old password, and acceptance of the new password. That test account was removed afterward; the existing account was preserved.

## Verification

Run mobile lint/typecheck/tests and API/shared-types tests. Test the SQL migration in a development Supabase project before applying it to a shared environment. A successful mocked test or JavaScript bundle does not prove hosted email delivery or database policies are configured.

Validated during implementation: 20 mobile tests, 30 API tests, and 17 shared tests passed, together with type checks, lint, and an iOS bundle export. The migration also passed isolated PostgreSQL tests for domain restrictions and access to nine tables. Local account creation, confirmation, login, and logout were manually verified.

## Reporting after sign-in

The report route is protected by the root authenticated navigator. The report form does not repeat the sign-in gate or display the old "Reporting needs an account" prompt to users already admitted to the app. The server still verifies the Supabase access token and report permissions. Category, title, campus pin, and normal abuse limits remain in effect. GPS permission is optional: without a campus GPS fix, the pin starts at the campus center and can be adjusted manually.

For reports to save, run the Node API (`npm run api`) as well as Supabase. Set the mobile `EXPO_PUBLIC_API_BASE_URL` to the computer's Wi-Fi address and API port 3000, and keep the Supabase service credential only in the ignored `apps/api/.env`. Restart Expo when changing the mobile server URL. Login can work through Supabase even when the separate report API is not yet configured.
