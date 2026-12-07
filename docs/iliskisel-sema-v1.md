# P2-06: İlişkisel Şema, Anahtarlar ve Kısıtlar

**Proje:** Staj ve Sektör Yetkinlik Haritası (`YG-Proje2`)  
**Bölüm:** Yazılım Geliştirme (Fen Fakültesi, KTÜ)  
**İlgili Issue:** #9  
**Sürüm:** v1 → Final (4. Hafta Senkronize)  
**Bağlı Dokümanlar:** P2-02 (FR/NFR), P2-03 (Veri Sözlüğü), P2-04 (ER Diyagramı)

---

## 1. Amaç

Bu doküman, P2-04'teki kavramsal ER diyagramının mantıksal ilişkisel şemaya dönüşümünü, anahtarları ve kısıtları tanımlar. Uygulanan karşılığı `src/db/schema.sql` dosyasıdır.

| Öğe | Adet |
|---|---|
| Tablo | 9 |
| Birincil anahtar (PK) | 9 (3 bileşik) |
| Yabancı anahtar (FK) | 11 |
| `UNIQUE` kısıtı (+ case-insensitive benzersiz indeks) | 7 (+ 7 indeks) |
| `NOT NULL` alan (PK alanları dahil) | 44 |
| `CHECK` kısıtı (sütun + tablo düzeyi) | 25 |
| Tetikleyici (`TRIGGER`) | 7 |

## 2. ER Diyagramından Şemaya Dönüşüm

| ER öğesi | Dönüşüm kuralı | Sonuç |
|---|---|---|
| Varlık | Her varlık bir tabloya dönüşür. | `users`, `sectors`, `companies`, `career_roles`, `skills`, `internships` |
| Anahtar nitelik | Tablonun PK alanı olur. | `id` |
| 1:N ilişki | 1 tarafının PK'si, N tarafına FK olarak eklenir. | `sector_id`, `student_id`, `company_id`, `role_id` |
| Tam katılım (çift çizgi) | FK `NOT NULL` olur. | `companies.sector_id` vb. |
| Kısmi katılım (N tarafında) | FK boş bırakılabilir. | `internships.role_id` |
| M:N ilişki | Ara tabloya dönüşür. PK, iki FK'nin birleşimidir. | `role_skills`, `student_skills`, `internship_skills` |
| İlişki niteliği | Ara tablonun alanı olur. | `required_level`, `proficiency_level`, `usage_level` vb. |

## 3. İlişkisel Gösterim

<u>Altı çizili</u> alan PK (birden fazlaysa bileşik PK), `→` FK hedefi, `[U]` benzersiz, `[∅]` boş bırakılabilir alandır.

- **users** (<u>id</u>, full_name, username [U,∅], student_number [U,∅], email [U], password_hash, role, department [∅], grade_level [∅], created_at, updated_at)
- **sectors** (<u>id</u>, name [U], description [∅], created_at)
- **companies** (<u>id</u>, name [U], sector_id → sectors, city, company_size, website [∅], created_at)
- **career_roles** (<u>id</u>, sector_id → sectors, title, description [∅], seniority_target, created_at)
- **skills** (<u>id</u>, name [U], category, description [∅], created_at)
- **role_skills** (<u>role_id</u> → career_roles, <u>skill_id</u> → skills, required_level, importance)
- **student_skills** (<u>user_id</u> → users, <u>skill_id</u> → skills, proficiency_level, acquired_via, updated_at)
- **internships** (<u>id</u>, student_id → users, company_id → companies, role_id → career_roles [∅], start_date, end_date [∅], work_mode, status, overall_rating [∅], summary [∅], created_at)
- **internship_skills** (<u>internship_id</u> → internships, <u>skill_id</u> → skills, usage_level)

`career_roles` tablosunda ayrıca (`sector_id`, `title`) birlikte benzersizdir.

## 4. Tablolar ve Kısıtlar

### 4.1 Kullanıcı (`users`)

