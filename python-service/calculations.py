"""Deterministic calculations for simulated FinCore transactions."""
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

CENT = Decimal('0.01')

def money(value):
    if not isinstance(value, str):
        raise ValueError('Amounts must be decimal strings')
    try:
        amount = Decimal(value)
    except InvalidOperation as exc:
        raise ValueError('Invalid decimal') from exc
    if not amount.is_finite() or amount < 0 or amount > Decimal('1000000000') or amount.as_tuple().exponent < -2:
        raise ValueError('Invalid amount')
    return amount.quantize(CENT)

def rate(value):
    if not isinstance(value, str):
        raise ValueError('Rate must be a decimal string')
    try:
        result = Decimal(value)
    except InvalidOperation as exc:
        raise ValueError('Invalid rate') from exc
    if not result.is_finite() or result < 0 or result > 1:
        raise ValueError('Rate must be between 0 and 1')
    return result

def fee(amount, percentage):
    return (money(amount) * rate(percentage)).quantize(CENT, rounding=ROUND_HALF_UP)

def interest(principal, annual_rate, days):
    if type(days) is not int or not 0 <= days <= 3660:
        raise ValueError('Invalid days')
    return (money(principal) * rate(annual_rate) * Decimal(days) / Decimal(365)).quantize(CENT, rounding=ROUND_HALF_UP)

def reconcile(expected, actual):
    difference = money(actual) - money(expected)
    return {'expected': str(money(expected)), 'actual': str(money(actual)), 'difference': str(difference), 'matched': difference == 0}
