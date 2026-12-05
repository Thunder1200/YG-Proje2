import { Router } from 'express';
import { findUserForLogin, findSafeUserById } from '../repositories/userRepository.js';
import { HttpError, requireText } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { normalizeRole, signToken, verifyPassword } from '../utils/auth.js';

const router = Router();

/**
 * POST /api/auth/login
 * Gövde: { identifier | email | username | student_number, password, role? }
 * Geçerliyse 200 OK + JWT token + rol ve kullanıcı bilgisi döner.
 * Hatalı kullanıcı/şifrede 401 Unauthorized, yanlış rol seçiminde 403 Forbidden döner.
 */
router.post('/login', async (req, res, next) => {
  try {
    const body = req.body || {};
    const rawIdentifier =
      body.identifier ?? body.email ?? body.username ?? body.student_number;
    const rawPassword = body.password;

    if (rawIdentifier === undefined || rawPassword === undefined) {
      throw new HttpError(400, 'E-posta/kullanıcı adı ve şifre alanları zorunludur.');
    }

    const identifier = requireText(rawIdentifier, 'identifier', 160);
    const password = requireText(rawPassword, 'password', 128);

    let expectedRole = null;
    if (body.role !== undefined && body.role !== null && String(body.role).trim() !== '') {
      expectedRole = normalizeRole(body.role);
      if (!expectedRole) {
        throw new HttpError(400, 'Geçersiz rol değeri. İzin verilenler: student, advisor, admin.');
      }
    }

    const userRecord = await findUserForLogin(identifier);
    if (!userRecord || !verifyPassword(password, userRecord.password_hash)) {
      throw new HttpError(401, 'E-posta/kullanıcı adı veya şifre hatalı.');
    }

    if (expectedRole && userRecord.role !== expectedRole) {
      throw new HttpError(403, 'Bu hesap seçilen rol ile giriş yapma yetkisine sahip değildir.');
    }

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
