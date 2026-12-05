"""
Unit tests for the location tracker (Campus Map).

Run from the repository root:
    python -m unittest discover -s test -v
    (or, with pytest installed: pytest test/test_locationTracker.py -v)

Self-contained (standard library only), like the other files in this folder. The tracker below
mirrors apps/mobile/src/teamComponents/useLocationTracker.ts: it holds the latest good GPS reading, starts
with none (permission not granted yet), and ignores bad readings instead of erasing the last
known position.
"""

import math
import unittest


# ---------- Location tracker under test (self-contained) ----------
def _is_number(value):
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )


class LocationTracker:
    def __init__(self):
        self._location = None

    def get_current_location(self):
        """(lat, lon) tuple, or None if no reading has been stored yet."""
        return self._location

    def update_location(self, lat, lon):
        """Store a new reading; raise ValueError (keeping the old one) if it is invalid."""
        if not (_is_number(lat) and _is_number(lon)):
            raise ValueError("Latitude and longitude must be numbers.")
        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            raise ValueError("Coordinates are out of range.")
        self._location = (lat, lon)


# Sample coordinates near the University of Oklahoma campus
OU_LAT = 35.2059
OU_LON = -97.4457


class LocationTrackerTests(unittest.TestCase):
    def setUp(self):
        self.tracker = LocationTracker()

    # ---------- Normal behavior ----------

    def test_no_location_before_first_update(self):
        """A new tracker has no location until one is set."""
        self.assertIsNone(self.tracker.get_current_location())

    def test_update_location_stores_coordinates(self):
        """After an update, the tracker returns the same coordinates."""
        self.tracker.update_location(OU_LAT, OU_LON)
        self.assertEqual(self.tracker.get_current_location(), (OU_LAT, OU_LON))

    def test_latest_update_replaces_previous(self):
        """The most recent update is the current location (user is moving)."""
        self.tracker.update_location(OU_LAT, OU_LON)
        self.tracker.update_location(35.2100, -97.4400)
        self.assertEqual(self.tracker.get_current_location(), (35.2100, -97.4400))

    def test_accepts_integer_coordinates(self):
        """Whole-number coordinates are valid input."""
        self.tracker.update_location(35, -97)
        self.assertEqual(self.tracker.get_current_location(), (35, -97))

    # ---------- Boundary values ----------

    def test_accepts_boundary_coordinates(self):
        """Coordinates exactly on the valid limits are accepted."""
        for lat, lon in [(90, 180), (-90, -180), (0, 0)]:
            with self.subTest(lat=lat, lon=lon):
                self.tracker.update_location(lat, lon)
                self.assertEqual(self.tracker.get_current_location(), (lat, lon))

    # ---------- Invalid input ----------

    def test_rejects_out_of_range_coordinates(self):
        """Coordinates outside the valid range raise ValueError."""
        for lat, lon in [
            (90.0001, OU_LON),
            (-90.0001, OU_LON),
            (OU_LAT, 180.0001),
            (OU_LAT, -180.0001),
        ]:
            with self.subTest(lat=lat, lon=lon), self.assertRaises(ValueError):
                self.tracker.update_location(lat, lon)

    def test_rejects_missing_or_non_numeric_coordinates(self):
        """Missing (e.g., GPS permission denied) or non-numeric input raises ValueError."""
        for lat, lon in [
            (None, OU_LON),
            (OU_LAT, None),
            ("abc", OU_LON),
            (OU_LAT, "xyz"),
            (True, OU_LON),
            (float("nan"), OU_LON),
        ]:
            with self.subTest(lat=lat, lon=lon), self.assertRaises(ValueError):
                self.tracker.update_location(lat, lon)

    def test_invalid_update_keeps_previous_location(self):
        """A bad reading does not erase the last good location."""
        self.tracker.update_location(OU_LAT, OU_LON)
        with self.assertRaises(ValueError):
            self.tracker.update_location(999, 999)
        self.assertEqual(self.tracker.get_current_location(), (OU_LAT, OU_LON))


if __name__ == "__main__":
    unittest.main()
