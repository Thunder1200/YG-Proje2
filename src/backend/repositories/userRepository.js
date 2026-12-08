import { pool, query } from '../db/pool.js';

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
       OR (username IS NOT NULL AND LOWER(btrim(username)) = LOWER($1))
       OR (student_number IS NOT NULL AND LOWER(btrim(student_number)) = LOWER($1))
    LIMIT 1
  `;

  const result = await query(sql, [identifier]);
  return result.rows[0] || null;
}

/**
 * Giriş ekranı e-posta, kullanıcı adı ve öğrenci numarasını tek bir "identifier" alanında
 * aradığı için, yeni kaydın bu değerlerinden biri başka bir kullanıcının HERHANGİ bir
 * tanımlayıcısıyla (büyük/küçük harf duyarsız) çakışmamalıdır. Sütun bazlı UNIQUE
 * kısıtları bu çapraz çakışmayı yakalamaz.
 * @param {{ email: string, student_number: string, username: string|null }} identifiers
 * @returns {Promise<string[]>} çakışan alan adları ('email', 'student_number', 'username')
 */
export async function findIdentifierConflicts({ email, student_number, username }) {
  const sql = `
    SELECT v.field
    FROM (VALUES ('email', $1::text), ('student_number', $2::text), ('username', $3::text)) AS v(field, val)
    WHERE v.val IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM users u
        WHERE LOWER(btrim(u.email)) = LOWER(v.val)
           OR (u.username IS NOT NULL AND LOWER(btrim(u.username)) = LOWER(v.val))
           OR (u.student_number IS NOT NULL AND LOWER(btrim(u.student_number)) = LOWER(v.val))
      )
  `;

  const result = await query(sql, [email, student_number, username]);
  return result.rows.map((row) => row.field);
}

/**
 * Yeni öğrenci kaydı oluşturur. Rol her zaman 'student' olarak yazılır.
 * Dönen kayıt parola özetini içermez.
 */
export async function createStudentAtomic({
  full_name,
  email,
  student_number,
  username = null,
  password_hash,
  department = null,
  grade_level = null,
}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Çapraz sütun çakışmalarını (TOCTOU) önlemek için tüm tanımlayıcıları sabit sırada kilitle
    const lockKeys = [email, student_number, username]
      .filter((v) => typeof v === 'string' && v.trim() !== '')
      .map((v) => v.trim().toLowerCase())
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .sort();

    for (const key of lockKeys) {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [key]);
    }

    const conflictSql = `
      SELECT v.field
      FROM (VALUES ('email', $1::text), ('student_number', $2::text), ('username', $3::text)) AS v(field, val)
      WHERE v.val IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM users u
          WHERE LOWER(btrim(u.email)) = LOWER(v.val)
             OR (u.username IS NOT NULL AND LOWER(btrim(u.username)) = LOWER(v.val))
             OR (u.student_number IS NOT NULL AND LOWER(btrim(u.student_number)) = LOWER(v.val))
        )
    `;
    const conflictRes = await client.query(conflictSql, [email, student_number, username]);
    if (conflictRes.rows.length > 0) {
      await client.query('ROLLBACK');
      return { conflicts: conflictRes.rows.map((r) => r.field), student: null };
    }

    const insertSql = `
      INSERT INTO users (full_name, email, student_number, username, password_hash, role, department, grade_level)
      VALUES ($1, $2, $3, $4, $5, 'student', $6, $7)
      RETURNING id, full_name, username, student_number, email, role, department, grade_level, created_at
    `;
    const insertRes = await client.query(insertSql, [
      full_name,
      email,
      student_number,
      username,
      password_hash,
      department,
      grade_level,
    ]);
    await client.query('COMMIT');
    return { conflicts: [], student: insertRes.rows[0] };
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {}
    throw err;
  } finally {
    client.release();
  }
}

export async function createStudent({
  full_name,
  email,
  student_number,
  username = null,
  password_hash,
  department = null,
  grade_level = null,
}) {
  const sql = `
    INSERT INTO users (full_name, email, student_number, username, password_hash, role, department, grade_level)
    VALUES ($1, $2, $3, $4, $5, 'student', $6, $7)
    RETURNING id, full_name, username, student_number, email, role, department, grade_level, created_at
  `;

  const result = await query(sql, [
    full_name,
    email,
    student_number,
    username,
    password_hash,
    department,
    grade_level,
  ]);
  return result.rows[0];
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
