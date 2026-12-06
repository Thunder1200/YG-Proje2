// Veri doğrulama ve referans bütünlüğü testleri (Issue #16 / P2-13)
//
// Kullanım (boş bir test veritabanında schema.sql + seed.sql yüklüyken):
//   cd src/backend
//   PGHOST=localhost PGPORT=5432 PGUSER=postgres PGDATABASE=yg_test node ../tests/integrity.test.mjs
//
// Katman 1: Doğrudan SQL ile veritabanı kısıtları (her vaka ROLLBACK ile geri alınır).
// Katman 2: Express API'sine HTTP istekleri (başarılı oluşturmalar test sonunda silinir).
// Çıktı: konsola özet tablo + --json bayrağıyla ham sonuç JSON'u.

import http from 'node:http';

process.env.PGDATABASE ??= 'yg_test';

const { default: app } = await import('../backend/app.js');
const { pool } = await import('../backend/db/pool.js');
const { signToken } = await import('../backend/utils/auth.js');

const results = [];

// ---------------------------------------------------------------------------
// Katman 1 — Veritabanı vakaları
// expect: 'OK' (pozitif) veya beklenen SQLSTATE kodu (negatif)
// ---------------------------------------------------------------------------
const dbCases = [
  // --- Foreign Key ---
  { id: 'DB-FK-01', type: 'FK', title: 'Geçerli sector_id ile firma ekleme (pozitif)', expect: 'OK',
    sql: `INSERT INTO companies (name, sector_id, city, company_size) VALUES ('Test Firma', 1, 'Ankara', 'small')` },
  { id: 'DB-FK-02', type: 'FK', title: 'Olmayan sector_id ile firma ekleme', expect: '23503',
    sql: `INSERT INTO companies (name, sector_id, city, company_size) VALUES ('Test Firma', 999, 'Ankara', 'small')` },
  { id: 'DB-FK-03', type: 'FK', title: 'Olmayan student_id ile staj kaydı', expect: '23503',
    sql: `INSERT INTO internships (student_id, company_id, start_date, work_mode) VALUES (999, 1, '2025-07-01', 'remote')` },
  { id: 'DB-FK-04', type: 'FK', title: 'Olmayan company_id ile staj kaydı', expect: '23503',
    sql: `INSERT INTO internships (student_id, company_id, start_date, work_mode) VALUES (1, 999, '2025-07-01', 'remote')` },
  { id: 'DB-FK-05', type: 'FK', title: 'Olmayan role_id ile staj kaydı', expect: '23503',
    sql: `INSERT INTO internships (student_id, company_id, role_id, start_date, work_mode) VALUES (1, 1, 999, '2025-07-01', 'remote')` },
  { id: 'DB-FK-06', type: 'FK', title: 'Olmayan sector_id ile rol ekleme', expect: '23503',
    sql: `INSERT INTO career_roles (sector_id, title) VALUES (999, 'Hayalet Rol')` },
  { id: 'DB-FK-07', type: 'FK', title: 'role_skills: olmayan role_id', expect: '23503',
    sql: `INSERT INTO role_skills (role_id, skill_id, required_level) VALUES (999, 1, 3)` },
  { id: 'DB-FK-08', type: 'FK', title: 'role_skills: olmayan skill_id', expect: '23503',
    sql: `INSERT INTO role_skills (role_id, skill_id, required_level) VALUES (1, 999, 3)` },
  { id: 'DB-FK-09', type: 'FK', title: 'student_skills: olmayan user_id', expect: '23503',
    sql: `INSERT INTO student_skills (user_id, skill_id, proficiency_level) VALUES (999, 1, 3)` },
  { id: 'DB-FK-10', type: 'FK', title: 'internship_skills: olmayan internship_id', expect: '23503',
    sql: `INSERT INTO internship_skills (internship_id, skill_id, usage_level) VALUES (999, 1, 3)` },
  { id: 'DB-FK-11', type: 'FK', title: 'ON DELETE RESTRICT: firması olan sektörü silme', expect: ['23503', '23001'],
    sql: `DELETE FROM sectors WHERE id = 1` },
  { id: 'DB-FK-12', type: 'FK', title: 'ON DELETE RESTRICT: stajı olan firmayı silme', expect: ['23503', '23001'],
    sql: `DELETE FROM companies WHERE id IN (SELECT company_id FROM internships LIMIT 1)` },
  { id: 'DB-FK-13', type: 'FK', title: 'ON DELETE CASCADE: kullanıcı silinince student_skills kayıtları da silinir (pozitif)', expect: 'OK',
    sql: `DELETE FROM users WHERE id IN (SELECT user_id FROM student_skills LIMIT 1)`,
    verify: `SELECT count(*)::int AS kalan FROM student_skills ss WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.id = ss.user_id)`,
    verifyExpect: 0 },
  { id: 'DB-FK-14', type: 'FK', title: 'ON DELETE SET NULL: rol silinince staj kaydındaki role_id NULL olur (pozitif)', expect: 'OK',
    sql: `DELETE FROM career_roles WHERE id IN (SELECT role_id FROM internships WHERE role_id IS NOT NULL LIMIT 1)`,
    verify: `SELECT count(*)::int AS yetim FROM internships i WHERE i.role_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM career_roles r WHERE r.id = i.role_id)`,
    verifyExpect: 0 },
  { id: 'DB-FK-15', type: 'FK', title: 'ON DELETE RESTRICT: role_skills kaydında kullanılan yetkinliği silme', expect: ['23503', '23001'],
    sql: `INSERT INTO skills (name, category) VALUES ('FK Test Yetkinlik', 'tool');
          INSERT INTO role_skills (role_id, skill_id, required_level) SELECT x.id, s.id, 3 FROM career_roles x, skills s WHERE s.name = 'FK Test Yetkinlik' LIMIT 1;
          DELETE FROM skills WHERE name = 'FK Test Yetkinlik'` },
  { id: 'DB-FK-16', type: 'FK', title: 'ON DELETE RESTRICT: student_skills kaydında kullanılan yetkinliği silme', expect: ['23503', '23001'],
    sql: `INSERT INTO skills (name, category) VALUES ('FK Test Yetkinlik', 'tool');
          INSERT INTO student_skills (user_id, skill_id, proficiency_level) SELECT x.id, s.id, 3 FROM users x, skills s WHERE x.role = 'student' AND s.name = 'FK Test Yetkinlik' LIMIT 1;
          DELETE FROM skills WHERE name = 'FK Test Yetkinlik'` },
  { id: 'DB-FK-17', type: 'FK', title: 'ON DELETE RESTRICT: internship_skills kaydında kullanılan yetkinliği silme', expect: ['23503', '23001'],
    sql: `INSERT INTO skills (name, category) VALUES ('FK Test Yetkinlik', 'tool');
          INSERT INTO internship_skills (internship_id, skill_id, usage_level) SELECT x.id, s.id, 3 FROM internships x, skills s WHERE s.name = 'FK Test Yetkinlik' LIMIT 1;
          DELETE FROM skills WHERE name = 'FK Test Yetkinlik'` },
  { id: 'DB-FK-18', type: 'FK', title: 'Hiçbir kayıtta kullanılmayan yetkinliği silme (pozitif)', expect: 'OK',
    sql: `INSERT INTO skills (name, category) VALUES ('FK Test Yetkinlik', 'tool');
          DELETE FROM skills WHERE name = 'FK Test Yetkinlik'`,
    verify: `SELECT count(*)::int AS kalan FROM skills WHERE name = 'FK Test Yetkinlik'`,
    verifyExpect: 0 },

  // --- NOT NULL ---
  { id: 'DB-NN-01', type: 'NOT NULL', title: 'Tüm zorunlu alanlar dolu kullanıcı (pozitif)', expect: 'OK',
    sql: `INSERT INTO users (full_name, email, password_hash, role) VALUES ('Test Kullanıcı', 'test@example.com', 'hash', 'student')` },
  { id: 'DB-NN-02', type: 'NOT NULL', title: 'users.full_name NULL', expect: '23502',
    sql: `INSERT INTO users (full_name, email, password_hash, role) VALUES (NULL, 'a@example.com', 'hash', 'student')` },
  { id: 'DB-NN-03', type: 'NOT NULL', title: 'users.email NULL', expect: '23502',
    sql: `INSERT INTO users (full_name, email, password_hash, role) VALUES ('Test', NULL, 'hash', 'student')` },
  { id: 'DB-NN-04', type: 'NOT NULL', title: 'users.password_hash NULL', expect: '23502',
    sql: `INSERT INTO users (full_name, email, password_hash, role) VALUES ('Test', 'b@example.com', NULL, 'student')` },
  { id: 'DB-NN-05', type: 'NOT NULL', title: 'companies.name NULL', expect: '23502',
    sql: `INSERT INTO companies (name, sector_id, city, company_size) VALUES (NULL, 1, 'Ankara', 'small')` },
  { id: 'DB-NN-06', type: 'NOT NULL', title: 'companies.city NULL', expect: '23502',
    sql: `INSERT INTO companies (name, sector_id, city, company_size) VALUES ('X Firma', 1, NULL, 'small')` },
  { id: 'DB-NN-07', type: 'NOT NULL', title: 'skills.category NULL', expect: '23502',
    sql: `INSERT INTO skills (name, category) VALUES ('Yeni Yetkinlik', NULL)` },
  { id: 'DB-NN-08', type: 'NOT NULL', title: 'internships.start_date NULL', expect: '23502',
    sql: `INSERT INTO internships (student_id, company_id, start_date, work_mode) VALUES (1, 1, NULL, 'remote')` },
  { id: 'DB-NN-09', type: 'NOT NULL', title: 'internships.student_id eksik', expect: '23502',
    sql: `INSERT INTO internships (company_id, start_date, work_mode) VALUES (1, '2025-07-01', 'remote')` },
  { id: 'DB-NN-10', type: 'NOT NULL', title: 'role_skills.required_level NULL', expect: '23502',
    sql: `INSERT INTO role_skills (role_id, skill_id, required_level) VALUES (1, 1, NULL)` },

  // --- UNIQUE / PRIMARY KEY ---
  { id: 'DB-UQ-01', type: 'UNIQUE', title: 'Benzersiz e-posta ile kullanıcı (pozitif)', expect: 'OK',
    sql: `INSERT INTO users (full_name, email, password_hash, role) VALUES ('Yeni', 'benzersiz@example.com', 'hash', 'student')` },
  { id: 'DB-UQ-02', type: 'UNIQUE', title: 'Aynı e-posta ile ikinci kullanıcı', expect: '23505',
    sql: `INSERT INTO users (full_name, email, password_hash, role) SELECT 'Kopya', email, 'hash', 'student' FROM users LIMIT 1` },
  { id: 'DB-UQ-03', type: 'UNIQUE', title: 'Aynı firma adı', expect: '23505',
    sql: `INSERT INTO companies (name, sector_id, city, company_size) SELECT name, 1, 'Ankara', 'small' FROM companies LIMIT 1` },
  { id: 'DB-UQ-04', type: 'UNIQUE', title: 'Aynı yetkinlik adı', expect: '23505',
    sql: `INSERT INTO skills (name, category) SELECT name, 'tool' FROM skills LIMIT 1` },
  { id: 'DB-UQ-05', type: 'UNIQUE', title: 'Aynı sektör adı', expect: '23505',
    sql: `INSERT INTO sectors (name) SELECT name FROM sectors LIMIT 1` },
  { id: 'DB-UQ-06', type: 'UNIQUE', title: 'Aynı sektörde aynı rol başlığı (bileşik UNIQUE)', expect: '23505',
    sql: `INSERT INTO career_roles (sector_id, title) SELECT sector_id, title FROM career_roles LIMIT 1` },
  { id: 'DB-UQ-07', type: 'UNIQUE', title: 'Farklı sektörde aynı rol başlığı (pozitif)', expect: 'OK',
    sql: `INSERT INTO career_roles (sector_id, title) SELECT s.id, r.title FROM career_roles r JOIN sectors s ON s.id <> r.sector_id LIMIT 1` },
  { id: 'DB-UQ-08', type: 'UNIQUE', title: 'role_skills: aynı (role_id, skill_id) çifti (bileşik PK)', expect: '23505',
    sql: `INSERT INTO role_skills (role_id, skill_id, required_level) SELECT role_id, skill_id, 3 FROM role_skills LIMIT 1` },
  { id: 'DB-UQ-09', type: 'UNIQUE', title: 'student_skills: aynı (user_id, skill_id) çifti (bileşik PK)', expect: '23505',
    sql: `INSERT INTO student_skills (user_id, skill_id, proficiency_level) SELECT user_id, skill_id, 3 FROM student_skills LIMIT 1` },
  { id: 'DB-UQ-10', type: 'UNIQUE', title: 'internship_skills: aynı (internship_id, skill_id) çifti (bileşik PK)', expect: '23505',
    sql: `INSERT INTO internship_skills (internship_id, skill_id, usage_level) SELECT internship_id, skill_id, 3 FROM internship_skills LIMIT 1` },
  { id: 'DB-UQ-11', type: 'UNIQUE', title: 'Büyük/küçük harf duyarsız yetkinlik tekilliği (vue.js)', expect: '23505',
    sql: `INSERT INTO skills (name, category) VALUES ('vue.js', 'technical')` },
  { id: 'DB-UQ-12', type: 'UNIQUE', title: 'Aynı username ile ikinci kullanıcı (büyük/küçük harf duyarsız)', expect: '23505',
    sql: `INSERT INTO users (full_name, username, email, password_hash, role) VALUES ('Kopya Kullanıcı Adı', 'OGRENCI01', 'benzersiz.u1@example.com', 'hash', 'student')` },
  { id: 'DB-UQ-13', type: 'UNIQUE', title: 'Aynı öğrenci numarası (student_number) ile ikinci kullanıcı', expect: '23505',
    sql: `INSERT INTO users (full_name, username, student_number, email, password_hash, role) VALUES ('Kopya No', 'benzersiz_no', '20260101', 'benzersiz.n1@example.com', 'hash', 'student')` },

  // --- CHECK & Domain Triggers ---
  { id: 'DB-CK-01', type: 'CHECK', title: 'Geçersiz kullanıcı rolü', expect: '23514',
    sql: `INSERT INTO users (full_name, email, password_hash, role) VALUES ('T', 'c@example.com', 'h', 'superuser')` },
  { id: 'DB-CK-02', type: 'CHECK', title: 'grade_level = 5 (1-4 dışı)', expect: '23514',
    sql: `INSERT INTO users (full_name, email, password_hash, role, grade_level) VALUES ('T', 'd@example.com', 'h', 'student', 5)` },
  { id: 'DB-CK-03', type: 'CHECK', title: 'grade_level = 4 sınır değeri (pozitif)', expect: 'OK',
    sql: `INSERT INTO users (full_name, email, password_hash, role, grade_level) VALUES ('T', 'e@example.com', 'h', 'student', 4)` },
  { id: 'DB-CK-04', type: 'CHECK', title: 'Geçersiz company_size', expect: '23514',
    sql: `INSERT INTO companies (name, sector_id, city, company_size) VALUES ('Y Firma', 1, 'Ankara', 'huge')` },
  { id: 'DB-CK-05', type: 'CHECK', title: 'Geçersiz skills.category', expect: '23514',
    sql: `INSERT INTO skills (name, category) VALUES ('Z Yetkinlik', 'magic')` },
  { id: 'DB-CK-06', type: 'CHECK', title: 'end_date < start_date', expect: '23514',
    sql: `INSERT INTO internships (student_id, company_id, start_date, end_date, work_mode) VALUES (1, 1, '2025-08-01', '2025-07-01', 'remote')` },
  { id: 'DB-CK-07', type: 'CHECK', title: 'overall_rating = 6', expect: '23514',
    sql: `INSERT INTO internships (student_id, company_id, start_date, work_mode, overall_rating) VALUES (1, 1, '2025-07-01', 'remote', 6)` },
  { id: 'DB-CK-08', type: 'CHECK', title: 'Geçersiz work_mode', expect: '23514',
    sql: `INSERT INTO internships (student_id, company_id, start_date, work_mode) VALUES (1, 1, '2025-07-01', 'moon')` },
  { id: 'DB-CK-09', type: 'CHECK', title: 'required_level = 0', expect: '23514',
    sql: `INSERT INTO role_skills (role_id, skill_id, required_level) VALUES (1, 1, 0)` },
  { id: 'DB-CK-10', type: 'CHECK', title: 'proficiency_level = 6', expect: '23514',
    sql: `INSERT INTO student_skills (user_id, skill_id, proficiency_level) VALUES (1, 1, 6)` },
  { id: 'DB-CK-11', type: 'CHECK', title: 'Geçerli staj kaydı (tüm kısıtlar sağlanır, pozitif)', expect: 'OK',
    sql: `INSERT INTO internships (student_id, company_id, start_date, end_date, work_mode, overall_rating) VALUES (1, 1, '2025-07-01', '2025-08-30', 'remote', 5)` },
  { id: 'DB-CK-12', type: 'CHECK', title: 'Tamamlanan stajda end_date NULL olamaz', expect: '23514',
    sql: `INSERT INTO internships (student_id, company_id, start_date, end_date, work_mode, status) VALUES (1, 1, '2025-07-01', NULL, 'remote', 'completed')` },
  { id: 'DB-CK-13', type: 'CHECK', title: 'Danışman (advisor) adına staj kaydı açılamaz', expect: '23514',
    sql: `INSERT INTO internships (student_id, company_id, start_date, work_mode) VALUES (7, 1, '2025-07-01', 'remote')` },
  { id: 'DB-CK-14', type: 'CHECK', title: 'Stajda firma ve pozisyon sektörleri uyuşmalıdır', expect: '23514',
    sql: `INSERT INTO internships (student_id, company_id, role_id, start_date, work_mode) VALUES (1, 1, 6, '2025-07-01', 'remote')` },
  { id: 'DB-CK-15', type: 'CHECK', title: 'companies.website geçersiz şema (javascript:)', expect: '23514',
    sql: `INSERT INTO companies (name, sector_id, city, company_size, website) VALUES ('XSS Firma', 1, 'Ankara', 'small', 'javascript:alert(1)')` },
  { id: 'DB-CK-16', type: 'CHECK', title: 'advisor rolündeki kullanıcıya grade_level atanamaz', expect: '23514',
    sql: `INSERT INTO users (full_name, email, password_hash, role, grade_level) VALUES ('Danışman Test', 'danisman.test@example.com', 'hash', 'advisor', 3)` },
  { id: 'DB-CK-17', type: 'CHECK', title: 'skills.name yalnızca boşluklardan oluşamaz', expect: '23514',
    sql: `INSERT INTO skills (name, category) VALUES ('   ', 'tool')` },
  { id: 'DB-CK-18', type: 'CHECK', title: 'advisor rolündeki kullanıcıya student_number atanamaz', expect: '23514',
    sql: `INSERT INTO users (full_name, username, student_number, email, password_hash, role) VALUES ('Danışman No Test', 'danisman_no_test', '20269999', 'danisman.no@example.com', 'hash', 'advisor')` },
  { id: 'DB-CK-19', type: 'CHECK', title: 'Stajı olan firmanın sector_id değeri pozisyon sektörüyle çelişecek şekilde değiştirilemez', expect: '23514',
    sql: `UPDATE companies c SET sector_id = (SELECT s.id FROM sectors s WHERE s.id <> c.sector_id LIMIT 1) WHERE c.id = (SELECT i.company_id FROM internships i WHERE i.role_id IS NOT NULL LIMIT 1)` },
  { id: 'DB-CK-20', type: 'CHECK', title: 'Stajı olan pozisyonun sector_id değeri firma sektörüyle çelişecek şekilde değiştirilemez', expect: '23514',
    sql: `UPDATE career_roles r SET sector_id = (SELECT s.id FROM sectors s WHERE s.id <> r.sector_id LIMIT 1) WHERE r.id = (SELECT i.role_id FROM internships i WHERE i.role_id IS NOT NULL LIMIT 1)` },
];

