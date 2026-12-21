"""Exercise the gate without launching Chrome."""
from collections import Counter
import unittest

from lighthouse import PROFILES, ROUTES, budget_failure, schedule


class PerformanceBudget(unittest.TestCase):
    def test_complete_cold_visits(self):
        visits = list(schedule())
        self.assertEqual(Counter(visits), Counter((route, profile, visit)
                         for route in ROUTES for profile in PROFILES for visit in range(1, 6)))
        starts = [visits[i][0] for i in range(0, len(visits), len(ROUTES) * len(PROFILES))]
        self.assertEqual(set(starts), set(ROUTES))

    def test_uses_unrounded_median_and_keeps_outliers(self):
        visits = [{"tbt": value} for value in (351, 6, 50, 10, 52)]
        self.assertIsNone(budget_failure(visits))
        visits[2]["tbt"] = 50.001
        self.assertIn("exceeds", budget_failure(visits))
        self.assertEqual(visits[0]["tbt"], 351)

    def test_missing_visit_blocks_the_gate(self):
        self.assertIn("incomplete", budget_failure([{"tbt": 0}] * 4))
