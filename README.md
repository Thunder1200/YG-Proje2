<div align="center">

# Staj ve Sektör Yetkinlik Haritası

**Karadeniz Teknik Üniversitesi (KTÜ) Fen Fakültesi — Yazılım Geliştirme Bölümü** kapsamında geliştirilen; öğrenci yetkinliklerini sektör ve pozisyon beklentileriyle ilişkisel veritabanı üzerinde karşılaştıran yetkinlik boşluğu analizi ve karar destek uygulaması.

<p>
  <img src="https://img.shields.io/badge/Vue.js-3.5-4FC08D?style=flat-square&logo=vuedotjs&logoColor=white" alt="Vue.js 3.5" />
  <img src="https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Node.js-ESM-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-4.21-111827?style=flat-square&logo=express&logoColor=white" alt="Express 4" />
  <img src="https://img.shields.io/badge/PostgreSQL-13+-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 13+" />
  <img src="https://img.shields.io/badge/Tests-213%20Passing-16A34A?style=flat-square" alt="213 Passing Tests" />
</p>

<p>
  <a href="#proje-amacı-ve-öne-çıkan-özellikler">Özellikler</a> &middot;
  <a href="#ekip-ve-roller">Ekip</a> &middot;
  <a href="#sistem-mimarisi">Mimari</a> &middot;
  <a href="#veritabanı-tasarımı">Veritabanı</a> &middot;
  <a href="#api-uç-noktaları">API</a> &middot;
  <a href="#sıfırdan-kurulum">Kurulum</a> &middot;
  <a href="#test-ve-kalite-güvencesi">Testler</a> &middot;
  <a href="#demo-giriş-bilgileri-ve-ekran-görüntüleri">Demo &amp; Sunum</a>
</p>

</div>

---

## Proje Amacı ve Öne Çıkan Özellikler

**Staj ve Sektör Yetkinlik Haritası**, üniversite öğrencilerinin mevcut teknik/sosyal yetkinliklerini sektördeki staj pozisyonlarının minimum beklentileriyle kıyaslamak için geliştirilmiştir. Uygulama bir iş ilanı veya başvuru portalı değil; ilişkisel veri modelleme, veri bütünlüğü, ham parametreli SQL sorguları ve karar destek raporlamasına odaklanan bir analiz sistemidir.

- **Rol Bazlı Kimlik Doğrulama (Login, JWT & RBAC):** Öğrenci, Koordinatör/Danışman ve Admin rolleri için 3 sekmeli modern giriş ekranı, tek tıkla demo doldurma, tuzlu `scrypt` parola doğrulaması, HS256 JWT oturum yönetimi, Vue Router rota korumaları ve backend rol yetkilendirmesi (`401`/`403`) sunar.
- **Yeni Öğrenci Ekleme:** Admin ve Koordinatör rollerinin modal üzerinden yeni öğrenci oluşturmasına (`POST /api/students`), `UNIQUE` kısıtı ile tekrarlı kayıtları (`409 Conflict`) engellemesine ve eklenen öğrencinin anında listelerde görünüp kendi bilgileriyle giriş yapabilmesine olanak tanır.
- **Yetkinlik Boşluğu (Skill Gap) Analizi:** Seçilen bir öğrenciyi belirli bir pozisyon veya sektörün tamamıyla karşılaştırır; yeterli, seviye eksiği olan ve tamamen eksik yetkinlikleri hazırlık yüzdesi ve öncelikli geliştirme önerisiyle listeler.
- **Karar Destek Raporları:** Sektör ve kategori filtreli *"En Çok Talep Edilen Yetkinlikler"* (arz–talep öncelik etiketiyle) ve *"Öğrenci Yetkinlik Boşlukları"* (en yaygın eksikler + öğrenci bazlı en uygun pozisyon) özet görünümleri sunar.
- **Çoklu Tablo (JOIN) Keşif ve Filtreleme:** `Sektör–Pozisyon–Yetkinlik`, `Öğrenci–Yetkinlik` ve `Firma–Staj–Yetkinlik` ilişkilerini tek ekranda 3 sekmede dinamik filtrelerle sorgular.
- **Katalog ve Staj Yönetimi (CRUD):** Firmalar, pozisyonlar, yetkinlik sözlüğü ve staj kayıtları için tam oluşturma, listeleme, güncelleme, silme ve çoklu filtreleme desteği sağlar.
- **Veritabanı Katmanında Bütünlük ve Güvenlik:** 3NF/BCNF uyumlu 9 tablo, `PK`/`FK`/`UNIQUE`/`CHECK` kısıtları, `ON DELETE RESTRICT/CASCADE/SET NULL` kuralları ve `%100` parametreli (`$1, $2`) SQL sorguları kullanır.

