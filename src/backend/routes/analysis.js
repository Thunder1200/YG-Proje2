import { Router } from 'express';
import { query } from '../db/pool.js';
import { HttpError } from '../middleware/errorHandler.js';
import { id, optId, optStr, wrap } from '../lib/validate.js';

const router = Router();

// ---------------------------------------------------------------------------
// Yetkinlik Boşluğu (Gap) Analizi: GET /api/analysis/gap?student_id=1&position_id=2
// Pozisyonun beklediği her yetkinlik için öğrencinin seviyesi LEFT JOIN ile karşılaştırılır.
// ---------------------------------------------------------------------------
router.get('/analysis/gap', wrap(async (req, res) => {
  const studentId = id(req.query.student_id, 'student_id');
  const positionId = id(req.query.position_id, 'position_id');

  const student = (await query('SELECT id, full_name, department, grade FROM students WHERE id=$1', [studentId])).rows[0];
  if (!student) throw new HttpError(404, 'Öğrenci bulunamadı.');
  const position = (await query(
    `SELECT p.id, p.title, p.area, c.name AS company_name, c.sector
       FROM positions p JOIN companies c ON c.id = p.company_id WHERE p.id=$1`, [positionId])).rows[0];
  if (!position) throw new HttpError(404, 'Pozisyon bulunamadı.');

  const { rows } = await query(
    `SELECT k.id AS skill_id, k.name, k.category,
            ps.min_level AS required_level,
            ss.level     AS student_level,
            CASE WHEN ss.level IS NULL            THEN 'missing'
                 WHEN ss.level >= ps.min_level    THEN 'matched'
                 ELSE 'insufficient' END AS status,
            GREATEST(ps.min_level - COALESCE(ss.level, 0), 0) AS gap
       FROM position_skills ps
       JOIN skills k ON k.id = ps.skill_id
       LEFT JOIN student_skills ss ON ss.skill_id = ps.skill_id AND ss.student_id = $1
      WHERE ps.position_id = $2
      ORDER BY gap DESC, k.name`,
    [studentId, positionId]
  );

  const matched = rows.filter((r) => r.status === 'matched');
  const insufficient = rows.filter((r) => r.status === 'insufficient');
  const missing = rows.filter((r) => r.status === 'missing');
  const total = rows.length;
  res.json({
    student, position,
    summary: {
      total_required: total,
      matched_count: matched.length,
      insufficient_count: insufficient.length,
      missing_count: missing.length,
      match_percent: total ? Math.round((matched.length / total) * 100) : 0,
    },
    matched, insufficient, missing,
  });
}));

