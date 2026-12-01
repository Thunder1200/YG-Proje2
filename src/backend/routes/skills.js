import { Router } from 'express';
import {
  findAllSkills,
  findSkillById,
  createSkill,
  updateSkill,
  deleteSkill,
} from '../repositories/skillRepository.js';
import { HttpError, parsePositiveInt, requireText } from '../middleware/errorHandler.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.category) filters.category = String(req.query.category).trim();
    if (req.query.q) filters.q = String(req.query.q).trim();

    const skills = await findAllSkills(filters);
    res.json({ data: skills, count: skills.length });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const skill = await findSkillById(id);
    if (!skill) {
      throw new HttpError(404, 'Yetkinlik kaydı bulunamadı.');
    }
    res.json({ data: skill });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, category, description } = req.body || {};
    if (!name || !category) {
      throw new HttpError(400, 'name ve category alanları zorunludur.');
    }
    requireText(name, 'name');
    requireText(category, 'category');

    const created = await createSkill({
      name: String(name).trim(),
      category: String(category).trim(),
      description:
        description !== undefined && description !== null && String(description).trim() !== ''
          ? String(description).trim()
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

    if (payload.name !== undefined) payload.name = requireText(payload.name, 'name');
    if (payload.category !== undefined) payload.category = requireText(payload.category, 'category');
    if (payload.description !== undefined && payload.description !== null) {
      const trimmed = String(payload.description).trim();
      payload.description = trimmed === '' ? null : trimmed;
    }

    const hasUpdatableField = ['name', 'category', 'description'].some(
      (k) => Object.prototype.hasOwnProperty.call(payload, k) && payload[k] !== undefined
    );
    if (!hasUpdatableField) {
      throw new HttpError(400, 'Güncelleme için en az bir geçerli alan gönderilmelidir.');
    }

    const updated = await updateSkill(id, payload);
    if (!updated) {
      throw new HttpError(404, 'Yetkinlik kaydı bulunamadı.');
    }
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const deleted = await deleteSkill(id);
    if (!deleted) {
      throw new HttpError(404, 'Yetkinlik kaydı bulunamadı.');
    }
    res.json({ message: 'Yetkinlik kaydı silindi.', data: deleted });
  } catch (err) {
    next(err);
  }
});

export default router;
