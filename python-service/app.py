"""Private simulated financial calculation service, independently deployable."""
import hmac
import os
from decimal import Decimal
from datetime import datetime, timedelta
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from calculations import fee, interest, reconcile, statement

app = FastAPI(title='FinCore financial calculation service', version='0.1.0', description='Simulated financial calculations only. Do not use for real funds.')

class FeeInput(BaseModel):
    amount: str = Field(max_length=32)
    rate: str = Field(max_length=32)

class InterestInput(FeeInput):
    days: int = Field(ge=0, le=3660, strict=True)

class ReconcileInput(BaseModel):
    expected: str = Field(max_length=32)
    actual: str = Field(max_length=32)

class StatementEntry(BaseModel):
    type: Literal['credit', 'debit']
    amount: str = Field(max_length=32)

class StatementInput(BaseModel):
    opening_balance: str = Field(max_length=32)
    entries: list[StatementEntry] = Field(max_length=1000)

def authorize(x_service_key: str | None = Header(default=None)):
    expected = os.environ.get('FINCORE_CALC_SERVICE_KEY', '')
    if len(expected) < 32:
        raise HTTPException(503, 'Service not configured')
    if not x_service_key or not hmac.compare_digest(x_service_key, expected):
        raise HTTPException(401, 'Unauthorized')

@app.get('/health')
def health():
    return {'status': 'ok', 'simulated': True}

@app.post('/v1/fee', dependencies=[Depends(authorize)])
def calculate_fee(data: FeeInput):
    try:
        return {'amount': str(fee(data.amount, data.rate)), 'currency': 'INR', 'simulated': True}
    except ValueError:
        raise HTTPException(422, 'Invalid calculation input')

@app.post('/v1/interest', dependencies=[Depends(authorize)])
def calculate_interest(data: InterestInput):
    try:
        return {'amount': str(interest(data.amount, data.rate, data.days)), 'currency': 'INR', 'simulated': True}
    except ValueError:
        raise HTTPException(422, 'Invalid calculation input')

@app.post('/v1/reconcile', dependencies=[Depends(authorize)])
def compare(data: ReconcileInput):
    try:
        return {**reconcile(data.expected, data.actual), 'currency': 'INR', 'simulated': True}
    except ValueError:
        raise HTTPException(422, 'Invalid calculation input')

@app.post('/v1/statement', dependencies=[Depends(authorize)])
def calculate_statement(data: StatementInput):
    try:
        return {**statement(data.opening_balance, [entry.model_dump() for entry in data.entries]), 'currency': 'INR', 'simulated': True}
    except ValueError:
        raise HTTPException(422, 'Invalid statement input')

class RiskEvent(BaseModel):
    amount_minor: int = Field(ge=1, le=100000000, strict=True)
    timestamp: datetime

class RiskInput(BaseModel):
    events: list[RiskEvent] = Field(max_length=1000)
    as_of: datetime

@app.post('/v1/risk/velocity', dependencies=[Depends(authorize)])
def risk_velocity(data: RiskInput):
    if data.as_of.tzinfo is None or any(event.timestamp.tzinfo is None for event in data.events):
        raise HTTPException(422, 'Timezone required')
    if any(event.timestamp > data.as_of for event in data.events):
        raise HTTPException(422, 'Events must not be in the future')
    recent = [event for event in data.events if timedelta(0) <= data.as_of - event.timestamp <= timedelta(minutes=60)]
    count = len(recent)
    amount = sum(event.amount_minor for event in recent)
    flags = []
    if count >= 5: flags.append('high_velocity')
    if amount >= 1000000: flags.append('high_total')
    return {'simulated': True, 'window_minutes': 60, 'count': count, 'total_minor': amount,
            'flags': flags, 'notice': 'Decision support only; flags do not establish fraud.'}
