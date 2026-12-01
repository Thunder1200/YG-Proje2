import { Router } from 'express';
import {
  findAllRoles,
  findRoleById,
  createRole,
  updateRole,
  deleteRole,
} from '../repositories/roleRepository.js';
import { HttpError, parsePositiveInt, requireText } from '../middleware/errorHandler.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.sector_id !== undefined && req.query.sector_id !== '') {
      filters.sector_id = parsePositiveInt(req.query.sector_id, 'sector_id');
    }
    if (req.query.seniority_target) {
      filters.seniority_target = String(req.query.seniority_target).trim();
    }
    if (req.query.q) filters.q = String(req.query.q).trim();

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

router.post('/', async (req, res, next) => {
  try {
    const { sector_id, title, description, seniority_target } = req.body || {};
    if (sector_id === undefined || !title) {
      throw new HttpError(400, 'sector_id ve title alanları zorunludur.');
    }
    requireText(title, 'title');

    const parsedSectorId = parsePositiveInt(sector_id, 'sector_id');
    const created = await createRole({
      sector_id: parsedSectorId,
      title: String(title).trim(),
      description:
        description !== undefined && description !== null && String(description).trim() !== ''
          ? String(description).trim()
          : null,
      seniority_target: seniority_target ? String(seniority_target).trim() : 'intern',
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

    if (payload.sector_id !== undefined) {
      payload.sector_id = parsePositiveInt(payload.sector_id, 'sector_id');
    }
    if (payload.title !== undefined) payload.title = requireText(payload.title, 'title');
    if (payload.description !== undefined && payload.description !== null) {
      const trimmed = String(payload.description).trim();
      payload.description = trimmed === '' ? null : trimmed;
    }
    if (payload.seniority_target !== undefined) {
      payload.seniority_target = requireText(payload.seniority_target, 'seniority_target');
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

router.delete('/:id', async (req, res, next) => {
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
