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
src/
  db/schema.sql, seed.sql        # Tablolar, kısıtlar, örnek veriler
  backend/                       # Express API (routes/, middleware/, db/, scripts/)
  frontend/                      # Vue arayüzü (views/, components/)
```

## Veritabanı Şeması

`students`, `skills`, `companies`, `positions` ve N:M ara tabloları `student_skills (student_id, skill_id, level 1-5)` ile
`position_skills (position_id, skill_id, min_level 1-5)`. Bileşik PK, FK, `NOT NULL`, `UNIQUE`, `CHECK (level BETWEEN 1 AND 5)` tanımlıdır.
Silme davranışı: öğrenci/pozisyon/firma silinince bağlı kayıtlar `CASCADE`; kullanımda olan yetkinlik silinemez (`RESTRICT`).

## Kurulum ve Çalıştırma (adım adım)

1. Depoyu klonlayın:
   ```bash
   git clone https://github.com/Thunder1200/YG-Proje2.git
   cd YG-Proje2
   ```
2. PostgreSQL'de boş bir veritabanı oluşturun:
   ```bash
   createdb -U postgres yg_proje2
   ```
3. Backend ayarları ve bağımlılıkları:
   ```bash
   cd src/backend
   cp .env.example .env        # Windows: copy .env.example .env  ve içindeki şifreyi düzenleyin
   npm install
   ```
4. Şema ve örnek verileri yükleyin (tekrar çalıştırılabilir, verileri sıfırlar):
   ```bash
   npm run db:setup
   ```
   (Alternatif: `psql -U postgres -d yg_proje2 -f ../db/schema.sql -f ../db/seed.sql`)
5. API'yi başlatın (http://localhost:3000):
   ```bash
   npm start
   ```
6. Yeni bir terminalde arayüzü başlatın (http://localhost:5173):
   ```bash
   cd src/frontend
   npm install
   npm run dev
   ```

## Kullanıcı Akışları

| Rol | Ekranlar |
| --- | --- |
| Öğrenci | Yetkinlik Profilim (CRUD + pozisyonla kıyaslama), Pozisyonları Keşfet, Pozisyonla Kıyasla |
| Firma/Sektör | Firmalar, Pozisyonlar ve Beklenen Yetkinlikler, Yetkinlik Sözlüğü |
| Staj Koordinatörü | Raporlar (talep, sektör uyumu, öğrenci-pozisyon uyumu), Öğrenciler |

## API Özeti

| Uç nokta | Açıklama |
| --- | --- |
| `GET/POST/PUT/DELETE /api/students`, `/skills`, `/companies`, `/positions` | CRUD (+ filtre parametreleri) |
| `/api/students/:id/skills`, `/api/positions/:id/skills` | N:M yetkinlik eşleşmeleri (GET/POST/PUT/DELETE) |
| `GET /api/analysis/gap?student_id=&position_id=` | Eşleşen / seviye eksiği / tamamen eksik yetkinlikler |
| `GET /api/reports/top-skills` | En çok talep edilen yetkinlikler (adet + ortalama seviye) |
| `GET /api/reports/sector-fit` | Sektör talebi vs. öğrenci seviyeleri |
| `GET /api/reports/readiness` | Öğrenci × pozisyon uyum yüzdeleri |

Filtreler: öğrenciler `q, department, skill_id, min_level, category`; pozisyonlar `q, company_id, sector, area, category, skill_id, min_level`;
firmalar `q, sector, city`; yetkinlikler `q, category`.
Hatalar Türkçe `{ "error": "..." }` gövdesiyle döner (400 doğrulama, 404 bulunamadı, 409 tekrar/ilişki çakışması).

## Bilinen Eksikler

- Kimlik doğrulama bilinçli olarak yoktur; roller yalnızca arayüz navigasyonudur.
- Otomatik test paketi yoktur; uçtan uca doğrulama elle/script ile yapılmıştır.
