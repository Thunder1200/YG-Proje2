# P2-07: Veritabanı Normalizasyon Analizi (1NF – 3NF)

**Proje:** Staj ve Sektör Yetkinlik Haritası (`YG-Proje2`)  
**Bölüm:** Yazılım Geliştirme (Fen Fakültesi, KTÜ)  
**İlgili Issue:** #10 (`[P2-07] Normalizasyon analizinin yapılması (1NF – 3NF)`)  
**Kaynak Şema:** `src/db/schema.sql` (PostgreSQL 13+, 9 tablo — Final Sürüm)

---

## 1. Amaç ve Yöntem

Bu belge, **Staj ve Sektör Yetkinlik Haritası** uygulamasının ilişkisel veritabanı tasarımının **0NF (normalleştirilmemiş yapı)** aşamasından başlayarak **1. Normal Form (1NF)**, **2. Normal Form (2NF)** ve **3. Normal Form (3NF)** kurallarına nasıl ulaştırıldığını; tekrarlayan grupların, kısmi bağımlılıkların ve geçişli bağımlılıkların hangi gerekçelerle ortadan kaldırıldığını göstermektedir.

Normalizasyonun temel hedefleri:
- **Veri tekrarını (redundancy)** en aza indirmek,
- **Ekleme (insertion), güncelleme (update) ve silme (deletion) anomalilerini** önlemek,
- `PK`, `FK`, `UNIQUE`, `NOT NULL` ve `CHECK` kısıtlarıyla referans ve alan bütünlüğünü veritabanı katmanında garanti altına almak.

---

## 2. Normalleştirilmemiş Başlangıç Yapısı (0NF — Kavramsal Örnek)

Normalizasyon öncesinde tüm staj, öğrenci, firma, pozisyon ve yetkinlik bilgilerinin tek bir geniş tabloda toplandığı varsayılsın:

```text
StajYetkinlikHam (
    student_id, student_name, student_email, department, grade_level,
    student_skills_list,          -- Örn: "Vue.js (3), JavaScript (4), Git (3)"  [Tekrarlayan grup]
    company_name, company_city, company_size, sector_name,
    role_title, seniority_target,
    role_required_skills_list,    -- Örn: "Vue.js (3, must_have), SQL (4, must_have)" [Tekrarlayan grup]
    start_date, end_date, work_mode, status, overall_rating, summary,
    internship_used_skills_list   -- Örn: "Node.js (4), PostgreSQL (3)" [Tekrarlayan grup]
)
```

### 0NF Yapısındaki Temel Sorunlar
1. **Çok değerli / tekrarlayan gruplar:** Bir öğrencinin birden fazla yetkinliği, bir pozisyonun birden fazla beklenen yetkinliği ve bir stajda kullanılan birden fazla teknoloji tek hücrede veya tekrar eden sütunlarda tutulmak zorunda kalır.
2. **Ekleme anomalisi:** Henüz stajı olmayan bir öğrenci veya stajyeri olmayan yeni bir firma/pozisyon sisteme kaydedilemez.
3. **Güncelleme anomalisi:** Bir sektörün adı ya da bir firmanın şehri değiştiğinde ilgili tüm staj satırlarının tek tek güncellenmesi gerekir; aksi hâlde tutarsız veri oluşur.
4. **Silme anomalisi:** Bir staj kaydı silindiğinde o firma, pozisyon veya yetkinlik bilgisi sistemden tamamen kaybolabilir.

---

## 3. Birinci Normal Form (1NF) — Atomiklik ve Tekrarlayan Grupların Ayrıştırılması

### 1NF Kuralı
- Her sütun yalnızca **atomik (bölünemez)** tek bir değer içermelidir.
- **Tekrarlayan gruplar** (çok değerli alanlar veya `skill_1, skill_2, ...` biçimindeki sütunlar) ayrı tablolara taşınmalıdır.
- Her tablonun benzersiz bir **Birincil Anahtarı (Primary Key)** bulunmalıdır.

