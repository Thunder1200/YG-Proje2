# Teknik Geliştirici Kılavuzu

> **Staj ve Sektör Yetkinlik Haritası** — Karadeniz Teknik Üniversitesi (KTÜ) Fen Fakültesi, **Yazılım Geliştirme Bölümü**
> Son kullanıcı (terminal bilmeyen) rehberi için: [Basit Kullanım Kılavuzu](BASIT-KILAVUZ.md)

---

## 1. Teknoloji Yığını ve Sabitlenmiş Sürümler

Tüm doğrudan bağımlılıklar deterministik kurulum (`npm ci --no-audit --no-fund`) için sabit sürümlere (`^` olmadan) bağlanmış ve `engines` alanı (`node >=18.0.0 <27.0.0`) tanımlanmıştır.

| Katman | Teknoloji ve Sabit Sürüm | Kullanım Amacı |
| --- | --- | --- |
| **Frontend** | `vue@3.5.46`, `vue-router@4.6.5`, `vite@6.4.6`, `@vitejs/plugin-vue@5.2.4` | Bileşen tabanlı SPA, `/api` geliştirme proxy'si, %100 çevrimdışı (harici font/CDN yok) |
| **Backend** | Node.js (ESM), `express@4.22.3`, `cors@2.8.6`, `dotenv@16.6.1`, `node:crypto` | Katmanlı REST API, `scrypt` parola özeti, HS256 JWT/RBAC, merkezi hata çevirimi |
| **Veri Erişimi** | `pg@8.23.1` (`node-postgres` `Pool`) | ORM kullanmadan şeffaf, `%100` parametreli (`$1, $2`) ham SQL sorguları |
| **Veritabanı** | PostgreSQL `13+` | 3NF/BCNF ilişkisel şema (9 tablo), tetikleyiciler ve referans bütünlüğü |
| **Test & CI** | Node.js `assert`/`http` testleri + GitHub Actions (Linux/macOS/Windows) | `100` bütünlük + `103` SQLi + `10` E2E = **`213 / 213`** otomatik test |

---

## 2. Sistem Mimarisi ve Rol Matrisi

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

| Rol | Ana Ekran & Erişim Alanları | Sorumluluk |
| --- | --- | --- |
| **Öğrenci** (`student`) | Pozisyonla Kıyasla (`/ogrenci/kiyasla`), Pozisyonları Keşfet, Staj Kayıtlarım | Hedef rol/sektöre göre yalnızca kendi yetkinlik açığını inceler, pozisyonları keşfeder, kendi staj kayıtlarını yönetir |
| **Danışman / Koordinatör** (`advisor`) | Raporlar (`/koordinator/raporlar`), Tüm Stajlar, Çoklu Filtreleme (JOIN), Yeni Öğrenci Ekle | Sınıf geneli yetkinlik açıklarını, sektör taleplerini ve staj kayıtlarını izler; sisteme yeni öğrenci ekleyebilir |
| **Admin** (`admin`) | Firmalar (`/firma/firmalar`), Pozisyonlar, Yetkinlik Sözlüğü + Koordinatör Ekranları, Yeni Öğrenci Ekle | Firma, pozisyon ve yetkinlik kataloglarını yönetir, yeni öğrenci ekler ve tüm rapor/staj ekranlarına tam erişir |

> Firma/sektör temsilcileri bu sürümde sisteme doğrudan giriş yapan kullanıcı değil, pozisyon beklentilerini sağlayan dış paydaştır ([P2-01](P2-01_Paydas_ve_Kullanim_Senaryolari.md)).

---

## 3. Veritabanı Tasarımı (3NF / BCNF — 9 Tablo)

N:M ilişkiler `role_skills`, `student_skills` ve `internship_skills` ara tablolarıyla modellenmiştir; tüm tablolar `PK`, `FK` (`ON DELETE RESTRICT/CASCADE/SET NULL`), `UNIQUE`, `CHECK` kısıtları ve domain tetikleyicileriyle korunur.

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

