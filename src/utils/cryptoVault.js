const crypto = require('crypto');

function getKey() {
  const raw = process.env.PAYOUT_ENCRYPTION_KEY || '';
  const key = Buffer.from(raw, 'hex');
  if (key.length !== 32) {
    throw new Error('PAYOUT_ENCRYPTION_KEY must be a 64-hex-character (32-byte) key');
  }
  return key;
}

function encryptField(plainText) {
  if (!plainText) return null;
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return { ciphertext: encrypted, iv, tag };
}

function decryptField({ ciphertext, iv, tag }) {
  if (!ciphertext || !iv || !tag) return '';
  const key = getKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

module.exports = { encryptField, decryptField };
