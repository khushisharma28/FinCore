import os
import unittest
from unittest.mock import patch
import httpx
from app import app

KEY = 'x' * 32

class ApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://test')
    async def asyncTearDown(self):
        await self.client.aclose()
    async def test_fee_and_validation(self):
        with patch.dict(os.environ, {'FINCORE_CALC_SERVICE_KEY': KEY}):
            r = await self.client.post('/v1/fee', headers={'x-service-key': KEY}, json={'amount':'1.00', 'rate':'0.005'})
            self.assertEqual(r.status_code, 200)
            self.assertEqual(r.json()['amount'], '0.01')
            r = await self.client.post('/v1/fee', headers={'x-service-key': KEY}, json={'amount':'NaN', 'rate':'0.1'})
            self.assertEqual(r.status_code, 422)
    async def test_auth_and_unconfigured(self):
        with patch.dict(os.environ, {'FINCORE_CALC_SERVICE_KEY': KEY}):
            self.assertEqual((await self.client.post('/v1/fee', json={'amount':'1','rate':'0.1'})).status_code, 401)
        with patch.dict(os.environ, {'FINCORE_CALC_SERVICE_KEY': ''}):
            self.assertEqual((await self.client.post('/v1/fee', json={'amount':'1','rate':'0.1'})).status_code, 503)
    async def test_interest_and_reconciliation(self):
        with patch.dict(os.environ, {'FINCORE_CALC_SERVICE_KEY': KEY}):
            h = {'x-service-key': KEY}
            r = await self.client.post('/v1/interest', headers=h, json={'amount':'1000','rate':'0.05','days':365})
            self.assertEqual(r.json()['amount'], '50.00')
            r = await self.client.post('/v1/reconcile', headers=h, json={'expected':'100','actual':'99.99'})
            self.assertFalse(r.json()['matched'])
