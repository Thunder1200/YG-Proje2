import { Router } from 'express';
import { query } from '../db/pool.js';
import { HttpError } from '../middleware/errorHandler.js';
import { str, email, intIn, id, optId, optStr, optLevel, level, wrap } from '../lib/validate.js';

const router = Router();

// Çoklu filtre: q, department, grade, skill_id, min_level (skill_id verilmişse o yetkinlikte en az min_level)
router.get('/', wrap(async (req, res) => {
  const q = optStr(req.query.q);
  const department = optStr(req.query.department);
  const skillId = optId(req.query.skill_id, 'skill_id');
  const minLevel = optLevel(req.query.min_level, 'min_level');
  const category = optStr(req.query.category);
  const { rows } = await query(
    `SELECT s.id, s.full_name, s.email, s.department, s.grade, s.created_at,
            (SELECT COUNT(*)::int FROM student_skills ss WHERE ss.student_id = s.id) AS skill_count
       FROM students s
      WHERE ($1::text IS NULL OR s.full_name ILIKE '%' || $1 || '%' OR s.email ILIKE '%' || $1 || '%')
        AND ($2::text IS NULL OR s.department = $2)
        AND ($3::int  IS NULL OR $4::int IS NOT NULL OR EXISTS (
              SELECT 1 FROM student_skills ss WHERE ss.student_id = s.id AND ss.skill_id = $3))
        AND ($3::int  IS NULL OR $4::int IS NULL OR EXISTS (
              SELECT 1 FROM student_skills ss WHERE ss.student_id = s.id AND ss.skill_id = $3 AND ss.level >= $4))
        AND ($3::int  IS NOT NULL OR $4::int IS NULL OR EXISTS (
              SELECT 1 FROM student_skills ss WHERE ss.student_id = s.id AND ss.level >= $4))
        AND ($5::text IS NULL OR EXISTS (
              SELECT 1 FROM student_skills ss JOIN skills k ON k.id = ss.skill_id
               WHERE ss.student_id = s.id AND k.category = $5))
      ORDER BY s.full_name`,
    [q, department, skillId, minLevel, category]
  );
  res.json({ data: rows, count: rows.length });
}));

router.get('/:id', wrap(async (req, res) => {
  const { rows } = await query('SELECT id, full_name, email, department, grade, created_at FROM students WHERE id = $1', [id(req.params.id)]);
  if (!rows[0]) throw new HttpError(404, 'Öğrenci bulunamadı.');
  res.json({ data: rows[0] });
}));

function readBody(body) {
  return [
    str(body, 'full_name', 'Ad soyad', { max: 120 }),
    email(body),
    str(body, 'department', 'Bölüm', { max: 120 }),
    intIn(body?.grade, 'Sınıf', 1, 6),
  ];
}

router.post('/', wrap(async (req, res) => {
  const { rows } = await query(
    'INSERT INTO students (full_name, email, department, grade) VALUES ($1,$2,$3,$4) RETURNING *',
    readBody(req.body)
  );
  res.status(201).json({ data: rows[0] });
}));

router.put('/:id', wrap(async (req, res) => {
  const { rows } = await query(
    'UPDATE students SET full_name=$1, email=$2, department=$3, grade=$4 WHERE id=$5 RETURNING *',
    [...readBody(req.body), id(req.params.id)]
  );
  if (!rows[0]) throw new HttpError(404, 'Öğrenci bulunamadı.');
  res.json({ data: rows[0] });
}));

router.delete('/:id', wrap(async (req, res) => {
  const r = await query('DELETE FROM students WHERE id = $1', [id(req.params.id)]);
  if (!r.rowCount) throw new HttpError(404, 'Öğrenci bulunamadı.');
  res.json({ message: 'Öğrenci ve yetkinlik kayıtları silindi.' });
}));

// ---- N:M: öğrenci yetkinlikleri ----
router.get('/:id/skills', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT k.id AS skill_id, k.name, k.category, ss.level
       FROM student_skills ss JOIN skills k ON k.id = ss.skill_id
      WHERE ss.student_id = $1 ORDER BY k.category, k.name`,
    [id(req.params.id)]
  );
  res.json({ data: rows, count: rows.length });
}));

router.post('/:id/skills', wrap(async (req, res) => {
  const { rows } = await query(
    'INSERT INTO student_skills (student_id, skill_id, level) VALUES ($1,$2,$3) RETURNING *',
    [id(req.params.id), id(req.body?.skill_id, 'yetkinlik'), level(req.body?.level)]
  );
  res.status(201).json({ data: rows[0] });
}));

router.put('/:id/skills/:skillId', wrap(async (req, res) => {
  const r = await query(
    'UPDATE student_skills SET level=$1 WHERE student_id=$2 AND skill_id=$3 RETURNING *',
    [level(req.body?.level), id(req.params.id), id(req.params.skillId, 'yetkinlik')]
  );
  if (!r.rows[0]) throw new HttpError(404, 'Öğrenci için bu yetkinlik kaydı bulunamadı.');
  res.json({ data: r.rows[0] });
}));

router.delete('/:id/skills/:skillId', wrap(async (req, res) => {
  const r = await query('DELETE FROM student_skills WHERE student_id=$1 AND skill_id=$2',
    [id(req.params.id), id(req.params.skillId, 'yetkinlik')]);
  if (!r.rowCount) throw new HttpError(404, 'Öğrenci için bu yetkinlik kaydı bulunamadı.');
  res.json({ message: 'Yetkinlik öğrenciden kaldırıldı.' });
}));

export default router;

