import { Router } from 'express';
import { query } from '../db/pool.js';
import { HttpError } from '../middleware/errorHandler.js';
import { str, id, optStr, wrap } from '../lib/validate.js';

const router = Router();

router.get('/', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT k.id, k.name, k.category,
            (SELECT COUNT(*)::int FROM position_skills ps WHERE ps.skill_id = k.id) AS position_count,
            (SELECT COUNT(*)::int FROM student_skills ss WHERE ss.skill_id = k.id) AS student_count
       FROM skills k
      WHERE ($1::text IS NULL OR k.category = $1)
        AND ($2::text IS NULL OR k.name ILIKE '%' || $2 || '%')
      ORDER BY k.category, k.name`,
    [optStr(req.query.category), optStr(req.query.q)]
  );
  res.json({ data: rows, count: rows.length });
}));

router.get('/categories', wrap(async (req, res) => {
  const { rows } = await query('SELECT DISTINCT category FROM skills ORDER BY category');
  res.json({ data: rows.map((r) => r.category) });
}));

const readBody = (b) => [str(b, 'name', 'Yetkinlik adı', { max: 100 }), str(b, 'category', 'Kategori', { max: 60 })];

router.get('/:id', wrap(async (req, res) => {
  const { rows } = await query('SELECT * FROM skills WHERE id = $1', [id(req.params.id)]);
  if (!rows[0]) throw new HttpError(404, 'Yetkinlik bulunamadı.');
  res.json({ data: rows[0] });
}));

router.post('/', wrap(async (req, res) => {
  const { rows } = await query('INSERT INTO skills (name, category) VALUES ($1,$2) RETURNING *', readBody(req.body));
  res.status(201).json({ data: rows[0] });
}));

router.put('/:id', wrap(async (req, res) => {
  const { rows } = await query('UPDATE skills SET name=$1, category=$2 WHERE id=$3 RETURNING *',
    [...readBody(req.body), id(req.params.id)]);
  if (!rows[0]) throw new HttpError(404, 'Yetkinlik bulunamadı.');
  res.json({ data: rows[0] });
}));

router.delete('/:id', wrap(async (req, res) => {
  const r = await query('DELETE FROM skills WHERE id = $1', [id(req.params.id)]);
  if (!r.rowCount) throw new HttpError(404, 'Yetkinlik bulunamadı.');
  res.json({ message: 'Yetkinlik silindi.' });
}));

export default router;