async function runDbCase(c) {
  const client = await pool.connect();
  let inTx = false;
  try {
    await client.query('BEGIN');
    inTx = true;
    let actual = 'OK';
    let message = '';
    let constraint = '';
    try {
      await client.query(c.sql);
    } catch (err) {
      actual = err.code || 'ERR';
      message = err.message;
      constraint = err.constraint || '';
    }
    let verifyNote = '';
    let verifyOk = true;
    if (c.verify && actual === 'OK') {
      const v = await client.query(c.verify);
      const val = Object.values(v.rows[0])[0];
      verifyOk = val === c.verifyExpect;
      verifyNote = `doğrulama=${val} (beklenen ${c.verifyExpect})`;
    }
    const expectedList = Array.isArray(c.expect) ? c.expect : [c.expect];
    const pass = expectedList.includes(actual) && verifyOk;
    results.push({
      layer: 'DB', id: c.id, type: c.type, title: c.title, input: c.sql,
      expected: expectedList.join('/'), actual, message: [message, verifyNote].filter(Boolean).join(' | '),
      constraint, pass,
    });
  } finally {
    if (inTx) {
      try { await client.query('ROLLBACK'); } catch { /* ignore */ }
    }
    client.release();
  }
}

// ---------------------------------------------------------------------------
// Katman 2 — API vakaları
// ---------------------------------------------------------------------------
const apiCases = [
  { id: 'API-01', type: 'FK', title: 'POST /api/companies — olmayan sector_id', method: 'POST', path: '/api/companies',
    body: { name: 'API Test Firma', sector_id: 999, city: 'Ankara', company_size: 'small' }, expectStatus: 400 },
  { id: 'API-02', type: 'FK', title: 'POST /api/internships — olmayan company_id', method: 'POST', path: '/api/internships',
    body: { student_id: 1, company_id: 999, start_date: '2025-07-01', work_mode: 'remote' }, expectStatus: 400 },
  { id: 'API-03', type: 'FK', title: 'POST /api/roles — olmayan sector_id', method: 'POST', path: '/api/roles',
    body: { sector_id: 999, title: 'Hayalet Rol' }, expectStatus: 400 },
  { id: 'API-04', type: 'FK', title: 'DELETE /api/companies/:id — stajı olan firma', method: 'DELETE', path: '/api/companies/@companyWithInternship',
    expectStatus: 409 },
  { id: 'API-21', type: 'FK', title: 'DELETE /api/skills/:id — kullanılan yetkinlik', method: 'DELETE', path: '/api/skills/@usedSkillId',
    expectStatus: 409 },
  { id: 'API-05', type: 'NOT NULL', title: 'POST /api/companies — name eksik', method: 'POST', path: '/api/companies',
    body: { sector_id: 1, city: 'Ankara', company_size: 'small' }, expectStatus: 400 },
  { id: 'API-06', type: 'NOT NULL', title: 'POST /api/skills — category eksik', method: 'POST', path: '/api/skills',
    body: { name: 'API Yetkinlik' }, expectStatus: 400 },
  { id: 'API-07', type: 'NOT NULL', title: 'POST /api/internships — start_date eksik', method: 'POST', path: '/api/internships',
    body: { student_id: 1, company_id: 1, work_mode: 'remote' }, expectStatus: 400 },
  { id: 'API-08', type: 'NOT NULL', title: 'POST /api/companies — name boş string', method: 'POST', path: '/api/companies',
    body: { name: '   ', sector_id: 1, city: 'Ankara', company_size: 'small' }, expectStatus: 400 },
  { id: 'API-18', type: 'NOT NULL', title: 'POST /api/skills — name boşluklardan oluşuyor', method: 'POST', path: '/api/skills',
    body: { name: '   ', category: 'tool' }, expectStatus: 400 },
  { id: 'API-19', type: 'NOT NULL', title: 'POST /api/roles — title boşluklardan oluşuyor', method: 'POST', path: '/api/roles',
    body: { sector_id: 1, title: '   ' }, expectStatus: 400 },
  { id: 'API-20', type: 'NOT NULL', title: 'PUT /api/companies/:id — name boşluklardan oluşuyor', method: 'PUT', path: '/api/companies/@companyWithInternship',
    body: { name: '   ' }, expectStatus: 400 },
  { id: 'API-09', type: 'UNIQUE', title: 'POST /api/skills — yinelenen ad', method: 'POST', path: '/api/skills',
    body: { name: '@existingSkillName', category: 'tool' }, expectStatus: 409 },
  { id: 'API-10', type: 'UNIQUE', title: 'POST /api/companies — yinelenen ad', method: 'POST', path: '/api/companies',
    body: { name: '@existingCompanyName', sector_id: 1, city: 'Ankara', company_size: 'small' }, expectStatus: 409 },
  { id: 'API-11', type: 'UNIQUE', title: 'POST /api/roles — aynı sektörde yinelenen başlık', method: 'POST', path: '/api/roles',
    body: { sector_id: '@existingRoleSector', title: '@existingRoleTitle' }, expectStatus: 409 },
  { id: 'API-12', type: 'CHECK', title: 'POST /api/companies — geçersiz company_size', method: 'POST', path: '/api/companies',
    body: { name: 'API Test Firma 2', sector_id: 1, city: 'Ankara', company_size: 'huge' }, expectStatus: 400 },
  { id: 'API-13', type: 'CHECK', title: 'POST /api/internships — end_date < start_date', method: 'POST', path: '/api/internships',
    body: { student_id: 1, company_id: 1, start_date: '2025-08-01', end_date: '2025-07-01', work_mode: 'remote' }, expectStatus: 400 },
  { id: 'API-14', type: 'Tip', title: 'POST /api/internships — geçersiz tarih biçimi', method: 'POST', path: '/api/internships',
    body: { student_id: 1, company_id: 1, start_date: 'dün', work_mode: 'remote' }, expectStatus: 400 },
  { id: 'API-15', type: 'Tip', title: 'POST /api/internships — student_id sayı değil', method: 'POST', path: '/api/internships',
    body: { student_id: 'abc', company_id: 1, start_date: '2025-07-01', work_mode: 'remote' }, expectStatus: 400 },
  { id: 'API-16', type: 'Tip', title: 'POST /api/companies — bozuk JSON gövdesi', method: 'POST', path: '/api/companies',
    rawBody: '{"name": ', expectStatus: 400 },
  { id: 'API-17', type: 'Pozitif', title: 'POST /api/companies — geçerli kayıt (pozitif)', method: 'POST', path: '/api/companies',
    body: { name: 'API Geçerli Firma', sector_id: 1, city: 'Ankara', company_size: 'small' }, expectStatus: 201 },
  { id: 'API-22', type: 'Tip', title: 'POST /api/internships — geçersiz takvim tarihi (2026-02-31)', method: 'POST', path: '/api/internships',
    body: { student_id: 1, company_id: 1, start_date: '2026-02-31', work_mode: 'remote' }, expectStatus: 400 },
  { id: 'API-23', type: 'Sınır', title: 'GET /api/companies/9999999999 — 32-bit INT taşması', method: 'GET', path: '/api/companies/9999999999',
    expectStatus: 400 },
  { id: 'API-24', type: 'Sınır', title: 'POST /api/skills — 120 karakter aşımı', method: 'POST', path: '/api/skills',
    body: { name: 'A'.repeat(130), category: 'tool' }, expectStatus: 400 },
  { id: 'API-25', type: 'CHECK', title: 'POST /api/companies — javascript: website şeması reddi', method: 'POST', path: '/api/companies',
    body: { name: 'API XSS Firma', sector_id: 1, city: 'Ankara', company_size: 'small', website: 'javascript:alert(1)' }, expectStatus: 400 },
  { id: 'API-26', type: 'CHECK', title: 'POST /api/internships — danışman (id=7) adına staj reddi', method: 'POST', path: '/api/internships',
    body: { student_id: 7, company_id: 1, start_date: '2026-07-01', work_mode: 'remote' }, expectStatus: 400 },
  { id: 'API-27', type: 'CHECK', title: 'POST /api/internships — completed stajda end_date eksik', method: 'POST', path: '/api/internships',
    body: { student_id: 1, company_id: 1, start_date: '2026-07-01', end_date: null, work_mode: 'remote', status: 'completed' }, expectStatus: 400 },
  { id: 'API-28', type: 'Tip', title: 'POST /api/companies — boolean sector_id tip zorlaması reddi', method: 'POST', path: '/api/companies',
    body: { name: 'Bool Firma', sector_id: true, city: 'Ankara', company_size: 'small' }, expectStatus: 400 },
  { id: 'API-29', type: 'Sınır', title: 'POST /api/skills — 100KB üstü istek gövdesi (413)', method: 'POST', path: '/api/skills',
    rawBody: JSON.stringify({ name: 'Büyük Gövde', category: 'tool', description: 'x'.repeat(120 * 1024) }), expectStatus: 413 },
  { id: 'API-30', type: 'Auth', title: 'GET /api/companies — token olmadan erişim reddi (401)', method: 'GET', path: '/api/companies',
    auth: 'none', expectStatus: 401 },
  { id: 'API-31', type: 'Auth', title: 'GET /api/companies — geçersiz JWT token reddi (401)', method: 'GET', path: '/api/companies',
    auth: 'invalid', expectStatus: 401 },
  { id: 'API-32', type: 'Auth', title: 'POST /api/auth/login — hatalı şifre ile giriş reddi (401)', method: 'POST', path: '/api/auth/login',
    auth: 'none', body: { identifier: 'ogrenci01@example.com', password: 'YanlisSifre!' }, expectStatus: 401 },
  { id: 'API-33', type: 'RBAC', title: 'POST /api/auth/login — yanlış rol sekmesiyle giriş reddi (403)', method: 'POST', path: '/api/auth/login',
    auth: 'none', body: { identifier: 'ogrenci01', password: 'Ogrenci123!', role: 'admin' }, expectStatus: 403 },
  { id: 'API-34', type: 'RBAC', title: 'POST /api/companies — öğrenci rolüyle yazma reddi (403)', method: 'POST', path: '/api/companies',
    auth: 'student', body: { name: 'Yetkisiz Firma', sector_id: 1, city: 'Ankara', company_size: 'small' }, expectStatus: 403 },
  { id: 'API-35', type: 'RBAC', title: 'GET /api/reports/top-skills — öğrenci rolüne kapalı (403)', method: 'GET', path: '/api/reports/top-skills',
    auth: 'student', expectStatus: 403 },
  { id: 'API-36', type: 'RBAC', title: 'GET /api/explore/role-skills — öğrenci rolüne kapalı (403)', method: 'GET', path: '/api/explore/role-skills',
    auth: 'student', expectStatus: 403 },
  { id: 'API-37', type: 'Auth', title: 'POST /api/auth/login — metin dışı role nesnesi reddi (400)', method: 'POST', path: '/api/auth/login',
    auth: 'none', body: { identifier: 'ogrenci01', password: 'Ogrenci123!', role: { toString: 1 } }, expectStatus: 400 },
  { id: 'API-38', type: 'Auth', title: 'GET /api/companies — alg:none sahte JWT reddi (401)', method: 'GET', path: '/api/companies',
    auth: 'alg_none', expectStatus: 401 },
  { id: 'API-39', type: 'Auth', title: 'GET /api/companies — süresi dolmuş JWT reddi (401)', method: 'GET', path: '/api/companies',
    auth: 'expired', expectStatus: 401 },
];