| Alan | Tür | NULL | Anahtar | Varsayılan | CHECK |
|---|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | PK | IDENTITY | – |
| `full_name` | VARCHAR(120) | NOT NULL | – | – | `btrim(full_name) <> ''` |
| `username` | VARCHAR(60) | NULL | UNIQUE | – | `^[a-zA-Z0-9._-]+$` |
| `student_number` | VARCHAR(30) | NULL | UNIQUE | – | `btrim(student_number) <> ''` |
| `email` | VARCHAR(160) | NOT NULL | UNIQUE | – | E-posta biçimi (`@` ve alan adı) |
| `password_hash` | VARCHAR(255) | NOT NULL | – | – | `btrim(password_hash) <> ''` |
| `role` | VARCHAR(20) | NOT NULL | – | – | `'student', 'advisor', 'admin'` |
| `department` | VARCHAR(120) | NULL | – | – | – |
| `grade_level` | SMALLINT | NULL | – | – | 1–4 |
| `created_at` | TIMESTAMPTZ | NOT NULL | – | `CURRENT_TIMESTAMP` | – |
| `updated_at` | TIMESTAMPTZ | NOT NULL | – | `CURRENT_TIMESTAMP` | – |

**Tablo kısıtları:** `chk_users_grade_role` (`role = 'student' OR grade_level IS NULL`), `chk_users_student_number_role` (`role = 'student' OR student_number IS NULL`)

### 4.2 Sektör (`sectors`)

| Alan | Tür | NULL | Anahtar | Varsayılan | CHECK |
|---|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | PK | IDENTITY | – |
| `name` | VARCHAR(120) | NOT NULL | UNIQUE | – | – |
| `description` | TEXT | NULL | – | – | – |
| `created_at` | TIMESTAMPTZ | NOT NULL | – | `CURRENT_TIMESTAMP` | – |

### 4.3 Firma (`companies`)

| Alan | Tür | NULL | Anahtar | Varsayılan | CHECK |
|---|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | PK | IDENTITY | – |
| `name` | VARCHAR(160) | NOT NULL | UNIQUE | – | – |
| `sector_id` | INTEGER | NOT NULL | FK → `sectors.id` | – | – |
| `city` | VARCHAR(80) | NOT NULL | – | – | – |
| `company_size` | VARCHAR(20) | NOT NULL | – | – | `'startup', 'small', 'medium', 'large'` |
| `website` | VARCHAR(255) | NULL | – | – | – |
| `created_at` | TIMESTAMPTZ | NOT NULL | – | `CURRENT_TIMESTAMP` | – |

### 4.4 Pozisyon (`career_roles`)

| Alan | Tür | NULL | Anahtar | Varsayılan | CHECK |
|---|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | PK | IDENTITY | – |
| `sector_id` | INTEGER | NOT NULL | FK → `sectors.id` | – | – |
| `title` | VARCHAR(120) | NOT NULL | – | – | – |
| `description` | TEXT | NULL | – | – | – |
| `seniority_target` | VARCHAR(20) | NOT NULL | – | `'intern'` | `'intern', 'junior', 'mid'` |
| `created_at` | TIMESTAMPTZ | NOT NULL | – | `CURRENT_TIMESTAMP` | – |

**Tablo kısıtları:** `CONSTRAINT uq_career_roles_sector_title UNIQUE (sector_id, title)`

### 4.5 Yetkinlik (`skills`)

| Alan | Tür | NULL | Anahtar | Varsayılan | CHECK |
|---|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | PK | IDENTITY | – |
| `name` | VARCHAR(120) | NOT NULL | UNIQUE | – | – |
| `category` | VARCHAR(30) | NOT NULL | – | – | `'technical', 'tool', 'soft_skill', 'language', 'methodology'` |
| `description` | TEXT | NULL | – | – | – |
| `created_at` | TIMESTAMPTZ | NOT NULL | – | `CURRENT_TIMESTAMP` | – |

### 4.6 Pozisyon Yetkinliği (`role_skills`)

