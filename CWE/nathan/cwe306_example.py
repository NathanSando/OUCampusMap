"""CWE-306 (Missing Authentication): a minimal campus-report before/after example.

Nathan's standalone class example. All tokens and users below are simulated.
The real app verifies tokens with Supabase, not a hardcoded lookup table.
See nathan-CWE-306.md for implementation references and branch details.

Run: python CWE/nathan/cwe306_example.py
"""

from datetime import datetime, timedelta, timezone

NOW = datetime.now(timezone.utc)
REPORTS = []
DEMO_SESSIONS = {
    "demo-valid": {
        "id": "student-1",
        "email": "student@ou.edu",
        "confirmed": True,
        "expires_at": NOW + timedelta(hours=1),
    },
    "demo-expired": {
        "id": "student-1",
        "email": "student@ou.edu",
        "confirmed": True,
        "expires_at": NOW - timedelta(minutes=1),
    },
    "demo-unconfirmed": {
        "id": "student-2",
        "email": "student2@ou.edu",
        "confirmed": False,
        "expires_at": NOW + timedelta(hours=1),
    },
    "demo-non-ou": {
        "id": "outside-1",
        "email": "person@example.com",
        "confirmed": True,
        "expires_at": NOW + timedelta(hours=1),
    },
}


# ---------- Vulnerable: no authentication before a report write ----------
def submit_report_vulnerable(title):
    REPORTS.append({"title": title, "user_id": None})
    print("Report accepted without signing in: this is the weakness.")
    return True


# ---------- Fixed: verify identity before performing the action ----------
def verify_demo_token(token):
    # Teaching simulation only. Production uses Supabase auth.getUser(token).
    user = DEMO_SESSIONS.get(token)
    if user is None or user["expires_at"] <= datetime.now(timezone.utc):
        return None
    if not user["confirmed"] or user["email"].split("@")[-1].lower() != "ou.edu":
        return None
    return user


def submit_report(token, title):
    user = verify_demo_token(token)
    if user is None:
        print("401 Unauthorized: sign in with a verified OU account.")
        return False
    # Identity comes from the verified session, never a user ID in the request.
    REPORTS.append({"title": title, "user_id": user["id"]})
    print("Report accepted for the verified user.")
    return True


if __name__ == "__main__":
    print("-- vulnerable --")
    assert submit_report_vulnerable("Elevator outage") is True
    assert REPORTS[-1]["user_id"] is None
    REPORTS.clear()

    print("-- fixed --")
    for token in (None, "unknown-token", "demo-expired", "demo-unconfirmed", "demo-non-ou"):
        assert submit_report(token, "Elevator outage") is False
        assert REPORTS == []  # Denied requests must not create any data.
    assert submit_report("demo-valid", "Elevator outage") is True
    assert REPORTS == [{"title": "Elevator outage", "user_id": "student-1"}]
    print("All checks passed.")
