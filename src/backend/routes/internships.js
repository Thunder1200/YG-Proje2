import { Router } from 'express';
import {
  findAllInternships,
  findInternshipById,
  createInternship,
  updateInternship,
  deleteInternship,
} from '../repositories/internshipRepository.js';
import { HttpError, parsePositiveInt } from '../middleware/errorHandler.js';

const router = Router();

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

    const created = await createInternship({
      student_id: parsePositiveInt(student_id, 'student_id'),
      company_id: parsePositiveInt(company_id, 'company_id'),
      role_id: role_id !== null ? parsePositiveInt(role_id, 'role_id') : null,
      start_date: String(start_date).trim(),
      end_date: end_date !== null ? String(end_date).trim() : null,
      work_mode: String(work_mode).trim(),
      status: String(status).trim(),
      overall_rating: overall_rating !== null ? Number(overall_rating) : null,
      summary: summary !== null ? String(summary).trim() : null,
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
    if (payload.role_id !== undefined && payload.role_id !== null) {
      payload.role_id = parsePositiveInt(payload.role_id, 'role_id');
    }
    if (payload.start_date !== undefined) payload.start_date = String(payload.start_date).trim();
    if (payload.end_date !== undefined && payload.end_date !== null) {
      payload.end_date = String(payload.end_date).trim();
    }
    if (payload.work_mode !== undefined) payload.work_mode = String(payload.work_mode).trim();
    if (payload.status !== undefined) payload.status = String(payload.status).trim();
    if (payload.overall_rating !== undefined && payload.overall_rating !== null) {
      payload.overall_rating = Number(payload.overall_rating);
    }
    if (payload.summary !== undefined && payload.summary !== null) {
      payload.summary = String(payload.summary).trim();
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
