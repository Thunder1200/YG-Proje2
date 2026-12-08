import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);
const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const DEFAULT_TOKEN_TTL_SECONDS = 8 * 60 * 60; // 8 saat
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

const DEV_FALLBACK_JWT_SECRET = 'yg-proje2-dev-jwt-secret-key-change-in-prod';
let warnedFallbackSecret = false;

function isStrictEnv() {
  const env = String(process.env.NODE_ENV || '').trim().toLowerCase();
  return env === 'production' || env === 'prod' || env === 'staging';
}

function isPlaceholderSecret(value) {
  const lower = value.toLowerCase();
  return (
    value === DEV_FALLBACK_JWT_SECRET ||
    lower.includes('buraya_') ||
    lower.includes('degistirin') ||
    lower.includes('change-in-prod')
  );
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  const trimmed = typeof secret === 'string' ? secret.trim() : '';
  if (isStrictEnv()) {
    if (trimmed.length < 32 || isPlaceholderSecret(trimmed)) {
      throw new Error(
        'Üretim/staging ortamında en az 32 karakterlik, örnek/varsayılan olmayan güçlü bir JWT_SECRET tanımlanmalıdır.'
      );
    }
    return trimmed;
  }
  if (trimmed.length >= 16) {
    return trimmed;
  }
  if (!warnedFallbackSecret && String(process.env.NODE_ENV || '').toLowerCase() !== 'test') {
    warnedFallbackSecret = true;
    console.warn('[UYARI] JWT_SECRET tanımlı değil veya kısa; yerel geliştirme varsayılanı kullanılıyor.');
  }
  return DEV_FALLBACK_JWT_SECRET;
}

/**
 * Sunucu açılışında üretim yapılandırmasını (JWT_SECRET) hızlıca doğrular.
 */
export function assertAuthConfig() {
  getJwtSecret();
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(str) {
  if (typeof str !== 'string' || !str || !BASE64URL_PATTERN.test(str) || str.length % 4 === 1) {
    return null;
  }
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

/**
 * Parolayı rastgele 16 bayt tuz (salt) ile scrypt kullanarak özetler (senkron).
 * Biçim: scrypt$<hexSalt>$<hexDerivedKey>
 */
export function hashPassword(plainPassword, fixedSaltHex = null) {
  const salt = fixedSaltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainPassword), salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

/**
 * Parolayı event-loop'u bloklamadan asenkron scrypt ile özetler.
 */
export async function hashPasswordAsync(plainPassword, fixedSaltHex = null) {
  const salt = fixedSaltHex || crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(String(plainPassword), salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

// Kullanıcı bulunamadığında yanıt süresini eşitlemek için sabit sahte özet.
export const DUMMY_PASSWORD_HASH = hashPassword('dummy-timing-equalization-value', '00112233445566778899aabbccddeeff');

function parseStoredScrypt(storedHash) {
  if (typeof storedHash !== 'string') return null;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return null;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return null;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (expectedBuf.length !== SCRYPT_KEYLEN) return null;
  return { salt, expectedBuf };
}

/**
 * Düz metin parolayı saklanan scrypt özetiyle zamanlama saldırısına dayanıklı doğrular (senkron).
 */
export function verifyPassword(plainPassword, storedHash) {
  if (typeof plainPassword !== 'string') return false;
  const parsed = parseStoredScrypt(storedHash);
  if (!parsed) return false;

  const actualBuf = crypto.scryptSync(plainPassword, parsed.salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  return crypto.timingSafeEqual(actualBuf, parsed.expectedBuf);
}

/**
 * Düz metin parolayı event-loop'u bloklamadan asenkron scrypt ile doğrular.
 */
export async function verifyPasswordAsync(plainPassword, storedHash) {
  if (typeof plainPassword !== 'string') return false;
  const parsed = parseStoredScrypt(storedHash);
  if (!parsed) return false;

  const actualBuf = await scryptAsync(plainPassword, parsed.salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  return crypto.timingSafeEqual(actualBuf, parsed.expectedBuf);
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

  const secret = getJwtSecret();

  try {
    const headerBuf = base64UrlDecode(encodedHeader);
    const bodyBuf = base64UrlDecode(encodedBody);
    const actualSig = base64UrlDecode(encodedSig);
    if (!headerBuf || !bodyBuf || !actualSig) return null;

    const header = JSON.parse(headerBuf.toString('utf8'));
    if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;

    const signingInput = `${encodedHeader}.${encodedBody}`;
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(signingInput)
      .digest();

    if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) {
      return null;
    }

    const payload = JSON.parse(bodyBuf.toString('utf8'));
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
  const raw = role.trim();
  const candidates = new Set([raw.toLowerCase(), raw.toLocaleLowerCase('tr-TR')]);
  for (const normalized of candidates) {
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
  }
  return null;
}