---

## Ekip ve Roller

| Ad Soyad | Rol | Sorumluluk Alanı |
| --- | --- | --- |
| **Onur Uzun** | Lider | Proje yönetimi, koordinasyon, veritabanı/backend mimarisi ve kod gözden geçirme |
| **Sümeyye Erbay** | Analist | Gereksinim analizi, veri sözlüğü, normalizasyon ve çoklu JOIN filtreleme |
| **Tunahan Akargül** | Test / Kalite | ER/şema dokümantasyonu, bütünlük ve SQL Injection otomatik testleri |
| **Fatih Ulupınar** | Dokümantasyon / Sunum | Vue 3 arayüz geliştirme, entegrasyon test raporu ve sunum hazırlığı |

---

## Teknoloji Yığını

| Katman | Teknoloji | Kullanım Amacı |
| --- | --- | --- |
| **Frontend** | Vue 3 (`3.5`), Vue Router (`4.5`), Vite (`6`) | Bileşen tabanlı tek sayfa arayüzü (SPA) ve `/api` geliştirme proxy'si |
| **Backend** | Node.js (ESM), Express (`4.21`), `cors`, `dotenv`, `node:crypto` | Katmanlı REST API, `scrypt` parola özeti, HS256 JWT/RBAC, girdi doğrulama ve merkezi PostgreSQL hata çevirimi |
| **Veri Erişimi** | `pg` (`node-postgres` `Pool`) | ORM kullanmadan şeffaf, `%100` parametreli ham SQL sorguları |
| **Veritabanı** | PostgreSQL `13+` | 3NF ilişkisel şema, tetikleyiciler (`updated_at`, domain kuralları) ve referans bütünlüğü |
| **Test & Kalite** | Node.js `assert` & `http` test betikleri | Veri bütünlüğü (`100`), SQL Injection (`103`) ve E2E entegrasyon (`10`) — toplam `213` otomatik test |

---

## Sistem Mimarisi

```mermaid
flowchart LR
    UI["Vue 3 + Vite Arayüzü (:5173)<br/>Login & Route Guards"] -->|"/api Proxy + Bearer JWT"| API["Express 4 REST API (:3000)"]
    API --> AUTH["authMiddleware<br/>(requireAuth / requireRole)"]
    AUTH --> ROUTES["Rotalar ve Doğrulama"]
    ROUTES --> REPO["Repositories (Parametreli SQL)"]
    REPO --> POOL["pg.Pool Havuzu"]
    POOL --> DB[("PostgreSQL 13+ (9 Tablo)")]
    ROUTES -.->|"401 / 403 / 23505 / 23503 / 23514"| ERR["errorHandler.js (Türkçe JSON)"]
```

### Kullanıcı Rolleri ve Ekran Akışları

| Rol | Ana Ekran & Erişim Alanları | Sorumluluk |
| --- | --- | --- |
| **Öğrenci** (`student`) | Pozisyonla Kıyasla (`/ogrenci/kiyasla`), Pozisyonları Keşfet, Staj Kayıtlarım | Hedef rol/sektöre göre yalnızca kendi yetkinlik açığını inceler, pozisyonları keşfeder, kendi staj kayıtlarını yönetir |
| **Danışman / Koordinatör** (`advisor`) | Raporlar (`/koordinator/raporlar`), Tüm Stajlar, Çoklu Filtreleme (JOIN), Yeni Öğrenci Ekle | Sınıf geneli yetkinlik açıklarını, sektör taleplerini ve staj kayıtlarını izler; sisteme yeni öğrenci ekleyebilir |
| **Admin** (`admin`) | Firmalar (`/firma/firmalar`), Pozisyonlar, Yetkinlik Sözlüğü + Koordinatör Ekranları, Yeni Öğrenci Ekle | Firma, pozisyon ve yetkinlik kataloglarını yönetir, yeni öğrenci ekler ve tüm rapor/staj ekranlarına tam erişir |

