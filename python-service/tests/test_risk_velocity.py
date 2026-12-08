import unittest
from datetime import datetime, timezone, timedelta
from fastapi import HTTPException
from app import RiskEvent, RiskInput, risk_velocity

class RiskTests(unittest.TestCase):
    def test_velocity_flags_and_window(self):
        now = datetime(2026, 1, 1, tzinfo=timezone.utc)
        data = RiskInput(as_of=now, events=[RiskEvent(timestamp=now, amount_minor=200000) for _ in range(5)] + [RiskEvent(timestamp=now-timedelta(hours=2), amount_minor=10)])
        result = risk_velocity(data)
        self.assertEqual(result['count'], 5)
        self.assertEqual(set(result['flags']), {'high_velocity', 'high_total'})
        self.assertTrue(result['simulated'])
    def test_future_event_rejected(self):
        now = datetime(2026, 1, 1, tzinfo=timezone.utc)
        with self.assertRaises(HTTPException):
            risk_velocity(RiskInput(as_of=now, events=[RiskEvent(timestamp=now+timedelta(seconds=1), amount_minor=1)]))

if __name__ == '__main__': unittest.main()