### Uygulanan 1NF Dönüşümleri
| Tekrarlayan Grup (0NF) | Ayrıştırılan Yeni Tablo (1NF) | Birincil Anahtar (PK) | Atomik Nitelikler |
| --- | --- | --- | --- |
| Öğrencinin sahip olduğu yetkinlikler ve seviyeleri | `student_skills` | `(user_id, skill_id)` | `proficiency_level` (1–5), `acquired_via`, `updated_at` |
| Pozisyonun beklediği yetkinlikler, seviyeler ve önem dereceleri | `role_skills` | `(role_id, skill_id)` | `required_level` (1–5), `importance` |
| Staj sırasında kullanılan/kazanılan yetkinlikler | `internship_skills` | `(internship_id, skill_id)` | `usage_level` (1–5) |
| Öğrencinin birden fazla staj yapabilmesi | `internships` | `id` | `start_date`, `end_date`, `work_mode`, `status`, `overall_rating`, `summary` |

Bu ayrıştırma sonucunda tüm tablolardaki her hücre tek bir atomik değer taşır ve satırlar birincil anahtarlarla benzersiz şekilde tanımlanır.

---

## 4. İkinci Normal Form (2NF) — Kısmi Bağımlılıkların Giderilmesi

### 2NF Kuralı
- Tablo **1NF** olmalıdır.
- Bileşik birincil anahtara (`Composite PK`) sahip tablolarda anahtar dışı hiçbir sütun, birincil anahtarın yalnızca bir parçasına **kısmi bağımlı (partial dependency)** olmamalıdır; tüm anahtar dışı sütunlar birincil anahtarın **tamamına** bağımlı olmalıdır.

### Kısmi Bağımlılık Analizi ve Çözüm
Şemamızda bileşik birincil anahtara sahip **3 ara (N:M) tablo** vardır:

