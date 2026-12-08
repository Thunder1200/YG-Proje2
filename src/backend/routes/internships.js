import { Router } from 'express';
import {
  findAllInternships,
  findInternshipById,
  isStudentUser,
  createInternship,
  updateInternship,
  deleteInternship,
} from '../repositories/internshipRepository.js';
import {
  ALLOWED_INTERNSHIP_STATUSES,
  ALLOWED_WORK_MODES,
  HttpError,
  parseEnum,
  parseIsoDate,
  parseOptionalText,
  parsePositiveInt,
  requireText,
} from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();
router.use(requireAuth);

function parseOptionalRating(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const n = parsePositiveInt(value, 'overall_rating');
  if (n < 1 || n > 5) {
    throw new HttpError(400, 'overall_rating değeri 1 ile 5 arasında tam sayı olmalıdır.');
  }
  return n;
}

function parseOptionalIsoDate(value, fieldName) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  return parseIsoDate(value, fieldName);
}

router.get('/', async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.student_id !== undefined && req.query.student_id !== '') {
      filters.student_id = parsePositiveInt(req.query.student_id, 'student_id');
    }
    if (req.user.role === 'student') {
      if (filters.student_id !== undefined && filters.student_id !== req.user.id) {
        throw new HttpError(403, 'Öğrenciler yalnızca kendi staj kayıtlarını görüntüleyebilir.');
      }
      filters.student_id = req.user.id;
    }
    if (req.query.company_id !== undefined && req.query.company_id !== '') {
      filters.company_id = parsePositiveInt(req.query.company_id, 'company_id');
    }
    if (req.query.role_id !== undefined && req.query.role_id !== '') {
      filters.role_id = parsePositiveInt(req.query.role_id, 'role_id');
    }
    if (req.query.status !== undefined && req.query.status !== '') {
      filters.status = parseEnum(req.query.status, ALLOWED_INTERNSHIP_STATUSES, 'status');
    }
    if (req.query.work_mode !== undefined && req.query.work_mode !== '') {
      filters.work_mode = parseEnum(req.query.work_mode, ALLOWED_WORK_MODES, 'work_mode');
    }

    const internships = await findAllInternships(filters);
    res.json({ data: internships, count: internships.length });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const internship = await findInternshipById(id);
    if (!internship) {
      throw new HttpError(404, 'Staj kaydı bulunamadı.');
    }
    if (req.user.role === 'student' && Number(internship.student_id) !== req.user.id) {
      throw new HttpError(403, 'Öğrenciler yalnızca kendi staj kayıtlarını görüntüleyebilir.');
    }
    res.json({ data: internship });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      student_id,
      company_id,
      role_id = null,
      start_date,
      end_date = null,
      work_mode,
      status = 'planned',
      overall_rating = null,
      summary = null,
    } = req.body || {};

    if (
      student_id === undefined ||
      company_id === undefined ||
      start_date === undefined ||
      work_mode === undefined
    ) {
      throw new HttpError(
        400,
        'student_id, company_id, start_date ve work_mode alanları zorunludur.'
      );
    }

    const parsedStudentId = parsePositiveInt(student_id, 'student_id');
    if (req.user.role === 'student' && parsedStudentId !== req.user.id) {
      throw new HttpError(403, 'Öğrenciler yalnızca kendi adlarına staj kaydı oluşturabilir.');
    }
    const parsedCompanyId = parsePositiveInt(company_id, 'company_id');
    const parsedRoleId =
      role_id !== null && role_id !== undefined && role_id !== ''
        ? parsePositiveInt(role_id, 'role_id')
        : null;

    const cleanStartDate = parseIsoDate(start_date, 'start_date');
    const cleanEndDate = parseOptionalIsoDate(end_date, 'end_date');
    const cleanWorkMode = parseEnum(requireText(work_mode, 'work_mode'), ALLOWED_WORK_MODES, 'work_mode');
    const cleanStatus = parseEnum(requireText(status, 'status'), ALLOWED_INTERNSHIP_STATUSES, 'status');
    const cleanRating = parseOptionalRating(overall_rating);
    const cleanSummary = parseOptionalText(summary, 'summary', 2000);

    if (cleanEndDate && cleanEndDate < cleanStartDate) {
      throw new HttpError(400, 'Bitiş tarihi (end_date) başlangıç tarihinden önce olamaz.');
    }
    if (cleanStatus === 'completed' && !cleanEndDate) {
      throw new HttpError(400, 'Tamamlanan staj kaydı için bitiş tarihi (end_date) zorunludur.');
    }

    const userCheck = await isStudentUser(parsedStudentId);
    if (!userCheck.exists || !userCheck.isStudent) {
      throw new HttpError(400, 'Geçersiz student_id: öğrenci rolüne sahip kullanıcı bulunamadı.');
    }

    const created = await createInternship({
      student_id: parsedStudentId,
      company_id: parsedCompanyId,
      role_id: parsedRoleId,
      start_date: cleanStartDate,
      end_date: cleanEndDate,
      work_mode: cleanWorkMode,
      status: cleanStatus,
      overall_rating: cleanRating,
      summary: cleanSummary,
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const payload = { ...(req.body || {}) };

    if (payload.student_id !== undefined) {
      payload.student_id = parsePositiveInt(payload.student_id, 'student_id');
    }
    if (payload.company_id !== undefined) {
      payload.company_id = parsePositiveInt(payload.company_id, 'company_id');
    }
    if (payload.role_id !== undefined && payload.role_id !== null && payload.role_id !== '') {
      payload.role_id = parsePositiveInt(payload.role_id, 'role_id');
    } else if (payload.role_id === '') {
      payload.role_id = null;
    }
    if (payload.start_date !== undefined) {
      payload.start_date = parseIsoDate(payload.start_date, 'start_date');
    }
    if (payload.end_date !== undefined) {
      payload.end_date = parseOptionalIsoDate(payload.end_date, 'end_date');
    }
    if (payload.work_mode !== undefined) {
      payload.work_mode = parseEnum(
        requireText(payload.work_mode, 'work_mode'),
        ALLOWED_WORK_MODES,
        'work_mode'
      );
    }
    if (payload.status !== undefined) {
      payload.status = parseEnum(
        requireText(payload.status, 'status'),
        ALLOWED_INTERNSHIP_STATUSES,
        'status'
      );
    }
    if (payload.overall_rating !== undefined) {
      payload.overall_rating = parseOptionalRating(payload.overall_rating);
    }
    if (payload.summary !== undefined) {
      payload.summary = parseOptionalText(payload.summary, 'summary', 2000);
    }

    const updatableFields = [
      'student_id',
      'company_id',
      'role_id',
      'start_date',
      'end_date',
      'work_mode',
      'status',
      'overall_rating',
      'summary',
    ];
    const hasUpdatableField = updatableFields.some(
      (k) => Object.prototype.hasOwnProperty.call(payload, k) && payload[k] !== undefined
    );
    if (!hasUpdatableField) {
      throw new HttpError(400, 'Güncelleme için en az bir geçerli alan gönderilmelidir.');
    }

    const existing = await findInternshipById(id);
    if (!existing) {
      throw new HttpError(404, 'Staj kaydı bulunamadı.');
    }
    if (req.user.role === 'student') {
      if (Number(existing.student_id) !== req.user.id) {
        throw new HttpError(403, 'Öğrenciler yalnızca kendi staj kayıtlarını güncelleyebilir.');
      }
      if (payload.student_id !== undefined && payload.student_id !== req.user.id) {
        throw new HttpError(403, 'Staj kaydını başka bir öğrenciye atayamazsınız.');
      }
    }

    if (payload.student_id !== undefined) {
      const userCheck = await isStudentUser(payload.student_id);
      if (!userCheck.exists || !userCheck.isStudent) {
        throw new HttpError(400, 'Geçersiz student_id: öğrenci rolüne sahip kullanıcı bulunamadı.');
      }
    }

    const effectiveStatus = payload.status !== undefined ? payload.status : existing.status;
    const effectiveStartDate = payload.start_date !== undefined ? payload.start_date : existing.start_date;
    const effectiveEndDate = payload.end_date !== undefined ? payload.end_date : existing.end_date;

    if (effectiveEndDate && effectiveEndDate < effectiveStartDate) {
      throw new HttpError(400, 'Bitiş tarihi (end_date) başlangıç tarihinden önce olamaz.');
    }
    if (effectiveStatus === 'completed' && !effectiveEndDate) {
      throw new HttpError(400, 'Tamamlanan staj kaydı için bitiş tarihi (end_date) zorunludur.');
    }

    const ownerStudentId = req.user.role === 'student' ? req.user.id : null;
    const updated = await updateInternship(id, payload, ownerStudentId);
    if (!updated) {
      throw new HttpError(404, 'Staj kaydı bulunamadı.');
    }
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const existing = await findInternshipById(id);
    if (!existing) {
      throw new HttpError(404, 'Staj kaydı bulunamadı.');
    }
    if (req.user.role === 'student' && Number(existing.student_id) !== req.user.id) {
      throw new HttpError(403, 'Öğrenciler yalnızca kendi staj kayıtlarını silebilir.');
    }
    const ownerStudentId = req.user.role === 'student' ? req.user.id : null;
    const deleted = await deleteInternship(id, ownerStudentId);
    if (!deleted) {
      throw new HttpError(404, 'Staj kaydı bulunamadı.');
    }
    res.json({ message: 'Staj kaydı silindi.', data: deleted });
  } catch (err) {
    next(err);
  }
});

export default router;