function request(port, method, path, body, rawBody, token = null) {
  return new Promise((resolve, reject) => {
    const payload = rawBody ?? (body ? JSON.stringify(body) : undefined);
    const headers = {};
    if (payload) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const req = http.request(
      { host: '127.0.0.1', port, method, path, headers },
      (res) => {
        let data = '';
        res.on('data', (d) => (data += d));
        res.on('end', () => {
          let json = null;
          try { json = JSON.parse(data); } catch { /* JSON değil */ }
          resolve({ status: res.statusCode, json });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function loginToken(port, identifier, password) {
  const res = await request(port, 'POST', '/api/auth/login', { identifier, password });
  if (res.status !== 200 || !res.json?.token) {
    throw new Error(`Test oturumu açılamadı (${identifier}): HTTP ${res.status} ${JSON.stringify(res.json)}`);
  }
  return res.json.token;
}

async function resolveRefs() {
  const q = async (sql) => (await pool.query(sql)).rows[0];
  const company = await q(`SELECT company_id AS id FROM internships LIMIT 1`);
  const skill = await q(`SELECT name FROM skills LIMIT 1`);
  const usedSkill = await q(`SELECT skill_id AS id FROM role_skills LIMIT 1`);
  const comp = await q(`SELECT name FROM companies LIMIT 1`);
  const role = await q(`SELECT sector_id, title FROM career_roles LIMIT 1`);
  return {
    '@companyWithInternship': company.id,
    '@existingSkillName': skill.name,
    '@usedSkillId': usedSkill.id,
    '@existingCompanyName': comp.name,
    '@existingRoleSector': role.sector_id,
    '@existingRoleTitle': role.title,
  };
}

async function runApiCases(port) {
  const refs = await resolveRefs();
  const adminToken = await loginToken(port, 'admin01@example.com', 'Admin123!');
  const studentToken = await loginToken(port, 'ogrenci01@example.com', 'Ogrenci123!');
  const algNoneToken = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: 8, role: 'admin', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.invalidsig`;
  const expiredToken = signToken({ sub: 8, role: 'admin', username: 'admin01', email: 'admin01@example.com' }, -10);
  const sub = (v) => (typeof v === 'string' && refs[v] !== undefined ? refs[v] : v);
  for (const c of apiCases) {
    const path = c.path.replace(/@\w+/, (m) => refs[m]);
    const body = c.body ? Object.fromEntries(Object.entries(c.body).map(([k, v]) => [k, sub(v)])) : undefined;
    let token = adminToken;
    if (c.auth === 'none') token = null;
    else if (c.auth === 'invalid') token = 'gecersiz.jwt.token';
    else if (c.auth === 'alg_none') token = algNoneToken;
    else if (c.auth === 'expired') token = expiredToken;
    else if (c.auth === 'student') token = studentToken;
    const res = await request(port, c.method, path, body, c.rawBody, token);
    const message = res.json?.error ?? '';
    const pass = res.status === c.expectStatus;
    results.push({
      layer: 'API', id: c.id, type: c.type, title: c.title,
      input: `${c.method} ${path} ${(c.rawBody ? `[${c.rawBody.length}B]` : body ? JSON.stringify(body) : '')}`.trim(),
      expected: String(c.expectStatus), actual: String(res.status),
      message: [message, res.json?.constraint ? `constraint=${res.json.constraint}` : ''].filter(Boolean).join(' | '),
      pass,
    });
    const table = path.split('/')[2];
    if (res.status === 201 && res.json?.data?.id && /^[a-z_]+$/.test(table)) {
      await pool.query(`DELETE FROM ${table === 'roles' ? 'career_roles' : table} WHERE id = $1`, [res.json.data.id]);
    }
  }
}

// ---------------------------------------------------------------------------
// Çalıştır
// ---------------------------------------------------------------------------
const server = http.createServer(app);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { port } = server.address();

try {
  for (const c of dbCases) await runDbCase(c);
  await runApiCases(port);
} finally {
  server.close();
  await pool.end();
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(results, null, 2));
} else {
  for (const r of results) {
    console.log(`${r.pass ? 'GEÇTİ' : 'KALDI'}  ${r.id.padEnd(9)} beklenen=${r.expected} gerçek=${r.actual}  ${r.title}`);
    if (r.message) console.log(`            -> ${r.message}`);
  }
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\nToplam: ${results.length}, Geçen: ${results.length - failed}, Kalan: ${failed}`);
  process.exitCode = failed ? 1 : 0;
}
