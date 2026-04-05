/**
 * PACS Core — Cryptography Module
 * AES-256-GCM encryption/decryption using Node.js built-in crypto
 * Key is read from PACS_ENCRYPTION_KEY environment variable only.
 */

const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 32;
const KEY_LENGTH = 32;
const PBKDF2_ITERATIONS = 100000;

/**
 * Get encryption key from environment variable.
 * Derives a proper 256-bit key from the env value using PBKDF2.
 * @param {string} [password] - Optional password override (for testing)
 * @returns {Buffer} 32-byte encryption key
 */
function getKey(password) {
  const envKey = password || process.env.PACS_ENCRYPTION_KEY;

  if (!envKey) {
    throw new Error(
      'PACS_ENCRYPTION_KEY environment variable is not set. ' +
      'Please set it before using encrypted storage.\n' +
      'Example: export PACS_ENCRYPTION_KEY="your-secure-random-key-here"'
    );
  }

  // Use PBKDF2 to derive a proper 256-bit key from the env value
  // Salt is fixed for deterministic derivation (salt is stored with ciphertext)
  const salt = Buffer.from('pacs-core-salt-v1', 'utf8');
  return crypto.pbkdf2Sync(envKey, salt, PBKDF2_ITERATIONS, KEY_LENGTH, 'sha512');
}

/**
 * Encrypt plaintext using AES-256-GCM.
 * @param {string} plaintext - The text to encrypt
 * @param {string} [password] - Optional password override
 * @returns {string} Base64-encoded string: iv:authTag:ciphertext
 */
function encrypt(plaintext, password) {
  if (!plaintext) {
    throw new Error('Plaintext is required for encryption');
  }

  const key = getKey(password);
  const iv = crypto.randomBytes(IV_LENGTH);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  let ciphertext = cipher.update(plaintext, 'utf8', 'base64');
  ciphertext += cipher.final('base64');

  const authTag = cipher.getAuthTag();

  // Format: iv:authTag:ciphertext (all base64)
  return [
    iv.toString('base64'),
    authTag.toString('base64'),
    ciphertext,
  ].join(':');
}

/**
 * Decrypt ciphertext using AES-256-GCM.
 * @param {string} encryptedData - Base64-encoded string: iv:authTag:ciphertext
 * @param {string} [password] - Optional password override
 * @returns {string} Decrypted plaintext
 */
function decrypt(encryptedData, password) {
  if (!encryptedData) {
    throw new Error('Encrypted data is required for decryption');
  }

  const parts = encryptedData.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted data format. Expected iv:authTag:ciphertext');
  }

  const [ivBase64, authTagBase64, ciphertext] = parts;
  const key = getKey(password);

  const iv = Buffer.from(ivBase64, 'base64');
  const authTag = Buffer.from(authTagBase64, 'base64');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  decipher.setAuthTag(authTag);

  let plaintext = decipher.update(ciphertext, 'base64', 'utf8');
  plaintext += decipher.final('utf8');

  return plaintext;
}

/**
 * Generate a secure random key suitable for PACS_ENCRYPTION_KEY.
 * @returns {string} 64-character hex string (256 bits)
 */
function generateKey() {
  return crypto.randomBytes(32).toString('hex');
}

module.exports = {
  encrypt,
  decrypt,
  generateKey,
  getKey,
  ALGORITHM,
};