> Firma/sektör temsilcileri bu sürümde sisteme doğrudan giriş yapan kullanıcı değil, pozisyon beklentilerini sağlayan dış paydaştır (`docs/P2-01_Paydas_ve_Kullanim_Senaryolari.md`).

---

## Veritabanı Tasarımı

Veritabanı **3. Normal Form (3NF / BCNF)** kurallarına göre 9 tablo olarak tasarlanmıştır; N:M ilişkiler `role_skills`, `student_skills` ve `internship_skills` ara tablolarıyla modellenir.

```mermaid
erDiagram
    sectors ||--o{ companies : "barındırır"
    sectors ||--o{ career_roles : "kapsar"
    users ||--o{ student_skills : "sahiptir"
    skills ||--o{ student_skills : "ölçülür"
    career_roles ||--o{ role_skills : "bekler"
    skills ||--o{ role_skills : "gerektirir"
    users ||--o{ internships : "yapar"
    companies ||--o{ internships : "ev_sahipliği"
    career_roles |o--o{ internships : "pozisyon"
    internships ||--o{ internship_skills : "kullanır"
    skills ||--o{ internship_skills : "uygulanır"

    users {
        int id PK
        string full_name
        string username UK
        string student_number UK
        string email UK
        string role
        int grade_level
    }
    sectors {
        int id PK
        string name UK
    }
    companies {
        int id PK
        int sector_id FK
        string name UK
        string city
        string company_size
    }
    career_roles {
        int id PK
        int sector_id FK
        string title
        string seniority_target
    }
    skills {
        int id PK
        string name UK
        string category
    }
    role_skills {
        int role_id PK,FK
        int skill_id PK,FK
        int required_level
        string importance
    }
    student_skills {
        int user_id PK,FK
        int skill_id PK,FK
        int proficiency_level
        string acquired_via
    }
    internships {
        int id PK
        int student_id FK
        int company_id FK
        int role_id FK
        date start_date
        date end_date
        string status
    }
    internship_skills {
        int internship_id PK,FK
        int skill_id PK,FK
        int usage_level
    }
```

<details>
<summary><strong>Örnek Yetkinlik Boşluğu (LEFT JOIN) Sorgusu</strong></summary>

`src/backend/repositories/reportRepository.js` içinde kullanılan parametreli karşılaştırma sorgusu, öğrencide hiç bulunmayan yetkinliklerin sonuçtan düşmemesi için `LEFT JOIN` ve `COALESCE` kullanır:

```sql
SELECT sk.id AS skill_id,
       sk.name AS skill_name,
       sk.category,
       rs.required_level,
       rs.importance,
       COALESCE(ss.proficiency_level, 0) AS current_level,
       ss.acquired_via,
       GREATEST(rs.required_level - COALESCE(ss.proficiency_level, 0), 0) AS gap_level
FROM role_skills rs
JOIN skills sk ON sk.id = rs.skill_id
LEFT JOIN student_skills ss
  ON ss.skill_id = rs.skill_id AND ss.user_id = $1
WHERE rs.role_id = $2
ORDER BY
  CASE WHEN rs.importance = 'must_have' THEN 0 ELSE 1 END,
  gap_level DESC,
  sk.name ASC;
```

</details>

---

## API Uç Noktaları

`/api/health` ve `/api/auth/login` dışındaki tüm uç noktalar `Authorization: Bearer <token>` başlığı ile kimlik doğrulaması (`requireAuth`) ve rol denetimi (`requireRole`) uygular. Tüm hata yanıtları standart Türkçe `{ "error": "..." }` gövdesiyle ve uygun HTTP durum kodlarıyla (`400`, `401`, `403`, `404`, `409`) döner.

