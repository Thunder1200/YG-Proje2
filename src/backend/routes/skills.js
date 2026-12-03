import { Router } from 'express';
import {
  findAllSkills,
  findSkillById,
  createSkill,
  updateSkill,
  deleteSkill,
} from '../repositories/skillRepository.js';
import {
  ALLOWED_SKILL_CATEGORIES,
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
    if (req.query.category !== undefined && req.query.category !== '') {
      filters.category = parseEnum(req.query.category, ALLOWED_SKILL_CATEGORIES, 'category');
    }
    const q = parseOptionalQueryText(req.query.q, 'q', 120);
    if (q) filters.q = q;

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

router.post('/', requireRole('admin'), async (req, res, next) => {
  try {
    const { name, category, description } = req.body || {};
    if (name === undefined || category === undefined) {
      throw new HttpError(400, 'name ve category alanları zorunludur.');
    }
    const cleanName = requireText(name, 'name', 120);
    const cleanCategory = parseEnum(
      requireText(category, 'category'),
      ALLOWED_SKILL_CATEGORIES,
      'category'
    );
    const cleanDescription = parseOptionalText(description, 'description', 2000);

    const created = await createSkill({
      name: cleanName,
      category: cleanCategory,
      description: cleanDescription,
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

    if (payload.name !== undefined) payload.name = requireText(payload.name, 'name', 120);
    if (payload.category !== undefined) {
      payload.category = parseEnum(
        requireText(payload.category, 'category'),
        ALLOWED_SKILL_CATEGORIES,
        'category'
      );
    }
    if (payload.description !== undefined) {
      payload.description = parseOptionalText(payload.description, 'description', 2000);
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

router.delete('/:id', requireRole('admin'), async (req, res, next) => {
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
