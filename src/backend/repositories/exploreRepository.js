import { query } from '../db/pool.js';
import { escapeLikePattern } from '../middleware/errorHandler.js';

/**
 * Çoklu tablo filtreleme ekranındaki seçim kutuları için temel meta veriler.
 */
export async function getExploreMeta() {
  const [sectorsRes, companiesRes, skillsRes, departmentsRes] = await Promise.all([
    query(`SELECT id, name FROM sectors ORDER BY name ASC`),
    query(
      `SELECT c.id, c.name, c.sector_id, c.city
       FROM companies c
       ORDER BY c.name ASC`
    ),
    query(`SELECT id, name, category FROM skills ORDER BY name ASC`),
    query(
      `SELECT DISTINCT department
       FROM users
       WHERE role = 'student' AND department IS NOT NULL
       ORDER BY department ASC`
    ),
  ]);

  return {
    sectors: sectorsRes.rows,
    companies: companiesRes.rows,
    skills: skillsRes.rows,
    departments: departmentsRes.rows.map((r) => r.department),
  };
}

/**
 * JOIN Sorgusu 1: Öğrenci – Yetkinlik Profili
 * Tablolar: users ⋈ student_skills ⋈ skills
 */
export async function findStudentSkillsJoined(filters = {}) {
  const conditions = [`u.role = 'student'`];
  const params = [];

  if (filters.student_id !== undefined) {
    params.push(filters.student_id);
    conditions.push(`u.id = $${params.length}`);
  }
  if (filters.skill_id !== undefined) {
    params.push(filters.skill_id);
    conditions.push(`sk.id = $${params.length}`);
  }
  if (filters.category) {
    params.push(filters.category);
    conditions.push(`sk.category = $${params.length}`);
  }
  if (filters.min_level !== undefined) {
    params.push(filters.min_level);
    conditions.push(`ss.proficiency_level >= $${params.length}`);
  }
  if (filters.acquired_via) {
    params.push(filters.acquired_via);
    conditions.push(`ss.acquired_via = $${params.length}`);
  }
  if (filters.department) {
    params.push(filters.department);
    conditions.push(`u.department = $${params.length}`);
  }
  if (filters.q) {
    params.push(`%${escapeLikePattern(filters.q)}%`);
    const idx = params.length;
    conditions.push(`(u.full_name ILIKE $${idx} ESCAPE '\\' OR sk.name ILIKE $${idx} ESCAPE '\\')`);
  }

  const sql = `
    SELECT u.id AS student_id,
           u.full_name AS student_name,
           u.department,
           u.grade_level,
           sk.id AS skill_id,
           sk.name AS skill_name,
           sk.category,
           ss.proficiency_level,
           ss.acquired_via,
           ss.updated_at
    FROM users u
    JOIN student_skills ss ON ss.user_id = u.id
    JOIN skills sk ON sk.id = ss.skill_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY ss.proficiency_level DESC, u.full_name ASC, sk.name ASC
  `;

  const result = await query(sql, params);
  return result.rows;
}

/**
 * JOIN Sorgusu 2: Sektör – Pozisyon – Yetkinlik Matrisi
 * Tablolar: sectors ⋈ career_roles ⋈ role_skills ⋈ skills
 */
export async function findRoleSkillsJoined(filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.sector_id !== undefined) {
    params.push(filters.sector_id);
    conditions.push(`s.id = $${params.length}`);
  }
  if (filters.skill_id !== undefined) {
    params.push(filters.skill_id);
    conditions.push(`sk.id = $${params.length}`);
  }
  if (filters.category) {
    params.push(filters.category);
    conditions.push(`sk.category = $${params.length}`);
  }
  if (filters.seniority_target) {
    params.push(filters.seniority_target);
    conditions.push(`r.seniority_target = $${params.length}`);
  }
  if (filters.importance) {
    params.push(filters.importance);
    conditions.push(`rs.importance = $${params.length}`);
  }
  if (filters.min_level !== undefined) {
    params.push(filters.min_level);
    conditions.push(`rs.required_level >= $${params.length}`);
  }
  if (filters.q) {
    params.push(`%${escapeLikePattern(filters.q)}%`);
    const idx = params.length;
    conditions.push(
      `(r.title ILIKE $${idx} ESCAPE '\\' OR sk.name ILIKE $${idx} ESCAPE '\\' OR s.name ILIKE $${idx} ESCAPE '\\')`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT s.id AS sector_id,
           s.name AS sector_name,
           r.id AS role_id,
           r.title AS role_title,
           r.seniority_target,
           sk.id AS skill_id,
           sk.name AS skill_name,
           sk.category,
           rs.required_level,
           rs.importance
    FROM sectors s
    JOIN career_roles r ON r.sector_id = s.id
    JOIN role_skills rs ON rs.role_id = r.id
    JOIN skills sk ON sk.id = rs.skill_id
    ${whereClause}
    ORDER BY s.name ASC, r.title ASC,
             CASE WHEN rs.importance = 'must_have' THEN 0 ELSE 1 END,
             rs.required_level DESC, sk.name ASC
  `;

  const result = await query(sql, params);
  return result.rows;
}

/**
 * JOIN Sorgusu 3: Firma – Staj – Pozisyon – Yetkinlik Görünümü
 * Tablolar: internships ⋈ users ⋈ companies ⋈ sectors ⟕ career_roles ⋈ internship_skills ⋈ skills
 */
export async function findInternshipSkillsJoined(filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.sector_id !== undefined) {
    params.push(filters.sector_id);
    conditions.push(`s.id = $${params.length}`);
  }
  if (filters.company_id !== undefined) {
    params.push(filters.company_id);
    conditions.push(`c.id = $${params.length}`);
  }
  if (filters.skill_id !== undefined) {
    params.push(filters.skill_id);
    conditions.push(`sk.id = $${params.length}`);
  }
  if (filters.category) {
    params.push(filters.category);
    conditions.push(`sk.category = $${params.length}`);
  }
  if (filters.work_mode) {
    params.push(filters.work_mode);
    conditions.push(`i.work_mode = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conditions.push(`i.status = $${params.length}`);
  }
  if (filters.min_level !== undefined) {
    params.push(filters.min_level);
    conditions.push(`isk.usage_level >= $${params.length}`);
  }
  if (filters.q) {
    params.push(`%${escapeLikePattern(filters.q)}%`);
    const idx = params.length;
    conditions.push(
      `(c.name ILIKE $${idx} ESCAPE '\\' OR sk.name ILIKE $${idx} ESCAPE '\\' OR u.full_name ILIKE $${idx} ESCAPE '\\' OR COALESCE(r.title, '') ILIKE $${idx} ESCAPE '\\')`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT i.id AS internship_id,
           u.id AS student_id,
           u.full_name AS student_name,
           c.id AS company_id,
           c.name AS company_name,
           c.city AS company_city,
           s.id AS sector_id,
           s.name AS sector_name,
           r.id AS role_id,
           r.title AS role_title,
           i.work_mode,
           i.status,
           i.overall_rating,
           sk.id AS skill_id,
           sk.name AS skill_name,
           sk.category,
           isk.usage_level
    FROM internships i
    JOIN users u ON u.id = i.student_id
    JOIN companies c ON c.id = i.company_id
    JOIN sectors s ON s.id = c.sector_id
    LEFT JOIN career_roles r ON r.id = i.role_id
    JOIN internship_skills isk ON isk.internship_id = i.id
    JOIN skills sk ON sk.id = isk.skill_id
    ${whereClause}
    ORDER BY isk.usage_level DESC, c.name ASC, sk.name ASC
  `;

  const result = await query(sql, params);
  return result.rows;
}