| Alan | Tür | NULL | Anahtar | Varsayılan | CHECK |
|---|---|---|---|---|---|
| `role_id` | INTEGER | NOT NULL | PK (bileşik), FK → `career_roles.id` | – | – |
| `skill_id` | INTEGER | NOT NULL | PK (bileşik), FK → `skills.id` | – | – |
| `required_level` | SMALLINT | NOT NULL | – | – | 1–5 |
| `importance` | VARCHAR(20) | NOT NULL | – | `'must_have'` | `'must_have', 'nice_to_have'` |

**Tablo kısıtları:** `PRIMARY KEY (role_id, skill_id)`

### 4.7 Öğrenci Yetkinliği (`student_skills`)

| Alan | Tür | NULL | Anahtar | Varsayılan | CHECK |
|---|---|---|---|---|---|
| `user_id` | INTEGER | NOT NULL | PK (bileşik), FK → `users.id` | – | – |
| `skill_id` | INTEGER | NOT NULL | PK (bileşik), FK → `skills.id` | – | – |
| `proficiency_level` | SMALLINT | NOT NULL | – | – | 1–5 |
| `acquired_via` | VARCHAR(20) | NOT NULL | – | `'self_study'` | `'course', 'internship', 'project', 'self_study'` |
| `updated_at` | TIMESTAMPTZ | NOT NULL | – | `CURRENT_TIMESTAMP` | – |

**Tablo kısıtları:** `PRIMARY KEY (user_id, skill_id)`

### 4.8 Staj (`internships`)

| Alan | Tür | NULL | Anahtar | Varsayılan | CHECK |
|---|---|---|---|---|---|
| `id` | INTEGER | NOT NULL | PK | IDENTITY | – |
| `student_id` | INTEGER | NOT NULL | FK → `users.id` | – | – |
| `company_id` | INTEGER | NOT NULL | FK → `companies.id` | – | – |
| `role_id` | INTEGER | NULL | FK → `career_roles.id` | – | – |
| `start_date` | DATE | NOT NULL | – | – | – |
| `end_date` | DATE | NULL | – | – | – |
| `work_mode` | VARCHAR(20) | NOT NULL | – | – | `'onsite', 'hybrid', 'remote'` |
| `status` | VARCHAR(20) | NOT NULL | – | `'planned'` | `'planned', 'ongoing', 'completed'` |
| `overall_rating` | SMALLINT | NULL | – | – | 1–5 |
| `summary` | TEXT | NULL | – | – | – |
| `created_at` | TIMESTAMPTZ | NOT NULL | – | `CURRENT_TIMESTAMP` | – |

**Tablo kısıtları:** `CONSTRAINT chk_internships_dates CHECK (end_date IS NULL OR end_date >= start_date)`

### 4.9 Staj Yetkinliği (`internship_skills`)

| Alan | Tür | NULL | Anahtar | Varsayılan | CHECK |
|---|---|---|---|---|---|
| `internship_id` | INTEGER | NOT NULL | PK (bileşik), FK → `internships.id` | – | – |
| `skill_id` | INTEGER | NOT NULL | PK (bileşik), FK → `skills.id` | – | – |
| `usage_level` | SMALLINT | NOT NULL | – | – | 1–5 |

**Tablo kısıtları:** `PRIMARY KEY (internship_id, skill_id)`

## 5. İlişki Matrisi

Satırdaki tablo, sütundaki tabloya FK ile bağlanır. `N:1` zorunlu, `N:0..1` isteğe bağlı bağlantıdır. Boş hücre, doğrudan bağlantı olmadığını gösterir.

