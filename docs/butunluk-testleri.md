# Veri Doğrulama ve Referans Bütünlüğü Test Raporu

> **Issue:** [P2-13] Veri doğrulama ve referans bütünlüğünün sınanması (#16) — Final Senkronizasyon (#44, #45, #48)
> **Bölüm:** Yazılım Geliştirme (Fen Fakültesi, KTÜ)
> **Test ortamı:** PostgreSQL 13+ (güncel doğrulama PostgreSQL 19), boş bir veritabanına `src/db/schema.sql` + `src/db/seed.sql` yüklenmiş; Node.js + Express API (`src/backend`).
> **Test betiği:** `src/tests/integrity.test.mjs` *(tüm 213 test için `scripts/windows/testleri-calistir.bat` / `./scripts/linux/testleri-calistir.sh`)*

## 1. Amaç ve Kapsam

Veritabanı kısıtlarının (Foreign Key, NOT NULL, UNIQUE, CHECK, domain tetikleyicileri) hatalı veriyi gerçekten engellediği ve uygulamanın hatalı girişte **açıklayıcı bir Türkçe hata mesajı** döndürdüğü iki katmanda doğrulanmıştır:

1. **Veritabanı katmanı:** Doğrudan SQL ile; her vaka bir transaction içinde çalıştırılıp `ROLLBACK` ile geri alınmıştır (veri değişmez).
2. **API (uygulama) katmanı:** Çalışan Express API'sine JWT yetkilendirmeli (ve negatif Auth testlerinde tokensız/geçersiz tokenlı) HTTP istekleri gönderilmiş, dönen HTTP durum kodu ve hata mesajı kaydedilmiştir. Bu test paketi veritabanı ve API katmanlarını doğrudan doğrular; Vue 3 arayüz form doğrulamaları ayrı bileşenlerde (`src/frontend/src/views/`, `AddStudentModal.vue`) yer alır. `users` tablosu için 4. haftada `POST /api/students` uç noktası eklenip `integration.test.mjs` (`E2E-10`) ile sınanmış; `student_skills` ise veritabanı katmanında sınanmıştır.

Her kısıt için en az bir **negatif** (reddedilmesi beklenen) ve mümkün olan yerde **pozitif** (kabul edilmesi beklenen) vaka vardır.

### Nasıl tekrar çalıştırılır?

```bash
# Boş bir test veritabanı oluşturun ve şemayı yükleyin (gerçek verinizde ÇALIŞTIRMAYIN)
createdb -U postgres yg_test
psql -U postgres -d yg_test -v ON_ERROR_STOP=1 -f src/db/schema.sql
psql -U postgres -d yg_test -v ON_ERROR_STOP=1 -f src/db/seed.sql

cd src/backend && npm install
PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD=sifreniz PGDATABASE=yg_test node ../tests/integrity.test.mjs

# veya proje kök dizininden hazır betikle tüm 213 testi çalıştırın:
# Windows: scripts\windows\testleri-calistir.bat   |   macOS & Linux: ./scripts/linux/testleri-calistir.sh
```

### Beklenen sonuç gösterimi

- Veritabanı vakalarında **Beklenen / Gerçek** sütunu `OK` (işlem kabul edildi) veya PostgreSQL **SQLSTATE** kodudur: `23503`/`23001` FK/RESTRICT, `23502` NOT NULL, `23505` UNIQUE, `23514` CHECK/tetikleyici.
- API vakalarında **Beklenen / Gerçek** sütunu HTTP durum kodudur.

## 2. Özet (Final — 100 / 100)

| Kısıt türü | DB vaka | DB geçen | API vaka | API geçen |
|---|---|---|---|---|
| FK (`RESTRICT`/`CASCADE`/`SET NULL`) | 18 | 18 | 5 | 5 |
| NOT NULL | 10 | 10 | 7 | 7 |
| UNIQUE (ve case-insensitive indeks, `username`/`student_number` dâhil) | 13 | 13 | 3 | 3 |
| CHECK & domain tetikleyicileri (`sector_id` güncelleme dâhil) | 20 | 20 | 5 | 5 |
| Veri tipi / sınır / biçim / pozitif | — | — | 9 | 9 |
| Kimlik Doğrulama (JWT `401`, `alg:none`, süresi dolmuş) & RBAC (`403`) | — | — | 10 | 10 |
| **Toplam** | **61** | **61** | **39** | **39** |

**Sonuç:** İlk 3 hafta doğrulamaları (`85 / 85`) üzerine 4. haftada eklenen `username`/`student_number` tekillik kısıtları (`DB-UQ-12..13`), rol/sektör güncelleme tetikleyicileri (`DB-CK-18..20`) ve Auth/JWT/RBAC vakaları (`API-30..39`) ile toplam **100 vakanın 100'ü geçti, 0'ı kaldı.** *(Proje geneli toplamı: `100` bütünlük + `103` SQLi + `10` E2E = **213 / 213**.)* İlk koşuda (PR #24 öncesi) 62 vakanın 61'i geçmiş, 1'i (API-08) kalmıştı; bu vaka ve bulunan iki eksiklik 5. bölümde ayrıntılı verilmiştir.

## 3. Veritabanı Katmanı Test Kayıtları

| ID | Tür | Senaryo | Beklenen | Gerçek | PostgreSQL mesajı / not | Sonuç |
|---|---|---|---|---|---|---|
| DB-FK-01 | FK | Geçerli sector_id ile firma ekleme (pozitif) | `OK` | `OK` | — | ✅ Geçti |
| DB-FK-02 | FK | Olmayan sector_id ile firma ekleme | `23503` | `23503` | insert or update on table "companies" violates foreign key constraint "companies_sector_id_fkey" | ✅ Geçti |
| DB-FK-03 | FK | Olmayan student_id ile staj kaydı | `23503` | `23503` | insert or update on table "internships" violates foreign key constraint "internships_student_id_fkey" | ✅ Geçti |
| DB-FK-04 | FK | Olmayan company_id ile staj kaydı | `23503` | `23503` | insert or update on table "internships" violates foreign key constraint "internships_company_id_fkey" | ✅ Geçti |
| DB-FK-05 | FK | Olmayan role_id ile staj kaydı | `23503` | `23503` | insert or update on table "internships" violates foreign key constraint "internships_role_id_fkey" | ✅ Geçti |
| DB-FK-06 | FK | Olmayan sector_id ile rol ekleme | `23503` | `23503` | insert or update on table "career_roles" violates foreign key constraint "career_roles_sector_id_fkey" | ✅ Geçti |
| DB-FK-07 | FK | role_skills: olmayan role_id | `23503` | `23503` | insert or update on table "role_skills" violates foreign key constraint "role_skills_role_id_fkey" | ✅ Geçti |
| DB-FK-08 | FK | role_skills: olmayan skill_id | `23503` | `23503` | insert or update on table "role_skills" violates foreign key constraint "role_skills_skill_id_fkey" | ✅ Geçti |
| DB-FK-09 | FK | student_skills: olmayan user_id | `23503` | `23503` | insert or update on table "student_skills" violates foreign key constraint "student_skills_user_id_fkey" | ✅ Geçti |
| DB-FK-10 | FK | internship_skills: olmayan internship_id | `23503` | `23503` | insert or update on table "internship_skills" violates foreign key constraint "internship_skills_internship_id_fkey" | ✅ Geçti |
| DB-FK-11 | FK | ON DELETE RESTRICT: firması olan sektörü silme | `23503` | `23503` | update or delete on table "sectors" violates foreign key constraint "companies_sector_id_fkey" on table "companies" | ✅ Geçti |
| DB-FK-12 | FK | ON DELETE RESTRICT: stajı olan firmayı silme | `23503` | `23503` | update or delete on table "companies" violates foreign key constraint "internships_company_id_fkey" on table "internships" | ✅ Geçti |
| DB-FK-13 | FK | ON DELETE CASCADE: kullanıcı silinince student_skills kayıtları da silinir (pozitif) | `OK` | `OK` | doğrulama=0 (beklenen 0) | ✅ Geçti |
| DB-FK-14 | FK | ON DELETE SET NULL: rol silinince staj kaydındaki role_id NULL olur (pozitif) | `OK` | `OK` | doğrulama=0 (beklenen 0) | ✅ Geçti |
| DB-FK-15 | FK | ON DELETE RESTRICT: `role_skills` kaydında kullanılan yetkinliği silme | `23503/23001` | `23001` | violates RESTRICT setting of foreign key constraint "role_skills_skill_id_fkey" | ✅ Geçti |
| DB-FK-16 | FK | ON DELETE RESTRICT: `student_skills` kaydında kullanılan yetkinliği silme | `23503/23001` | `23001` | violates RESTRICT setting of foreign key constraint "student_skills_skill_id_fkey" | ✅ Geçti |
| DB-FK-17 | FK | ON DELETE RESTRICT: `internship_skills` kaydında kullanılan yetkinliği silme | `23503/23001` | `23001` | violates RESTRICT setting of foreign key constraint "internship_skills_skill_id_fkey" | ✅ Geçti |
| DB-FK-18 | FK | Hiçbir kayıtta kullanılmayan yetkinliği silme (pozitif) | `OK` | `OK` | doğrulama=0 (beklenen 0) | ✅ Geçti |
| DB-NN-01 | NOT NULL | Tüm zorunlu alanlar dolu kullanıcı (pozitif) | `OK` | `OK` | — | ✅ Geçti |
| DB-NN-02 | NOT NULL | users.full_name NULL | `23502` | `23502` | null value in column "full_name" of relation "users" violates not-null constraint | ✅ Geçti |
| DB-NN-03 | NOT NULL | users.email NULL | `23502` | `23502` | null value in column "email" of relation "users" violates not-null constraint | ✅ Geçti |
| DB-NN-04 | NOT NULL | users.password_hash NULL | `23502` | `23502` | null value in column "password_hash" of relation "users" violates not-null constraint | ✅ Geçti |
| DB-NN-05 | NOT NULL | companies.name NULL | `23502` | `23502` | null value in column "name" of relation "companies" violates not-null constraint | ✅ Geçti |
| DB-NN-06 | NOT NULL | companies.city NULL | `23502` | `23502` | null value in column "city" of relation "companies" violates not-null constraint | ✅ Geçti |
| DB-NN-07 | NOT NULL | skills.category NULL | `23502` | `23502` | null value in column "category" of relation "skills" violates not-null constraint | ✅ Geçti |
| DB-NN-08 | NOT NULL | internships.start_date NULL | `23502` | `23502` | null value in column "start_date" of relation "internships" violates not-null constraint | ✅ Geçti |
| DB-NN-09 | NOT NULL | internships.student_id eksik | `23502` | `23502` | null value in column "student_id" of relation "internships" violates not-null constraint | ✅ Geçti |
| DB-NN-10 | NOT NULL | role_skills.required_level NULL | `23502` | `23502` | null value in column "required_level" of relation "role_skills" violates not-null constraint | ✅ Geçti |
| DB-UQ-01 | UNIQUE | Benzersiz e-posta ile kullanıcı (pozitif) | `OK` | `OK` | — | ✅ Geçti |
| DB-UQ-02 | UNIQUE | Aynı e-posta ile ikinci kullanıcı | `23505` | `23505` | duplicate key value violates unique constraint "users_email_key" | ✅ Geçti |
| DB-UQ-03 | UNIQUE | Aynı firma adı | `23505` | `23505` | duplicate key value violates unique constraint "companies_name_key" | ✅ Geçti |
| DB-UQ-04 | UNIQUE | Aynı yetkinlik adı | `23505` | `23505` | duplicate key value violates unique constraint "skills_name_key" | ✅ Geçti |
| DB-UQ-05 | UNIQUE | Aynı sektör adı | `23505` | `23505` | duplicate key value violates unique constraint "sectors_name_key" | ✅ Geçti |
| DB-UQ-06 | UNIQUE | Aynı sektörde aynı rol başlığı (bileşik UNIQUE) | `23505` | `23505` | duplicate key value violates unique constraint "uq_career_roles_sector_title" | ✅ Geçti |
| DB-UQ-07 | UNIQUE | Farklı sektörde aynı rol başlığı (pozitif) | `OK` | `OK` | — | ✅ Geçti |
| DB-UQ-08 | UNIQUE | role_skills: aynı (role_id, skill_id) çifti (bileşik PK) | `23505` | `23505` | duplicate key value violates unique constraint "role_skills_pkey" | ✅ Geçti |
| DB-UQ-09 | UNIQUE | student_skills: aynı (user_id, skill_id) çifti (bileşik PK) | `23505` | `23505` | duplicate key value violates unique constraint "student_skills_pkey" | ✅ Geçti |
| DB-UQ-10 | UNIQUE | internship_skills: aynı (internship_id, skill_id) çifti (bileşik PK) | `23505` | `23505` | duplicate key value violates unique constraint "internship_skills_pkey" | ✅ Geçti |
| DB-UQ-11 | UNIQUE | Büyük/küçük harf duyarsız yetkinlik tekilliği (`vue.js`) | `23505` | `23505` | duplicate key value violates unique constraint "uq_skills_name_lower" | ✅ Geçti |
| DB-UQ-12 | UNIQUE | Aynı `username` ile ikinci kullanıcı (büyük/küçük harf duyarsız) | `23505` | `23505` | duplicate key value violates unique constraint "uq_users_username_lower" | ✅ Geçti |
| DB-UQ-13 | UNIQUE | Aynı öğrenci numarası (`student_number`) ile ikinci kullanıcı | `23505` | `23505` | duplicate key value violates unique constraint "users_student_number_key" | ✅ Geçti |
| DB-CK-01 | CHECK | Geçersiz kullanıcı rolü | `23514` | `23514` | new row for relation "users" violates check constraint "users_role_check" | ✅ Geçti |
| DB-CK-02 | CHECK | grade_level = 5 (1-4 dışı) | `23514` | `23514` | new row for relation "users" violates check constraint "users_grade_level_check" | ✅ Geçti |
| DB-CK-03 | CHECK | grade_level = 4 sınır değeri (pozitif) | `OK` | `OK` | — | ✅ Geçti |
| DB-CK-04 | CHECK | Geçersiz company_size | `23514` | `23514` | new row for relation "companies" violates check constraint "companies_company_size_check" | ✅ Geçti |
| DB-CK-05 | CHECK | Geçersiz skills.category | `23514` | `23514` | new row for relation "skills" violates check constraint "skills_category_check" | ✅ Geçti |
| DB-CK-06 | CHECK | end_date < start_date | `23514` | `23514` | new row for relation "internships" violates check constraint "chk_internships_dates" | ✅ Geçti |
| DB-CK-07 | CHECK | overall_rating = 6 | `23514` | `23514` | new row for relation "internships" violates check constraint "internships_overall_rating_check" | ✅ Geçti |
| DB-CK-08 | CHECK | Geçersiz work_mode | `23514` | `23514` | new row for relation "internships" violates check constraint "internships_work_mode_check" | ✅ Geçti |
| DB-CK-09 | CHECK | required_level = 0 | `23514` | `23514` | new row for relation "role_skills" violates check constraint "role_skills_required_level_check" | ✅ Geçti |
| DB-CK-10 | CHECK | proficiency_level = 6 | `23514` | `23514` | new row for relation "student_skills" violates check constraint "student_skills_proficiency_level_check" | ✅ Geçti |
| DB-CK-11 | CHECK | Geçerli staj kaydı (tüm kısıtlar sağlanır, pozitif) | `OK` | `OK` | — | ✅ Geçti |
| DB-CK-12 | CHECK | Tamamlanan stajda `end_date` NULL olamaz | `23514` | `23514` | violates check constraint "chk_internships_completed_end_date" | ✅ Geçti |
| DB-CK-13 | CHECK | Danışman (`advisor`) adına staj kaydı açılamaz | `23514` | `23514` | Staj kaydı yalnızca öğrenci (student) rolündeki kullanıcılara atanabilir. | ✅ Geçti |
| DB-CK-14 | CHECK | Stajda firma ve pozisyon sektörleri uyuşmalıdır | `23514` | `23514` | Seçilen pozisyon, firmanın bağlı olduğu sektöre ait olmalıdır. | ✅ Geçti |
| DB-CK-15 | CHECK | `companies.website` geçersiz şema (`javascript:`) | `23514` | `23514` | violates check constraint "companies_website_check" | ✅ Geçti |
| DB-CK-16 | CHECK | `advisor` rolündeki kullanıcıya `grade_level` atanamaz | `23514` | `23514` | violates check constraint "chk_users_grade_role" | ✅ Geçti |
| DB-CK-17 | CHECK | `skills.name` yalnızca boşluklardan oluşamaz | `23514` | `23514` | violates check constraint "skills_name_check" | ✅ Geçti |
| DB-CK-18 | CHECK | `advisor` rolündeki kullanıcıya `student_number` atanamaz | `23514` | `23514` | violates check constraint "chk_users_student_number_role" | ✅ Geçti |
| DB-CK-19 | CHECK | Stajı olan firmanın `sector_id` değeri pozisyon sektörüyle çelişemez | `23514` | `23514` | Bu firmaya bağlı staj kayıtlarının pozisyon sektörü ile yeni firma sektörü uyuşmuyor. | ✅ Geçti |
| DB-CK-20 | CHECK | Stajı olan pozisyonun `sector_id` değeri firma sektörüyle çelişemez | `23514` | `23514` | Bu pozisyona bağlı staj kayıtlarının firma sektörü ile yeni pozisyon sektörü uyuşmuyor. | ✅ Geçti |

### 3.1 Çalıştırılan SQL ifadeleri

- **DB-FK-01** — `INSERT INTO companies (name, sector_id, city, company_size) VALUES ('Test Firma', 1, 'Ankara', 'small')`
- **DB-FK-02** — `INSERT INTO companies (name, sector_id, city, company_size) VALUES ('Test Firma', 999, 'Ankara', 'small')`
- **DB-FK-03** — `INSERT INTO internships (student_id, company_id, start_date, work_mode) VALUES (999, 1, '2025-07-01', 'remote')`
- **DB-FK-04** — `INSERT INTO internships (student_id, company_id, start_date, work_mode) VALUES (1, 999, '2025-07-01', 'remote')`
- **DB-FK-05** — `INSERT INTO internships (student_id, company_id, role_id, start_date, work_mode) VALUES (1, 1, 999, '2025-07-01', 'remote')`
- **DB-FK-06** — `INSERT INTO career_roles (sector_id, title) VALUES (999, 'Hayalet Rol')`
- **DB-FK-07** — `INSERT INTO role_skills (role_id, skill_id, required_level) VALUES (999, 1, 3)`
- **DB-FK-08** — `INSERT INTO role_skills (role_id, skill_id, required_level) VALUES (1, 999, 3)`
- **DB-FK-09** — `INSERT INTO student_skills (user_id, skill_id, proficiency_level) VALUES (999, 1, 3)`
- **DB-FK-10** — `INSERT INTO internship_skills (internship_id, skill_id, usage_level) VALUES (999, 1, 3)`
- **DB-FK-11** — `DELETE FROM sectors WHERE id = 1`
- **DB-FK-12** — `DELETE FROM companies WHERE id IN (SELECT company_id FROM internships LIMIT 1)`
- **DB-FK-13** — `DELETE FROM users WHERE id IN (SELECT user_id FROM student_skills LIMIT 1)`
- **DB-FK-14** — `DELETE FROM career_roles WHERE id IN (SELECT role_id FROM internships WHERE role_id IS NOT NULL LIMIT 1)`
- **DB-FK-15** — `INSERT INTO skills ...; INSERT INTO role_skills ...; DELETE FROM skills WHERE name = 'FK Test Yetkinlik'`
- **DB-FK-16** — `INSERT INTO skills ...; INSERT INTO student_skills ...; DELETE FROM skills WHERE name = 'FK Test Yetkinlik'`
- **DB-FK-17** — `INSERT INTO skills ...; INSERT INTO internship_skills ...; DELETE FROM skills WHERE name = 'FK Test Yetkinlik'`
- **DB-FK-18** — `INSERT INTO skills (name, category) VALUES ('FK Test Yetkinlik', 'tool'); DELETE FROM skills WHERE name = 'FK Test Yetkinlik'`
- **DB-NN-01** — `INSERT INTO users (full_name, email, password_hash, role) VALUES ('Test Kullanıcı', 'test@example.com', 'hash', 'student')`
- **DB-NN-02** — `INSERT INTO users (full_name, email, password_hash, role) VALUES (NULL, 'a@example.com', 'hash', 'student')`
- **DB-NN-03** — `INSERT INTO users (full_name, email, password_hash, role) VALUES ('Test', NULL, 'hash', 'student')`
- **DB-NN-04** — `INSERT INTO users (full_name, email, password_hash, role) VALUES ('Test', 'b@example.com', NULL, 'student')`
- **DB-NN-05** — `INSERT INTO companies (name, sector_id, city, company_size) VALUES (NULL, 1, 'Ankara', 'small')`
- **DB-NN-06** — `INSERT INTO companies (name, sector_id, city, company_size) VALUES ('X Firma', 1, NULL, 'small')`
- **DB-NN-07** — `INSERT INTO skills (name, category) VALUES ('Yeni Yetkinlik', NULL)`
- **DB-NN-08** — `INSERT INTO internships (student_id, company_id, start_date, work_mode) VALUES (1, 1, NULL, 'remote')`
- **DB-NN-09** — `INSERT INTO internships (company_id, start_date, work_mode) VALUES (1, '2025-07-01', 'remote')`
- **DB-NN-10** — `INSERT INTO role_skills (role_id, skill_id, required_level) VALUES (1, 1, NULL)`
- **DB-UQ-01** — `INSERT INTO users (full_name, email, password_hash, role) VALUES ('Yeni', 'benzersiz@example.com', 'hash', 'student')`
- **DB-UQ-02** — `INSERT INTO users (full_name, email, password_hash, role) SELECT 'Kopya', email, 'hash', 'student' FROM users LIMIT 1`
- **DB-UQ-03** — `INSERT INTO companies (name, sector_id, city, company_size) SELECT name, 1, 'Ankara', 'small' FROM companies LIMIT 1`
- **DB-UQ-04** — `INSERT INTO skills (name, category) SELECT name, 'tool' FROM skills LIMIT 1`
- **DB-UQ-05** — `INSERT INTO sectors (name) SELECT name FROM sectors LIMIT 1`
- **DB-UQ-06** — `INSERT INTO career_roles (sector_id, title) SELECT sector_id, title FROM career_roles LIMIT 1`
- **DB-UQ-07** — `INSERT INTO career_roles (sector_id, title) SELECT s.id, r.title FROM career_roles r JOIN sectors s ON s.id <> r.sector_id LIMIT 1`
- **DB-UQ-08** — `INSERT INTO role_skills (role_id, skill_id, required_level) SELECT role_id, skill_id, 3 FROM role_skills LIMIT 1`
- **DB-UQ-09** — `INSERT INTO student_skills (user_id, skill_id, proficiency_level) SELECT user_id, skill_id, 3 FROM student_skills LIMIT 1`
- **DB-UQ-10** — `INSERT INTO internship_skills (internship_id, skill_id, usage_level) SELECT internship_id, skill_id, 3 FROM internship_skills LIMIT 1`
- **DB-CK-01** — `INSERT INTO users (full_name, email, password_hash, role) VALUES ('T', 'c@example.com', 'h', 'superuser')`
- **DB-CK-02** — `INSERT INTO users (full_name, email, password_hash, role, grade_level) VALUES ('T', 'd@example.com', 'h', 'student', 5)`
- **DB-CK-03** — `INSERT INTO users (full_name, email, password_hash, role, grade_level) VALUES ('T', 'e@example.com', 'h', 'student', 4)`
- **DB-CK-04** — `INSERT INTO companies (name, sector_id, city, company_size) VALUES ('Y Firma', 1, 'Ankara', 'huge')`
- **DB-CK-05** — `INSERT INTO skills (name, category) VALUES ('Z Yetkinlik', 'magic')`
- **DB-CK-06** — `INSERT INTO internships (student_id, company_id, start_date, end_date, work_mode) VALUES (1, 1, '2025-08-01', '2025-07-01', 'remote')`
- **DB-CK-07** — `INSERT INTO internships (student_id, company_id, start_date, work_mode, overall_rating) VALUES (1, 1, '2025-07-01', 'remote', 6)`
- **DB-CK-08** — `INSERT INTO internships (student_id, company_id, start_date, work_mode) VALUES (1, 1, '2025-07-01', 'moon')`
- **DB-CK-09** — `INSERT INTO role_skills (role_id, skill_id, required_level) VALUES (1, 1, 0)`
- **DB-CK-10** — `INSERT INTO student_skills (user_id, skill_id, proficiency_level) VALUES (1, 1, 6)`
- **DB-CK-11** — `INSERT INTO internships (student_id, company_id, start_date, end_date, work_mode, overall_rating) VALUES (1, 1, '2025-07-01', '2025-08-30', 'remote', 5)`
- **DB-UQ-11** — `INSERT INTO skills (name, category) VALUES ('vue.js', 'technical')`
- **DB-CK-12** — `INSERT INTO internships (student_id, company_id, start_date, end_date, work_mode, status) VALUES (1, 1, '2025-07-01', NULL, 'remote', 'completed')`
- **DB-CK-13** — `INSERT INTO internships (student_id, company_id, start_date, work_mode) VALUES (7, 1, '2025-07-01', 'remote')`
- **DB-CK-14** — `INSERT INTO internships (student_id, company_id, role_id, start_date, work_mode) VALUES (1, 1, 6, '2025-07-01', 'remote')`
- **DB-CK-15** — `INSERT INTO companies (name, sector_id, city, company_size, website) VALUES ('XSS Firma', 1, 'Ankara', 'small', 'javascript:alert(1)')`
- **DB-CK-16** — `INSERT INTO users (full_name, email, password_hash, role, grade_level) VALUES ('Danışman Test', 'danisman.test@example.com', 'hash', 'advisor', 3)`
- **DB-CK-17** — `INSERT INTO skills (name, category) VALUES ('   ', 'tool')`

## 4. API (Uygulama) Katmanı Test Kayıtları

| ID | Tür | Senaryo | Beklenen HTTP | Gerçek HTTP | Uygulamanın hata mesajı | Sonuç |
|---|---|---|---|---|---|---|
| API-01 | FK | POST /api/companies — olmayan sector_id | `400` | `400` | Geçersiz referans: sector_id = 999 değerine sahip bir kayıt bulunamadı. \| constraint=companies_sector_id_fkey | ✅ Geçti |
| API-02 | FK | POST /api/internships — olmayan company_id | `400` | `400` | Geçersiz referans: company_id = 999 değerine sahip bir kayıt bulunamadı. \| constraint=internships_company_id_fkey | ✅ Geçti |
| API-03 | FK | POST /api/roles — olmayan sector_id | `400` | `400` | Geçersiz referans: sector_id = 999 değerine sahip bir kayıt bulunamadı. \| constraint=career_roles_sector_id_fkey | ✅ Geçti |
| API-04 | FK | DELETE /api/companies/:id — stajı olan firma | `409` | `409` | Bu kayıt başka kayıtlar tarafından kullanıldığı için silinemez veya değiştirilemez. \| constraint=internships_company_id_fkey | ✅ Geçti |
| API-21 | FK | DELETE /api/skills/:id — kullanılan yetkinlik | `409` | `409` | Bu kayıt başka kayıtlar tarafından kullanıldığı için silinemez veya değiştirilemez. \| constraint=role_skills_skill_id_fkey | ✅ Geçti |
| API-05 | NOT NULL | POST /api/companies — name eksik | `400` | `400` | name, sector_id, city ve company_size alanları zorunludur. | ✅ Geçti |
| API-06 | NOT NULL | POST /api/skills — category eksik | `400` | `400` | name ve category alanları zorunludur. | ✅ Geçti |
| API-07 | NOT NULL | POST /api/internships — start_date eksik | `400` | `400` | student_id, company_id, start_date ve work_mode alanları zorunludur. | ✅ Geçti |
| API-08 | NOT NULL | POST /api/companies — name boş string | `400` | `400` | name alanı boş bırakılamaz. | ✅ Geçti |
| API-18 | NOT NULL | POST /api/skills — name boşluklardan oluşuyor | `400` | `400` | name alanı boş bırakılamaz. | ✅ Geçti |
| API-19 | NOT NULL | POST /api/roles — title boşluklardan oluşuyor | `400` | `400` | title alanı boş bırakılamaz. | ✅ Geçti |
| API-20 | NOT NULL | PUT /api/companies/:id — name boşluklardan oluşuyor | `400` | `400` | name alanı boş bırakılamaz. | ✅ Geçti |
| API-09 | UNIQUE | POST /api/skills — yinelenen ad | `409` | `409` | Aynı benzersiz değere sahip bir kayıt zaten mevcut. \| constraint=skills_name_key | ✅ Geçti |
| API-10 | UNIQUE | POST /api/companies — yinelenen ad | `409` | `409` | Aynı benzersiz değere sahip bir kayıt zaten mevcut. \| constraint=companies_name_key | ✅ Geçti |
| API-11 | UNIQUE | POST /api/roles — aynı sektörde yinelenen başlık | `409` | `409` | Aynı benzersiz değere sahip bir kayıt zaten mevcut. \| constraint=uq_career_roles_sector_title | ✅ Geçti |
| API-12 | CHECK | POST /api/companies — geçersiz company_size | `400` | `400` | Gönderilen alan değerleri veritabanı kısıtlarına uymuyor. \| constraint=companies_company_size_check | ✅ Geçti |
| API-13 | CHECK | POST /api/internships — end_date < start_date | `400` | `400` | Gönderilen alan değerleri veritabanı kısıtlarına uymuyor. \| constraint=chk_internships_dates | ✅ Geçti |
| API-14 | Tip | POST /api/internships — geçersiz tarih biçimi | `400` | `400` | Geçersiz veri tipi veya tarih biçimi gönderildi. | ✅ Geçti |
| API-15 | Tip | POST /api/internships — student_id sayı değil | `400` | `400` | Geçersiz student_id değeri: pozitif tam sayı bekleniyor. | ✅ Geçti |
| API-16 | Tip | POST /api/companies — bozuk JSON gövdesi | `400` | `400` | Geçersiz JSON gövdesi gönderildi. | ✅ Geçti |
| API-17 | Pozitif | POST /api/companies — geçerli kayıt (pozitif) | `201` | `201` | — | ✅ Geçti |
| API-22 | Tip | POST /api/internships — geçersiz takvim tarihi (`2026-02-31`) | `400` | `400` | start_date alanı geçerli bir takvim tarihi değildir. | ✅ Geçti |
| API-23 | Sınır | GET /api/companies/9999999999 — 32-bit INT taşması | `400` | `400` | Geçersiz id değeri: 1 ile 2147483647 arasında pozitif tam sayı bekleniyor. | ✅ Geçti |
| API-24 | Sınır | POST /api/skills — 120 karakter aşımı | `400` | `400` | name alanı en fazla 120 karakter olabilir. | ✅ Geçti |
| API-25 | CHECK | POST /api/companies — `javascript:` website şeması reddi | `400` | `400` | website alanı yalnızca http:// veya https:// protokolünü destekler. | ✅ Geçti |
| API-26 | CHECK | POST /api/internships — danışman (`id=7`) adına staj reddi | `400` | `400` | Geçersiz student_id: öğrenci rolüne sahip kullanıcı bulunamadı. | ✅ Geçti |
| API-27 | CHECK | POST /api/internships — `completed` stajda `end_date` eksik | `400` | `400` | Tamamlanan staj kaydı için bitiş tarihi (end_date) zorunludur. | ✅ Geçti |
| API-28 | Tip | POST /api/companies — boolean `sector_id` tip zorlaması reddi | `400` | `400` | Geçersiz sector_id değeri: pozitif tam sayı bekleniyor. | ✅ Geçti |
| API-29 | Sınır | POST /api/skills — 100KB üstü istek gövdesi (`413`) | `413` | `413` | İstek gövdesi izin verilen boyut sınırını (100KB) aşıyor. | ✅ Geçti |
| API-30 | Auth | GET /api/companies — token olmadan erişim reddi (`401`) | `401` | `401` | Bu işlem için oturum açmanız gerekiyor. | ✅ Geçti |
| API-31 | Auth | GET /api/companies — geçersiz JWT token reddi (`401`) | `401` | `401` | Oturum geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın. | ✅ Geçti |
| API-32 | Auth | POST /api/auth/login — hatalı şifre ile giriş reddi (`401`) | `401` | `401` | E-posta/kullanıcı adı veya şifre hatalı. | ✅ Geçti |
| API-33 | RBAC | POST /api/auth/login — yanlış rol sekmesiyle giriş reddi (`403`) | `403` | `403` | Bu hesap seçilen rol ile giriş yapma yetkisine sahip değildir. | ✅ Geçti |
| API-34 | RBAC | POST /api/companies — öğrenci rolüyle yazma reddi (`403`) | `403` | `403` | Bu işlem için yetkiniz bulunmamaktadır. | ✅ Geçti |
| API-35 | RBAC | GET /api/reports/top-skills — öğrenci rolüne kapalı (`403`) | `403` | `403` | Bu işlem için yetkiniz bulunmamaktadır. | ✅ Geçti |
| API-36 | RBAC | GET /api/explore/role-skills — öğrenci rolüne kapalı (`403`) | `403` | `403` | Bu işlem için yetkiniz bulunmamaktadır. | ✅ Geçti |
| API-37 | Auth | POST /api/auth/login — metin dışı `role` nesnesi reddi (`400`) | `400` | `400` | Geçersiz rol değeri. İzin verilenler: student, advisor, admin. | ✅ Geçti |
| API-38 | Auth | GET /api/companies — `alg:none` sahte JWT reddi (`401`) | `401` | `401` | Oturum geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın. | ✅ Geçti |
| API-39 | Auth | GET /api/companies — süresi dolmuş JWT reddi (`401`) | `401` | `401` | Oturum geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın. | ✅ Geçti |

### 4.1 Gönderilen istekler

- **API-01** — `POST /api/companies {"name":"API Test Firma","sector_id":999,"city":"Ankara","company_size":"small"}`
- **API-02** — `POST /api/internships {"student_id":1,"company_id":999,"start_date":"2025-07-01","work_mode":"remote"}`
- **API-03** — `POST /api/roles {"sector_id":999,"title":"Hayalet Rol"}`
- **API-04** — `DELETE /api/companies/1`
- **API-21** — `DELETE /api/skills/1`
- **API-05** — `POST /api/companies {"sector_id":1,"city":"Ankara","company_size":"small"}`
- **API-06** — `POST /api/skills {"name":"API Yetkinlik"}`
- **API-07** — `POST /api/internships {"student_id":1,"company_id":1,"work_mode":"remote"}`
- **API-08** — `POST /api/companies {"name":"   ","sector_id":1,"city":"Ankara","company_size":"small"}`
- **API-18** — `POST /api/skills {"name":"   ","category":"tool"}`
- **API-19** — `POST /api/roles {"sector_id":1,"title":"   "}`
- **API-20** — `PUT /api/companies/1 {"name":"   "}`
- **API-09** — `POST /api/skills {"name":"Vue.js","category":"tool"}`
- **API-10** — `POST /api/companies {"name":"Alfa Sentetik Yazılım A.Ş.","sector_id":1,"city":"Ankara","company_size":"small"}`
- **API-11** — `POST /api/roles {"sector_id":1,"title":"Frontend Geliştirici"}`
- **API-12** — `POST /api/companies {"name":"API Test Firma 2","sector_id":1,"city":"Ankara","company_size":"huge"}`
- **API-13** — `POST /api/internships {"student_id":1,"company_id":1,"start_date":"2025-08-01","end_date":"2025-07-01","work_mode":"remote"}`
- **API-14** — `POST /api/internships {"student_id":1,"company_id":1,"start_date":"dün","work_mode":"remote"}`
- **API-15** — `POST /api/internships {"student_id":"abc","company_id":1,"start_date":"2025-07-01","work_mode":"remote"}`
- **API-16** — `POST /api/companies {"name":`
- **API-17** — `POST /api/companies {"name":"API Geçerli Firma","sector_id":1,"city":"Ankara","company_size":"small"}`
- **API-22** — `POST /api/internships {"student_id":1,"company_id":1,"start_date":"2026-02-31","work_mode":"remote"}`
- **API-23** — `GET /api/companies/9999999999`
- **API-24** — `POST /api/skills {"name":"<130 karakter>","category":"tool"}`
- **API-25** — `POST /api/companies {"name":"API XSS Firma","sector_id":1,"city":"Ankara","company_size":"small","website":"javascript:alert(1)"}`
- **API-26** — `POST /api/internships {"student_id":7,"company_id":1,"start_date":"2026-07-01","work_mode":"remote"}`
- **API-27** — `POST /api/internships {"student_id":1,"company_id":1,"start_date":"2026-07-01","end_date":null,"work_mode":"remote","status":"completed"}`
- **API-28** — `POST /api/companies {"name":"Bool Firma","sector_id":true,"city":"Ankara","company_size":"small"}`
- **API-29** — `POST /api/skills` *(120KB gövde — 100KB sınır testi)*

## 5. Bulgular

### BUL-01 — Yalnızca boşluktan oluşan zorunlu alanlar kabul ediliyor (Hata, orta öncelik)

- **Vaka:** API-08 — `POST /api/companies` ile `{"name": "   ", ...}` gönderildi.
- **Beklenen:** `400` ve açıklayıcı hata mesajı.
- **Gerçek:** `201` — boş adlı (`''`) bir firma kaydı oluşturuldu.
- **Neden:** Rotalardaki kontrol `!name` biçimindedir; `"   "` doludur ve geçer. Değer `trim()` ile boş string'e dönüşür. Veritabanında `NOT NULL` yalnızca `NULL` değerini engeller; boş string'i engelleyen bir `CHECK` yoktur.
- **Etki:** `companies.name`, `companies.city`, `skills.name` vb. alanlarda anlamsız boş kayıtlar oluşabilir.
- **Öneri:** Rotalarda zorunlu metin alanlarını `trim()` sonrası doğrulamak.
- **Durum:** ✅ Düzeltildi. `requireText()` yardımcısı (`src/backend/middleware/errorHandler.js`) `companies`, `skills` ve `career_roles` rotalarının POST ve PUT işlemlerinde boş/boşluk-only değerleri `400` ve *"<alan> alanı boş bırakılamaz."* mesajıyla reddeder. Doğrulama vakaları: API-08, API-18, API-19, API-20.

### BUL-02 — Foreign Key hatası için tek ve genel mesaj (İyileştirme, düşük öncelik)

- **Vakalar:** API-01…API-04.
- **Gözlem:** `23503` kodu iki farklı durumu kapsar: (a) eklenen kayıt var olmayan bir kaydı gösteriyor, (b) silinmek istenen kayda başka kayıtlar bağlı. İkisinde de aynı genel mesaj ve `400` dönüyor: *"İlişkili kayıt bulunamadı veya başka kayıtlar tarafından kullanıldığı için işlem yapılamadı."* Kullanıcı hangi durumun oluştuğunu ve hangi alanın hatalı olduğunu mesajdan anlayamıyor. Silme çakışması için `409 Conflict` daha doğrudur.
- **Öneri:** `err.detail` ve `err.message` kullanılarak iki durumu ayırmak; (a) için hatalı alanı, (b) için silinemeyeceğini belirten mesaj döndürmek.
- **Durum:** ✅ Düzeltildi. Var olmayan referans `400` ve *"Geçersiz referans: sector_id = 999 değerine sahip bir kayıt bulunamadı."*; kullanımda olan kaydı silme `409` ve *"Bu kayıt başka kayıtlar tarafından kullanıldığı için silinemez veya değiştirilemez."* döner. Doğrulama vakaları: API-01…API-04.

### Olumlu gözlemler

- Tüm DB kısıtları (FK, NOT NULL, UNIQUE, CHECK, bileşik PK) doğru çalışıyor; `ON DELETE RESTRICT`, `CASCADE` ve `SET NULL` davranışları şemadaki tanımla uyumlu.
- `NULL`/eksik alanlar uygulama katmanında, veritabanına gitmeden alan adlarını sayan Türkçe bir mesajla engelleniyor (API-05…07).
- Yinelenen kayıt `409`, geçersiz tarih/tip/JSON `400` ile ve Türkçe açıklayıcı mesajlarla yanıtlanıyor.

### Kapsam dışı / sınırlamalar

- Bu betik DB ve API katmanlarını doğrudan test eder; Vue 3 arayüz formlarındaki istemci doğrulamaları `src/frontend/src/views/` ve `AddStudentModal.vue` bileşenlerinde ayrıca uygulanmıştır.
- `student_skills` için API yazma uç noktası olmadığından bu tablo DB katmanında sınanmıştır; `users` tablosu için yeni öğrenci ekleme akışı (`POST /api/students`) `src/tests/integration.test.mjs` (`E2E-10`) içinde ayrıca doğrulanır.
