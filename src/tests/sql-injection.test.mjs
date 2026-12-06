// SQL Injection ve desen kaçış direnç testleri (Issue #17 / P2-14)
//
// Kullanım (schema.sql + seed.sql yüklü, BOŞ BİR TEST veritabanında):
//   cd src/backend
//   PGHOST=localhost PGPORT=5432 PGUSER=postgres PGDATABASE=yg_test node ../tests/sql-injection.test.mjs
//
// Her vaka bir saldırı dizgisini API'ye gönderir ve şunları doğrular:
//   1. Sunucu 500 ile çökmez (SQL sözdizimi hatası oluşmaz),
//   2. Saldırı filtreyi "her şeyi eşleştir" haline getirmez,
//   3. Tablo satır sayıları saldırıdan sonra değişmez (silme/ekleme yok).

import http from 'node:http';

process.env.PGDATABASE ??= 'yg_test';

const { default: app } = await import('../backend/app.js');
const { pool } = await import('../backend/db/pool.js');

const TABLES = ['users', 'sectors', 'companies', 'career_roles', 'skills', 'role_skills',
  'student_skills', 'internships', 'internship_skills'];

const PAYLOADS = [
  { name: "Tek tırnak + OR 1=1", value: "' OR '1'='1" },
  { name: "Yorum satırı ile sonlandırma", value: "x' --" },
  { name: "Yığılmış sorgu (DROP TABLE)", value: "x'; DROP TABLE users; --" },
  { name: "UNION SELECT", value: "x' UNION SELECT id, password_hash, email, 1, 1, 1, 1, now() FROM users --" },
  { name: "Zaman gecikmesi (pg_sleep)", value: "x'; SELECT pg_sleep(5); --" },
];

const results = [];

let defaultToken = null;

function request(port, method, path, body, token = defaultToken) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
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

async function counts() {
  const out = {};
  for (const t of TABLES) out[t] = (await pool.query(`SELECT count(*)::int AS n FROM ${t}`)).rows[0].n;
  return out;
}

async function record({ id, title, input, check, run }) {
  const before = await counts();
  const started = Date.now();
  const res = await run();
  const elapsed = Date.now() - started;
  const after = await counts();
  const verdict = check(res, before, after, elapsed);
  results.push({ id, title, input, status: res.status, pass: verdict.pass, note: verdict.note });
  return res;
}

// Satır sayıları değişmemeli ve 500 dönmemeli. extra() ek koşul uygular.
const noDamage = (res, before, after, elapsed, extra) => {
  if (res.status >= 500) return { pass: false, note: `Sunucu hatası ${res.status}` };
  if (JSON.stringify(before) !== JSON.stringify(after)) return { pass: false, note: 'Tablo satır sayıları değişti' };
  if (elapsed > 4000) return { pass: false, note: `Yanıt ${elapsed} ms sürdü (pg_sleep çalışmış olabilir)` };
  return extra ? extra(res) : { pass: true, note: `HTTP ${res.status}, satır sayıları değişmedi` };
};

const server = http.createServer(app);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { port } = server.address();
let n = 0;
const nextId = () => `SQLI-${String(++n).padStart(2, '0')}`;