| Metot | Uç Nokta | Yetki | Açıklama |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Herkese açık | Sunucu ve PostgreSQL bağlantı durumu |
| `POST` | `/api/auth/login` | Herkese açık | E-posta, kullanıcı adı veya öğrenci numarası ile giriş (`200` + JWT token, hatalıda `401`, yanlış rolde `403`) |
| `GET` | `/api/auth/me` | Giriş yapan tüm roller | Aktif JWT token ile oturum açan kullanıcının güvenli profil bilgisi |
| `POST` | `/api/students` | `advisor`, `admin` | Yeni öğrenci kaydı (`201 Created`, tekrarlı e-posta/öğrenci no/kullanıcı adında `409 Conflict`) |
| `GET / POST` | `/api/companies` | `GET`: tümü · `POST`: `admin` | Firma listeleme (`q`, `sector_id`, `city`, `company_size` filtreli) ve yeni firma ekleme |
| `GET / PUT / DELETE` | `/api/companies/:id` | `GET`: tümü · yazma: `admin` | Firma detay, güncelleme ve silme (stajı olan firmada `409`) |
| `GET / POST` | `/api/skills` | `GET`: tümü · `POST`: `admin` | Yetkinlik sözlüğü listeleme (`q`, `category` filtreli) ve ekleme |
| `GET / PUT / DELETE` | `/api/skills/:id` | `GET`: tümü · yazma: `admin` | Yetkinlik detay, güncelleme ve silme (kullanılan yetkinlikte `409`) |
| `GET / POST` | `/api/roles` | `GET`: tümü · `POST`: `admin` | Pozisyon listeleme (`q`, `sector_id`, `seniority_target` filtreli) ve ekleme |
| `GET / PUT / DELETE` | `/api/roles/:id` | `GET`: tümü · yazma: `admin` | Pozisyon detay, güncelleme ve silme |
| `GET / POST` | `/api/internships` | Tümü *(öğrenci kendi kaydı)* | Staj kayıtları (`student_id`, `company_id`, `role_id`, `status`, `work_mode`) ve ekleme |
| `GET / PUT / DELETE` | `/api/internships/:id` | Tümü *(öğrenci kendi kaydı)* | Staj detay, güncelleme ve silme |
| `GET` | `/api/explore/meta` | `advisor`, `admin` | Çoklu filtreleme ekranı için sektör, firma, yetkinlik ve bölüm listeleri |
| `GET` | `/api/explore/student-skills` | `advisor`, `admin` | `users ⋈ student_skills ⋈ skills` (`student_id`, `skill_id`, `category`, `acquired_via`, `department`, `min_level`, `q`) |
| `GET` | `/api/explore/role-skills` | `advisor`, `admin` | `sectors ⋈ career_roles ⋈ role_skills ⋈ skills` (`sector_id`, `skill_id`, `category`, `seniority_target`, `importance`, `min_level`, `q`) |
| `GET` | `/api/explore/internship-skills` | `advisor`, `admin` | `internships ⋈ users ⋈ companies ⋈ sectors ⟕ career_roles ⋈ internship_skills ⋈ skills` |
| `GET` | `/api/reports/options` | Giriş yapan tüm roller | Öğrenci, sektör ve pozisyon seçim listeleri |
| `GET` | `/api/reports/skill-gap` | Tümü *(öğrenci kendi analizi)* | Yetkinlik boşluğu analizi (`?student_id=&role_id=` veya `?student_id=&sector_id=`) |
| `GET` | `/api/reports/top-skills` | `advisor`, `admin` | En çok talep edilen yetkinlikler ve arz–talep öncelik raporu (`sector_id`, `category`, `limit`) |
| `GET` | `/api/reports/student-gaps` | `advisor`, `admin` | En yaygın yetkinlik boşlukları ve öğrenci bazlı hazırlık özeti (`sector_id`, `role_id`) |

---

## Sıfırdan Kurulum

### Gereksinimler
- **Node.js** `18+` (npm dâhil)
- **PostgreSQL** `13+` (`psql` CLI)

### 1. Depoyu Klonlayın
```bash
git clone https://github.com/Thunder1200/YG-Proje2.git
cd YG-Proje2
```

### 2. Veritabanını Oluşturun ve Örnek Verileri Yükleyin
```bash
createdb -U postgres yg_proje2
psql -U postgres -d yg_proje2 -v ON_ERROR_STOP=1 -f src/db/schema.sql
psql -U postgres -d yg_proje2 -v ON_ERROR_STOP=1 -f src/db/seed.sql
```

### 3. Backend Ortamını Yapılandırın ve Başlatın (`http://localhost:3000`)
```bash
cd src/backend
cp .env.example .env      # Windows CMD/PowerShell: copy .env.example .env
```
Oluşan `src/backend/.env` dosyasındaki `PGPASSWORD` değerini yerel PostgreSQL şifrenizle güncelleyin (isteğe bağlı olarak `JWT_SECRET` değeri belirleyebilirsiniz), ardından sunucuyu başlatın:
```bash
npm install
npm start
```