| Tablo | `users` | `sectors` | `companies` | `career_roles` | `skills` | `role_skills` | `student_skills` | `internships` | `internship_skills` |
|---|---|---|---|---|---|---|---|---|---|
| **`users`** | – |   |   |   |   |   |   |   |   |
| **`sectors`** |   | – |   |   |   |   |   |   |   |
| **`companies`** |   | N:1<br>`sector_id` | – |   |   |   |   |   |   |
| **`career_roles`** |   | N:1<br>`sector_id` |   | – |   |   |   |   |   |
| **`skills`** |   |   |   |   | – |   |   |   |   |
| **`role_skills`** |   |   |   | N:1<br>`role_id` | N:1<br>`skill_id` | – |   |   |   |
| **`student_skills`** | N:1<br>`user_id` |   |   |   | N:1<br>`skill_id` |   | – |   |   |
| **`internships`** | N:1<br>`student_id` |   | N:1<br>`company_id` | N:0..1<br>`role_id` |   |   |   | – |   |
| **`internship_skills`** |   |   |   |   | N:1<br>`skill_id` |   |   | N:1<br>`internship_id` | – |

### 5.1 M:N İlişkiler

| İlişki | Ara tablo | Bileşik PK | İlişkiye ait alanlar |
|---|---|---|---|
| Öğrenci – Yetkinlik | `student_skills` | (`user_id`, `skill_id`) | `proficiency_level`, `acquired_via`, `updated_at` |
| Pozisyon – Yetkinlik | `role_skills` | (`role_id`, `skill_id`) | `required_level`, `importance` |
| Staj – Yetkinlik | `internship_skills` | (`internship_id`, `skill_id`) | `usage_level` |

Bileşik PK, aynı çiftin ikinci kez eklenmesini engeller (FR-01, FR-09).

## 6. Yabancı Anahtarlar ve Silme Kuralları

| Tablo | FK alanı | Hedef | NULL | ON DELETE | Gerekçe |
|---|---|---|---|---|---|
| `companies` | `sector_id` | `sectors.id` | NOT NULL | `RESTRICT` | Firması olan sektör silinemez. |
| `career_roles` | `sector_id` | `sectors.id` | NOT NULL | `RESTRICT` | Pozisyonu olan sektör silinemez. |
| `role_skills` | `role_id` | `career_roles.id` | NOT NULL | `CASCADE` | Beklenti, pozisyon olmadan anlamsızdır. |
| `role_skills` | `skill_id` | `skills.id` | NOT NULL | `RESTRICT` | Kullanılan yetkinlik silinemez (P2-02, karar 2). |
| `student_skills` | `user_id` | `users.id` | NOT NULL | `CASCADE` | Profil kaydı, öğrenci olmadan anlamsızdır. |
| `student_skills` | `skill_id` | `skills.id` | NOT NULL | `RESTRICT` | Kullanılan yetkinlik silinemez (P2-02, karar 2). |
| `internships` | `student_id` | `users.id` | NOT NULL | `CASCADE` | Staj, öğrencisi olmadan anlamsızdır. |
| `internships` | `company_id` | `companies.id` | NOT NULL | `RESTRICT` | Stajı olan firma silinemez (FR-07). |
| `internships` | `role_id` | `career_roles.id` | NULL | `SET NULL` | Pozisyon silinirse staj korunur, alan boşalır (P2-02, karar 1). |
| `internship_skills` | `internship_id` | `internships.id` | NOT NULL | `CASCADE` | Kullanım kaydı, staj olmadan anlamsızdır. |
| `internship_skills` | `skill_id` | `skills.id` | NOT NULL | `RESTRICT` | Kullanılan yetkinlik silinemez (P2-02, karar 2). |

### 6.1 Bu Sürümdeki Şema Değişikliği

Üç ara tablodaki `skill_id` alanının silme kuralı `CASCADE` yerine `RESTRICT` yapıldı (P2-02 karar 2, P2-03 Bölüm 5 madde 5). Önceki durumda bir yetkinlik silindiğinde bağlı öğrenci, pozisyon ve staj yetkinlik kayıtları da siliniyordu.

Bu kural için `src/tests/integrity.test.mjs` dosyasına DB-FK-15, DB-FK-16, DB-FK-17, DB-FK-18 ve API-21 vakaları eklendi.

`schema.sql` yalnızca boş veritabanında çalışır. Önceden kurulmuş veritabanlarında şu betik bir kez çalıştırılmalıdır:

