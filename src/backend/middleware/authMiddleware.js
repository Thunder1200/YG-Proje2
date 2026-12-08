import { HttpError, PG_INT4_MAX } from './errorHandler.js';
import { verifyToken } from '../utils/auth.js';
import { findSafeUserById } from '../repositories/userRepository.js';

/**
 * Authorization: Bearer <JWT> başlığını ve kullanıcının veritabanındaki güncel varlığını/rolünü doğrular.
 * Token eksik, bozuk, süresi dolmuş veya kullanıcı silinmiş/rolü değişmişse 401 Unauthorized döner.
 */
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match) {
      return next(new HttpError(401, 'Bu işlem için oturum açmanız gerekiyor.'));
    }

    const payload = verifyToken(match[1].trim());
    const userId = payload ? Number(payload.sub) : NaN;
    if (
      !payload ||
      !payload.role ||
      !Number.isInteger(userId) ||
      userId <= 0 ||
      userId > PG_INT4_MAX
    ) {
      return next(new HttpError(401, 'Oturum geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın.'));
    }

    const dbUser = await findSafeUserById(userId);
    if (!dbUser || dbUser.role !== payload.role) {
      return next(new HttpError(401, 'Oturum geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın.'));
    }

    req.user = {
      id: Number(dbUser.id),
      role: dbUser.role,
      username: dbUser.username || null,
      email: dbUser.email || null,
      full_name: dbUser.full_name || null,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Giriş yapmış kullanıcının rolünü izin verilen roller listesine karşı denetler.
 * Yetkisiz rolde 403 Forbidden döner.
 */
export function requireRole(...allowedRoles) {
  const allowed = new Set(allowedRoles);
  return (req, res, next) => {
    if (!req.user) {
      return next(new HttpError(401, 'Bu işlem için oturum açmanız gerekiyor.'));
    }
    if (!allowed.has(req.user.role)) {
      return next(new HttpError(403, 'Bu işlem için yetkiniz bulunmamaktadır.'));
    }
    return next();
  };
}
