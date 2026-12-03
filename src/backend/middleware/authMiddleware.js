import { HttpError } from './errorHandler.js';
import { verifyToken } from '../utils/auth.js';

/**
 * Authorization: Bearer <JWT> başlığını doğrular ve req.user bilgisini ekler.
 * Token eksik, bozuk veya süresi dolmuşsa 401 Unauthorized döner.
 */
export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) {
    return next(new HttpError(401, 'Bu işlem için oturum açmanız gerekiyor.'));
  }

  const payload = verifyToken(match[1].trim());
  if (!payload || !payload.sub || !payload.role) {
    return next(new HttpError(401, 'Oturum geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın.'));
  }

  req.user = {
    id: Number(payload.sub),
    role: payload.role,
    username: payload.username || null,
    email: payload.email || null,
    full_name: payload.full_name || null,
  };
  return next();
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