### 4. Frontend Arayüzünü Başlatın (`http://localhost:5173`)
Yeni bir terminalde proje kök dizininden:
```bash
cd src/frontend
npm install
npm run dev
```
Tarayıcıda **`http://localhost:5173`** adresini açın.

### Hızlı Başlatma Betikleri (`scripts/` — Windows, macOS & Linux)
`src/backend/.env` dosyasını hazırlayıp bağımlılıkları (`npm install`) bir kez kurduktan sonra `scripts/` klasöründeki hazır betiklerle tüm işlemleri tek adımda yönetebilirsiniz (Windows için `.bat`, macOS/Linux için `.sh`):

| Windows (`.bat`) | macOS / Linux (`.sh`) | İşlev |
| --- | --- | --- |
| `scripts/projeyi-baslat.bat` | `./scripts/projeyi-baslat.sh` | Eksik `node_modules` varsa otomatik kurar; Backend (`:3000`) ve Frontend (`:5173`) sunucularını başlatıp tarayıcıyı açar |
| `scripts/projeyi-durdur.bat` | `./scripts/projeyi-durdur.sh` | `PORT` (`3000`) ve `5173` portlarındaki proje Node süreçlerini güvenle ve takılmadan sonlandırır |
| `scripts/testleri-calistir.bat` | `./scripts/testleri-calistir.sh` | `yg_test` üzerinde tüm `213` otomatik testi çalıştırıp sonucu raporlar |
| `scripts/veritabanini-sifirla.bat` | `./scripts/veritabanini-sifirla.sh` | `yg_proje2` ve `yg_test` veritabanlarını `schema.sql` + `seed.sql` ile sıfırlar |

---

## Test ve Kalite Güvencesi

| Test Paketi | Dosya | Kapsam | Sonuç |
| --- | --- | --- | :---: |
| **Veri Bütünlüğü** | `src/tests/integrity.test.mjs` | PK, FK (`RESTRICT`/`CASCADE`/`SET NULL`), `NOT NULL`, `UNIQUE` (`username`/`student_number` dâhil), `CHECK`, domain tetikleyicileri, Auth (`401`, `alg:none`, süresi dolmuş JWT) ve RBAC (`403`) | `100 / 100` |
| **SQL Güvenliği** | `src/tests/sql-injection.test.mjs` | `GET`, `POST`, `PUT`, `POST /api/auth/login`, `POST /api/students` ve sayısal alanlarda SQL Injection, mass assignment, `ILIKE` joker kaçışı, HPP direnci ve `scrypt` parola özeti bütünlüğü | `103 / 103` |
| **Entegrasyon (E2E)** | `src/tests/integration.test.mjs` | Sağlık, CRUD, kısmi `PUT` iş kuralları, çoklu filtreleme, skill-gap, raporlar, `/api/explore/*`, demo uç durumları, Login/JWT/RBAC/IDOR (`E2E-09`) ve Yeni Öğrenci Ekleme (`E2E-10`) | `10 / 10` |

<details>
<summary><strong>Test Paketlerini Yerelde Çalıştırma Komutları (Bash &amp; PowerShell)</strong></summary>

```bash
# Boş bir test veritabanı hazırlayın (Linux / macOS / Git Bash)
createdb -U postgres yg_test
psql -U postgres -d yg_test -v ON_ERROR_STOP=1 -f src/db/schema.sql
psql -U postgres -d yg_test -v ON_ERROR_STOP=1 -f src/db/seed.sql

# Tüm test paketlerini çalıştırın
PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD=sifreniz PGDATABASE=yg_test node src/tests/integrity.test.mjs
PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD=sifreniz PGDATABASE=yg_test node src/tests/sql-injection.test.mjs
PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD=sifreniz PGDATABASE=yg_test node src/tests/integration.test.mjs

# Örnek JOIN SQL betiğini ve frontend derlemesini doğrulayın
psql -U postgres -d yg_proje2 -v ON_ERROR_STOP=1 -f docs/ornek-sorgular.sql
cd src/frontend && npm run build
```