1. **`role_skills(role_id, skill_id)`**
   - Eğer pozisyon adı (`title`) veya yetkinlik adı (`skill_name`, `category`) bu tabloda tutulsaydı:
     - `role_id -> title, seniority_target` (kısmi bağımlılık — `skill_id`'ye bağlı değil)
     - `skill_id -> skill_name, category` (kısmi bağımlılık — `role_id`'ye bağlı değil)
   - **Çözüm:** Pozisyon bilgileri `career_roles(id)` tablosuna, yetkinlik bilgileri `skills(id)` tablosuna ayrıldı. `role_skills` içinde yalnızca ikili ilişkiye ait `required_level` ve `importance` bırakıldı:
     - `(role_id, skill_id) -> required_level, importance` (tam işlevsel bağımlılık)

2. **`student_skills(user_id, skill_id)`**
   - Eğer öğrenci adı/bölümü veya yetkinlik kategorisi burada tutulsaydı:
     - `user_id -> full_name, email, department, grade_level` (kısmi bağımlılık)
     - `skill_id -> name, category` (kısmi bağımlılık)
   - **Çözüm:** Kullanıcı nitelikleri `users(id)` tablosuna, yetkinlik nitelikleri `skills(id)` tablosuna ayrıldı. `student_skills` içinde yalnızca öğrenci–yetkinlik eşleşmesine özgü alanlar bırakıldı:
     - `(user_id, skill_id) -> proficiency_level, acquired_via, updated_at` (tam işlevsel bağımlılık)

3. **`internship_skills(internship_id, skill_id)`**
   - Eğer staj tarihleri/firması veya yetkinlik adı burada tutulsaydı kısmi bağımlılık oluşurdu.
   - **Çözüm:** Staj bilgileri `internships(id)` tablosunda, yetkinlik sözlüğü `skills(id)` tablosunda tutuldu. `internship_skills` içinde yalnızca bu ikiliye bağlı kullanım düzeyi kaldı:
     - `(internship_id, skill_id) -> usage_level` (tam işlevsel bağımlılık)

Tekil birincil anahtarlı varlık tabloları (`users`, `sectors`, `companies`, `career_roles`, `skills`, `internships`) tek sütunlu PK'ye (`id`) sahip olduklarından kısmi bağımlılık içermezler ve doğrudan 2NF'yi sağlarlar.

---

## 5. Üçüncü Normal Form (3NF) — Geçişli Bağımlılıkların Giderilmesi

### 3NF Kuralı
- Tablo **2NF** olmalıdır.
- Anahtar dışı hiçbir sütun, bir başka anahtar dışı sütun üzerinden birincil anahtara **geçişli bağımlı (transitive dependency)** olmamalıdır (`PK -> X -> Y` biçiminde bir zincir bulunmamalıdır).

### Tespit Edilen Geçişli Bağımlılıklar ve Uygulanan Ayrıştırmalar

1. **Firma → Sektör Geçişli Bağımlılığı (`companies` ↔ `sectors`)**
   - *Sorun:* Sektör adı ve açıklaması `companies` içinde tutulsaydı `company_id -> sector_name -> sector_description` geçişli bağımlılığı oluşur ve aynı sektör adı her firmada tekrarlanırdı.
   - *Çözüm:* Sektör varlığı `sectors(id, name, description, created_at)` tablosuna ayrıldı; `companies` yalnızca `sector_id` yabancı anahtarını tutar.

2. **Pozisyon → Sektör Geçişli Bağımlılığı (`career_roles` ↔ `sectors`)**
   - *Sorun:* Sektör açıklaması `career_roles` içinde tutulsaydı `role_id -> sector_id -> sector_name, sector_description` geçişli bağımlılığı oluşurdu.
   - *Çözüm:* `career_roles` yalnızca `sector_id` FK'si ile `sectors` tablosuna bağlandı (`UNIQUE (sector_id, title)` ile aynı sektörde başlık tekilliği korundu).

3. **Staj → Firma / Öğrenci / Pozisyon Geçişli Bağımlılıkları (`internships` ↔ `users`, `companies`, `career_roles`)**
   - *Sorun:* Staj tablosunda `company_city`, `company_size`, `student_department` veya `role_title` gibi alanlar doğrudan tutulsaydı:
     - `internship_id -> company_id -> city, company_size, sector_id`
     - `internship_id -> student_id -> full_name, department, grade_level`
     - `internship_id -> role_id -> title, seniority_target`
     şeklinde geçişli bağımlılıklar doğardı.
   - *Çözüm:* `internships` tablosu yalnızca `student_id`, `company_id`, `role_id` yabancı anahtarlarını ve doğrudan staj kaydının kendisine ait atomik nitelikleri (`start_date`, `end_date`, `work_mode`, `status`, `overall_rating`, `summary`) saklar. İlişkili adlar ve detaylar çalışma zamanında `JOIN` ile elde edilir.

4. **Yetkinlik Sözlüğü Ayrıştırması (`skills`)**
   - *Sorun:* Yetkinlik kategorisi ve açıklaması, kullanıldığı her rol/öğrenci/staj kaydında tekrarlanırsa güncelleme anomalisi doğar.
   - *Çözüm:* Yetkinlikler `skills(id, name, category, description, created_at)` sözlük tablosunda tekilleştirildi (`name UNIQUE`).

---

## 6. Tablo Bazlı İşlevsel Bağımlılıklar (Functional Dependencies)

| Tablo | Birincil Anahtar (PK) | Aday Anahtarlar (UNIQUE) | İşlevsel Bağımlılıklar (FD) |
| --- | --- | --- | --- |
| `users` | `id` | `email`, `username` *(opsiyonel)*, `student_number` *(opsiyonel)* | `id -> full_name, username, student_number, email, password_hash, role, department, grade_level, created_at, updated_at`<br>`email -> id, full_name, username, student_number, password_hash, role, department, grade_level, created_at, updated_at` |
| `sectors` | `id` | `name` | `id -> name, description, created_at`<br>`name -> id, description, created_at` |
| `companies` | `id` | `name` | `id -> name, sector_id, city, company_size, website, created_at`<br>`name -> id, sector_id, city, company_size, website, created_at` |
| `career_roles` | `id` | `(sector_id, title)` | `id -> sector_id, title, description, seniority_target, created_at`<br>`(sector_id, title) -> id, description, seniority_target, created_at` |
| `skills` | `id` | `name` | `id -> name, category, description, created_at`<br>`name -> id, category, description, created_at` |
| `role_skills` | `(role_id, skill_id)` | — | `(role_id, skill_id) -> required_level, importance` |
| `student_skills` | `(user_id, skill_id)` | — | `(user_id, skill_id) -> proficiency_level, acquired_via, updated_at` |
| `internships` | `id` | — | `id -> student_id, company_id, role_id, start_date, end_date, work_mode, status, overall_rating, summary, created_at` |
| `internship_skills` | `(internship_id, skill_id)` | — | `(internship_id, skill_id) -> usage_level` |

---

## 7. 1NF – 3NF Özet Gerekçe Tablosu

| # | Tablo Adı | PK | 1NF | 2NF | 3NF | Gerekçe Özeti |
| --- | --- | --- | :---: | :---: | :---: | --- |
| 1 | `users` | `id` | ✓ | ✓ | ✓ | Tüm alanlar atomik; tekil PK nedeniyle kısmi bağımlılık yok; anahtar dışı sütunlar yalnızca kullanıcıya bağlı (bölüm adı düz metin olarak MVP kapsamında basit niteliktir, ayrı fakülte/bölüm alt nitelikleri tutulmadığından geçişli bağımlılık oluşturmaz). |
| 2 | `sectors` | `id` | ✓ | ✓ | ✓ | Sektör adı tekil (`UNIQUE`), tekrarlayan grup veya geçişli bağımlılık yok. |
| 3 | `companies` | `id` | ✓ | ✓ | ✓ | Sektör bilgisi `sectors` tablosuna ayrılarak `sector_id` FK ile bağlandı; geçişli bağımlılık giderildi. |
| 4 | `career_roles` | `id` | ✓ | ✓ | ✓ | Pozisyonun beklediği yetkinlikler `role_skills`'e, sektör detayları `sectors`'a ayrıldı; `(sector_id, title)` tekilliği korundu. |
| 5 | `skills` | `id` | ✓ | ✓ | ✓ | Yetkinlik adı tekil (`UNIQUE`), kategori `CHECK` ile kontrollü, tüm alanlar yalnızca `id`'ye bağlı. |
| 6 | `role_skills` | `(role_id, skill_id)` | ✓ | ✓ | ✓ | Rol–yetkinlik N:M tekrarlayan grubu ayrıştırıldı; `required_level` ve `importance` bileşik PK'nin tamamına bağımlı. |
| 7 | `student_skills` | `(user_id, skill_id)` | ✓ | ✓ | ✓ | Öğrenci–yetkinlik N:M tekrarlayan grubu ayrıştırıldı; `proficiency_level`, `acquired_via` ve `updated_at` bileşik PK'nin tamamına bağımlı. |
| 8 | `internships` | `id` | ✓ | ✓ | ✓ | Öğrenci, firma ve pozisyon detayları FK ile referanslanıyor; staj yetkinlikleri `internship_skills`'e ayrıldı; yalnızca staja ait atomik alanlar tutuluyor. |
| 9 | `internship_skills` | `(internship_id, skill_id)` | ✓ | ✓ | ✓ | Staj–yetkinlik N:M tekrarlayan grubu ayrıştırıldı; `usage_level` bileşik PK'nin tamamına bağımlı. |

### BCNF (Boyce-Codd Normal Formu) Kısa Değerlendirmesi
Tüm 9 tabloda aşikar olmayan (non-trivial) her işlevsel bağımlılığın sol tarafındaki belirleyici (determinant) bir **aday anahtardır** (`id`, `email`, boş olmayan `username`/`student_number`, `name`, `(sector_id, title)` veya bileşik PK). Dolayısıyla mevcut şema yalnızca **3NF** değil, aynı zamanda **BCNF** koşulunu da sağlamaktadır.

---

## 8. Tasarım Notu (Bölüm ve Şehir Alanları)
- `users.department` ve `companies.city` sütunları bu projenin ölçeğinde yalnızca tekil etiket (metin) olarak kullanıldığından ve bu alanlara bağlı ek öznitelikler (örn. il plaka kodu, fakülte dekanı vb.) tutulmadığından geçişli bağımlılık üretmez ve 3NF'yi bozmaz. İleride il/bölüm bazlı zengin meta veri gerekirse ayrı sözlük tablolarına (`departments`, `cities`) kolayca genişletilebilir.