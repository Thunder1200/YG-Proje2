import { Router } from 'express';
import { findUserForLogin, findSafeUserById } from '../repositories/userRepository.js';
import { HttpError, requireText } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  DUMMY_PASSWORD_HASH,
  normalizeRole,
  signToken,
  verifyPasswordAsync,
} from '../utils/auth.js';

const router = Router();

// Bellek içi kaba kuvvet (brute-force) ve eşzamanlı istek patlaması (burst) koruması:
// - IP başına 15 dk içinde en fazla 25 başarısız deneme (başka hesapla giriş yapılsa dahi sıfırlanmaz)
// - (IP, kimlik) başına 15 dk içinde en fazla 15 başarısız deneme (yalnızca o kimlik başarıyla giriş yapınca sıfırlanır)
// - Eşzamanlı bekleyen (in-flight) istekler scrypt öncesinde senkron olarak kota rezerve eder.
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_IP_FAILURES = 25;
const LOGIN_MAX_ACCOUNT_FAILURES = 15;
const MAX_BUCKET_ENTRIES = 10000;
const ipFailureBuckets = new Map();
const accountFailureBuckets = new Map();
const ipInFlightCounts = new Map();

function pruneBucketMap(map, now) {
  if (map.size >= 200) {
    for (const [key, entry] of map.entries()) {
      if (entry.resetAt <= now) map.delete(key);
    }
  }
  while (map.size >= MAX_BUCKET_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

function getClientKey(req) {
  return String(req.ip || req.socket?.remoteAddress || 'unknown');
}

function getBucketCount(map, key, now) {
  const entry = map.get(key);
  if (!entry) return 0;
  if (entry.resetAt <= now) {
    map.delete(key);
    return 0;
  }
  return entry.count;
}

function incrementBucket(map, key, now) {
  pruneBucketMap(map, now);
  const entry = map.get(key);
  if (!entry || entry.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function checkLoginRateLimit(clientKey, accountKey = null) {
  const now = Date.now();
  const inFlight = ipInFlightCounts.get(clientKey) || 0;
  const ipFailures = getBucketCount(ipFailureBuckets, clientKey, now);
  if (ipFailures + inFlight >= LOGIN_MAX_IP_FAILURES) {
    throw new HttpError(429, 'Çok fazla başarısız giriş denemesi. Lütfen bir süre sonra tekrar deneyin.');
  }
  if (accountKey) {
    const acctFailures = getBucketCount(accountFailureBuckets, accountKey, now);
    if (acctFailures + inFlight >= LOGIN_MAX_ACCOUNT_FAILURES) {
      throw new HttpError(429, 'Çok fazla başarısız giriş denemesi. Lütfen bir süre sonra tekrar deneyin.');
    }
  }
}

function recordLoginFailure(clientKey, accountKey = null) {
  const now = Date.now();
  incrementBucket(ipFailureBuckets, clientKey, now);
  if (accountKey) {
    incrementBucket(accountFailureBuckets, accountKey, now);
  }
}

function clearAccountLoginFailures(accountKey) {
  if (accountKey) {
    accountFailureBuckets.delete(accountKey);
  }
}

/**
 * POST /api/auth/login
 * Gövde: { identifier | email | username | student_number, password, role? }
 * Geçerliyse 200 OK + JWT token + rol ve kullanıcı bilgisi döner.
 * Hatalı kullanıcı/şifrede 401 Unauthorized, yanlış rol seçiminde 403 Forbidden döner.
 */
router.post('/login', async (req, res, next) => {
  const clientKey = getClientKey(req);
  let reservedInFlight = false;
  try {
    checkLoginRateLimit(clientKey);

    const body = req.body || {};
    const rawIdentifier =
      body.identifier ?? body.email ?? body.username ?? body.student_number;
    const rawPassword = body.password;

    if (rawIdentifier === undefined || rawPassword === undefined) {
      throw new HttpError(400, 'E-posta/kullanıcı adı ve şifre alanları zorunludur.');
    }

    const identifier = requireText(rawIdentifier, 'identifier', 160);
    const password = requireText(rawPassword, 'password', 128);
    const accountKey = `${clientKey}::${identifier.toLowerCase()}`;
    checkLoginRateLimit(clientKey, accountKey);

    let expectedRole = null;
    if (body.role !== undefined && body.role !== null) {
      if (typeof body.role !== 'string') {
        throw new HttpError(400, 'Geçersiz rol değeri. İzin verilenler: student, advisor, admin.');
      }
      if (body.role.trim() !== '') {
        expectedRole = normalizeRole(body.role);
        if (!expectedRole) {
          throw new HttpError(400, 'Geçersiz rol değeri. İzin verilenler: student, advisor, admin.');
        }
      }
    }

    // Eşzamanlı istek patlamalarını scrypt öncesinde senkron rezerve et
    ipInFlightCounts.set(clientKey, (ipInFlightCounts.get(clientKey) || 0) + 1);
    reservedInFlight = true;

    const userRecord = await findUserForLogin(identifier);
    // Zamanlama saldırısıyla hesap tespitini önlemek için kullanıcı olmasa da scrypt çalıştırılır.
    const passwordOk = await verifyPasswordAsync(
      password,
      userRecord ? userRecord.password_hash : DUMMY_PASSWORD_HASH
    );

    if (!userRecord || !passwordOk) {
      recordLoginFailure(clientKey, accountKey);
      throw new HttpError(401, 'E-posta/kullanıcı adı veya şifre hatalı.');
    }

    if (expectedRole && userRecord.role !== expectedRole) {
      recordLoginFailure(clientKey, accountKey);
      throw new HttpError(403, 'Bu hesap seçilen rol ile giriş yapma yetkisine sahip değildir.');
    }

    // Yalnızca başarıyla giriş yapılan hesabın sayacı sıfırlanır; IP sayacı başka hesapların denemelerini korur.
    clearAccountLoginFailures(accountKey);

    const safeUser = {
      id: Number(userRecord.id),
      full_name: userRecord.full_name,
      username: userRecord.username,
      student_number: userRecord.student_number,
      email: userRecord.email,
      role: userRecord.role,
      department: userRecord.department,
      grade_level: userRecord.grade_level,
    };

    const token = signToken({
      sub: safeUser.id,
      role: safeUser.role,
      username: safeUser.username,
      email: safeUser.email,
      full_name: safeUser.full_name,
    });

    res.status(200).json({
      token,
      role: safeUser.role,
      user: safeUser,
      data: {
        token,
        role: safeUser.role,
        user: safeUser,
      },
    });
  } catch (err) {
    next(err);
  } finally {
    if (reservedInFlight) {
      const remaining = (ipInFlightCounts.get(clientKey) || 1) - 1;
      if (remaining <= 0) ipInFlightCounts.delete(clientKey);
      else ipInFlightCounts.set(clientKey, remaining);
    }
  }
});

/**
 * GET /api/auth/me
 * Aktif JWT token ile oturum açan kullanıcının güncel bilgisini döndürür.
 */
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await findSafeUserById(req.user.id);
    if (!user) {
      throw new HttpError(401, 'Oturum açan kullanıcı bulunamadı.');
    }
    res.json({
      role: user.role,
      user,
      data: user,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