```powershell
# Windows PowerShell
$env:PGHOST='localhost'; $env:PGPORT='5432'; $env:PGUSER='postgres'; $env:PGPASSWORD='sifreniz'; $env:PGDATABASE='yg_test'
node src\tests\integrity.test.mjs
node src\tests\sql-injection.test.mjs
node src\tests\integration.test.mjs
```

</details>

---

## Proje Klasör Yapısı

```text
YG-Proje2/
├── docs/                                   # Analiz, tasarım, normalizasyon, güvenlik ve test raporları
│   ├── P2-01_Paydas_ve_Kullanim_Senaryolari.md
│   ├── P2-02_FR_NFR_Gereksinimler.md
│   ├── P2-03_Varliklar_ve_Veri_Sozlugu.md
│   ├── P2-07_Normalizasyon_Analizi.md
│   ├── er-diyagrami-v1.md & .svg
│   ├── iliskisel-sema-v1.md
│   ├── ornek-sorgular.sql
│   ├── butunluk-testleri.md
│   ├── guvenlik-ve-veri-notu.md
│   └── entegrasyon-test-raporu.md
├── presentation/                           # Final sunum slaytları ve canlı ekran görüntüleri
│   ├── YG-Proje2-Final-Sunumu.pptx         # 11 slaytlık final proje sunumu (PowerPoint, 16:9)
│   ├── YG-Proje2-Final-Sunumu.pdf          # 11 slaytlık final proje sunumu (PDF, 16:9)
│   └── screenshots/                        # 6 yüksek çözünürlüklü uygulama ekran görüntüsü
├── scripts/                                # Tek adımda başlatma, test ve DB sıfırlama betikleri (Windows .bat / macOS & Linux .sh)
│   ├── projeyi-baslat.bat & .sh
│   ├── projeyi-durdur.bat & .sh
│   ├── testleri-calistir.bat & .sh
│   └── veritabanini-sifirla.bat & .sh
└── src/
    ├── db/
    │   ├── schema.sql                      # 9 tablolu 3NF PostgreSQL DDL ve kısıtlar
    │   └── seed.sql                        # Sentetik, anonim ve scrypt parola özetli örnek veri seti
    ├── backend/
    │   ├── app.js & server.js              # Express uygulaması ve sunucu giriş noktası
    │   ├── db/pool.js                      # PostgreSQL bağlantı havuzu
    │   ├── middleware/
    │   │   ├── authMiddleware.js           # requireAuth (401) ve requireRole (403)
    │   │   └── errorHandler.js             # Merkezi doğrulama ve PG hata çevirimi
    │   ├── utils/auth.js                   # scrypt parola özeti & HS256 JWT yardımcıları
    │   ├── repositories/                   # Parametreli SQL veri erişim katmanı (7 modül)
    │   └── routes/                         # REST API uç noktaları (8 modül: auth, students dâhil)
    ├── frontend/
    │   ├── vite.config.js                  # /api -> localhost:3000 proxy yapılandırması
    │   └── src/
    │       ├── App.vue, router.js, api.js, auth.js, studentModal.js
    │       ├── components/                 # GapResult.vue, AddStudentModal.vue
    │       └── views/                      # 8 Vue ekranı (Login, Gap, Companies, Skills, Roles, Internships, Reports, Explore)
    └── tests/
        ├── integrity.test.mjs              # 100 bütünlük, kısıt ve Auth/RBAC testi
        ├── sql-injection.test.mjs          # 103 SQL injection & güvenlik testi
        └── integration.test.mjs            # 10 E2E entegrasyon senaryosu
```

<details>
<summary><strong>Proje Dokümantasyonu Dizini</strong></summary>

- [P2-01 — Paydaş ve Kullanım Senaryoları](docs/P2-01_Paydas_ve_Kullanim_Senaryolari.md)
- [P2-02 — Fonksiyonel ve Fonksiyonel Olmayan Gereksinimler](docs/P2-02_FR_NFR_Gereksinimler.md)
- [P2-03 — Varlıklar ve Veri Sözlüğü](docs/P2-03_Varliklar_ve_Veri_Sozlugu.md)
- [P2-04 — Kavramsal ER Diyagramı](docs/er-diyagrami-v1.md) ([SVG](docs/er-diyagrami-v1.svg))
- [P2-06 — İlişkisel Şema, Anahtarlar ve Kısıtlar](docs/iliskisel-sema-v1.md)
- [P2-07 — Normalizasyon Analizi (1NF–3NF)](docs/P2-07_Normalizasyon_Analizi.md)
- [P2-11 — Çoklu Tablo (JOIN) Örnek Sorguları](docs/ornek-sorgular.sql)
- [P2-13 — Veri Doğrulama ve Bütünlük Test Raporu](docs/butunluk-testleri.md)
- [P2-14 — Güvenli Sorgu ve Veri Anonimliği Kontrol Notu](docs/guvenlik-ve-veri-notu.md)
- [P2-15 — Entegrasyon Testleri ve Hata Düzeltme Raporu](docs/entegrasyon-test-raporu.md)

