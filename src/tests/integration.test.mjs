// Uçtan uca (E2E) işlevsel entegrasyon testleri (Issue #18 / P2-15)
//
// Kullanım (boş bir test veritabanında schema.sql + seed.sql yüklüyken):
//   cd src/backend
//   PGHOST=localhost PGPORT=5432 PGUSER=postgres PGDATABASE=yg_test node ../tests/integration.test.mjs
//
// Tüm modüller (sağlık kontrolü, CRUD, çoklu filtreleme, skill-gap analizi, özet raporlar ve
// sınır senaryoları) gerçek PostgreSQL + Express API üzerinden uçtan uca test edilir.
// Oluşturulan geçici test kayıtları try/finally ile kesin olarak temizlenir.

import http from 'node:http';
import assert from 'node:assert/strict';

process.env.PGDATABASE ??= 'yg_test';

const { default: app } = await import('../backend/app.js');
const { pool } = await import('../backend/db/pool.js');

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

let defaultToken = null;

async function req(method, path, body, token = defaultToken) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: Object.keys(headers).length ? headers : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function loginAs(identifier, password, role) {
  const payload = role ? { identifier, password, role } : { identifier, password };
  const res = await req('POST', '/api/auth/login', payload, null);
  assert.equal(res.status, 200, `${identifier} girişi 200 dönmeli (gelen: ${res.status})`);
  assert.ok(res.json?.token, `${identifier} için JWT token dönmeli`);
  return res.json;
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
  const adminSession = await loginAs('admin01@example.com', 'Admin123!', 'admin');
  defaultToken = adminSession.token;

  // E2E-01: Sağlık kontrolü, bilinmeyen rota (404) ve seed seçim verileri
  await scenario('E2E-01', 'Sistem sağlığı, 404 kontrolü ve başlangıç seçim verileri', async () => {
    const h = await req('GET', '/api/health', undefined, null);
    assert.equal(h.status, 200);
    assert.equal(h.json.status, 'ok');
    assert.equal(h.json.database, 'connected');

    const missingRoute = await req('GET', '/api/olmayan-uc-nokta');
    assert.equal(missingRoute.status, 404);

    const opt = await req('GET', '/api/reports/options');
    assert.equal(opt.status, 200);
    const { students, sectors, roles } = opt.json.data;
    assert.ok(students.length >= 10, 'En az 10 öğrenci bekleniyor');
    assert.ok(sectors.length >= 5, 'En az 5 sektör bekleniyor');
    assert.ok(roles.length >= 11, 'En az 11 pozisyon bekleniyor');
    return `${students.length} öğrenci, ${sectors.length} sektör, ${roles.length} pozisyon`;
  });

  // E2E-02: Firma & Pozisyon CRUD + çoklu filtreleme + GET/PUT doğrulaması
  await scenario('E2E-02', 'Firma ve pozisyon uçtan uca CRUD + filtreleme döngüsü', async () => {
    let companyId = null;
    let roleId = null;
    try {
      const createdCompany = await req('POST', '/api/companies', {
        name: 'E2E Entegrasyon Teknoloji A.Ş.',
        sector_id: 1,
        city: 'Trabzon',
        company_size: 'startup',
        website: 'https://e2e-test.example.com',
      });
      assert.equal(createdCompany.status, 201);
      assert.ok(createdCompany.json.data.sector_name, 'POST yanıtında sector_name dönmeli');
      companyId = createdCompany.json.data.id;

      const singleComp = await req('GET', `/api/companies/${companyId}`);
      assert.equal(singleComp.status, 200);
      assert.equal(singleComp.json.data.name, 'E2E Entegrasyon Teknoloji A.Ş.');

      const filteredComp = await req('GET', '/api/companies?sector_id=1&city=Trabzon&company_size=startup&q=Entegrasyon');
      assert.equal(filteredComp.status, 200);
      assert.ok(filteredComp.json.data.some((c) => c.id === companyId));

      const updatedComp = await req('PUT', `/api/companies/${companyId}`, { city: 'İzmir', company_size: 'small' });
      assert.equal(updatedComp.status, 200);
      assert.equal(updatedComp.json.data.city, 'İzmir');
      assert.ok(updatedComp.json.data.sector_name, 'PUT yanıtında sector_name dönmeli');

      const createdRole = await req('POST', '/api/roles', {
        sector_id: 1,
        title: 'E2E Test Mühendisi',
        description: 'Entegrasyon testi için geçici pozisyon',
        seniority_target: 'intern',
      });
      assert.equal(createdRole.status, 201);
      assert.ok(createdRole.json.data.sector_name);
      roleId = createdRole.json.data.id;

      const updatedRole = await req('PUT', `/api/roles/${roleId}`, { seniority_target: 'junior' });
      assert.equal(updatedRole.status, 200);
      assert.equal(updatedRole.json.data.seniority_target, 'junior');

      const filteredRoles = await req('GET', '/api/roles?sector_id=1&seniority_target=junior&q=E2E');
      assert.equal(filteredRoles.status, 200);
      assert.ok(filteredRoles.json.data.some((r) => r.id === roleId));

      const delRole = await req('DELETE', `/api/roles/${roleId}`);
      assert.equal(delRole.status, 200);
      roleId = null;

      const delComp = await req('DELETE', `/api/companies/${companyId}`);
      assert.equal(delComp.status, 200);
      const deletedCompanyId = companyId;
      companyId = null;

      const afterDel = await req('GET', `/api/companies/${deletedCompanyId}`);
      assert.equal(afterDel.status, 404);
      return `company#${deletedCompanyId} ve rol oluşturuldu, güncellendi, filtrelendi, silindi`;
    } finally {
      if (roleId) await req('DELETE', `/api/roles/${roleId}`);
      if (companyId) await req('DELETE', `/api/companies/${companyId}`);
    }
  });

  // E2E-03: Yetkinlik sözlüğü CRUD + filtreleme + duplicate (409) kontrolü
  await scenario('E2E-03', 'Yetkinlik sözlüğü CRUD, filtreleme ve tekillik (409) kontrolü', async () => {
    let skillId = null;
    try {
      const c1 = await req('POST', '/api/skills', {
        name: 'E2E-Playwright',
        category: 'tool',
        description: 'Uçtan uca test aracı',
      });
      assert.equal(c1.status, 201);
      skillId = c1.json.data.id;

      const dup = await req('POST', '/api/skills', { name: 'e2e-playwright', category: 'tool' });
      assert.equal(dup.status, 409);
      assert.ok(dup.json.error, 'Türkçe hata mesajı bekleniyor');

      const single = await req('GET', `/api/skills/${skillId}`);
      assert.equal(single.status, 200);

      const list = await req('GET', '/api/skills?category=tool&q=Playwright');
      assert.equal(list.status, 200);
      assert.ok(list.json.data.some((s) => s.id === skillId));

      const upd = await req('PUT', `/api/skills/${skillId}`, { description: 'Güncellenmiş açıklama' });
      assert.equal(upd.status, 200);
      assert.equal(upd.json.data.description, 'Güncellenmiş açıklama');

      const del = await req('DELETE', `/api/skills/${skillId}`);
      assert.equal(del.status, 200);
      const deletedId = skillId;
      skillId = null;
      return `skill#${deletedId} CRUD + büyük/küçük harf duyarsız 409 tekillik engeli doğrulandı`;
    } finally {
      if (skillId) await req('DELETE', `/api/skills/${skillId}`);
    }
  });

  // E2E-04: Staj kaydı yaşam döngüsü + kısmi PUT iş kuralı denetimi
  await scenario('E2E-04', 'Staj kaydı oluşturma, çoklu filtreleme, kısmi PUT kısıtı ve silme', async () => {
    let intId = null;
    try {
      const badDate = await req('POST', '/api/internships', {
        student_id: 1, company_id: 1, role_id: 1,
        start_date: '2026-08-10', end_date: '2026-07-01', work_mode: 'hybrid', status: 'planned',
      });
      assert.equal(badDate.status, 400);

      // Pozitif oluşturma (ongoing + end_date null)
      const created = await req('POST', '/api/internships', {
        student_id: 1, company_id: 1, role_id: 1,
        start_date: '2026-07-01', end_date: null,
        work_mode: 'hybrid', status: 'ongoing', overall_rating: 4, summary: 'E2E test stajı',
      });
      assert.equal(created.status, 201);
      assert.ok(created.json.data.student_name && created.json.data.company_name);
      intId = created.json.data.id;

      // Kısmi PUT: end_date NULL iken yalnızca status='completed' göndermek reddedilmeli
      const invalidComplete = await req('PUT', `/api/internships/${intId}`, { status: 'completed' });
      assert.equal(invalidComplete.status, 400);

      const filtered = await req('GET', '/api/internships?student_id=1&company_id=1&status=ongoing&work_mode=hybrid');
      assert.equal(filtered.status, 200);
      assert.ok(filtered.json.data.some((i) => i.id === intId));

      // Geçerli tamamlama (end_date ile)
      const updated = await req('PUT', `/api/internships/${intId}`, {
        status: 'completed', end_date: '2026-08-15', overall_rating: 5,
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.json.data.status, 'completed');
      assert.equal(updated.json.data.overall_rating, 5);

      // Tamamlanmış kaydın end_date'ini null'a çekmek reddedilmeli
      const clearEndDate = await req('PUT', `/api/internships/${intId}`, { end_date: null });
      assert.equal(clearEndDate.status, 400);

      const del = await req('DELETE', `/api/internships/${intId}`);
      assert.equal(del.status, 200);
      const deletedId = intId;
      intId = null;
      return `internship#${deletedId} tam akış + kısmi PUT completed/end_date kısıtı doğrulandı`;
    } finally {
      if (intId) await req('DELETE', `/api/internships/${intId}`);
    }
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

    const advisorTarget = await req('GET', '/api/reports/skill-gap?student_id=7&role_id=1');
    assert.equal(advisorTarget.status, 404);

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

    // limit=3 ile summary.critical_skill_count kesilmemeli
    const topSmall = await req('GET', '/api/reports/top-skills?limit=3');
    assert.equal(topSmall.status, 200);
    assert.equal(topSmall.json.data.items.length, 3);
    assert.equal(topSmall.json.data.summary.critical_skill_count, topAll.json.data.summary.critical_skill_count);

    const topFiltered = await req('GET', '/api/reports/top-skills?sector_id=1&category=technical&limit=5');
    assert.equal(topFiltered.status, 200);
    assert.ok(topFiltered.json.data.items.every((i) => i.category === 'technical'));

    const badLimit = await req('GET', '/api/reports/top-skills?limit=51');
    assert.equal(badLimit.status, 400);

    const gaps = await req('GET', '/api/reports/student-gaps?sector_id=1');
    assert.equal(gaps.status, 200);
    assert.ok(gaps.json.data.most_common_gaps.length > 0);
    assert.ok(gaps.json.data.student_readiness.length >= 10);

    const badCat = await req('GET', '/api/reports/top-skills?category=gecersiz');
    assert.equal(badCat.status, 400);
    return `top-skills: ${topAll.json.data.items.length} kayıt, student-gaps: ${gaps.json.data.student_readiness.length} öğrenci`;
  });

  // E2E-07: Çoklu tablo (JOIN) sorgu ve filtreleme uç noktaları (/api/explore/*)
  await scenario('E2E-07', 'Çoklu tablo JOIN filtreleme uç noktaları (/api/explore/*)', async () => {
    const meta = await req('GET', '/api/explore/meta');
    assert.equal(meta.status, 200);
    assert.ok(meta.json.data.sectors.length >= 5 && meta.json.data.skills.length >= 20);

    const roleSkills = await req('GET', '/api/explore/role-skills?sector_id=1&importance=must_have&min_level=3');
    assert.equal(roleSkills.status, 200);
    assert.ok(roleSkills.json.count > 0);

    const studentSkills = await req('GET', '/api/explore/student-skills?student_id=9&category=technical&min_level=3');
    assert.equal(studentSkills.status, 200);
    assert.ok(studentSkills.json.count > 0);

    const internshipSkills = await req('GET', '/api/explore/internship-skills?company_id=1&min_level=3');
    assert.equal(internshipSkills.status, 200);
    assert.ok(internshipSkills.json.count > 0);

    const badLevel = await req('GET', '/api/explore/role-skills?min_level=9');
    assert.equal(badLevel.status, 400);
    return `role-skills=${roleSkills.json.count}, student-skills=${studentSkills.json.count}, internship-skills=${internshipSkills.json.count}`;
  });

  // E2E-08: Demo uç durumları (%100 tam hazır, %0 başlangıç ve yetkinliksiz yeni rol)
  await scenario('E2E-08', 'Demo uç durumları (%100 hazır, %0 başlangıç ve yetkinliksiz pozisyon)', async () => {
    const fullReady = await req('GET', '/api/reports/skill-gap?student_id=9&role_id=2');
    assert.equal(fullReady.status, 200);
    assert.equal(fullReady.json.data.summary.readiness_score_pct, 100);
    assert.equal(fullReady.json.data.missing_skills.length, 0);

    const zeroSkill = await req('GET', '/api/reports/skill-gap?student_id=12&role_id=1');
    assert.equal(zeroSkill.status, 200);
    assert.equal(zeroSkill.json.data.summary.readiness_score_pct, 0);
    assert.equal(zeroSkill.json.data.matched_skills.length, 0);

    // Yetkinlik haritası olmayan yeni pozisyon %100 yerine %0 dönmeli
    let emptyRoleId = null;
    try {
      const created = await req('POST', '/api/roles', {
        sector_id: 1, title: 'E2E Boş Yetkinlikli Pozisyon', seniority_target: 'intern',
      });
      assert.equal(created.status, 201);
      emptyRoleId = created.json.data.id;

      const emptyGap = await req('GET', `/api/reports/skill-gap?student_id=9&role_id=${emptyRoleId}`);
      assert.equal(emptyGap.status, 200);
      assert.equal(emptyGap.json.data.summary.total_required, 0);
      assert.equal(emptyGap.json.data.summary.readiness_score_pct, 0);
    } finally {
      if (emptyRoleId) await req('DELETE', `/api/roles/${emptyRoleId}`);
    }
    return 'Öğrenci 07 (%100), Öğrenci 10 (%0) ve boş pozisyon (%0) doğrulandı';
  });

  // E2E-09: Rol bazlı kimlik doğrulama (Login & JWT) ve RBAC erişim denetimi
  await scenario('E2E-09', 'Rol bazlı kimlik doğrulama (Login & JWT) ve yetkilendirme (RBAC)', async () => {
    // 1. E-posta, kullanıcı adı ve öğrenci numarası ile giriş + parola özetinin dönmemesi
    const studentLogin = await loginAs('ogrenci01@example.com', 'Ogrenci123!', 'student');
    assert.equal(studentLogin.role, 'student');
    assert.equal(studentLogin.user.id, 1);
    assert.equal(studentLogin.user.password_hash, undefined);

    const studentByNo = await loginAs('20260107', 'Ogrenci123!');
    assert.equal(studentByNo.role, 'student');
    assert.equal(studentByNo.user.id, 9);

    const advisorLogin = await loginAs('danisman01', 'Danisman123!', 'coordinator');
    assert.equal(advisorLogin.role, 'advisor');
    assert.equal(advisorLogin.user.id, 7);
    assert.equal(advisorLogin.user.password_hash, undefined);

    // 2. /api/auth/me token doğrulaması
    const meOk = await req('GET', '/api/auth/me', undefined, studentLogin.token);
    assert.equal(meOk.status, 200);
    assert.equal(meOk.json.user.email, 'ogrenci01@example.com');

    const meNoToken = await req('GET', '/api/auth/me', undefined, null);
    assert.equal(meNoToken.status, 401);

    const meBadToken = await req('GET', '/api/auth/me', undefined, 'bozuk.jwt.imza');
    assert.equal(meBadToken.status, 401);

    // 3. Hatalı şifre (401) ve rol uyuşmazlığı (403)
    const badPass = await req('POST', '/api/auth/login', { identifier: 'ogrenci01', password: 'Yanlis123!' }, null);
    assert.equal(badPass.status, 401);

    const unknownUser = await req('POST', '/api/auth/login', { identifier: 'olmayan@example.com', password: 'Admin123!' }, null);
    assert.equal(unknownUser.status, 401);

    const wrongRole = await req('POST', '/api/auth/login', { identifier: 'ogrenci01', password: 'Ogrenci123!', role: 'coordinator' }, null);
    assert.equal(wrongRole.status, 403);

    // 4. Öğrenci RBAC ve yatay izolasyon (IDOR) kısıtları
    const studentOptions = await req('GET', '/api/reports/options', undefined, studentLogin.token);
    assert.equal(studentOptions.status, 200);
    assert.equal(studentOptions.json.data.students.length, 1);
    assert.equal(studentOptions.json.data.students[0].id, 1);

    const ownGap = await req('GET', '/api/reports/skill-gap?student_id=1&role_id=1', undefined, studentLogin.token);
    assert.equal(ownGap.status, 200);

    const otherGap = await req('GET', '/api/reports/skill-gap?student_id=2&role_id=1', undefined, studentLogin.token);
    assert.equal(otherGap.status, 403);

    const ownInternships = await req('GET', '/api/internships', undefined, studentLogin.token);
    assert.equal(ownInternships.status, 200);
    assert.ok(ownInternships.json.data.every((i) => Number(i.student_id) === 1));

    const otherInternships = await req('GET', '/api/internships?student_id=2', undefined, studentLogin.token);
    assert.equal(otherInternships.status, 403);

    // Başkasının stajını okuma/güncelleme/silme, başkasının adına staj ekleme ve sahiplik devri (403)
    const allInternships = await req('GET', '/api/internships');
    const ownInt = allInternships.json.data.find((i) => Number(i.student_id) === 1);
    const otherInt = allInternships.json.data.find((i) => Number(i.student_id) !== 1);
    assert.ok(ownInt && otherInt, 'IDOR testi için öğrenci 1 ve başka öğrenci stajları bekleniyor');

    assert.equal((await req('GET', `/api/internships/${otherInt.id}`, undefined, studentLogin.token)).status, 403);
    assert.equal((await req('PUT', `/api/internships/${otherInt.id}`, { summary: 'IDOR' }, studentLogin.token)).status, 403);
    assert.equal((await req('PUT', `/api/internships/${ownInt.id}`, { student_id: 2 }, studentLogin.token)).status, 403);
    assert.equal((await req('DELETE', `/api/internships/${otherInt.id}`, undefined, studentLogin.token)).status, 403);
    assert.equal(
      (await req('POST', '/api/internships', { student_id: 2, company_id: 1, start_date: '2026-07-01', work_mode: 'remote' }, studentLogin.token)).status,
      403
    );

    const studentWriteComp = await req('POST', '/api/companies', { name: 'Red Firma', sector_id: 1, city: 'Ankara', company_size: 'small' }, studentLogin.token);
    assert.equal(studentWriteComp.status, 403);

    const studentTopSkills = await req('GET', '/api/reports/top-skills', undefined, studentLogin.token);
    assert.equal(studentTopSkills.status, 403);

    const studentGapsReport = await req('GET', '/api/reports/student-gaps', undefined, studentLogin.token);
    assert.equal(studentGapsReport.status, 403);

    const studentExplore = await req('GET', '/api/explore/role-skills', undefined, studentLogin.token);
    assert.equal(studentExplore.status, 403);

    // 5. Koordinatör/Danışman RBAC (rapor/seçenek/keşif 200, katalog yazma/güncelleme/silme 403)
    const advisorOptions = await req('GET', '/api/reports/options', undefined, advisorLogin.token);
    assert.equal(advisorOptions.status, 200);
    assert.ok(advisorOptions.json.data.students.length >= 10);

    const advisorTopSkills = await req('GET', '/api/reports/top-skills?limit=5', undefined, advisorLogin.token);
    assert.equal(advisorTopSkills.status, 200);

    const advisorExplore = await req('GET', '/api/explore/role-skills?sector_id=1', undefined, advisorLogin.token);
    assert.equal(advisorExplore.status, 200);

    const advisorWriteComp = await req('POST', '/api/companies', { name: 'Danışman Red Firma', sector_id: 1, city: 'Ankara', company_size: 'small' }, advisorLogin.token);
    assert.equal(advisorWriteComp.status, 403);

    assert.equal((await req('PUT', '/api/companies/1', { city: 'İzmir' }, advisorLogin.token)).status, 403);
    assert.equal((await req('DELETE', '/api/skills/1', undefined, advisorLogin.token)).status, 403);

    return 'student/advisor/admin girişleri, JWT doğrulaması, 401/403 RBAC ve IDOR sınırları doğrulandı';
  });

  // E2E-10: Yeni öğrenci ekleme (POST /api/students, Issue #45)
  await scenario('E2E-10', 'Admin/Koordinatör yeni öğrenci ekler, öğrenci kendi bilgileriyle giriş yapar', async () => {
    const advisorToken = (await loginAs('danisman01', 'Danisman123!', 'coordinator')).token;
    const studentToken = (await loginAs('ogrenci01', 'Ogrenci123!', 'student')).token;
    const base = {
      full_name: 'E2E Yeni Öğrenci',
      email: 'e2e10-ogrenci@example.com',
      student_number: 'E2E10-001',
      username: 'e2e10.ogrenci',
      password: 'YeniSifre123!',
      department: 'Yazılım Mühendisliği',
      grade_level: 2,
    };

    try {
      // 1. Admin ekler: 201, rol 'student', parola özeti dönmez
      const created = await req('POST', '/api/students', base);
      assert.equal(created.status, 201, `201 bekleniyordu (gelen: ${created.status} ${created.json?.error || ''})`);
      const student = created.json.data;
      assert.equal(student.role, 'student');
      assert.equal(student.student_number, 'E2E10-001');
      assert.equal(student.password_hash, undefined);

      // 2. Öğrenci listelerinde anında görünür
      const opt = await req('GET', '/api/reports/options');
      assert.ok(opt.json.data.students.some((s) => s.id === student.id), 'yeni öğrenci listede olmalı');

      // 3. Öğrenci e-posta, öğrenci numarası ve kullanıcı adıyla giriş yapabilir
      for (const identifier of ['e2e10-ogrenci@example.com', 'E2E10-001', 'e2e10.ogrenci']) {
        const login = await loginAs(identifier, 'YeniSifre123!', 'student');
        assert.equal(login.user.id, student.id);
      }

      // 4. Tekrarlı kayıtlar 409 ve ilgili alanı belirtir (büyük/küçük harf duyarsız)
      const dupEmail = await req('POST', '/api/students', { ...base, email: 'E2E10-OGRENCI@example.com', student_number: 'E2E10-002', username: null });
      assert.equal(dupEmail.status, 409);
      assert.equal(dupEmail.json.field, 'email');
      assert.ok(dupEmail.json.constraint.includes('email'));

      const dupNumber = await req('POST', '/api/students', { ...base, email: 'e2e10-b@example.com', student_number: 'e2e10-001', username: null });
      assert.equal(dupNumber.status, 409);
      assert.equal(dupNumber.json.field, 'student_number');

      // Kullanıcı adı, başka bir öğrencinin numarasıyla çakışırsa giriş belirsizleşeceği için reddedilir
      const crossDup = await req('POST', '/api/students', { ...base, email: 'e2e10-c@example.com', student_number: 'E2E10-003', username: '20260101' });
      assert.equal(crossDup.status, 409);
      assert.equal(crossDup.json.field, 'username');

      // 5. Doğrulama hataları 400
      const { password: _omit, ...noPassword } = base;
      const invalidBodies = [
        noPassword,
        { ...base, email: 'gecersiz-eposta', student_number: 'E2E10-004', username: null },
        { ...base, email: 'e2e10-d@example.com', student_number: 'E2E10-004', username: null, grade_level: 5 },
        { ...base, email: 'e2e10-d@example.com', student_number: 'E2E10-004', username: null, password: '  12  ' },
        { ...base, email: 'e2e10-d@example.com', student_number: '   ', username: null },
        { ...base, email: 'e2e10-d@example.com', student_number: 'E2E10-004', username: 'geçersiz kullanıcı' },
      ];
      for (const body of invalidBodies) {
        const r = await req('POST', '/api/students', body);
        assert.equal(r.status, 400, `400 bekleniyordu: ${JSON.stringify(body)} (gelen: ${r.status})`);
      }

      // 6. Yetki: öğrenci 403, oturumsuz 401
      const asStudent = await req('POST', '/api/students', { ...base, email: 'e2e10-e@example.com', student_number: 'E2E10-005', username: null }, studentToken);
      assert.equal(asStudent.status, 403);
      const noToken = await req('POST', '/api/students', { ...base, email: 'e2e10-e@example.com', student_number: 'E2E10-005', username: null }, null);
      assert.equal(noToken.status, 401);

      // 7. Koordinatör ekleyebilir; gövdedeki role:'admin' dikkate alınmaz, parola login ile aynı biçimde kırpılır
      const byAdvisor = await req('POST', '/api/students', {
        full_name: 'E2E Koordinatör Öğrencisi',
        email: 'e2e10-f@example.com',
        student_number: 'E2E10-006',
        password: '  Bosluklu123  ',
        role: 'admin',
      }, advisorToken);
      assert.equal(byAdvisor.status, 201);
      assert.equal(byAdvisor.json.data.role, 'student');
      assert.equal(byAdvisor.json.data.grade_level, null);
      const trimmedLogin = await loginAs('E2E10-006', 'Bosluklu123', 'student');
      assert.equal(trimmedLogin.user.id, byAdvisor.json.data.id);

      return 'öğrenci ekleme 201, listede görünme, 3 yolla giriş, 409 (e-posta/no/çapraz), 400, 401/403 doğrulandı';
    } finally {
      await pool.query(`DELETE FROM users WHERE email ILIKE 'e2e10-%@example.com'`);
    }
  });
} finally {
  server.close();
  await pool.end();
}

const passed = results.filter((r) => r.pass).length;
console.log(`\nÖzet: ${passed}/${results.length} uçtan uca senaryo geçti.`);
if (passed !== results.length) process.exitCode = 1;
