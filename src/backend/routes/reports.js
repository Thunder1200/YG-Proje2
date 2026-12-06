import { Router } from 'express';
import {
  getReportOptions,
  getSkillGapByRole,
  getSkillGapBySector,
  getTopDemandedSkills,
  getStudentSkillGaps,
} from '../repositories/reportRepository.js';
import {
  ALLOWED_SKILL_CATEGORIES,
  HttpError,
  parseEnum,
  parsePositiveInt,
} from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = Router();
router.use(requireAuth);

// Arayüz seçim kutuları (öğrenci, sektör, pozisyon)
// Öğrenci rolü yatay veri izolasyonu gereği yalnızca kendi kaydını görür.
router.get('/options', async (req, res, next) => {
  try {
    const options = await getReportOptions(
      req.user.role === 'student' ? { studentId: req.user.id } : {}
    );
    res.json({ data: options });
  } catch (err) {
    next(err);
  }
});

// Yetkinlik Boşluğu (Skill Gap) Analizi — öğrenci + (role_id VEYA sector_id)
router.get('/skill-gap', async (req, res, next) => {
  try {
    const { student_id, role_id, sector_id } = req.query;

    if (!student_id) {
      throw new HttpError(400, 'student_id parametresi zorunludur.');
    }
    const hasRole = role_id !== undefined && role_id !== '';
    const hasSector = sector_id !== undefined && sector_id !== '';

    if ((hasRole && hasSector) || (!hasRole && !hasSector)) {
      throw new HttpError(
        400,
        'role_id veya sector_id parametrelerinden yalnızca biri gönderilmelidir.'
      );
    }

    const parsedStudentId = parsePositiveInt(student_id, 'student_id');
    if (req.user.role === 'student' && parsedStudentId !== req.user.id) {
      throw new HttpError(403, 'Öğrenciler yalnızca kendi yetkinlik analizini görüntüleyebilir.');
    }
    const result = hasRole
      ? await getSkillGapByRole(parsedStudentId, parsePositiveInt(role_id, 'role_id'))
      : await getSkillGapBySector(parsedStudentId, parsePositiveInt(sector_id, 'sector_id'));

    if (result.notFound === 'student') {
      throw new HttpError(404, 'Öğrenci kaydı bulunamadı.');
    }
    if (result.notFound === 'role') {
      throw new HttpError(404, 'Pozisyon kaydı bulunamadı.');
    }
    if (result.notFound === 'sector') {
      throw new HttpError(404, 'Sektör kaydı bulunamadı.');
    }

    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

// Rapor 1: En Çok Talep Edilen Yetkinlikler (Koordinatör / Admin)
router.get('/top-skills', requireRole('advisor', 'admin'), async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.sector_id !== undefined && req.query.sector_id !== '') {
      filters.sector_id = parsePositiveInt(req.query.sector_id, 'sector_id');
    }
    if (req.query.category !== undefined && req.query.category !== '') {
      filters.category = parseEnum(req.query.category, ALLOWED_SKILL_CATEGORIES, 'category');
    }
    if (req.query.limit !== undefined && req.query.limit !== '') {
      const parsedLimit = parsePositiveInt(req.query.limit, 'limit');
      if (parsedLimit > 50) {
        throw new HttpError(400, 'limit değeri en fazla 50 olabilir.');
      }
      filters.limit = parsedLimit;
    }

    const report = await getTopDemandedSkills(filters);
    res.json({ data: report });
  } catch (err) {
    next(err);
  }
});

// Rapor 2: Öğrenci Yetkinlik Boşlukları ve Hazırlık Özeti (Koordinatör / Admin)
router.get('/student-gaps', requireRole('advisor', 'admin'), async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.sector_id !== undefined && req.query.sector_id !== '') {
      filters.sector_id = parsePositiveInt(req.query.sector_id, 'sector_id');
    }
    if (req.query.role_id !== undefined && req.query.role_id !== '') {
      filters.role_id = parsePositiveInt(req.query.role_id, 'role_id');
    }

    const report = await getStudentSkillGaps(filters);
    res.json({ data: report });
  } catch (err) {
    next(err);
  }
});

export default router;
