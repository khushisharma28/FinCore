import unittest
from calculations import fee, interest, reconcile

class CalculationsTests(unittest.TestCase):
    def test_fee_rounds_half_up(self):
        self.assertEqual(str(fee('1.00', '0.005')), '0.01')
    def test_interest(self):
        self.assertEqual(str(interest('1000.00', '0.05', 365)), '50.00')
    def test_mismatch(self):
        self.assertEqual(reconcile('100.00', '99.99')['difference'], '-0.01')
        self.assertFalse(reconcile('100.00', '99.99')['matched'])
    def test_reject_invalid_values(self):
        for amount in ('NaN', '-1', '1.001', 'Infinity', 'hello'):
            with self.subTest(amount=amount), self.assertRaises(ValueError):
                fee(amount, '0.1')
        for invalid in (-1, 3661, True):
            with self.subTest(days=invalid), self.assertRaises(ValueError):
                interest('100', '0.1', invalid)
    def test_reject_float(self):
        with self.assertRaises(ValueError):
            fee(0.1, '0.1')

if __name__ == '__main__':
    unittest.main()