</details>

---

## Demo Giriş Bilgileri ve Ekran Görüntüleri

- **Yerel Demo Adresi:** `http://localhost:5173` *(API Sağlık Kontrolü: `http://localhost:3000/api/health`)*
- **Final Proje Sunumu:** [YG-Proje2-Final-Sunumu.pptx](presentation/YG-Proje2-Final-Sunumu.pptx) · [YG-Proje2-Final-Sunumu.pdf](presentation/YG-Proje2-Final-Sunumu.pdf)
- **Veri Gizliliği:** Tüm başlangıç verileri (`src/db/seed.sql`) sentetik ve anonimdir (`10` öğrenci, `1` danışman, `1` admin, `5` sektör, `8` firma, `11` pozisyon, `20` yetkinlik, `10` staj kaydı — toplam `223` kayıt; RFC 2606 `@example.com`); gerçek kişi veya kurum verisi içermez.

### Demo Hesapları

Giriş ekranındaki **Örnek Hesaplar** kartındaki **Doldur** butonlarıyla her üç rol tek tıkla doldurulabilir. Ayrıca Admin veya Koordinatör tarafından modal üzerinden eklenen yeni öğrenciler anında kendi e-posta, kullanıcı adı veya öğrenci numaralarıyla **Öğrenci** sekmesinden giriş yapabilir.

| Rol | E-posta | Kullanıcı Adı | Öğrenci No | Şifre |
| --- | --- | --- | --- | --- |
| **Öğrenci** (`student`) | `ogrenci01@example.com` *(..`ogrenci10`)* | `ogrenci01` | `20260101` | `Ogrenci123!` |
| **Koordinatör / Danışman** (`advisor`) | `danisman01@example.com` | `danisman01` | — | `Danisman123!` |
| **Admin** (`admin`) | `admin01@example.com` | `admin01` | — | `Admin123!` |

### Uygulama Ekran Görüntüleri

| Rol Bazlı Giriş Ekranı (`Login` & Demo Hesaplar) | Yeni Öğrenci Ekleme Modalı (`Admin` / `Koordinatör`) |
| :---: | :---: |
| ![Rol Bazlı Giriş Ekranı](presentation/screenshots/00-giris-ekrani-login.png) | ![Yeni Öğrenci Ekleme Modalı](presentation/screenshots/05-yeni-ogrenci-ekleme-modali.png) |

| Yetkinlik Boşluğu Analizi (`Öğrenci`) | Koordinatör Raporları & KPI Özeti (`Koordinatör`) |
| :---: | :---: |
| ![Yetkinlik Boşluğu Analizi](presentation/screenshots/01-yetkinlik-boslugu-analizi.png) | ![Koordinatör Raporları](presentation/screenshots/02-koordinator-raporlari.png) |

| Çoklu Tablo JOIN Filtreleme (`Keşfet`) | Firma Kataloğu & CRUD (`Admin`) |
| :---: | :---: |
| ![Çoklu Filtreleme JOIN](presentation/screenshots/03-coklu-filtreleme-join.png) | ![Firmalar Kataloğu](presentation/screenshots/04-firmalar-katalog.png) |

---

## Bilinen Eksikler ve Kapsam Sınırları

- **Ara Tablo Yazma Ekranları:** Öğrenci yetkinlik profili (`student_skills`) ve pozisyon beklenti haritası (`role_skills`) şu an `seed.sql` ile yüklenmekte olup arayüz üzerinden düzenleme ekranları bir sonraki sürüm için planlanmıştır.
- **Harici Firma Portalı:** Firma temsilcilerinin sisteme doğrudan giriş yapması veya aday araması kapsam dışındadır; firma/pozisyon beklentileri veri tutarlılığı için `Admin` üzerinden yönetilir.
