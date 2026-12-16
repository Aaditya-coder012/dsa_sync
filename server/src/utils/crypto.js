const crypto = require('crypto');
const env = require('../config/env');

// AES-256-GCM, format: v1:<iv>:<tag>:<ciphertext> (base64)
function createCipherBox(keyHex) {
  const key = Buffer.from(keyHex, 'hex');
  if (key.length !== 32) throw new Error('Encryption key must be 32 bytes (64 hex chars)');
  return {
    encrypt(plain) {
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
      return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), enc.toString('base64')].join(':');
    },
    decrypt(payload) {
      const [version, iv, tag, data] = String(payload).split(':');
      if (version !== 'v1' || !iv || !tag || !data) throw new Error('Unsupported ciphertext format');
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
      decipher.setAuthTag(Buffer.from(tag, 'base64'));
      return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
    },
  };
}

const box = createCipherBox(env.TOKEN_ENCRYPTION_KEY);
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const randomToken = (bytes = 24) => crypto.randomBytes(bytes).toString('hex');
const safeEqual = (a, b) => {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

module.exports = { createCipherBox, encrypt: box.encrypt, decrypt: box.decrypt, sha256, randomToken, safeEqual };