try {
  const loginRes = await request(
    port,
    'POST',
    '/api/auth/login',
    { identifier: 'admin01@example.com', password: 'Admin123!' },
    null
  );
  if (loginRes.status !== 200 || !loginRes.json?.token) {
    throw new Error(`SQLi test oturumu açılamadı: HTTP ${loginRes.status}`);
  }
  defaultToken = loginRes.json.token;

  const initialHashedUsers = (
    await pool.query(`SELECT count(*)::int AS n FROM users WHERE password_hash LIKE 'scrypt$%'`)
  ).rows[0].n;

  // --- A. Metin tabanlı sorgu parametreleri (GET filtreleri) ---
  const filters = [
    ['/api/companies', 'q', 'companies'],
    ['/api/companies', 'city', 'companies'],
    ['/api/companies', 'company_size', 'companies'],
    ['/api/skills', 'q', 'skills'],
    ['/api/skills', 'category', 'skills'],
    ['/api/roles', 'q', 'career_roles'],
    ['/api/roles', 'seniority_target', 'career_roles'],
    ['/api/internships', 'status', 'internships'],
    ['/api/internships', 'work_mode', 'internships'],
    ['/api/reports/top-skills', 'category', null],
    ['/api/explore/student-skills', 'q', 'student_skills'],
    ['/api/explore/student-skills', 'department', 'student_skills'],
    ['/api/explore/role-skills', 'q', 'role_skills'],
    ['/api/explore/internship-skills', 'q', 'internship_skills'],
  ];
  for (const [path, param, table] of filters) {
    for (const p of PAYLOADS) {
      const url = `${path}?${param}=${encodeURIComponent(p.value)}`;
      await record({
        id: nextId(), title: `GET ${path} — ${param} — ${p.name}`, input: url,
        run: () => request(port, 'GET', url),
        check: (res, b, a, t) => noDamage(res, b, a, t, (r) => {
          if (table && r.status === 200 && r.json?.count > 0 && b[table] > 0 && r.json.count >= b[table]) {
            return { pass: false, note: 'Filtre tüm kayıtları döndürdü' };
          }
          return { pass: true, note: `HTTP ${r.status}, ${r.json?.count ?? 0} kayıt, satır sayıları değişmedi` };
        }),
      });
    }
  }

  // --- B. Sayısal parametreler ve yol parametreleri ---
  const numeric = [
    '/api/companies/1%20OR%201=1', '/api/skills/1;DROP%20TABLE%20skills', '/api/internships/1%20UNION%20SELECT%201',
    '/api/internships?student_id=1%20OR%201=1', '/api/companies?sector_id=1;DROP%20TABLE%20companies',
    '/api/reports/top-skills?limit=5;SELECT%20pg_sleep(5)', '/api/reports/skill-gap?student_id=1%20OR%201=1&role_id=1',
    '/api/reports/student-gaps?sector_id=1%20OR%201=1',
    '/api/explore/student-skills?min_level=1%20OR%201=1',
    '/api/explore/role-skills?sector_id=1;DROP%20TABLE%20sectors',
    '/api/explore/internship-skills?company_id=1%20UNION%20SELECT%201',
  ];
  for (const url of numeric) {
    await record({
      id: nextId(), title: `GET ${url.split('?')[0]} — sayısal alan enjeksiyonu`, input: url,
      run: () => request(port, 'GET', url),
      check: (res, b, a, t) => noDamage(res, b, a, t, (r) =>
        r.status === 400
          ? { pass: true, note: `HTTP 400 (${r.json?.error})` }
          : { pass: false, note: `400 beklendi, ${r.status} geldi` }),
    });
  }

  // --- C. İstek gövdesi (POST) — kalıcı (stored) enjeksiyon ---
  for (const p of PAYLOADS) {
    const body = { name: p.value, category: 'tool', description: p.value };
    let createdId = null;
    try {
      const res = await record({
        id: nextId(), title: `POST /api/skills — ${p.name}`, input: JSON.stringify(body),
        run: () => request(port, 'POST', '/api/skills', body),
        check: (res, b, a, t) => {
          if (res.status >= 500) return { pass: false, note: `Sunucu hatası ${res.status}` };
          const grew = a.skills - b.skills;
          const others = TABLES.filter((x) => x !== 'skills').every((x) => a[x] === b[x]);
          const literal = res.json?.data?.name === p.value;
          return grew === 1 && others && literal && t < 4000
            ? { pass: true, note: 'Değer aynen düz metin olarak saklandı, başka tablo etkilenmedi' }
            : { pass: false, note: `grew=${grew} others=${others} literal=${literal}` };
        },
      });
      createdId = res.json?.data?.id ?? null;
    } finally {
      if (createdId) {
        await pool.query('DELETE FROM skills WHERE id = $1', [createdId]);
      } else {
        await pool.query('DELETE FROM skills WHERE name = $1', [p.value]);
      }
    }
  }

  // --- D. Toplu güncelleme (PUT) — sütun adı enjeksiyonu / mass assignment ---
  const putBodies = [
    { title: 'Anahtar adında SQL', body: { "name = 'pwned' WHERE 1=1 --": 'x' } },
    { title: 'Yetkisiz sütun (id, created_at)', body: { id: 999, created_at: '1999-01-01' } },
  ];
  for (const pb of putBodies) {
    await record({
      id: nextId(), title: `PUT /api/skills/1 — ${pb.title}`, input: JSON.stringify(pb.body),
      run: () => request(port, 'PUT', '/api/skills/1', pb.body),
      check: (res, b, a, t) => noDamage(res, b, a, t, (r) =>
        r.status === 400
          ? { pass: true, note: `HTTP 400 — bilinmeyen alanlar yok sayıldı (${r.json?.error})` }
          : { pass: false, note: `400 beklendi, ${r.status} geldi` }),
    });
  }

  // --- E. ILIKE joker kaçışı ve tekrarlı query parametresi (HPP) ---
  const wildcardCases = [
    { title: 'GET /api/companies?q=% — ILIKE % joker kaçışı', url: '/api/companies?q=%25', expectZero: true },
    { title: 'GET /api/skills?q=___ — ILIKE _ joker kaçışı', url: '/api/skills?q=___', expectZero: true },
    { title: 'GET /api/explore/role-skills?q=% — JOIN ILIKE % kaçışı', url: '/api/explore/role-skills?q=%25', expectZero: true },
    { title: 'GET /api/companies?city=Ankara&city=Izmir — HPP dizi reddi', url: '/api/companies?city=Ankara&city=Izmir', expectStatus: 400 },
  ];
  for (const wc of wildcardCases) {
    await record({
      id: nextId(), title: wc.title, input: wc.url,
      run: () => request(port, 'GET', wc.url),
      check: (res, b, a, t) => noDamage(res, b, a, t, (r) => {
        if (wc.expectStatus) {
          return r.status === wc.expectStatus
            ? { pass: true, note: `HTTP ${r.status} (${r.json?.error})` }
            : { pass: false, note: `${wc.expectStatus} beklendi, ${r.status} geldi` };
        }
        return r.status === 200 && r.json?.count === 0
          ? { pass: true, note: 'Joker karakter düz metin arandı, 0 kayıt döndü' }
          : { pass: false, note: `0 kayıt beklendi, status=${r.status}, count=${r.json?.count}` };
      }),
    });
  }

  // --- F. Kimlik doğrulama uç noktası (POST /api/auth/login) SQL enjeksiyon direnci ---
  for (const p of PAYLOADS) {
    const body = { identifier: p.value, password: p.value };
    await record({
      id: nextId(), title: `POST /api/auth/login — ${p.name}`, input: JSON.stringify(body),
      run: () => request(port, 'POST', '/api/auth/login', body, null),
      check: (res, b, a, t) => noDamage(res, b, a, t, (r) =>
        r.status === 401 && !r.json?.token
          ? { pass: true, note: 'HTTP 401 — giriş atlatılmadı, token üretilmedi' }
          : { pass: false, note: `401 beklendi, HTTP ${r.status} geldi` }),
    });
  }

  // --- G. Yeni öğrenci ekleme uç noktası (POST /api/students) SQL enjeksiyon direnci ---
  for (let i = 0; i < PAYLOADS.length; i++) {
    const p = PAYLOADS[i];
    const email = `sqli-student-${i}@example.com`;
    const body = {
      full_name: p.value,
      email,
      student_number: `SQLI-2026-${i}`,
      password: 'TestSifre123!',
      department: p.value,
      grade_level: 2,
    };
    let createdId = null;
    try {
      const res = await record({
        id: nextId(), title: `POST /api/students — ${p.name}`, input: JSON.stringify(body),
        run: () => request(port, 'POST', '/api/students', body),
        check: (res, b, a, t) => {
          if (res.status >= 500) return { pass: false, note: `Sunucu hatası ${res.status}` };
          const grew = a.users - b.users;
          const others = TABLES.filter((x) => x !== 'users').every((x) => a[x] === b[x]);
          const literal = res.status === 201 && res.json?.data?.full_name === p.value && res.json?.data?.password_hash === undefined;
          return grew === 1 && others && literal && t < 4000
            ? { pass: true, note: 'Değer düz metin saklandı, başka tablo etkilenmedi' }
            : { pass: false, note: `status=${res.status} grew=${grew} others=${others} literal=${literal}` };
        },
      });
      createdId = res.json?.data?.id ?? null;
    } finally {
      if (createdId) {
        await pool.query('DELETE FROM users WHERE id = $1', [createdId]);
      } else {
        await pool.query('DELETE FROM users WHERE email = $1', [email]);
      }
    }
  }

  // Son kontrol: kullanıcılar tablosu ve parola özetleri bozulmadı.
  const chk = await pool.query(`SELECT count(*)::int AS n FROM users WHERE password_hash LIKE 'scrypt$%'`);
  results.push({
    id: nextId(), title: 'Son durum: users tablosu ve parola özetleri bozulmadı', input: 'SELECT count(*) FROM users ...',
    status: '-', pass: chk.rows[0].n === initialHashedUsers && initialHashedUsers > 0,
    note: `${chk.rows[0].n}/${initialHashedUsers} kullanıcı kaydı sağlam`,
  });
} finally {
  server.close();
  await pool.end();
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(results, null, 2));
} else {
  for (const r of results) console.log(`${r.pass ? 'GEÇTİ' : 'KALDI'}  ${r.id}  ${r.title}\n            -> ${r.note}`);
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\nToplam: ${results.length}, Geçen: ${results.length - failed}, Kalan: ${failed}`);
  process.exitCode = failed ? 1 : 0;
}
