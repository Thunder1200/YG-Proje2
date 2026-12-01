# Staj ve Sektör Yetkinlik Haritası

## Proje Amacı

Öğrencilerin yetkinlik seviyeleri ile firmaların staj pozisyonlarında beklediği minimum seviyeleri ilişkisel bir veritabanında tutup;
dinamik filtreleme, **yetkinlik boşluğu (gap) analizi** ve **karar destekleyici raporlar** sunan bir web uygulamasıdır.
Odak noktası görsellik değil; güçlü ilişkisel tasarım, veri bütünlüğü, N:M ilişkiler ve ham/açıklanabilir SQL sorgularıdır.

## Grup Üyeleri ve Roller

| Ad Soyad | Rol | Sorumluluk Alanı |
| --- | --- | --- |
| Onur Uzun | Lider | Proje yönetimi, koordinasyon ve kod gözden geçirme |
| Sümeyye Erbay | Analist | Gereksinim analizi, veri ve sistem tasarımı |
| Tunahan Akargül | Test/Kalite | Test senaryoları, hata takibi ve kalite güvence |
| Fatih Ulupınar | Dokümantasyon/Sunum | Proje dokümantasyonu, raporlama ve sunum hazırlığı |

## Teknolojiler

- **Frontend:** Vue 3 (Vite, Vue Router)
- **Backend:** Node.js + Express (`pg` ile ham, parametreli SQL)
- **Veritabanı:** PostgreSQL 13+


## Klasör Yapısı

```
docs/                            # Analiz ve test dokümanları
src/
  db/schema.sql, seed.sql        # Tablolar, kısıtlar, sentetik örnek veri
  backend/                       # Express API (routes/, repositories/, middleware/)
  frontend/                      # Vue arayüzü (views/, components/)
  tests/                         # Bütünlük ve SQL injection testleri
```

## Veritabanı Şeması

`users`, `sectors`, `companies`, `career_roles`, `skills` ile N:M ara tabloları `role_skills` (pozisyon-yetkinlik, `required_level`),
`student_skills` (öğrenci-yetkinlik, `proficiency_level`) ve `internship_skills`; ayrıca `internships` tablosu.
PK, FK, `NOT NULL`, `UNIQUE` ve `CHECK (... BETWEEN 1 AND 5)` kısıtları `src/db/schema.sql` içinde tanımlıdır.

## Kurulum ve Çalıştırma (adım adım)

1. Depoyu klonlayın:
   ```bash
   git clone https://github.com/Thunder1200/YG-Proje2.git
   cd YG-Proje2
   ```
2. PostgreSQL'de boş bir veritabanı oluşturun ve şema ile örnek verileri yükleyin:
   ```bash
   createdb -U postgres yg_proje2
   psql -U postgres -d yg_proje2 -f src/db/schema.sql
   psql -U postgres -d yg_proje2 -f src/db/seed.sql
   ```
3. Backend ayarları ve çalıştırma (http://localhost:3000):
   ```bash
   cd src/backend
   cp .env.example .env        # Windows: copy .env.example .env  ve içindeki PGPASSWORD'ü düzenleyin
   npm install
   npm start
   ```
4. Yeni bir terminalde arayüzü başlatın (http://localhost:5173, `/api` istekleri backend'e yönlendirilir):
   ```bash
   cd src/frontend
   npm install
   npm run dev
   ```

## Kullanıcı Akışları

| Rol | Ekranlar |
| --- | --- |
| Öğrenci | Pozisyon/sektörle yetkinlik kıyaslama (gap analizi), Pozisyonları Keşfet, Staj Kayıtlarım |
| Admin (Katalog) | Firmalar, Pozisyonlar, Yetkinlik Sözlüğü (CRUD + filtreler) |
| Danışman / Koordinatör | Raporlar (en çok talep edilen yetkinlikler, öğrenci yetkinlik boşlukları), Tüm Stajlar, Çoklu Filtreleme (JOIN) |

## API Özeti

| Uç nokta | Açıklama |
| --- | --- |
| `/api/companies`, `/api/skills`, `/api/roles`, `/api/internships` | CRUD + filtreler (`q`, `sector_id`, `city`, `company_size`, `category`, `seniority_target`, `student_id`, `company_id`, `role_id`, `status`, `work_mode`) |
| `GET /api/explore/meta`, `/student-skills`, `/role-skills`, `/internship-skills` | Çoklu tablo (JOIN) sorguları ve gelişmiş filtreleme uç noktaları |
| `GET /api/reports/options` | Arayüz seçim kutuları (öğrenci, sektör, pozisyon) |
| `GET /api/reports/skill-gap?student_id=&role_id=` (veya `sector_id=`) | Yetkinlik boşluğu analizi: eşleşen / seviye eksiği / tamamen eksik |
| `GET /api/reports/top-skills` | En çok talep edilen yetkinlikler |
| `GET /api/reports/student-gaps` | Öğrenci yetkinlik boşlukları ve hazırlık özeti |

Hatalar Türkçe `{ "error": "..." }` gövdesiyle döner.

## Demo Bilgisi ve Ekran Görüntüleri

- **Yerel Demo Adresi:** `http://localhost:5173` (Backend API: `http://localhost:3000/api/health`)
- **Örnek Veriler:** Tamamen sentetik/anonim kayıtlar (`src/db/seed.sql` — 6 öğrenci, 5 sektör, 6 sentetik firma, 8 pozisyon, 20 yetkinlik, 6 staj)
- **Ekran Görüntüleri:** Final sunumu (`presentation/`) aşamasında eklenecektir.

## Bilinen Eksikler

- Kimlik doğrulama bilinçli olarak yoktur; roller yalnızca arayüz navigasyonudur.
- Öğrenci yetkinlik profili (`student_skills`) ve pozisyon beklentileri (`role_skills`) için henüz yazma uçları ve arayüz yoktur; bu veriler seed ile gelir.