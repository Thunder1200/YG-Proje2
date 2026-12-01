import { Router } from 'express';
import {
  findAllCompanies,
  findCompanyById,
  createCompany,
  updateCompany,
  deleteCompany,
} from '../repositories/companyRepository.js';
import { HttpError, parsePositiveInt, requireText } from '../middleware/errorHandler.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.sector_id !== undefined && req.query.sector_id !== '') {
      filters.sector_id = parsePositiveInt(req.query.sector_id, 'sector_id');
    }
    if (req.query.city) filters.city = String(req.query.city).trim();
    if (req.query.company_size) filters.company_size = String(req.query.company_size).trim();
    if (req.query.q) filters.q = String(req.query.q).trim();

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

router.post('/', async (req, res, next) => {
  try {
    const { name, sector_id, city, company_size, website } = req.body || {};
    if (!name || sector_id === undefined || !city || !company_size) {
      throw new HttpError(400, 'name, sector_id, city ve company_size alanları zorunludur.');
    }
    requireText(name, 'name');
    requireText(city, 'city');
    requireText(company_size, 'company_size');

    const parsedSectorId = parsePositiveInt(sector_id, 'sector_id');
    const created = await createCompany({
      name: String(name).trim(),
      sector_id: parsedSectorId,
      city: String(city).trim(),
      company_size: String(company_size).trim(),
      website:
        website !== undefined && website !== null && String(website).trim() !== ''
          ? String(website).trim()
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

    if (payload.sector_id !== undefined) {
      payload.sector_id = parsePositiveInt(payload.sector_id, 'sector_id');
    }
    if (payload.name !== undefined) payload.name = requireText(payload.name, 'name');
    if (payload.city !== undefined) payload.city = requireText(payload.city, 'city');
    if (payload.company_size !== undefined) {
      payload.company_size = requireText(payload.company_size, 'company_size');
    }
    if (payload.website !== undefined && payload.website !== null) {
      const trimmed = String(payload.website).trim();
      payload.website = trimmed === '' ? null : trimmed;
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

router.delete('/:id', async (req, res, next) => {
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
