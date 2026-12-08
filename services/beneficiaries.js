'use strict';

function validateBeneficiaryInput(body) {
  const {walletId, nickname} = body || {};
  if (typeof walletId !== 'string' || !/^[1-9]\d{0,17}$/.test(walletId) ||
      typeof nickname !== 'string' || !nickname.trim() || nickname.length > 80 || /[\x00-\x1f\x7f]/.test(nickname)) {
    throw new Error('Invalid beneficiary');
  }
  return {walletId, nickname: nickname.trim()};
}

async function addBeneficiary(pool, customerId, body) {
  const {walletId, nickname} = validateBeneficiaryInput(body);
  const result = await pool.query(`INSERT INTO beneficiaries (customer_id, wallet_id, nickname)
    SELECT $1, w.id, $3 FROM wallets w WHERE w.id=$2 AND w.customer_id<>$1
    ON CONFLICT (customer_id, wallet_id) DO NOTHING
    RETURNING id, wallet_id, nickname, created_at`, [customerId, walletId, nickname]);
  if (!result.rowCount) throw new Error('Beneficiary unavailable or already added');
  return result.rows[0];
}

async function listBeneficiaries(pool, customerId) {
  const result = await pool.query(`SELECT b.id, b.wallet_id, b.nickname, b.created_at, w.currency
    FROM beneficiaries b JOIN wallets w ON w.id=b.wallet_id
    WHERE b.customer_id=$1 ORDER BY b.id DESC LIMIT 100`, [customerId]);
  return result.rows;
}

async function deleteBeneficiary(pool, customerId, id) {
  if (typeof id !== 'string' || !/^[1-9]\d{0,17}$/.test(id)) throw new Error('Invalid beneficiary');
  const result = await pool.query('DELETE FROM beneficiaries WHERE id=$1 AND customer_id=$2 RETURNING id', [id, customerId]);
  return result.rowCount > 0;
}

module.exports = {validateBeneficiaryInput, addBeneficiary, listBeneficiaries, deleteBeneficiary};
