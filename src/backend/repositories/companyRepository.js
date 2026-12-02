import { query } from '../db/pool.js';
import { escapeLikePattern } from '../middleware/errorHandler.js';

const UPDATABLE_COLUMNS = ['name', 'sector_id', 'city', 'company_size', 'website'];

export async function findAllCompanies(filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.sector_id !== undefined) {
    params.push(filters.sector_id);
    conditions.push(`c.sector_id = $${params.length}`);
  }
  if (filters.city) {
    params.push(`%${escapeLikePattern(filters.city)}%`);
    conditions.push(`c.city ILIKE $${params.length} ESCAPE '\\'`);
  }
  if (filters.company_size) {
    params.push(filters.company_size);
    conditions.push(`c.company_size = $${params.length}`);
  }
  if (filters.q) {
    params.push(`%${escapeLikePattern(filters.q)}%`);
    conditions.push(`c.name ILIKE $${params.length} ESCAPE '\\'`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT c.id, c.name, c.sector_id, s.name AS sector_name,
           c.city, c.company_size, c.website, c.created_at
    FROM companies c
    JOIN sectors s ON s.id = c.sector_id
    ${whereClause}
    ORDER BY c.id ASC
  `;

  const result = await query(sql, params);
  return result.rows;
}

export async function findCompanyById(id) {
  const sql = `
    SELECT c.id, c.name, c.sector_id, s.name AS sector_name,
           c.city, c.company_size, c.website, c.created_at
    FROM companies c
    JOIN sectors s ON s.id = c.sector_id
    WHERE c.id = $1
  `;

  const result = await query(sql, [id]);
  return result.rows[0] || null;
}

export async function createCompany({ name, sector_id, city, company_size, website = null }) {
  const sql = `
    INSERT INTO companies (name, sector_id, city, company_size, website)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id
  `;

  const result = await query(sql, [name, sector_id, city, company_size, website]);
  return findCompanyById(result.rows[0].id);
}

export async function updateCompany(id, data) {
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
    UPDATE companies
    SET ${setClauses.join(', ')}
    WHERE id = $${params.length}
    RETURNING id
  `;

  const result = await query(sql, params);
  if (!result.rows[0]) return null;
  return findCompanyById(result.rows[0].id);
}

export async function deleteCompany(id) {
  const sql = `
    DELETE FROM companies
    WHERE id = $1
    RETURNING id, name, sector_id, city, company_size, website, created_at
  `;

  const result = await query(sql, [id]);
  return result.rows[0] || null;
}
