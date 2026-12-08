import { Router } from 'express';
import { createStudentAtomic } from '../repositories/userRepository.js';
import { HttpError, parseOptionalText, requireText } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { hashPasswordAsync } from '../utils/auth.js';

const router = Router();
router.use(requireAuth, requireRole('advisor', 'admin'));

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;
const MIN_PASSWORD_LENGTH = 6;

// Alan adları, ön yüzün (AddStudentModal) 409 hatasını doğru alana bağlayabilmesi için
// "constraint" değerinde geçer; değerler schema.sql'deki benzersizlik indeksleridir.
const CONFLICTS = {
  email: {
    constraint: 'uq_users_email_lower',
    message: 'Bu e-posta adresi zaten başka bir kullanıcıya ait.',
  },
  student_number: {
    constraint: 'uq_users_student_number_lower',
    message: 'Bu öğrenci numarası zaten sistemde kayıtlı.',
  },
  username: {
    constraint: 'uq_users_username_lower',
    message: 'Bu kullanıcı adı zaten kullanılıyor.',
  },
};

function sendConflict(res, field) {
  const { constraint, message } = CONFLICTS[field];
  const body = { error: message, field };
  const nodeEnv = String(process.env.NODE_ENV || '').trim().toLowerCase();
  if (nodeEnv !== 'production' && nodeEnv !== 'prod' && nodeEnv !== 'staging') {
    body.constraint = constraint;
  }
  return res.status(409).json(body);
}

function parseGradeLevel(value) {
  if (value === undefined || value === null || value === '') return null;
  let parsed = value;
  if (typeof value === 'string' && /^\s*\d+\s*$/.test(value)) parsed = Number(value.trim());
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 4) {
    throw new HttpError(400, 'grade_level alanı 1 ile 4 arasında bir tam sayı olmalıdır.');
  }
  return parsed;
}

/**
 * POST /api/students
 * Admin ve Koordinatör (advisor) yeni öğrenci hesabı oluşturur.
 * Gövde: { full_name, email, student_number, password, username?, department?, grade_level? }
 * Rol her zaman 'student' olarak yazılır; gövdedeki "role" alanı dikkate alınmaz.
 * Başarıda 201 + parola özeti içermeyen öğrenci kaydı, tekrarlı kayıtta 409 döner.
 */
router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    const { full_name, email, student_number, password } = body;
    if (
      full_name === undefined ||
      email === undefined ||
      student_number === undefined ||
      password === undefined
    ) {
      throw new HttpError(400, 'full_name, email, student_number ve password alanları zorunludur.');
    }

    const cleanFullName = requireText(full_name, 'full_name', 120);
    const cleanEmail = requireText(email, 'email', 160);
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      throw new HttpError(400, 'email alanı geçerli bir e-posta adresi olmalıdır.');
    }
    const cleanStudentNumber = requireText(student_number, 'student_number', 30);
    const cleanUsername = parseOptionalText(body.username, 'username', 60);
    if (cleanUsername !== null && !USERNAME_PATTERN.test(cleanUsername)) {
      throw new HttpError(400, 'username alanı yalnızca harf, rakam ve . _ - karakterlerini içerebilir.');
    }
    // Giriş uç noktası parolayı requireText ile kırptığı için kayıtta da aynı biçimde kırpılır;
    // aksi hâlde başında/sonunda boşluk olan bir parolayla açılan hesap giriş yapamaz.
    const cleanPassword = requireText(password, 'password', 128);
    if (cleanPassword.length < MIN_PASSWORD_LENGTH) {
      throw new HttpError(400, `password alanı en az ${MIN_PASSWORD_LENGTH} karakter olmalıdır.`);
    }
    const cleanDepartment = parseOptionalText(body.department, 'department', 120);
    const gradeLevel = parseGradeLevel(body.grade_level);

    // Parola özetini transaction açmadan önce hesapla ki DB kilit süresi en azda kalsın
    const passwordHash = await hashPasswordAsync(cleanPassword);

    let created;
    try {
      const result = await createStudentAtomic({
        full_name: cleanFullName,
        email: cleanEmail,
        student_number: cleanStudentNumber,
        username: cleanUsername,
        password_hash: passwordHash,
        department: cleanDepartment,
        grade_level: gradeLevel,
      });
      if (result.conflicts.length > 0) {
        const conflictField = Object.keys(CONFLICTS).find((f) => result.conflicts.includes(f));
        return sendConflict(res, conflictField || result.conflicts[0]);
      }
      created = result.student;
    } catch (err) {
      if (err?.code === '23505') {
        const field = Object.keys(CONFLICTS).find((f) => String(err.constraint || '').includes(f));
        if (field) return sendConflict(res, field);
      }
      throw err;
    }

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});

export default router;
