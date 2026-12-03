import { Router } from 'express';
import {
  findAllCompanies,
  findCompanyById,
  createCompany,
  updateCompany,
  deleteCompany,
} from '../repositories/companyRepository.js';
import {
  ALLOWED_COMPANY_SIZES,
  HttpError,
  parseEnum,
  parseOptionalQueryText,
  parseOptionalWebsite,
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
    const city = parseOptionalQueryText(req.query.city, 'city', 80);
    if (city) filters.city = city;
    if (req.query.company_size !== undefined && req.query.company_size !== '') {
      filters.company_size = parseEnum(
        req.query.company_size,
        ALLOWED_COMPANY_SIZES,
        'company_size'
      );
    }
    const q = parseOptionalQueryText(req.query.q, 'q', 120);
    if (q) filters.q = q;

    const companies = await findAllCompanies(filters);
    res.json({ data: companies, count: companies.length });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const company = await findCompanyById(id);
    if (!company) {
      throw new HttpError(404, 'Firma kaydı bulunamadı.');
    }
    res.json({ data: company });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('admin'), async (req, res, next) => {
  try {
    const { name, sector_id, city, company_size, website } = req.body || {};
    if (name === undefined || sector_id === undefined || city === undefined || company_size === undefined) {
      throw new HttpError(400, 'name, sector_id, city ve company_size alanları zorunludur.');
    }

    const cleanName = requireText(name, 'name', 160);
    const cleanCity = requireText(city, 'city', 80);
    const cleanSize = parseEnum(requireText(company_size, 'company_size'), ALLOWED_COMPANY_SIZES, 'company_size');
    const parsedSectorId = parsePositiveInt(sector_id, 'sector_id');
    const cleanWebsite = parseOptionalWebsite(website);

    const created = await createCompany({
      name: cleanName,
      sector_id: parsedSectorId,
      city: cleanCity,
      company_size: cleanSize,
      website: cleanWebsite,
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
    if (payload.name !== undefined) payload.name = requireText(payload.name, 'name', 160);
    if (payload.city !== undefined) payload.city = requireText(payload.city, 'city', 80);
    if (payload.company_size !== undefined) {
      payload.company_size = parseEnum(
        requireText(payload.company_size, 'company_size'),
        ALLOWED_COMPANY_SIZES,
        'company_size'
      );
    }
    if (payload.website !== undefined) {
      payload.website = parseOptionalWebsite(payload.website);
    }

    const hasUpdatableField = ['name', 'sector_id', 'city', 'company_size', 'website'].some(
      (k) => Object.prototype.hasOwnProperty.call(payload, k) && payload[k] !== undefined
    );
    if (!hasUpdatableField) {
      throw new HttpError(400, 'Güncelleme için en az bir geçerli alan gönderilmelidir.');
    }

    const updated = await updateCompany(id, payload);
    if (!updated) {
      throw new HttpError(404, 'Firma kaydı bulunamadı.');
    }
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const deleted = await deleteCompany(id);
    if (!deleted) {
      throw new HttpError(404, 'Firma kaydı bulunamadı.');
    }
    res.json({ message: 'Firma kaydı silindi.', data: deleted });
  } catch (err) {
    next(err);
  }
});

export default router;
