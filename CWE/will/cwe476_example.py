"""CWE-476 (NULL Pointer Dereference): a minimal before/after example.

The real fix for the OU Campus Map lives in the API (see tyler-CWE-476.md).

Run it with: python CWE/tyler/cwe476_example.py
"""


def get_report_title(report):
    """Vulnerable implementation: dereferences report.title without a null check."""
    return report["title"]


def get_report_title_safe(report):
    """Fixed implementation: validates the report before reading it."""
    if report is None:
        return "Report not found"
    return report["title"]


if __name__ == "__main__":
    report = {"title": "Broken glass"}

    try:
        get_report_title(None)
    except (KeyError, TypeError) as error:
        print(f"Vulnerable call raised: {type(error).__name__}")

    assert get_report_title_safe(None) == "Report not found"
    assert get_report_title_safe(report) == "Broken glass"
    print("CWE-476 null checks passed.")
