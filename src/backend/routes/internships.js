import { Router } from 'express';
import {
  findAllInternships,
  findInternshipById,
  createInternship,
  updateInternship,
  deleteInternship,
} from '../repositories/internshipRepository.js';
import { HttpError, parsePositiveInt, requireText } from '../middleware/errorHandler.js';

const router = Router();

function parseOptionalRating(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 5) {
    throw new HttpError(400, 'overall_rating değeri 1 ile 5 arasında tam sayı olmalıdır.');
  }
  return n;
}

router.get('/', async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.student_id !== undefined && req.query.student_id !== '') {
      filters.student_id = parsePositiveInt(req.query.student_id, 'student_id');
    }
    if (req.query.company_id !== undefined && req.query.company_id !== '') {
      filters.company_id = parsePositiveInt(req.query.company_id, 'company_id');
    }
    if (req.query.role_id !== undefined && req.query.role_id !== '') {
      filters.role_id = parsePositiveInt(req.query.role_id, 'role_id');
    }
    if (req.query.status) filters.status = String(req.query.status).trim();
    if (req.query.work_mode) filters.work_mode = String(req.query.work_mode).trim();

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

    if (student_id === undefined || company_id === undefined || !start_date || !work_mode) {
      throw new HttpError(
        400,
        'student_id, company_id, start_date ve work_mode alanları zorunludur.'
      );
    }

    const cleanStartDate = requireText(start_date, 'start_date');
    const cleanWorkMode = requireText(work_mode, 'work_mode');
    const cleanStatus = requireText(status, 'status');
    const cleanEndDate =
      end_date !== null && end_date !== undefined && String(end_date).trim() !== ''
        ? String(end_date).trim()
        : null;

    if (cleanStatus === 'completed' && !cleanEndDate) {
      throw new HttpError(400, 'Tamamlanan staj kaydı için bitiş tarihi (end_date) zorunludur.');
    }

    const created = await createInternship({
      student_id: parsePositiveInt(student_id, 'student_id'),
      company_id: parsePositiveInt(company_id, 'company_id'),
      role_id: role_id !== null && role_id !== '' ? parsePositiveInt(role_id, 'role_id') : null,
      start_date: cleanStartDate,
      end_date: cleanEndDate,
      work_mode: cleanWorkMode,
      status: cleanStatus,
      overall_rating: parseOptionalRating(overall_rating),
      summary:
        summary !== null && summary !== undefined && String(summary).trim() !== ''
          ? String(summary).trim()
          : null,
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
      payload.start_date = requireText(payload.start_date, 'start_date');
    }
    if (payload.end_date !== undefined) {
      payload.end_date =
        payload.end_date !== null && String(payload.end_date).trim() !== ''
          ? String(payload.end_date).trim()
          : null;
    }
    if (payload.work_mode !== undefined) {
      payload.work_mode = requireText(payload.work_mode, 'work_mode');
    }
    if (payload.status !== undefined) {
      payload.status = requireText(payload.status, 'status');
    }
    if (payload.status === 'completed' && payload.end_date === null) {
      throw new HttpError(400, 'Tamamlanan staj kaydı için bitiş tarihi (end_date) zorunludur.');
    }
    if (payload.overall_rating !== undefined) {
      payload.overall_rating = parseOptionalRating(payload.overall_rating);
    }
    if (payload.summary !== undefined && payload.summary !== null) {
      const trimmed = String(payload.summary).trim();
      payload.summary = trimmed === '' ? null : trimmed;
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

    const updated = await updateInternship(id, payload);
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
    const deleted = await deleteInternship(id);
    if (!deleted) {
      throw new HttpError(404, 'Staj kaydı bulunamadı.');
    }
    res.json({ message: 'Staj kaydı silindi.', data: deleted });
  } catch (err) {
    next(err);
  }
});

export default router;
