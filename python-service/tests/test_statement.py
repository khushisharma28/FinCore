import unittest
from calculations import statement

class StatementTests(unittest.TestCase):
    def test_credits_and_debits_use_decimal(self):
        result = statement('10.00', [{'type': 'credit', 'amount': '1.05'}, {'type': 'debit', 'amount': '2.10'}])
        self.assertEqual(result['closing_balance'], '8.95')
        self.assertEqual(result['credits'], '1.05')
        self.assertEqual(result['debits'], '2.10')
    def test_overdraft_rejected(self):
        with self.assertRaises(ValueError):
            statement('0.00', [{'type': 'debit', 'amount': '0.01'}])
    def test_invalid_amount_and_kind_rejected(self):
        for entry in [{'type': 'credit', 'amount': 'NaN'}, {'type': 'unknown', 'amount': '1.00'}, {'type': 'credit', 'amount': '0.001'}]:
            with self.subTest(entry=entry), self.assertRaises(ValueError):
                statement('0.00', [entry])

if __name__ == '__main__': unittest.main()
