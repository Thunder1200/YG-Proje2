import { query } from '../db/pool.js';

/**
 * E-posta, kullanıcı adı (username) veya öğrenci numarası (student_number) ile kullanıcıyı bulur.
 * Dönen kayıt yalnızca giriş doğrulaması içindir; password_hash dışarıya döndürülmemelidir.
 */
export async function findUserForLogin(identifier) {
  const sql = `
    SELECT id,
           full_name,
           username,
           student_number,
           email,
           password_hash,
           role,
           department,
           grade_level,
           created_at
    FROM users
    WHERE LOWER(btrim(email)) = LOWER($1)
       OR LOWER(btrim(COALESCE(username, ''))) = LOWER($1)
       OR LOWER(btrim(COALESCE(student_number, ''))) = LOWER($1)
    LIMIT 1
  `;

  const result = await query(sql, [identifier]);
  return result.rows[0] || null;
}

/**
 * Token doğrulaması sonrasında güvenli (parola özetsiz) kullanıcı profilini getirir.
 */
export async function findSafeUserById(id) {
  const sql = `
    SELECT id,
           full_name,
           username,
           student_number,
           email,
           role,
           department,
           grade_level,
           created_at
    FROM users
    WHERE id = $1
  `;

  const result = await query(sql, [id]);
  return result.rows[0] || null;
}
