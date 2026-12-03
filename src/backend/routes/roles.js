import { Router } from 'express';
import {
  findAllRoles,
  findRoleById,
  createRole,
  updateRole,
  deleteRole,
} from '../repositories/roleRepository.js';
import {
  ALLOWED_SENIORITY_TARGETS,
  HttpError,
  parseEnum,
  parseOptionalQueryText,
  parseOptionalText,
  parsePositiveInt,
  requireText,
} from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.sector_id !== undefined && req.query.sector_id !== '') {
      filters.sector_id = parsePositiveInt(req.query.sector_id, 'sector_id');
    }
    if (req.query.seniority_target !== undefined && req.query.seniority_target !== '') {
      filters.seniority_target = parseEnum(
        req.query.seniority_target,
        ALLOWED_SENIORITY_TARGETS,
        'seniority_target'
      );
    }
    const q = parseOptionalQueryText(req.query.q, 'q', 120);
    if (q) filters.q = q;

    const roles = await findAllRoles(filters);
    res.json({ data: roles, count: roles.length });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const role = await findRoleById(id);
    if (!role) {
      throw new HttpError(404, 'Pozisyon kaydı bulunamadı.');
    }
    res.json({ data: role });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('admin'), async (req, res, next) => {
  try {
    const { sector_id, title, description, seniority_target } = req.body || {};
    if (sector_id === undefined || title === undefined) {
      throw new HttpError(400, 'sector_id ve title alanları zorunludur.');
    }
    const cleanTitle = requireText(title, 'title', 120);
    const parsedSectorId = parsePositiveInt(sector_id, 'sector_id');
    const cleanDescription = parseOptionalText(description, 'description', 2000);
    const cleanSeniority =
      seniority_target === undefined || seniority_target === null || seniority_target === ''
        ? 'intern'
        : parseEnum(
            requireText(seniority_target, 'seniority_target'),
            ALLOWED_SENIORITY_TARGETS,
            'seniority_target'
          );

    const created = await createRole({
      sector_id: parsedSectorId,
      title: cleanTitle,
      description: cleanDescription,
      seniority_target: cleanSeniority,
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const payload = { ...(req.body || {}) };

    if (payload.sector_id !== undefined) {
      payload.sector_id = parsePositiveInt(payload.sector_id, 'sector_id');
    }
    if (payload.title !== undefined) payload.title = requireText(payload.title, 'title', 120);
    if (payload.description !== undefined) {
      payload.description = parseOptionalText(payload.description, 'description', 2000);
    }
    if (payload.seniority_target !== undefined) {
      payload.seniority_target = parseEnum(
        requireText(payload.seniority_target, 'seniority_target'),
        ALLOWED_SENIORITY_TARGETS,
        'seniority_target'
      );
    }

    const hasUpdatableField = ['sector_id', 'title', 'description', 'seniority_target'].some(
      (k) => Object.prototype.hasOwnProperty.call(payload, k) && payload[k] !== undefined
    );
    if (!hasUpdatableField) {
      throw new HttpError(400, 'Güncelleme için en az bir geçerli alan gönderilmelidir.');
    }

    const updated = await updateRole(id, payload);
    if (!updated) {
      throw new HttpError(404, 'Pozisyon kaydı bulunamadı.');
    }
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const deleted = await deleteRole(id);
    if (!deleted) {
      throw new HttpError(404, 'Pozisyon kaydı bulunamadı.');
    }
    res.json({ message: 'Pozisyon kaydı silindi.', data: deleted });
  } catch (err) {
    next(err);
  }
});

export default router;
