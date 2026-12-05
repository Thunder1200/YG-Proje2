import { Router } from 'express';
import {
  getExploreMeta,
  findStudentSkillsJoined,
  findRoleSkillsJoined,
  findInternshipSkillsJoined,
} from '../repositories/exploreRepository.js';
import {
  ALLOWED_ACQUIRED_VIA,
  ALLOWED_IMPORTANCE,
  ALLOWED_INTERNSHIP_STATUSES,
  ALLOWED_SENIORITY_TARGETS,
  ALLOWED_SKILL_CATEGORIES,
  ALLOWED_WORK_MODES,
  HttpError,
  parseEnum,
  parseOptionalQueryText,
  parsePositiveInt,
} from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = Router();
router.use(requireAuth, requireRole('advisor', 'admin'));

function parseLevel(value, fieldName = 'min_level') {
  const n = parsePositiveInt(value, fieldName);
  if (n < 1 || n > 5) {
    throw new HttpError(400, `${fieldName} değeri 1 ile 5 arasında olmalıdır.`);
  }
  return n;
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
    if (req.query.student_id !== undefined && req.query.student_id !== '') {
      filters.student_id = parsePositiveInt(req.query.student_id, 'student_id');
    }
    if (req.query.skill_id !== undefined && req.query.skill_id !== '') {
      filters.skill_id = parsePositiveInt(req.query.skill_id, 'skill_id');
    }
    if (req.query.category !== undefined && req.query.category !== '') {
      filters.category = parseEnum(req.query.category, ALLOWED_SKILL_CATEGORIES, 'category');
    }
    if (req.query.min_level !== undefined && req.query.min_level !== '') {
      filters.min_level = parseLevel(req.query.min_level, 'min_level');
    }
    if (req.query.acquired_via !== undefined && req.query.acquired_via !== '') {
      filters.acquired_via = parseEnum(req.query.acquired_via, ALLOWED_ACQUIRED_VIA, 'acquired_via');
    }
    const department = parseOptionalQueryText(req.query.department, 'department', 120);
    if (department) filters.department = department;
    const q = parseOptionalQueryText(req.query.q, 'q', 120);
    if (q) filters.q = q;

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
    if (req.query.sector_id !== undefined && req.query.sector_id !== '') {
      filters.sector_id = parsePositiveInt(req.query.sector_id, 'sector_id');
    }
    if (req.query.skill_id !== undefined && req.query.skill_id !== '') {
      filters.skill_id = parsePositiveInt(req.query.skill_id, 'skill_id');
    }
    if (req.query.category !== undefined && req.query.category !== '') {
      filters.category = parseEnum(req.query.category, ALLOWED_SKILL_CATEGORIES, 'category');
    }
    if (req.query.seniority_target !== undefined && req.query.seniority_target !== '') {
      filters.seniority_target = parseEnum(
        req.query.seniority_target,
        ALLOWED_SENIORITY_TARGETS,
        'seniority_target'
      );
    }
    if (req.query.importance !== undefined && req.query.importance !== '') {
      filters.importance = parseEnum(req.query.importance, ALLOWED_IMPORTANCE, 'importance');
    }
    if (req.query.min_level !== undefined && req.query.min_level !== '') {
      filters.min_level = parseLevel(req.query.min_level, 'min_level');
    }
    const q = parseOptionalQueryText(req.query.q, 'q', 120);
    if (q) filters.q = q;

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
    if (req.query.sector_id !== undefined && req.query.sector_id !== '') {
      filters.sector_id = parsePositiveInt(req.query.sector_id, 'sector_id');
    }
    if (req.query.company_id !== undefined && req.query.company_id !== '') {
      filters.company_id = parsePositiveInt(req.query.company_id, 'company_id');
    }
    if (req.query.skill_id !== undefined && req.query.skill_id !== '') {
      filters.skill_id = parsePositiveInt(req.query.skill_id, 'skill_id');
    }
    if (req.query.category !== undefined && req.query.category !== '') {
      filters.category = parseEnum(req.query.category, ALLOWED_SKILL_CATEGORIES, 'category');
    }
    if (req.query.work_mode !== undefined && req.query.work_mode !== '') {
      filters.work_mode = parseEnum(req.query.work_mode, ALLOWED_WORK_MODES, 'work_mode');
    }
    if (req.query.status !== undefined && req.query.status !== '') {
      filters.status = parseEnum(req.query.status, ALLOWED_INTERNSHIP_STATUSES, 'status');
    }
    if (req.query.min_level !== undefined && req.query.min_level !== '') {
      filters.min_level = parseLevel(req.query.min_level, 'min_level');
    }
    const q = parseOptionalQueryText(req.query.q, 'q', 120);
    if (q) filters.q = q;

    const rows = await findInternshipSkillsJoined(filters);
    res.json({ data: rows, count: rows.length });
  } catch (err) {
    next(err);
  }
});

export default router;
