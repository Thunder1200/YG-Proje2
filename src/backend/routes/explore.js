import { Router } from 'express';
import {
  getExploreMeta,
  findStudentSkillsJoined,
  findRoleSkillsJoined,
  findInternshipSkillsJoined,
} from '../repositories/exploreRepository.js';
import { HttpError, parsePositiveInt } from '../middleware/errorHandler.js';

const router = Router();

const ALLOWED_CATEGORIES = new Set(['technical', 'tool', 'soft_skill', 'language', 'methodology']);
const ALLOWED_ACQUIRED_VIA = new Set(['course', 'internship', 'project', 'self_study']);
const ALLOWED_SENIORITY = new Set(['intern', 'junior', 'mid']);
const ALLOWED_IMPORTANCE = new Set(['must_have', 'nice_to_have']);
const ALLOWED_WORK_MODES = new Set(['onsite', 'hybrid', 'remote']);
const ALLOWED_STATUSES = new Set(['planned', 'ongoing', 'completed']);

function parseLevel(value, fieldName = 'min_level') {
  const n = parsePositiveInt(value, fieldName);
  if (n < 1 || n > 5) {
    throw new HttpError(400, `${fieldName} değeri 1 ile 5 arasında olmalıdır.`);
  }
  return n;
}

function parseEnum(value, allowedSet, fieldName) {
  const v = String(value).trim();
  if (!allowedSet.has(v)) {
    throw new HttpError(
      400,
      `Geçersiz ${fieldName} değeri. İzin verilenler: ${[...allowedSet].join(', ')}.`
    );
  }
  return v;
}

// Filtre seçenekleri (sektör, firma, yetkinlik, bölüm)
router.get('/meta', async (req, res, next) => {
  try {
    const meta = await getExploreMeta();
    res.json({ data: meta });
  } catch (err) {
    next(err);
  }
});

// 1. JOIN: Öğrenci – Yetkinlik (users ⋈ student_skills ⋈ skills)
router.get('/student-skills', async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.skill_id) filters.skill_id = parsePositiveInt(req.query.skill_id, 'skill_id');
    if (req.query.category) filters.category = parseEnum(req.query.category, ALLOWED_CATEGORIES, 'category');
    if (req.query.min_level) filters.min_level = parseLevel(req.query.min_level, 'min_level');
    if (req.query.acquired_via) {
      filters.acquired_via = parseEnum(req.query.acquired_via, ALLOWED_ACQUIRED_VIA, 'acquired_via');
    }
    if (req.query.department) filters.department = String(req.query.department).trim();
    if (req.query.q) filters.q = String(req.query.q).trim();

    const rows = await findStudentSkillsJoined(filters);
    res.json({ data: rows, count: rows.length });
  } catch (err) {
    next(err);
  }
});

// 2. JOIN: Sektör – Pozisyon – Yetkinlik (sectors ⋈ career_roles ⋈ role_skills ⋈ skills)
router.get('/role-skills', async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.sector_id) filters.sector_id = parsePositiveInt(req.query.sector_id, 'sector_id');
    if (req.query.skill_id) filters.skill_id = parsePositiveInt(req.query.skill_id, 'skill_id');
    if (req.query.category) filters.category = parseEnum(req.query.category, ALLOWED_CATEGORIES, 'category');
    if (req.query.seniority_target) {
      filters.seniority_target = parseEnum(req.query.seniority_target, ALLOWED_SENIORITY, 'seniority_target');
    }
    if (req.query.importance) {
      filters.importance = parseEnum(req.query.importance, ALLOWED_IMPORTANCE, 'importance');
    }
    if (req.query.min_level) filters.min_level = parseLevel(req.query.min_level, 'min_level');
    if (req.query.q) filters.q = String(req.query.q).trim();

    const rows = await findRoleSkillsJoined(filters);
    res.json({ data: rows, count: rows.length });
  } catch (err) {
    next(err);
  }
});

// 3. JOIN: Firma – Staj – Pozisyon – Yetkinlik
router.get('/internship-skills', async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.sector_id) filters.sector_id = parsePositiveInt(req.query.sector_id, 'sector_id');
    if (req.query.company_id) filters.company_id = parsePositiveInt(req.query.company_id, 'company_id');
    if (req.query.skill_id) filters.skill_id = parsePositiveInt(req.query.skill_id, 'skill_id');
    if (req.query.category) filters.category = parseEnum(req.query.category, ALLOWED_CATEGORIES, 'category');
    if (req.query.work_mode) filters.work_mode = parseEnum(req.query.work_mode, ALLOWED_WORK_MODES, 'work_mode');
    if (req.query.status) filters.status = parseEnum(req.query.status, ALLOWED_STATUSES, 'status');
    if (req.query.min_level) filters.min_level = parseLevel(req.query.min_level, 'min_level');
    if (req.query.q) filters.q = String(req.query.q).trim();

    const rows = await findInternshipSkillsJoined(filters);
    res.json({ data: rows, count: rows.length });
  } catch (err) {
    next(err);
  }
});

export default router;
