import { Router } from 'express';
import { query } from '../db/pool.js';
import { HttpError } from '../middleware/errorHandler.js';
import { str, id, optStr, wrap } from '../lib/validate.js';

const router = Router();

router.get('/', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.name, c.sector, c.city,
            (SELECT COUNT(*)::int FROM positions p WHERE p.company_id = c.id) AS position_count
       FROM companies c
      WHERE ($1::text IS NULL OR c.sector = $1)
        AND ($2::text IS NULL OR c.city = $2)
        AND ($3::text IS NULL OR c.name ILIKE '%' || $3 || '%')
      ORDER BY c.name`,
    [optStr(req.query.sector), optStr(req.query.city), optStr(req.query.q)]
  );
  res.json({ data: rows, count: rows.length });
}));

router.get('/sectors', wrap(async (req, res) => {
  const { rows } = await query('SELECT DISTINCT sector FROM companies ORDER BY sector');
  res.json({ data: rows.map((r) => r.sector) });
}));

const readBody = (b) => [str(b, 'name', 'Firma adı'), str(b, 'sector', 'Sektör', { max: 80 }), str(b, 'city', 'Şehir', { max: 80 })];

router.get('/:id', wrap(async (req, res) => {
  const { rows } = await query('SELECT * FROM companies WHERE id = $1', [id(req.params.id)]);
  if (!rows[0]) throw new HttpError(404, 'Firma bulunamadı.');
  res.json({ data: rows[0] });
}));

router.post('/', wrap(async (req, res) => {
  const { rows } = await query('INSERT INTO companies (name, sector, city) VALUES ($1,$2,$3) RETURNING *', readBody(req.body));
  res.status(201).json({ data: rows[0] });
}));

router.put('/:id', wrap(async (req, res) => {
  const { rows } = await query('UPDATE companies SET name=$1, sector=$2, city=$3 WHERE id=$4 RETURNING *',
    [...readBody(req.body), id(req.params.id)]);
  if (!rows[0]) throw new HttpError(404, 'Firma bulunamadı.');
  res.json({ data: rows[0] });
}));

router.delete('/:id', wrap(async (req, res) => {
  const r = await query('DELETE FROM companies WHERE id = $1', [id(req.params.id)]);
  if (!r.rowCount) throw new HttpError(404, 'Firma bulunamadı.');
  res.json({ message: 'Firma ve pozisyonları silindi.' });
}));

export default router;

