import { query } from '../db/pool.js';

const UPDATABLE_COLUMNS = [
  'student_id',
  'company_id',
  'role_id',
  'start_date',
  'end_date',
  'work_mode',
  'status',
  'overall_rating',
  'summary',
];

export async function findAllInternships(filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.student_id !== undefined) {
    params.push(filters.student_id);
    conditions.push(`i.student_id = $${params.length}`);
  }
  if (filters.company_id !== undefined) {
    params.push(filters.company_id);
    conditions.push(`i.company_id = $${params.length}`);
  }
  if (filters.role_id !== undefined) {
    params.push(filters.role_id);
    conditions.push(`i.role_id = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conditions.push(`i.status = $${params.length}`);
  }
  if (filters.work_mode) {
    params.push(filters.work_mode);
    conditions.push(`i.work_mode = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT i.id, i.student_id, u.full_name AS student_name,
           i.company_id, c.name AS company_name,
           i.role_id, r.title AS role_title,
           TO_CHAR(i.start_date, 'YYYY-MM-DD') AS start_date,
           TO_CHAR(i.end_date, 'YYYY-MM-DD') AS end_date,
           i.work_mode, i.status,
           i.overall_rating, i.summary, i.created_at
    FROM internships i
    JOIN users u ON u.id = i.student_id
    JOIN companies c ON c.id = i.company_id
    LEFT JOIN career_roles r ON r.id = i.role_id
    ${whereClause}
    ORDER BY i.id ASC
  `;

  const result = await query(sql, params);
  return result.rows;
}

export async function findInternshipById(id) {
  const sql = `
    SELECT i.id, i.student_id, u.full_name AS student_name,
           i.company_id, c.name AS company_name,
           i.role_id, r.title AS role_title,
           TO_CHAR(i.start_date, 'YYYY-MM-DD') AS start_date,
           TO_CHAR(i.end_date, 'YYYY-MM-DD') AS end_date,
           i.work_mode, i.status,
           i.overall_rating, i.summary, i.created_at
    FROM internships i
    JOIN users u ON u.id = i.student_id
    JOIN companies c ON c.id = i.company_id
    LEFT JOIN career_roles r ON r.id = i.role_id
    WHERE i.id = $1
  `;

  const result = await query(sql, [id]);
  return result.rows[0] || null;
}

export async function isStudentUser(userId) {
  const result = await query(`SELECT role FROM users WHERE id = $1`, [userId]);
  if (!result.rows[0]) return { exists: false, isStudent: false };
  return { exists: true, isStudent: result.rows[0].role === 'student' };
}

export async function createInternship({
  student_id,
  company_id,
  role_id = null,
  start_date,
  end_date = null,
  work_mode,
  status = 'planned',
  overall_rating = null,
  summary = null,
}) {
  const sql = `
    INSERT INTO internships (
      student_id, company_id, role_id, start_date, end_date,
      work_mode, status, overall_rating, summary
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING id
  `;

  const result = await query(sql, [
    student_id,
    company_id,
    role_id,
    start_date,
    end_date,
    work_mode,
    status,
    overall_rating,
    summary,
  ]);
  return findInternshipById(result.rows[0].id);
}

export async function updateInternship(id, data, ownerStudentId = null) {
  const setClauses = [];
  const params = [];

  for (const col of UPDATABLE_COLUMNS) {
    if (Object.prototype.hasOwnProperty.call(data, col) && data[col] !== undefined) {
      params.push(data[col]);
      setClauses.push(`${col} = $${params.length}`);
    }
  }

  if (setClauses.length === 0) {
    return null;
  }

  params.push(id);
  let whereClause = `WHERE id = $${params.length}`;
  if (ownerStudentId !== null) {
    params.push(ownerStudentId);
    whereClause += ` AND student_id = $${params.length}`;
  }
  const sql = `
    UPDATE internships
    SET ${setClauses.join(', ')}
    ${whereClause}
    RETURNING id
  `;

  const result = await query(sql, params);
  if (!result.rows[0]) return null;
  return findInternshipById(result.rows[0].id);
}

export async function deleteInternship(id, ownerStudentId = null) {
  const params = [id];
  let whereClause = 'WHERE id = $1';
  if (ownerStudentId !== null) {
    params.push(ownerStudentId);
    whereClause += ' AND student_id = $2';
  }
  const sql = `
    DELETE FROM internships
    ${whereClause}
    RETURNING id, student_id, company_id, role_id,
              TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
              TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
              work_mode, status, overall_rating, summary, created_at
  `;

  const result = await query(sql, params);
  return result.rows[0] || null;
}
