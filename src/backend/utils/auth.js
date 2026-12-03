import crypto from 'node:crypto';

const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const DEFAULT_TOKEN_TTL_SECONDS = 8 * 60 * 60; // 8 saat

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim().length >= 16) {
    return secret.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Üretim ortamında en az 16 karakterlik JWT_SECRET tanımlanmalıdır.');
  }
  return 'yg-proje2-dev-jwt-secret-key-change-in-prod';
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const normalized = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

/**
 * Parolayı rastgele 16 bayt tuz (salt) ile scrypt kullanarak özetler.
 * Biçim: scrypt$<hexSalt>$<hexDerivedKey>
 */
export function hashPassword(plainPassword, fixedSaltHex = null) {
  const salt = fixedSaltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainPassword), salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

/**
 * Düz metin parolayı saklanan scrypt özetiyle zamanlama saldırısına dayanıklı doğrular.
 */
export function verifyPassword(plainPassword, storedHash) {
  if (typeof plainPassword !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (expectedBuf.length !== SCRYPT_KEYLEN) return false;

  const actualBuf = crypto.scryptSync(plainPassword, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Standart HS256 JWT token üretir (harici paket gerektirmez).
 */
export function signToken(payload, expiresInSeconds = DEFAULT_TOKEN_TTL_SECONDS) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'HS256', typ: 'JWT' };
  const body = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedBody = base64UrlEncode(JSON.stringify(body));
  const signingInput = `${encodedHeader}.${encodedBody}`;
  const signature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(signingInput)
    .digest();

  return `${signingInput}.${base64UrlEncode(signature)}`;
}

/**
 * HS256 JWT token'ı imzası ve geçerlilik süresiyle doğrular.
 * Geçersizse null döner.
 */
export function verifyToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedBody, encodedSig] = parts;
  if (!encodedHeader || !encodedBody || !encodedSig) return null;

  try {
    const header = JSON.parse(base64UrlDecode(encodedHeader).toString('utf8'));
    if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;

    const signingInput = `${encodedHeader}.${encodedBody}`;
    const expectedSig = crypto
      .createHmac('sha256', getJwtSecret())
      .update(signingInput)
      .digest();
    const actualSig = base64UrlDecode(encodedSig);

    if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) {
      return null;
    }

    const payload = JSON.parse(base64UrlDecode(encodedBody).toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= now) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * UI'dan gelebilecek rol takma adlarını ('coordinator' / 'koordinator') DB rolüne ('advisor') eşler.
 */
export function normalizeRole(role) {
  if (typeof role !== 'string') return null;
  const normalized = role.trim().toLowerCase();
  if (normalized === 'student' || normalized === 'ogrenci' || normalized === 'öğrenci') return 'student';
  if (
    normalized === 'advisor' ||
    normalized === 'coordinator' ||
    normalized === 'koordinator' ||
    normalized === 'koordinatör' ||
    normalized === 'danisman' ||
    normalized === 'danışman'
  ) {
    return 'advisor';
  }
  if (normalized === 'admin' || normalized === 'yonetici' || normalized === 'yönetici') return 'admin';
  return null;
}
