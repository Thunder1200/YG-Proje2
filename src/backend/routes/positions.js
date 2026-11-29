import { Router } from 'express';
import { query } from '../db/pool.js';
import { HttpError } from '../middleware/errorHandler.js';
import { str, id, optId, optStr, optLevel, level, wrap } from '../lib/validate.js';

const router = Router();

// Çoklu filtre: q, company_id, sector, area, category (teknoloji kategorisi), skill_id, min_level
router.get('/', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT p.id, p.company_id, c.name AS company_name, c.sector, c.city, p.title, p.area, p.description,
            (SELECT COUNT(*)::int FROM position_skills ps WHERE ps.position_id = p.id) AS skill_count
       FROM positions p JOIN companies c ON c.id = p.company_id
      WHERE ($1::text IS NULL OR p.title ILIKE '%' || $1 || '%' OR p.description ILIKE '%' || $1 || '%')
        AND ($2::int  IS NULL OR p.company_id = $2)
        AND ($3::text IS NULL OR c.sector = $3)
        AND ($4::text IS NULL OR p.area = $4)
        AND ($5::text IS NULL OR EXISTS (
              SELECT 1 FROM position_skills ps JOIN skills k ON k.id = ps.skill_id
               WHERE ps.position_id = p.id AND k.category = $5))
        AND ($6::int IS NULL OR EXISTS (
              SELECT 1 FROM position_skills ps
               WHERE ps.position_id = p.id AND ps.skill_id = $6
                 AND ($7::int IS NULL OR ps.min_level >= $7)))
        AND ($6::int IS NOT NULL OR $7::int IS NULL OR EXISTS (
              SELECT 1 FROM position_skills ps WHERE ps.position_id = p.id AND ps.min_level >= $7))
      ORDER BY c.name, p.title`,
    [optStr(req.query.q), optId(req.query.company_id, 'company_id'), optStr(req.query.sector), optStr(req.query.area),
     optStr(req.query.category), optId(req.query.skill_id, 'skill_id'), optLevel(req.query.min_level, 'min_level')]
  );
  res.json({ data: rows, count: rows.length });
}));

router.get('/areas', wrap(async (req, res) => {
  const { rows } = await query('SELECT DISTINCT area FROM positions ORDER BY area');
  res.json({ data: rows.map((r) => r.area) });
}));

const readBody = (b) => [
  id(b?.company_id, 'firma'),
  str(b, 'title', 'Pozisyon başlığı'),
  str(b, 'area', 'Alan', { max: 80 }),
  str(b, 'description', 'Açıklama', { max: 2000, required: false }),
];

router.get('/:id', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT p.*, c.name AS company_name, c.sector, c.city
       FROM positions p JOIN companies c ON c.id = p.company_id WHERE p.id = $1`, [id(req.params.id)]);
  if (!rows[0]) throw new HttpError(404, 'Pozisyon bulunamadı.');
  res.json({ data: rows[0] });
}));

router.post('/', wrap(async (req, res) => {
  const { rows } = await query(
    'INSERT INTO positions (company_id, title, area, description) VALUES ($1,$2,$3,$4) RETURNING *', readBody(req.body));
  res.status(201).json({ data: rows[0] });
}));

router.put('/:id', wrap(async (req, res) => {
  const { rows } = await query(
    'UPDATE positions SET company_id=$1, title=$2, area=$3, description=$4 WHERE id=$5 RETURNING *',
    [...readBody(req.body), id(req.params.id)]);
  if (!rows[0]) throw new HttpError(404, 'Pozisyon bulunamadı.');
  res.json({ data: rows[0] });
}));

router.delete('/:id', wrap(async (req, res) => {
  const r = await query('DELETE FROM positions WHERE id = $1', [id(req.params.id)]);
  if (!r.rowCount) throw new HttpError(404, 'Pozisyon bulunamadı.');
  res.json({ message: 'Pozisyon silindi.' });
}));

// ---- N:M: pozisyon beklentileri ----
router.get('/:id/skills', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT k.id AS skill_id, k.name, k.category, ps.min_level
       FROM position_skills ps JOIN skills k ON k.id = ps.skill_id
      WHERE ps.position_id = $1 ORDER BY ps.min_level DESC, k.name`, [id(req.params.id)]);
  res.json({ data: rows, count: rows.length });
}));

router.post('/:id/skills', wrap(async (req, res) => {
  const { rows } = await query(
    'INSERT INTO position_skills (position_id, skill_id, min_level) VALUES ($1,$2,$3) RETURNING *',
    [id(req.params.id), id(req.body?.skill_id, 'yetkinlik'), level(req.body?.min_level, 'Minimum seviye')]);
  res.status(201).json({ data: rows[0] });
}));

router.put('/:id/skills/:skillId', wrap(async (req, res) => {
  const r = await query(
    'UPDATE position_skills SET min_level=$1 WHERE position_id=$2 AND skill_id=$3 RETURNING *',
    [level(req.body?.min_level, 'Minimum seviye'), id(req.params.id), id(req.params.skillId, 'yetkinlik')]);
  if (!r.rows[0]) throw new HttpError(404, 'Pozisyon için bu yetkinlik kaydı bulunamadı.');
  res.json({ data: r.rows[0] });
}));

router.delete('/:id/skills/:skillId', wrap(async (req, res) => {
  const r = await query('DELETE FROM position_skills WHERE position_id=$1 AND skill_id=$2',
    [id(req.params.id), id(req.params.skillId, 'yetkinlik')]);
  if (!r.rowCount) throw new HttpError(404, 'Pozisyon için bu yetkinlik kaydı bulunamadı.');
  res.json({ message: 'Beklenen yetkinlik pozisyondan kaldırıldı.' });
}));

export default router;

