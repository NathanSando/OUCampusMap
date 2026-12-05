# Team component tests

## Nathan: authentication

`test_authentication.py` runs the application's actual TypeScript authentication suites through Jest. It covers account creation, OU email checks, email confirmation, successful and rejected login, saved-session validation, logout, recovery-code rejection, password updates, and recovery-session cleanup. It does not copy the application into a Python model.

From the repository root, install the normal Node dependencies once:

```bash
npm ci
```

Then run Nathan's tests:

```bash
python -m unittest discover -s test -p test_authentication.py -v
```

Or run all root-folder tests:

```bash
python -m unittest discover -s test -v
```

Python uses only its standard library. Node.js and the installed mobile test dependencies are required. Supabase is mocked; Docker, API keys, and real accounts are not needed. Each Jest suite runs once per invocation. Failures and missing prerequisites fail the runner instead of being silently skipped.

The underlying suites remain part of the normal mobile tests:

- `apps/mobile/src/components/__tests__/AuthForm.test.tsx`
- `apps/mobile/src/providers/__tests__/AuthProvider.test.tsx`
- `apps/mobile/src/lib/__tests__/passwordRecovery.test.ts`
- `apps/mobile/src/components/__tests__/PasswordResetForm.test.tsx`

The previous standalone `test_mapDisplay.py` example was removed from this folder. The production `MapDisplay.tsx` component and the existing mobile geography tests remain in place, so the map, directions, and report screens continue to work.
