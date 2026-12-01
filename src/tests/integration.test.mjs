// Uçtan uca (E2E) işlevsel entegrasyon testleri (Issue #18 / P2-15)
//
// Kullanım (boş bir test veritabanında schema.sql + seed.sql yüklüyken):
//   cd src/backend
//   PGHOST=localhost PGPORT=5432 PGUSER=postgres PGDATABASE=yg_test node ../tests/integration.test.mjs
//
// Tüm modüller (sağlık kontrolü, CRUD, çoklu filtreleme, skill-gap analizi ve özet raporlar)
// gerçek PostgreSQL + Express API üzerinden uçtan uca test edilir. Oluşturulan test kayıtları
// test sonunda temizlenir.

import http from 'node:http';
import assert from 'node:assert/strict';

process.env.PGDATABASE ??= 'yg_test';

const { default: app } = await import('../backend/app.js');
const { pool } = await import('../backend/db/pool.js');

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

async function req(method, path, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

const results = [];
async function scenario(id, title, fn) {
  const t0 = Date.now();
  try {
    const note = await fn();
    results.push({ id, title, pass: true, ms: Date.now() - t0, note: note || 'OK' });
    console.log(`✔ ${id} | ${title} (${Date.now() - t0} ms) — ${note || 'OK'}`);
  } catch (err) {
    results.push({ id, title, pass: false, ms: Date.now() - t0, note: err.message });
    console.error(`✘ ${id} | ${title} — ${err.message}`);
  }
}

try {
  // E2E-01: Sağlık kontrolü ve seed seçim verileri
  await scenario('E2E-01', 'Sistem sağlığı ve başlangıç seçim verileri (/api/health, /api/reports/options)', async () => {
    const h = await req('GET', '/api/health');
    assert.equal(h.status, 200);
    assert.equal(h.json.status, 'ok');
    assert.equal(h.json.database, 'connected');

    const opt = await req('GET', '/api/reports/options');
    assert.equal(opt.status, 200);
    const { students, sectors, roles } = opt.json.data;
    assert.ok(students.length >= 6, 'En az 6 öğrenci bekleniyor');
    assert.ok(sectors.length >= 4, 'En az 4 sektör bekleniyor');
    assert.ok(roles.length >= 8, 'En az 8 pozisyon bekleniyor');
    return `${students.length} öğrenci, ${sectors.length} sektör, ${roles.length} pozisyon`;
  });

  // E2E-02: Firma & Pozisyon CRUD + çoklu filtreleme
  await scenario('E2E-02', 'Firma ve pozisyon uçtan uca CRUD + filtreleme döngüsü', async () => {
    const createdCompany = await req('POST', '/api/companies', {
      name: 'E2E Entegrasyon Teknoloji A.Ş.',
      sector_id: 1,
      city: 'Trabzon',
      company_size: 'startup',
      website: 'https://e2e-test.example.com',
    });
    assert.equal(createdCompany.status, 201);
    const companyId = createdCompany.json.data.id;

    const filteredComp = await req('GET', '/api/companies?sector_id=1&city=Trabzon&company_size=startup&q=Entegrasyon');
    assert.equal(filteredComp.status, 200);
    assert.ok(filteredComp.json.data.some((c) => c.id === companyId));

    const updatedComp = await req('PUT', `/api/companies/${companyId}`, { city: 'İzmir', company_size: 'small' });
    assert.equal(updatedComp.status, 200);
    assert.equal(updatedComp.json.data.city, 'İzmir');

    const createdRole = await req('POST', '/api/roles', {
      sector_id: 1,
      title: 'E2E Test Mühendisi',
      description: 'Entegrasyon testi için geçici pozisyon',
      seniority_target: 'intern',
    });
    assert.equal(createdRole.status, 201);
    const roleId = createdRole.json.data.id;

    const filteredRoles = await req('GET', '/api/roles?sector_id=1&seniority_target=intern&q=E2E');
    assert.equal(filteredRoles.status, 200);
    assert.ok(filteredRoles.json.data.some((r) => r.id === roleId));

    const delRole = await req('DELETE', `/api/roles/${roleId}`);
    assert.equal(delRole.status, 200);
    const delComp = await req('DELETE', `/api/companies/${companyId}`);
    assert.equal(delComp.status, 200);

    const afterDel = await req('GET', `/api/companies/${companyId}`);
    assert.equal(afterDel.status, 404);
    return `company#${companyId} ve role#${roleId} oluşturuldu, filtrelendi, güncellendi, silindi`;
  });

  // E2E-03: Yetkinlik sözlüğü CRUD + filtreleme + duplicate (409) kontrolü
  await scenario('E2E-03', 'Yetkinlik sözlüğü CRUD, filtreleme ve tekillik (409) kontrolü', async () => {
    const c1 = await req('POST', '/api/skills', {
      name: 'E2E-Playwright',
      category: 'tool',
      description: 'Uçtan uca test aracı',
    });
    assert.equal(c1.status, 201);
    const skillId = c1.json.data.id;

    const dup = await req('POST', '/api/skills', { name: 'E2E-Playwright', category: 'tool' });
    assert.equal(dup.status, 409);
    assert.ok(dup.json.error, 'Türkçe hata mesajı bekleniyor');

    const list = await req('GET', '/api/skills?category=tool&q=Playwright');
    assert.equal(list.status, 200);
    assert.ok(list.json.data.some((s) => s.id === skillId));

    const upd = await req('PUT', `/api/skills/${skillId}`, { description: 'Güncellenmiş açıklama' });
    assert.equal(upd.status, 200);
    assert.equal(upd.json.data.description, 'Güncellenmiş açıklama');

    const del = await req('DELETE', `/api/skills/${skillId}`);
    assert.equal(del.status, 200);
    return `skill#${skillId} CRUD + 409 tekillik engeli doğrulandı`;
  });

  // E2E-04: Staj kaydı yaşam döngüsü + negatif validasyonlar
  await scenario('E2E-04', 'Staj kaydı oluşturma, çoklu filtreleme, güncelleme, silme ve hata denetimi', async () => {
    // Negatif: bitiş tarihi başlangıçtan önce
    const badDate = await req('POST', '/api/internships', {
      student_id: 1, company_id: 1, role_id: 1,
      start_date: '2026-08-10', end_date: '2026-07-01', work_mode: 'hybrid', status: 'planned',
    });
    assert.equal(badDate.status, 400);

    // Pozitif oluşturma
    const created = await req('POST', '/api/internships', {
      student_id: 1, company_id: 1, role_id: 1,
      start_date: '2026-07-01', end_date: '2026-08-15',
      work_mode: 'hybrid', status: 'ongoing', overall_rating: 4, summary: 'E2E test stajı',
    });
    assert.equal(created.status, 201);
    const intId = created.json.data.id;

    const filtered = await req('GET', '/api/internships?student_id=1&company_id=1&status=ongoing&work_mode=hybrid');
    assert.equal(filtered.status, 200);
    assert.ok(filtered.json.data.some((i) => i.id === intId));

    const updated = await req('PUT', `/api/internships/${intId}`, { status: 'completed', overall_rating: 5 });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.data.status, 'completed');
    assert.equal(updated.json.data.overall_rating, 5);

    const del = await req('DELETE', `/api/internships/${intId}`);
    assert.equal(del.status, 200);
    return `internship#${intId} tam akış + tarih kısıtı (400) doğrulandı`;
  });

  // E2E-05: Skill-gap analizi (pozisyon ve sektör hedefleri + hatalı istekler)
  await scenario('E2E-05', 'Yetkinlik boşluğu (skill-gap) analizi — pozisyon, sektör ve hata durumları', async () => {
    const byRole = await req('GET', '/api/reports/skill-gap?student_id=1&role_id=1');
    assert.equal(byRole.status, 200);
    const rd = byRole.json.data;
    assert.equal(rd.mode, 'role');
    assert.equal(rd.summary.matched_count + rd.summary.gap_count, rd.summary.total_required);
    assert.ok(Array.isArray(rd.matched_skills) && Array.isArray(rd.missing_skills));

    const bySector = await req('GET', '/api/reports/skill-gap?student_id=1&sector_id=1');
    assert.equal(bySector.status, 200);
    assert.equal(bySector.json.data.mode, 'sector');
    assert.ok(bySector.json.data.summary.recommendation.length > 0);

    const both = await req('GET', '/api/reports/skill-gap?student_id=1&role_id=1&sector_id=1');
    assert.equal(both.status, 400);

    const notFound = await req('GET', '/api/reports/skill-gap?student_id=9999&role_id=1');
    assert.equal(notFound.status, 404);
    return `role hazırlık %${rd.summary.readiness_score_pct}, sector hazırlık %${bySector.json.data.summary.readiness_score_pct}`;
  });

  // E2E-06: Karar destek raporları (top-skills & student-gaps)
  await scenario('E2E-06', 'Karar destek raporları (/api/reports/top-skills, /api/reports/student-gaps)', async () => {
    const topAll = await req('GET', '/api/reports/top-skills?limit=10');
    assert.equal(topAll.status, 200);
    assert.ok(topAll.json.data.items.length > 0);
    assert.ok(topAll.json.data.summary.insight.length > 0);

    const topFiltered = await req('GET', '/api/reports/top-skills?sector_id=1&category=technical&limit=5');
    assert.equal(topFiltered.status, 200);
    assert.ok(topFiltered.json.data.items.every((i) => i.category === 'technical'));

    const gaps = await req('GET', '/api/reports/student-gaps?sector_id=1');
    assert.equal(gaps.status, 200);
    assert.ok(gaps.json.data.most_common_gaps.length > 0);
    assert.ok(gaps.json.data.student_readiness.length > 0);

    const badCat = await req('GET', '/api/reports/top-skills?category=gecersiz');
    assert.equal(badCat.status, 400);
    return `top-skills: ${topAll.json.data.items.length} kayıt, student-gaps: ${gaps.json.data.student_readiness.length} öğrenci`;
  });

  // E2E-07: Çoklu tablo (JOIN) sorgu ve filtreleme uç noktaları (/api/explore/*)
  await scenario('E2E-07', 'Çoklu tablo JOIN filtreleme uç noktaları (/api/explore/*)', async () => {
    const meta = await req('GET', '/api/explore/meta');
    assert.equal(meta.status, 200);
    assert.ok(meta.json.data.sectors.length >= 4 && meta.json.data.skills.length >= 10);

    const roleSkills = await req('GET', '/api/explore/role-skills?sector_id=1&importance=must_have&min_level=3');
    assert.equal(roleSkills.status, 200);
    assert.ok(roleSkills.json.count > 0);

    const studentSkills = await req('GET', '/api/explore/student-skills?category=technical&min_level=3');
    assert.equal(studentSkills.status, 200);
    assert.ok(studentSkills.json.count > 0);

    const internshipSkills = await req('GET', '/api/explore/internship-skills?company_id=1&min_level=3');
    assert.equal(internshipSkills.status, 200);
    assert.ok(internshipSkills.json.count > 0);

    const badLevel = await req('GET', '/api/explore/role-skills?min_level=9');
    assert.equal(badLevel.status, 400);
    return `role-skills=${roleSkills.json.count}, student-skills=${studentSkills.json.count}, internship-skills=${internshipSkills.json.count}`;
  });
} finally {
  server.close();
  await pool.end();
}

const passed = results.filter((r) => r.pass).length;
console.log(`\nÖzet: ${passed}/${results.length} uçtan uca senaryo geçti.`);
if (passed !== results.length) process.exit(1);
