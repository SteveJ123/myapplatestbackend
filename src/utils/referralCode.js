const crypto = require('crypto');

function buildReferralCode(name = 'AFF') {
  const prefix = String(name)
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 5)
    .padEnd(3, 'X');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}${suffix}`;
}

module.exports = { buildReferralCode };