### Örnek Yetkinlik Boşluğu (`LEFT JOIN`) Sorgusu

`src/backend/repositories/reportRepository.js` içinde öğrencide hiç bulunmayan yetkinliklerin sonuçtan düşmemesi için `LEFT JOIN` ve `COALESCE` kullanılır:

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

---

## 4. REST API Uç Noktaları

`/api/health` ve `/api/auth/login` dışındaki tüm uç noktalar `Authorization: Bearer <token>` başlığı (`requireAuth`) ve rol denetimi (`requireRole`) uygular. Tüm hata yanıtları Türkçe `{ "error": "..." }` biçiminde (`400`, `401`, `403`, `404`, `409`) döner.

| Metot | Uç Nokta | Yetki | Açıklama |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Herkese açık | Sunucu ve PostgreSQL bağlantı durumu |
| `POST` | `/api/auth/login` | Herkese açık | E-posta, kullanıcı adı veya öğrenci numarası ile giriş (`200` + JWT, hatalıda `401`, yanlış rolde `403`) |
| `GET` | `/api/auth/me` | Giriş yapan tüm roller | Aktif JWT token ile oturum açan kullanıcının güvenli profil bilgisi |
| `POST` | `/api/students` | `advisor`, `admin` | Yeni öğrenci kaydı (`201 Created`, tekrarlı e-posta/öğrenci no/kullanıcı adında `409 Conflict`) |
| `GET / POST` | `/api/companies` | `GET`: tümü · `POST`: `admin` | Firma listeleme (`q`, `sector_id`, `city`, `company_size`) ve yeni firma ekleme |
| `GET / PUT / DELETE` | `/api/companies/:id` | `GET`: tümü · yazma: `admin` | Firma detay, güncelleme ve silme (stajı olan firmada `409`) |
| `GET / POST` | `/api/skills` | `GET`: tümü · `POST`: `admin` | Yetkinlik sözlüğü listeleme (`q`, `category`) ve ekleme |
| `GET / PUT / DELETE` | `/api/skills/:id` | `GET`: tümü · yazma: `admin` | Yetkinlik detay, güncelleme ve silme (kullanılan yetkinlikte `409`) |
| `GET / POST` | `/api/roles` | `GET`: tümü · `POST`: `admin` | Pozisyon listeleme (`q`, `sector_id`, `seniority_target`) ve ekleme |
| `GET / PUT / DELETE` | `/api/roles/:id` | `GET`: tümü · yazma: `admin` | Pozisyon detay, güncelleme ve silme |
| `GET / POST` | `/api/internships` | Tümü *(öğrenci kendi kaydı)* | Staj kayıtları (`student_id`, `company_id`, `role_id`, `status`, `work_mode`) ve ekleme |
| `GET / PUT / DELETE` | `/api/internships/:id` | Tümü *(öğrenci kendi kaydı)* | Staj detay, güncelleme ve silme |
| `GET` | `/api/explore/meta` | `advisor`, `admin` | Çoklu filtreleme ekranı için sektör, firma, yetkinlik ve bölüm listeleri |
| `GET` | `/api/explore/student-skills` | `advisor`, `admin` | `users ⋈ student_skills ⋈ skills` |
| `GET` | `/api/explore/role-skills` | `advisor`, `admin` | `sectors ⋈ career_roles ⋈ role_skills ⋈ skills` |
| `GET` | `/api/explore/internship-skills` | `advisor`, `admin` | `internships ⋈ users ⋈ companies ⋈ sectors ⟕ career_roles ⋈ internship_skills ⋈ skills` |
| `GET` | `/api/reports/options` | Giriş yapan tüm roller | Öğrenci, sektör ve pozisyon seçim listeleri |
| `GET` | `/api/reports/skill-gap` | Tümü *(öğrenci kendi analizi)* | Yetkinlik boşluğu analizi (`?student_id=&role_id=` veya `?student_id=&sector_id=`) |
| `GET` | `/api/reports/top-skills` | `advisor`, `admin` | En çok talep edilen yetkinlikler ve arz–talep öncelik raporu |
| `GET` | `/api/reports/student-gaps` | `advisor`, `admin` | En yaygın yetkinlik boşlukları ve öğrenci bazlı hazırlık özeti |

