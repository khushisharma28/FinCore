import os
import unittest
from unittest.mock import patch
import httpx
from app import app

KEY = 'x' * 32
class RiskApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://test')
    async def asyncTearDown(self):
        await self.client.aclose()
    async def test_auth_and_success(self):
        payload = {'as_of':'2026-01-01T12:00:00Z','events':[{'timestamp':'2026-01-01T11:30:00Z','amount_minor':1000}]}
        with patch.dict(os.environ, {'FINCORE_CALC_SERVICE_KEY':KEY}):
            self.assertEqual((await self.client.post('/v1/risk/velocity', json=payload)).status_code, 401)
            response = await self.client.post('/v1/risk/velocity', headers={'x-service-key':KEY}, json=payload)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()['count'], 1)
            self.assertEqual(response.json()['flags'], [])
    async def test_naive_timestamp_rejected(self):
        payload = {'as_of':'2026-01-01T12:00:00','events':[]}
        with patch.dict(os.environ, {'FINCORE_CALC_SERVICE_KEY':KEY}):
            response = await self.client.post('/v1/risk/velocity', headers={'x-service-key':KEY}, json=payload)
            self.assertEqual(response.status_code, 422)
