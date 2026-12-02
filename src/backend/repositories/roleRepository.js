import { query } from '../db/pool.js';
import { escapeLikePattern } from '../middleware/errorHandler.js';

const UPDATABLE_COLUMNS = ['sector_id', 'title', 'description', 'seniority_target'];

export async function findAllRoles(filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.sector_id !== undefined) {
    params.push(filters.sector_id);
    conditions.push(`r.sector_id = $${params.length}`);
  }
  if (filters.seniority_target) {
    params.push(filters.seniority_target);
    conditions.push(`r.seniority_target = $${params.length}`);
  }
  if (filters.q) {
    params.push(`%${escapeLikePattern(filters.q)}%`);
    conditions.push(`r.title ILIKE $${params.length} ESCAPE '\\'`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT r.id, r.sector_id, s.name AS sector_name,
           r.title, r.description, r.seniority_target, r.created_at
    FROM career_roles r
    JOIN sectors s ON s.id = r.sector_id
    ${whereClause}
    ORDER BY r.id ASC
  `;

  const result = await query(sql, params);
  return result.rows;
}

export async function findRoleById(id) {
  const sql = `
    SELECT r.id, r.sector_id, s.name AS sector_name,
           r.title, r.description, r.seniority_target, r.created_at
    FROM career_roles r
    JOIN sectors s ON s.id = r.sector_id
    WHERE r.id = $1
  `;

  const result = await query(sql, [id]);
  return result.rows[0] || null;
}

export async function createRole({
  sector_id,
  title,
  description = null,
  seniority_target = 'intern',
}) {
  const sql = `
    INSERT INTO career_roles (sector_id, title, description, seniority_target)
    VALUES ($1, $2, $3, $4)
    RETURNING id
  `;

  const result = await query(sql, [sector_id, title, description, seniority_target]);
  return findRoleById(result.rows[0].id);
}

export async function updateRole(id, data) {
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
  const sql = `
    UPDATE career_roles
    SET ${setClauses.join(', ')}
    WHERE id = $${params.length}
    RETURNING id
  `;

  const result = await query(sql, params);
  if (!result.rows[0]) return null;
  return findRoleById(result.rows[0].id);
}

export async function deleteRole(id) {
  const sql = `
    DELETE FROM career_roles
    WHERE id = $1
    RETURNING id, sector_id, title, description, seniority_target, created_at
  `;

  const result = await query(sql, [id]);
  return result.rows[0] || null;
}