---

## 5. Geliştirici Kurulumu ve Otomatik Testler

### Manuel Kurulum (Deterministik `npm ci`)

```bash
git clone https://github.com/Thunder1200/YG-Proje2.git
cd YG-Proje2

# 1) Veritabanlarını oluştur ve şema + örnek verileri yükle
createdb -U postgres yg_proje2
psql -U postgres -d yg_proje2 -v ON_ERROR_STOP=1 -f src/db/schema.sql
psql -U postgres -d yg_proje2 -v ON_ERROR_STOP=1 -f src/db/seed.sql

# 2) Backend ortamını hazırla ve başlat (:3000)
cp src/backend/.env.example src/backend/.env
# src/backend/.env içindeki PGPASSWORD değerini güncelleyin
(cd src/backend && npm ci --no-audit --no-fund && npm start)

# 3) Ayrı terminalde Frontend başlat (:5173)
(cd src/frontend && npm ci --no-audit --no-fund && npm run dev)
```

### Tüm 213 Otomatik Testi Çalıştırma

```bash
# Test veritabanını hazırla (Linux / macOS / Git Bash)
createdb -U postgres yg_test
psql -U postgres -d yg_test -v ON_ERROR_STOP=1 -f src/db/schema.sql
psql -U postgres -d yg_test -v ON_ERROR_STOP=1 -f src/db/seed.sql

# 213 / 213 Test Paketi
PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD=sifreniz PGDATABASE=yg_test node src/tests/integrity.test.mjs
PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD=sifreniz PGDATABASE=yg_test node src/tests/sql-injection.test.mjs
PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD=sifreniz PGDATABASE=yg_test node src/tests/integration.test.mjs

# Örnek JOIN SQL betiği ve üretim derlemesi
psql -U postgres -d yg_proje2 -v ON_ERROR_STOP=1 -f docs/ornek-sorgular.sql
(cd src/frontend && npm run build)
```

```powershell
# Windows PowerShell
$env:PGHOST='localhost'; $env:PGPORT='5432'; $env:PGUSER='postgres'; $env:PGPASSWORD='sifreniz'; $env:PGDATABASE='yg_test'
node src\tests\integrity.test.mjs
node src\tests\sql-injection.test.mjs
node src\tests\integration.test.mjs
```

---

## 6. Cross-Platform Script Mimarisi, Güvenlik ve CI/CD

### Script & Yaşam Döngüsü Tasarımı
- **Ortak Kütüphaneler:** `scripts/lib/common.sh` (POSIX/Bash 3.2+ uyumlu), `scripts/lib/terminal-ac.sh` (Wayland/X11 evrensel terminal açıcı), `scripts/lib/common.ps1` ve `scripts/lib/windows-ops.ps1` (PowerShell 5.1+/7+).
- **PowerShell Politika Güvenliği:** Tüm yeni Windows `.bat` başlatıcıları `-NoProfile -ExecutionPolicy Bypass` ile çalışır.
- **Satır Sonu Garantisi (`.gitattributes`):** `*.sh`, `*.command`, `*.desktop` daima `LF`; `*.bat`, `*.ps1` daima `CRLF`.
- **Gizlilik Korumalı Loglama (`logs/last-run.log`):** `sanitize_text` / `Protect-LogText` kullanıcı adını `<USER>`, ev dizinini `<HOME>`, cihaz adını `<HOST>` ve `PGPASSWORD`/`JWT_SECRET`/`DATABASE_URL` sırlarını `[REDACTED]` olarak maskeler.
- **Yol Güvenliği & Geri Alma (Rollback):** `assert_safe_delete_path` / `Assert-SafeDeletePath` yalnızca proje kurulum manifestindeki (`.install-manifest.json`) güvenli hedeflere izin verir; proje kaynak kodlarına, sistem dizinlerine ve önceden kurulu programlara dokunmaz. Kesintide `trap` / `try-catch` ile yarım kalan klasörler temizlenir.
- **Sıfır Telemetri & Çevrimdışı Öncelikli:** `src/frontend/index.html` ve `style.css` harici CDN/font isteği yapmaz; tüm `npm ci` çağrıları `--no-audit --no-fund` kullanır.

