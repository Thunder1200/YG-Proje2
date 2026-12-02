import { query } from '../db/pool.js';
import { escapeLikePattern } from '../middleware/errorHandler.js';

const UPDATABLE_COLUMNS = ['name', 'category', 'description'];

export async function findAllSkills(filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.category) {
    params.push(filters.category);
    conditions.push(`category = $${params.length}`);
  }
  if (filters.q) {
    params.push(`%${escapeLikePattern(filters.q)}%`);
    conditions.push(`name ILIKE $${params.length} ESCAPE '\\'`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT id, name, category, description, created_at
    FROM skills
    ${whereClause}
    ORDER BY id ASC
  `;

  const result = await query(sql, params);
  return result.rows;
}

export async function findSkillById(id) {
  const sql = `
    SELECT id, name, category, description, created_at
    FROM skills
    WHERE id = $1
  `;

  const result = await query(sql, [id]);
  return result.rows[0] || null;
}

export async function createSkill({ name, category, description = null }) {
  const sql = `
    INSERT INTO skills (name, category, description)
    VALUES ($1, $2, $3)
    RETURNING id, name, category, description, created_at
  `;

  const result = await query(sql, [name, category, description]);
  return result.rows[0];
}

export async function updateSkill(id, data) {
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
    UPDATE skills
    SET ${setClauses.join(', ')}
    WHERE id = $${params.length}
    RETURNING id, name, category, description, created_at
  `;

  const result = await query(sql, params);
  return result.rows[0] || null;
}

export async function deleteSkill(id) {
  const sql = `
    DELETE FROM skills
    WHERE id = $1
    RETURNING id, name, category, description, created_at
  `;

  const result = await query(sql, [id]);
  return result.rows[0] || null;
}