```sql
BEGIN;

ALTER TABLE role_skills
    DROP CONSTRAINT role_skills_skill_id_fkey,
    ADD CONSTRAINT role_skills_skill_id_fkey
        FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE RESTRICT;

ALTER TABLE student_skills
    DROP CONSTRAINT student_skills_skill_id_fkey,
    ADD CONSTRAINT student_skills_skill_id_fkey
        FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE RESTRICT;

ALTER TABLE internship_skills
    DROP CONSTRAINT internship_skills_skill_id_fkey,
    ADD CONSTRAINT internship_skills_skill_id_fkey
        FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE RESTRICT;

COMMIT;
```

## 7. Tasarım Kararları

1. **Yapay anahtar (`id`):** Ad ve e-posta gibi alanlar değişebildiği için temel tablolarda PK olarak kullanılmadı, `UNIQUE` ile korundu.
2. **Ara tablolarda bileşik PK:** Ayrı bir `id` alanına gerek yoktur. Çiftin tekrarını PK engeller.
3. **Tek `users` tablosu:** Öğrenci, danışman ve admin `role` alanıyla ayrılır.
4. **Sabit değer listeleri `CHECK` ile:** Değerler az ve sabit olduğu için ayrı tablo açılmadı.
5. **`internships` içinde `sector_id` yok:** Sektör, firma ve pozisyon üzerinden bulunur. Eklenmesi tekrar eden veri oluştururdu.

## 8. Ek Veritabanı Kuralları ve Tetikleyiciler

Başlangıçta yalnızca uygulama katmanında planlanan iş kuralları son sürümde `src/db/schema.sql` içine de işlenerek çift katmanlı (DB + API) bütünlük sağlanmıştır:

1. **Stajda firma–pozisyon sektör uyumu:** `trg_internships_check_domain`, `trg_companies_check_sector_update` ve `trg_career_roles_check_sector_update` tetikleyicileri (`chk_internships_sector_match`) ile hem ekleme hem sektör güncellemesinde denetlenir.
2. **Tamamlanan stajda bitiş tarihi:** `chk_internships_completed_end_date` `CHECK` kısıtı (`status <> 'completed' OR end_date IS NOT NULL`) ile zorunludur.
3. **Yalnızca öğrenci rolüne atama ve rol düşürme koruması:** `internships` ve `student_skills` tabloları tetikleyicilerle yalnızca `role = 'student'` kullanıcılara izin verir; `trg_users_check_role_update` staj/yetkinlik kaydı bulunan öğrencinin rolünün değiştirilmesini engeller; `advisor`/`admin` için `chk_users_grade_role` ve `chk_users_student_number_role` kısıtları uygulanır.
4. **Boşluk-only metin, e-posta, URL ve büyük/küçük harf duyarsız tekillik:** Zorunlu metinlerde `btrim(...) <> ''`, `users.email`, `users.username` ve `companies.website` (`https?://`) biçim `CHECK` kısıtları ile 7 adet `LOWER(btrim(...))` benzersiz indeksi (`uq_users_username_lower`, `uq_users_student_number_lower` dâhil) tanımlıdır.

## 9. Kapsam Kararı (`internship_skills`)

`internship_skills` tablosunun v1 kapsamı kesinleştirilmiştir; karar destek raporları (`/api/reports/top-skills`) ve 3. JOIN keşif ekranında (`/api/explore/internship-skills`) aktif olarak kullanılmaktadır.

## 10. Sürüm Notu

- **v1:** 9 tablo, PK/FK/UNIQUE/CHECK kısıtları, case-insensitive benzersiz indeksler, domain tetikleyicileri, `skill_id ON DELETE RESTRICT` ve performans indeksleri `src/db/schema.sql` ile tam senkronize edilmiştir.
- **v2 (Final — 4. Hafta):** `users.username`, `users.student_number` (`UNIQUE` + kısmi indeksler), `chk_users_student_number_role` ve `companies`/`career_roles`/`users` güncelleme tetikleyicileri eklendi.