### Çoklu Platform CI (`.github/workflows/ci.yml`)
Her `push` ve `pull_request` olayında:
1. **`ubuntu-latest`, `macos-latest`, `windows-latest`** matrisinde satır sonu (`LF`/`CRLF`), `+x` izni, `bash -n` / PowerShell AST sözdizimi, sıfır sabit yol, çevrimdışı asset kontrolü, `npm ci`, `vite build`, non-interactive `doctor`/`uninstall --dry-run` smoke testleri ve **`logs/last-run.log` PII maskeleme doğrulaması** koşulur.
2. **`ubuntu-latest` + `postgres:16`** servisinde `schema.sql`, `seed.sql`, `docs/ornek-sorgular.sql` ve tüm **`213 / 213`** otomatik test çalıştırılır.

---

## 7. Klasör Yapısı

```text
YG-Proje2/
├── .github/workflows/ci.yml                # Linux/macOS/Windows CI + PostgreSQL 213 test
├── .gitattributes                          # LF (.sh/.command/.desktop) & CRLF (.bat/.ps1) garantisi
├── docs/                                   # Basit/Teknik kılavuzlar + 10 proje analiz/test raporu
│   ├── BASIT-KILAVUZ.md                    # Terminal bilmeyen son kullanıcı rehberi
│   ├── TEKNIK-KILAVUZ.md                   # Geliştirici ve mimari kılavuzu (bu dosya)
│   ├── P2-01 .. P2-07, er-diyagrami-v1, iliskisel-sema-v1, ornek-sorgular.sql
│   └── butunluk-testleri.md, guvenlik-ve-veri-notu.md, entegrasyon-test-raporu.md
├── presentation/                           # 11 slaytlık .pptx & .pdf sunum + 6 ekran görüntüsü
├── scripts/                                # Platforma göre düzenlenmiş çift tıkla yaşam döngüsü araçları
│   ├── windows/                            # 8 adet çift tıklanabilir .bat dosyası
│   ├── macos/                              # 8 adet çift tıklanabilir .command başlatıcısı
│   ├── linux/                              # 8 adet .sh betiği + kisayollari-olustur.sh (.desktop üretici)
│   └── lib/                                # Dahili ortak kütüphaneler (common.{sh,ps1}, terminal-ac.sh, windows-ops.ps1)
└── src/
    ├── db/                                 # schema.sql, seed.sql
    ├── backend/                            # Express 4 API, repositories, routes, middleware, utils
    ├── frontend/                           # Vue 3 + Vite 6 SPA (0 harici CDN)
    └── tests/                              # integrity (100), sql-injection (103), integration (10)
```

---

## 8. Bilinen Eksikler ve Kapsam Sınırları

- **Ara Tablo Yazma Ekranları:** Öğrenci yetkinlik profili (`student_skills`) ve pozisyon beklenti haritası (`role_skills`) şu an `seed.sql` ile yüklenmekte olup arayüz üzerinden düzenleme ekranları bir sonraki sürüm için planlanmıştır.
- **Harici Firma Portalı:** Firma temsilcilerinin sisteme doğrudan giriş yapması kapsam dışındadır; firma/pozisyon beklentileri veri tutarlılığı için `Admin` üzerinden yönetilir.
