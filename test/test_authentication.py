# Nathan's authentication tests: login, signup, saved sessions, logout, and recovery.
#
# SETUP (from the repository root):
#   Install Node.js and Python, then install the project dependencies once:
#   npm ci
#
# RUN ONLY THESE TESTS:
#   python -m unittest discover -s test -p test_authentication.py -v
#
# RUN ALL ROOT-FOLDER TESTS:
#   python -m unittest discover -s test -v
#
# This Python runner uses only the standard library and invokes the real mobile
# Jest suites once per run. It does not recreate authentication logic in Python.
# Node.js and the installed mobile test dependencies are required. Supabase is
# mocked: Docker, real accounts, passwords, and API keys are not needed.
# Failed/skipped suites, missing prerequisites, and runner errors fail the tests.
#
# The four suites listed in SUITES below cover OU email/account checks,
# confirmation, successful/rejected login, session validation, logout, invalid or
# expired recovery codes, password updates, and recovery-session cleanup.
# They also run with the normal mobile command: npm test --workspace apps/mobile
#
# Only the old root test_mapDisplay.py example was removed. The working map
# component and mobile geography tests remain unchanged.


import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MOBILE = ROOT / "apps" / "mobile"
SUITES = {
    "login and account creation": "src/components/__tests__/AuthForm.test.tsx",
    "saved sessions and logout": "src/providers/__tests__/AuthProvider.test.tsx",
    "recovery-code security": "src/lib/__tests__/passwordRecovery.test.ts",
    "password-reset screen": "src/components/__tests__/PasswordResetForm.test.tsx",
}

# Resolve Jest from the mobile workspace, just as its npm test command does.
JEST_RUNNER = """
const { createRequire } = require('node:module');
const path = require('node:path');
const mobileRequire = createRequire(path.join(process.cwd(), 'apps/mobile/package.json'));
mobileRequire('jest').run(process.argv.slice(1)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
"""


class AuthenticationTests(unittest.TestCase):
    """Check login, verification, logout, and recovery through app components."""

    @classmethod
    def setUpClass(cls):
        node = shutil.which("node")
        if node is None:
            bundled = sorted((ROOT / ".local-tools").glob("node-*-win-x64/node.exe"))
            node = str(bundled[-1]) if bundled else None
        if node is None:
            raise RuntimeError("Install Node.js and run npm ci before these tests.")

        env = os.environ.copy()
        env.update(
            {
                "CI": "true",
                "NODE_ENV": "test",
                "EXPO_PUBLIC_SUPABASE_URL": "",
                "EXPO_PUBLIC_SUPABASE_ANON_KEY": "",
                "EXPO_PUBLIC_API_BASE_URL": "",
                "EXPO_PUBLIC_MAPBOX_PUBLIC_TOKEN": "",
            }
        )
        with tempfile.TemporaryDirectory(prefix="ou-auth-tests-") as directory:
            report = Path(directory) / "jest-results.json"
            command = [
                node,
                "--eval",
                JEST_RUNNER,
                "--",
                "--config",
                str(MOBILE / "jest.config.js"),
                "--runInBand",
                "--watch=false",
                "--json",
                "--outputFile",
                str(report),
                "--runTestsByPath",
                *(str(MOBILE / path) for path in SUITES.values()),
            ]
            try:
                result = subprocess.run(
                    command,
                    cwd=ROOT,
                    env=env,
                    capture_output=True,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    timeout=180,
                    check=False,
                )
            except subprocess.TimeoutExpired as error:
                raise RuntimeError(
                    "Authentication tests did not finish within 180 seconds."
                ) from error
            cls.output = (result.stdout + result.stderr)[-12000:]
            if not report.exists():
                raise RuntimeError(
                    "Could not run the mobile tests. Run npm ci first.\n" + cls.output
                )
            cls.results = json.loads(report.read_text(encoding="utf-8"))
            cls.returncode = result.returncode
            cls.suites = {
                Path(suite["name"]).name: suite for suite in cls.results["testResults"]
            }

    def assert_suite_passed(self, group):
        filename = Path(SUITES[group]).name
        self.assertIn(filename, self.suites, self.output)
        suite = self.suites[filename]
        self.assertTrue(suite["assertionResults"], "No tests ran: " + filename)
        self.assertEqual(suite["status"], "passed", suite.get("message") or self.output)
        for result in suite["assertionResults"]:
            with self.subTest(case=result["fullName"]):
                self.assertEqual(result["status"], "passed", self.output)

    def test_login_and_account_creation(self):
        """OU-only signup, email confirmation, valid/invalid login, password cleanup."""
        self.assert_suite_passed("login and account creation")

    def test_saved_sessions_and_logout(self):
        """Server-verified sessions, rejected expired sessions, and sign-out access removal."""
        self.assert_suite_passed("saved sessions and logout")

    def test_recovery_code_security(self):
        """Invalid/expired codes, account mismatch, password rules, and session cleanup."""
        self.assert_suite_passed("recovery-code security")

    def test_password_reset_screen(self):
        """Verification before password entry, matching passwords, completion, cancellation."""
        self.assert_suite_passed("password-reset screen")

    def test_runner_completed_successfully(self):
        """Do not silently pass if Jest skipped suites or failed outside a test case."""
        self.assertEqual(self.returncode, 0, self.output)
        self.assertEqual(self.results["numPassedTestSuites"], len(SUITES), self.output)
        self.assertEqual(self.results["numFailedTests"], 0, self.output)
        self.assertEqual(self.results["numPendingTests"], 0, self.output)


if __name__ == "__main__":
    unittest.main(verbosity=2)
