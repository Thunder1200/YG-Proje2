# Güvenli Sorgu ve Hassas Veri Kontrol Notu

> **Issue:** [P2-14] Güvenli sorgu ve hassas veri tedbirlerinin uygulanması (#17) — Final Senkronizasyon (#44, #45, #48)
> **Bölüm:** Yazılım Geliştirme (Fen Fakültesi, KTÜ)
> **Kapsam:** `src/backend` (Express API, JWT/RBAC ve veri erişim katmanı), `src/db/schema.sql`, `src/db/seed.sql`, depo geçmişi.
> **Yöntem:** (1) Kaynak kodun satır satır incelenmesi, (2) çalışan API'ye gerçek SQL Injection saldırı dizgileri gönderilerek dinamik doğrulama, (3) örnek verinin ve depo geçmişinin tarama ile incelenmesi.

## 1. Sonuç Özeti

| Tamamlanma ölçütü | Sonuç | Kanıt |
|---|---|---|
| Kullanıcı girdisi SQL metnine doğrudan birleştirilmiyor; parametreli sorgu kullanılıyor | ✅ Doğrulandı | Bölüm 2 (kod denetimi — 51 `query()` noktası), Bölüm 3 (103 saldırı/güvenlik vakası, 103 geçti) |
| `seed.sql` ve test kayıtlarında gerçek kişiye ait özel veri yok | ✅ Onaylandı | Bölüm 4 |
| Çıktı PR ile `docs/` klasörüne ekleniyor | ✅ | `docs/guvenlik-ve-veri-notu.md` |

Kritik veya yüksek öncelikli bir bulgu **yoktur**. Gerçek veriye geçmeden önce ele alınması gereken düşük öncelikli gözlemler Bölüm 6'dadır.

## 2. Parametreli Sorgu Denetimi (Kod İncelemesi)

### 2.1 Tek erişim noktası

Veritabanına yalnızca `src/backend/db/pool.js` içindeki `pool` üzerinden erişilir ve sorgular `query(text, params)` sarmalayıcısı ile çalıştırılır. `repositories/` dışındaki hiçbir dosyada (rotalar, ara katman, `app.js`, `server.js`) sorgu çalıştıran kod yoktur; rotalar yalnızca repository fonksiyonlarını çağırır. `eval`, `new Function`, `child_process` ve `sql += ...` biçiminde dize birleştirme kullanımı **bulunmamıştır**.

### 2.2 Sorgu envanteri

| Dosya | `query()` çağrısı | Dinamik SQL parçası | Güvenlik gerekçesi |
|---|---|---|---|
| `repositories/companyRepository.js` | 5 | `WHERE` koşulları, `UPDATE ... SET` | Değerler `$1, $2, …` yer tutucularıyla gönderilir |
| `repositories/roleRepository.js` | 5 | `WHERE` koşulları, `UPDATE ... SET` | Aynı |
| `repositories/skillRepository.js` | 5 | `WHERE` koşulları, `UPDATE ... SET` | Aynı |
| `repositories/internshipRepository.js` | 6 | `WHERE` koşulları, `UPDATE ... SET`, `isStudentUser` | Aynı |
| `repositories/exploreRepository.js` | 7 | Çoklu `JOIN` + `WHERE` koşulları (`ESCAPE '\'`) | Aynı |
| `repositories/reportRepository.js` | 18 | `WHERE`/`AND` koşulları | Aynı |
| `repositories/userRepository.js` | 4 | Giriş (`email`/`username`/`student_number`), çapraz tekillik ve öğrenci ekleme | Aynı |
| `db/pool.js` | 1 (`SELECT NOW()`) | Yok | Sabit sorgu |
| **Toplam** | **51** | | |

### 2.3 Metin olarak birleştirilen her parçanın incelenmesi

SQL metnine `${...}` ile eklenen tüm parçalar tek tek incelenmiştir. Hiçbirinde kullanıcı girdisi yoktur:

1. **Yer tutucu numaraları** — `$${params.length}`: yalnızca bir tamsayı (`$1`, `$2` …) üretir. Kullanıcı değeri `params` dizisine ayrı olarak eklenir.
2. **Koşul listeleri** — `conditions.join(' AND ')`, `roleConditions.join(' AND ')`: listedeki her öğe koda yazılmış sabit bir metindir (ör. `c.city = $2`); kullanıcı verisi içermez.
3. **`UPDATE ... SET ${col} = $n` sütun adları** — en kritik nokta, çünkü sütun adı yer tutucu ile bağlanamaz. `col` her zaman, her repository dosyasının başındaki sabit `UPDATABLE_COLUMNS` listesinden gelir; istek gövdesinden gelen anahtarlar bu listede aranır ama SQL'e **asla kopyalanmaz**:
   - `companies`: `name, sector_id, city, company_size, website`
   - `career_roles`: `sector_id, title, description, seniority_target`
   - `skills`: `name, category, description`
   - `internships`: `student_id, company_id, role_id, start_date, end_date, work_mode, status, overall_rating, summary`
4. **`ILIKE` arama** — `%${escapeLikePattern(filters.q)}%` ifadesi SQL metnine değil, **parametre değerine** eklenir (`params.push(...)`) ve sorguda `ESCAPE '\'` kullanılır; böylece hem SQL enjeksiyonu hem de `%`/`_` joker karakterlerinin kötüye kullanımı engellenir.
5. **Rapor yan tümceleri** — `categoryClause`, `sectorRoleClause`, `LIMIT $${limitParamIdx}`: yalnızca sabit metin + yer tutucu numarası içerir.
6. Kalan `${...}` kullanımları (`reportRepository.js` satır 29–35, 218, 380, 607) SQL değil, kullanıcıya dönen **Türkçe öneri/özet metinleridir**.

### 2.4 Giriş doğrulaması (ek savunma katmanı)

Parametreli sorgulara ek olarak rotalar girdiyi sorguya girmeden önce doğrular: `id`, `student_id`, `limit` gibi sayısal alanlar `parsePositiveInt()` ile pozitif tamsayıya zorlanır (`1 OR 1=1` gibi değerler 400 ile reddedilir), `category` değeri izin listesine (`ALLOWED_SKILL_CATEGORIES`) karşı denetlenir, `limit` en fazla 50'dir. Bu katman savunmanın birincil değil **ikincil** hattıdır; asıl koruma parametreli sorgulardır.

## 3. Dinamik Doğrulama: SQL Injection Saldırı Testleri

Kod incelemesini kanıtlamak için `src/tests/sql-injection.test.mjs` yazıldı. Betik gerçek bir PostgreSQL test veritabanında API'yi çalıştırır, saldırı dizgilerini gönderir ve her vakada üç şeyi doğrular: (1) sunucu 500 ile çökmez, yani SQL sözdizimi hatası oluşmaz, (2) saldırı filtreyi "tümünü getir" hâline getirmez, (3) tüm tabloların satır sayıları saldırı öncesi ve sonrası aynıdır.

**Kullanılan saldırı dizgileri:** `' OR '1'='1`, `x' --`, `x'; DROP TABLE users; --`, `x' UNION SELECT ... password_hash ... FROM users --`, `x'; SELECT pg_sleep(5); --`.

| Grup | Hedef | Vaka | Geçen |
|---|---|---|---|
| A | 14 metin tabanlı GET filtresi × 5 saldırı dizgisi (`companies`: q/city/company_size, `skills`: q/category, `roles`: q/seniority_target, `internships`: status/work_mode, `reports/top-skills`: category, `explore/*`: q/department) | 70 | 70 |
| B | Sayısal alanlara ve yol parametrelerine enjeksiyon (`/api/companies/1 OR 1=1`, `limit=5;SELECT pg_sleep(5)`, `explore` sayısal filtreleri …) — **400 beklenir** | 11 | 11 |
| C | `POST /api/skills` gövdesinde saldırı dizgisi (kalıcı/stored enjeksiyon): değer **düz metin olarak aynen saklanmalı**, başka tablo etkilenmemeli | 5 | 5 |
| D | `PUT` ile sütun adı enjeksiyonu ve yetkisiz sütun (`{"name = 'pwned' WHERE 1=1 --": "x"}`, `{"id": 999}`) — **400 beklenir**, alanlar yok sayılır | 2 | 2 |
| E | `ILIKE` joker kaçışı (`?q=%`, `?q=___`) ve tekrarlı query parametresi (HPP) reddi | 4 | 4 |
| F | `POST /api/auth/login` kimlik doğrulama uç noktasında 5 SQLi saldırı dizgisi — **401 beklenir**, token üretilmez | 5 | 5 |
| G | `POST /api/students` yeni öğrenci ekleme uç noktasında 5 SQLi saldırı dizgisi (kalıcı/stored) — düz metin saklanır, başka tablo etkilenmez, temizlenir | 5 | 5 |
| Son | Son durum: `users` tablosu ve 12/12 `scrypt` parola özetleri bozulmadı | 1 | 1 |
| **Toplam** | | **103** | **103** |

**Testin gerçekten saldırıyı yakaladığının kanıtı (mutasyon denemesi):** `companyRepository.js` içindeki arama koşulu geçici olarak savunmasız hâle getirildi (`ILIKE '%${filters.q}%'`, dize birleştirme). Aynı test seti bu durumda **4 vakada başarısız oldu**: `' OR '1'='1` filtreyi tüm kayıtları döndüren hâle getirdi (SQLI-01), diğer üç saldırı dizgisi ise PostgreSQL sözdizimi hatası ve 500 ürettirdi (SQLI-03, 04, 05). Değişiklik ardından geri alındı ve depodaki gerçek kod değiştirilmedi. Yani 103/103 sonucu "test hiçbir şeyi yakalamıyor" durumundan kaynaklanmamaktadır.

### Nasıl tekrar çalıştırılır?

```bash
createdb -U postgres yg_test                      # GERÇEK verinizde çalıştırmayın
psql -U postgres -d yg_test -v ON_ERROR_STOP=1 -f src/db/schema.sql
psql -U postgres -d yg_test -v ON_ERROR_STOP=1 -f src/db/seed.sql
cd src/backend && npm install
PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD=sifreniz PGDATABASE=yg_test node ../tests/sql-injection.test.mjs

# veya proje kök dizininden hazır betikle tüm 213 testi çalıştırın:
# Windows: scripts\windows\testleri-calistir.bat   |   macOS & Linux: ./scripts/linux/testleri-calistir.sh
```

## 4. Test Verisinin Anonimliği

### 4.1 `src/db/seed.sql` incelemesi

| Veri | Bulgu | Değerlendirme |
|---|---|---|
| Kullanıcı adları (`users.full_name`) | `Öğrenci 01` … `Öğrenci 10`, `Danışman 01`, `Sistem Yöneticisi 01` (12 kayıt) | Numaralı rol etiketleri; gerçek kişi adı yok |
| E-postalar | `ogrenci01@example.com` … `admin01@example.com` (12 adet) | RFC 2606 ayrılmış alan adı (`example.com`), kişiye bağlanamaz |
| Parola özetleri | `scrypt$<salt>$<hash>` (Node.js `crypto.scrypt`, 12 kayıt) | Her demo hesap için ayrı rastgele tuzlu gerçek `scrypt` özeti (`Ogrenci123!`, `Danisman123!`, `Admin123!`); düz metin saklanmaz |
| Firmalar | `Alfa Sentetik Yazılım A.Ş.` … `Teta Siber Savunma Ltd.` (8 adet) | Yunan harfi/“Sentetik” adlı kurgusal kurumlar |
| Web siteleri | `https://*.example.com` (8 adet) | `example.com` RFC 2606 ile ayrılmış belge alanıdır |
| Staj özetleri (`internships.summary`) | Teknik, kişisiz tek cümleler (10 kayıt) | Kişi/firma tanımlayan bilgi yok |
| Bölümler ve sınıflar | `Bilgisayar Mühendisliği`, `1.–4. sınıf` vb. | Genel akademik bilgiler; tek başına kimliklendirmez |

Dosyanın başlığı da tüm verinin sentetik olduğunu belirtir.

### 4.2 Depo genelinde tarama

- **E-posta adresleri:** `*.sql, *.js, *.md, *.json, *.example` dosyalarında yalnızca `seed.sql` ve testlerdeki `@example.com` adresleri bulundu.
- **Telefon / TC kimlik no benzeri örüntüler** (11 haneli sayı, `+90 5xx`, `05xx`): **bulunmadı**.
- **Takip edilen gizli dosyalar:** yalnızca `src/backend/.env.example`; içinde `PGPASSWORD=buraya_yerel_sifrenizi_yazin` yer tutucusu var, gerçek bir parola yok. `.gitignore` `.env` ve `.env.*` dosyalarını (örnek hariç) dışarıda bırakıyor.
- **Git geçmişi:** `.env`, `*.pem` veya benzeri bir dosyanın hiç eklenmediği ve `password` içeren eklenen satırların yalnızca `process.env.PGPASSWORD` okuması olduğu görüldü.
- **Test kayıtları:** `src/tests/sql-injection.test.mjs` yalnızca saldırı dizgileri üretir ve oluşan kayıtları test sonunda siler. #16 kapsamındaki `integrity.test.mjs` (ayrı PR) ise yalnızca `example.com` alanlı veya açıkça kurgusal değerler (`Test Firma`, `API Geçerli Firma`) kullanır ve kayıtlarını `ROLLBACK`/silme ile geri alır.

### 4.3 Veri minimizasyonu (API ne döndürüyor?)

- `users.password_hash` sütunu **API yanıtlarının hiçbirinde dışarı döndürülmez** (`/api/auth/login`, `/api/auth/me` ve `/api/students` yalnızca güvenli profil alanlarını döner).
- `users.email`, `username` ve `student_number` alanları yalnızca kimlik doğrulama yanıtlarında oturum sahibine (`/api/auth/login`, `/api/auth/me`) ve yetkili yeni kayıt yanıtında (`POST /api/students`) döner.
- Raporlar ve `/api/reports/options` öğrenci için yalnızca `id, full_name, department, grade_level` döndürür; öğrenci rolü `/api/reports/options` içinde yalnızca kendi kaydını görür (yatay izolasyon).
- Beklenmeyen (500) hatalarda istemciye ayrıntı verilmez; yalnızca genel mesaj döner, ayrıntı sunucu günlüğüne yazılır.

## 5. Güçlü Yönler

- Tüm sorgular tek katmanda (`repositories/`) toplanmış, tek bir `query()` sarmalayıcısından geçiyor.
- Dinamik sütun adı gerektiren yerde (UPDATE) sabit izin listesi kullanılıyor.
- İkinci savunma hattı olarak girdi doğrulaması (`parsePositiveInt`, kategori izin listesi, `limit` üst sınırı) mevcut.
- Şema düzeyinde `CHECK`, `NOT NULL`, `UNIQUE` ve FK kısıtları bozuk veriyi veritabanında da engelliyor (bkz. `docs/butunluk-testleri.md`).
- Sır yönetimi doğru: ortam değişkenleri `.env` içinde, depoda yalnızca yer tutucu.

## 6. Gözlemler ve Öneriler

Aşağıdakilerin hiçbiri bir SQL Injection veya veri sızıntısı zafiyeti değildir; gerçek verilerle canlıya çıkmadan önce değerlendirilmesi önerilen konulardır. Bu PR'da kod veya veri değiştirilmemiştir.

| No | Öncelik | Gözlem | Durum / Öneri |
|---|---|---|---|
| O-01 | Düşük | Seed e-postaları başlangıçta `example.edu.tr` kullanıyordu. | ✅ **Uygulandı:** Tüm seed e-postaları RFC 2606 `@example.com` alanına çekildi. |
| O-02 | Bilgi | `?q=` aramasında `%` ve `_` karakterlerinin `ILIKE` joker karakteri olarak çalışması. | ✅ **Uygulandı:** Tüm 7 `ILIKE` sorgusuna `escapeLikePattern()` + `ESCAPE '\'` eklendi (`SQLI-89..91`). |
| O-03 | Orta (canlıya çıkmadan önce) | CORS kısıtlaması, HTTP güvenlik başlıkları, kimlik doğrulama ve hız sınırlama. | ✅ **Uygulandı:** `CORS_ORIGIN` kısıtlaması, HTTP güvenlik başlıkları (`nosniff`, `DENY`, `Referrer-Policy`, `CSP`), asenkron tuzlu `scrypt` + zamanlama eşitliği, HS256 JWT (`requireAuth`/`requireRole`) ve `/api/auth/login` bellek içi hız sınırlaması (`429`) eklendi. |
| O-04 | Düşük | `/api/reports/options` öğrencilerin sentetik `full_name`, `department`, `grade_level` bilgisini döndürür. | ✅ **Uygulandı:** Uç nokta `requireAuth` ile korunur; `student` rolü yalnızca kendi kaydını görür (`advisor`/`admin` tüm öğrencileri görür). |
| O-05 | Düşük | Kısıt ihlali hata yanıtlarında PostgreSQL `constraint` adının üretimde görünmesi. | ✅ **Uygulandı:** `errorHandler.js` ve `students.js` `constraint` alanını yalnızca `NODE_ENV !== 'production'` ortamında döndürür. |

## 7. Sonuç

Uygulamadaki tüm SQL sorguları (**51 çağrı noktası**) kullanıcı girdisini **parametre olarak** bağlamaktadır; metne eklenen parçalar yalnızca sabit metin, yer tutucu numarası veya sabit izin listesinden gelen sütun adıdır. Bu, hem kod incelemesiyle hem de **103 saldırı ve güvenlik vakasının tamamının** başarıyla geçtiği dinamik testle doğrulanmıştır. `seed.sql` ve test kayıtlarında gerçek kişiye ait veri bulunmamaktadır; tüm veriler sentetik ve anonimdir.
