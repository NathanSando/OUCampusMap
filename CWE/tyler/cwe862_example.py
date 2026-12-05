"""CWE-862 (Missing Authorization): a minimal before/after example.

Tyler's standalone example for the class assignment. The real fix for the OU Campus Map
lives in the app itself (see tyler-CWE-862.md in this folder for the list of files).

Run it with:  python CWE/tyler/cwe862_example.py
"""

# Simulated data store: report "r1" belongs to alice.
REPORTS = {"r1": {"owner": "alice", "status": "active"}}


def get_report_owner(report_id):
    # Looked up on the server, never taken from the request.
    report = REPORTS.get(report_id)
    return report["owner"] if report else None


# ---------- Vulnerable: authenticated, but never authorized ----------
def delete_report_vulnerable(current_user, report_id):
    # Checks that *someone* is signed in, but never asks "is this their report?"
    if current_user is None:
        print("Sign in first.")
        return False
    if report_id in REPORTS:
        REPORTS[report_id]["status"] = "removed"
        print(f"Report {report_id} deleted by {current_user}.")
        return True
    return False


# ---------- Fixed: default deny + ownership check ----------
def delete_report(current_user, report_id):
    owner = get_report_owner(report_id)
    if current_user is None or owner is None or current_user != owner:
        print(f"Access denied: {current_user!r} may not delete {report_id}.")  # default deny
        return False
    REPORTS[report_id]["status"] = "removed"
    print(f"Report {report_id} deleted.")
    return True


if __name__ == "__main__":
    print("-- vulnerable --")
    delete_report_vulnerable("mallory", "r1")  # succeeds: this is the bug
    REPORTS["r1"]["status"] = "active"

    print("-- fixed --")
    assert delete_report(None, "r1") is False  # anonymous
    assert delete_report("mallory", "r1") is False  # signed in, not the owner
    assert delete_report("alice", "missing") is False  # no such report
    assert delete_report("alice", "r1") is True  # the owner
    print("All checks passed.")