// ---------------------------------------------------------------------------
// Rapor 1: En çok talep edilen yetkinlikler (geçme sayısı + ortalama beklenen seviye)
// ---------------------------------------------------------------------------
router.get('/reports/top-skills', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT k.id AS skill_id, k.name, k.category,
            COUNT(*)::int                          AS position_count,
            COUNT(DISTINCT p.company_id)::int      AS company_count,
            ROUND(AVG(ps.min_level), 2)::float     AS avg_min_level,
            MAX(ps.min_level)                      AS max_min_level
       FROM position_skills ps
       JOIN skills k    ON k.id = ps.skill_id
       JOIN positions p ON p.id = ps.position_id
       JOIN companies c ON c.id = p.company_id
      WHERE ($1::text IS NULL OR c.sector = $1)
        AND ($2::text IS NULL OR p.area = $2)
        AND ($3::text IS NULL OR k.category = $3)
      GROUP BY k.id, k.name, k.category
      ORDER BY position_count DESC, avg_min_level DESC, k.name
      LIMIT $4`,
    [optStr(req.query.sector), optStr(req.query.area), optStr(req.query.category), Math.min(Number(req.query.limit) || 50, 200)]
  );
  res.json({ data: rows, count: rows.length });
}));

// ---------------------------------------------------------------------------
// Rapor 2: Sektör uyum özeti - sektörün istediği yetkinlikler ve öğrencilerin mevcut durumu
// ---------------------------------------------------------------------------
router.get('/reports/sector-fit', wrap(async (req, res) => {
  const { rows } = await query(
    `WITH demand AS (
        SELECT ps.skill_id,
               COUNT(*)::int                   AS position_count,
               AVG(ps.min_level)::float        AS avg_required
          FROM position_skills ps
          JOIN positions p ON p.id = ps.position_id
          JOIN companies c ON c.id = p.company_id
         WHERE ($1::text IS NULL OR c.sector = $1)
         GROUP BY ps.skill_id
     ), supply AS (
        SELECT ss.skill_id,
               COUNT(*)::int                   AS student_count,
               AVG(ss.level)::float            AS avg_level
          FROM student_skills ss GROUP BY ss.skill_id
     ), total AS (SELECT COUNT(*)::int AS n FROM students)
     SELECT k.id AS skill_id, k.name, k.category,
            d.position_count,
            ROUND(d.avg_required::numeric, 2)::float                       AS avg_required_level,
            COALESCE(s.student_count, 0)                                   AS student_count,
            ROUND(COALESCE(s.avg_level, 0)::numeric, 2)::float             AS student_avg_level,
            ROUND((d.avg_required - COALESCE(s.avg_level, 0))::numeric, 2)::float AS level_gap,
            ROUND(100.0 * COALESCE(s.student_count, 0) / NULLIF(t.n, 0), 0)::int AS student_coverage_percent,
            (SELECT COUNT(*)::int FROM student_skills ss2
               JOIN position_skills ps2 ON ps2.skill_id = ss2.skill_id AND ss2.level >= ps2.min_level
               JOIN positions p2 ON p2.id = ps2.position_id
               JOIN companies c2 ON c2.id = p2.company_id
              WHERE ss2.skill_id = k.id AND ($1::text IS NULL OR c2.sector = $1)) AS qualified_pairs
       FROM demand d
       JOIN skills k ON k.id = d.skill_id
       LEFT JOIN supply s ON s.skill_id = d.skill_id
       CROSS JOIN total t
      ORDER BY level_gap DESC, d.position_count DESC, k.name`,
    [optStr(req.query.sector)]
  );
  res.json({ data: rows, count: rows.length });
}));

// ---------------------------------------------------------------------------
// Rapor 3 (koordinatör): Öğrenci x Pozisyon hazırlık/uyum yüzdesi
// ---------------------------------------------------------------------------
router.get('/reports/readiness', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT s.id AS student_id, s.full_name, p.id AS position_id, p.title, c.name AS company_name,
            COUNT(*)::int AS total_required,
            COUNT(*) FILTER (WHERE ss.level >= ps.min_level)::int                       AS matched_count,
            COUNT(*) FILTER (WHERE ss.level < ps.min_level)::int                        AS insufficient_count,
            COUNT(*) FILTER (WHERE ss.level IS NULL)::int                               AS missing_count,
            ROUND(100.0 * COUNT(*) FILTER (WHERE ss.level >= ps.min_level) / COUNT(*), 0)::int AS match_percent
       FROM students s
       CROSS JOIN positions p
       JOIN companies c ON c.id = p.company_id
       JOIN position_skills ps ON ps.position_id = p.id
       LEFT JOIN student_skills ss ON ss.student_id = s.id AND ss.skill_id = ps.skill_id
      WHERE ($1::int IS NULL OR s.id = $1) AND ($2::int IS NULL OR p.id = $2)
      GROUP BY s.id, s.full_name, p.id, p.title, c.name
      ORDER BY match_percent DESC, s.full_name, p.title
      LIMIT $3`,
    [optId(req.query.student_id, 'student_id'), optId(req.query.position_id, 'position_id'), Math.min(Number(req.query.limit) || 100, 500)]
  );
  res.json({ data: rows, count: rows.length });
}));

export default router;

