# P2-04: Kavramsal ER Diyagramı

**Proje:** Staj ve Sektör Yetkinlik Haritası (`YG-Proje2`)  
**Bölüm:** Yazılım Geliştirme (Fen Fakültesi, KTÜ)  
**İlgili Issue:** #7  
**Sürüm:** v1 → Final (4. Hafta Senkronize)  
**Bağlı Dokümanlar:** P2-01 (Senaryolar), P2-02 (FR/NFR), P2-03 (Veri Sözlüğü)

---

## 1. Amaç

Bu doküman, P2-03 veri sözlüğündeki varlıkları ve aralarındaki ilişkileri gösterir. Bölüm 2'deki kavramsal diyagram Chen gösterimiyle çizilmiştir. Chen gösteriminde yabancı anahtar sembolü olmadığı ve M:N ilişkiler ara tablo olmadan çizildiği için, PK/FK adayları Bölüm 3'te ayrıca gösterilir.

## 2. Kavramsal Diyagram (Chen)

![Kavramsal ER diyagramı v1, Chen gösterimi](er-diyagrami-v1.svg)

- **Tam katılım (çift çizgi):** Varlığın her kaydı ilişkiye katılmak zorundadır. Örneğin her firma bir sektöre bağlıdır.
- **Kısmi katılım (tek çizgi):** Varlığın kaydı ilişkiye katılmayabilir.
- **İlişki niteliği:** M:N ilişkiye bağlı ovaller, tek bir varlığa değil ilişkinin kendisine aittir. Örneğin `seviye`, öğrenci ile yetkinlik birlikte bilindiğinde anlamlıdır.

## 3. PK/FK Adayları ve Ara Varlıklar

M:N ilişkiler burada ara tablolara ayrılmıştır. **PK** birincil anahtar, **FK** yabancı anahtar, **UK** benzersiz alandır. Türler özet olarak verilmiştir, uzunluk ve kurallar için P2-03'e bakınız.

```mermaid
erDiagram
    sectors ||--o{ companies : "içerir"
    sectors ||--o{ career_roles : "tanımlar"
    users ||--o{ internships : "yapar"
    companies ||--o{ internships : "sunar"
    career_roles |o--o{ internships : "kapsamında"
    users ||--o{ student_skills : "sahiptir"
    skills ||--o{ student_skills : "sahiptir"
    career_roles ||--o{ role_skills : "gerektirir"
    skills ||--o{ role_skills : "gerektirir"
    internships ||--o{ internship_skills : "kullanır"
    skills ||--o{ internship_skills : "kullanır"

    users {
        integer id PK
        varchar full_name
        varchar username UK
        varchar student_number UK
        varchar email UK
        varchar password_hash
        varchar role
        varchar department
        smallint grade_level
        timestamptz created_at
        timestamptz updated_at
    }
    sectors {
        integer id PK
        varchar name UK
        text description
        timestamptz created_at
    }
    companies {
        integer id PK
        varchar name UK
        integer sector_id FK
        varchar city
        varchar company_size
        varchar website
        timestamptz created_at
    }
    career_roles {
        integer id PK
        integer sector_id FK
        varchar title
        text description
        varchar seniority_target
        timestamptz created_at
    }
    skills {
        integer id PK
        varchar name UK
        varchar category
        text description
        timestamptz created_at
    }
    role_skills {
        integer role_id PK, FK
        integer skill_id PK, FK
        smallint required_level
        varchar importance
    }
    student_skills {
        integer user_id PK, FK
        integer skill_id PK, FK
        smallint proficiency_level
        varchar acquired_via
        timestamptz updated_at
    }
    internships {
        integer id PK
        integer student_id FK
        integer company_id FK
        integer role_id FK
        date start_date
        date end_date
        varchar work_mode
        varchar status
        smallint overall_rating
        text summary
        timestamptz created_at
    }
    internship_skills {
        integer internship_id PK, FK
        integer skill_id PK, FK
        smallint usage_level
    }
```

## 4. İlişkiler ve Kardinaliteler

| İlişki | Varlıklar | Kardinalite | Katılım | Karşılığı |
|---|---|---|---|---|
| içerir | Sektör – Firma | 1 : N | Firma tam, Sektör kısmi | `companies.sector_id` |
| tanımlar | Sektör – Pozisyon | 1 : N | Pozisyon tam, Sektör kısmi | `career_roles.sector_id` |
| yapar | Kullanıcı – Staj | 1 : N | Staj tam, Kullanıcı kısmi | `internships.student_id` |
| sunar | Firma – Staj | 1 : N | Staj tam, Firma kısmi | `internships.company_id` |
| kapsamında | Pozisyon – Staj | 0..1 : N | İki taraf da kısmi | `internships.role_id` |
| **sahiptir** | Kullanıcı – Yetkinlik | **M : N** | İki taraf da kısmi | `student_skills` |
| **gerektirir** | Pozisyon – Yetkinlik | **M : N** | İki taraf da kısmi | `role_skills` |
| **kullanır** | Staj – Yetkinlik | **M : N** | İki taraf da kısmi | `internship_skills` |

## 5. Anahtar Adayları

| Varlık | Birincil anahtar | Diğer aday anahtar | Yabancı anahtar |
|---|---|---|---|
| Kullanıcı (`users`) | `id` | `email`, `username` *(opsiyonel)*, `student_number` *(opsiyonel)* | – |
| Sektör (`sectors`) | `id` | `name` | – |
| Firma (`companies`) | `id` | `name` | `sector_id` → `sectors` |
| Pozisyon (`career_roles`) | `id` | (`sector_id`, `title`) | `sector_id` → `sectors` |
| Yetkinlik (`skills`) | `id` | `name` | – |
| Staj (`internships`) | `id` | – | `student_id` → `users`, `company_id` → `companies`, `role_id` → `career_roles` |
| Pozisyon Yetkinliği (`role_skills`) | (`role_id`, `skill_id`) | – | `role_id` → `career_roles`, `skill_id` → `skills` |
| Öğrenci Yetkinliği (`student_skills`) | (`user_id`, `skill_id`) | – | `user_id` → `users`, `skill_id` → `skills` |
| Staj Yetkinliği (`internship_skills`) | (`internship_id`, `skill_id`) | – | `internship_id` → `internships`, `skill_id` → `skills` |

Pozisyonun bileşik aday anahtarı (`sector_id`, `title`) diyagramlarda tek bir alan üzerinde işaretlenemediği için yalnızca bu tabloda gösterilmiştir.

## 6. Varsayımlar ve Notlar

1. **Öğrenci ayrı bir varlık değildir.** Öğrenci, danışman ve admin Kullanıcı varlığında tutulur ve `role` alanıyla ayrılır. "yapar" ve "sahiptir" ilişkileri yalnızca öğrenciler için geçerlidir; bu kural `schema.sql` tetikleyicileri (`check_internship_domain_rules`, `check_student_skill_role`) ve API doğrulamasıyla zorunlu tutulur.
2. **Pozisyon – Staj:** Pozisyon opsiyonel olduğu için Staj tarafı kısmi katılımla çizilmiştir (`ON DELETE SET NULL`).
3. **Sektör uyumu:** Stajdaki pozisyonun sektörü firmanın sektörüyle aynı olmalıdır (P2-02, 2.4). Bu kural hem arayüzde hem veritabanı tetikleyicisinde (`chk_internships_sector_match`) denetlenir.
4. **Staj – Yetkinlik (`internship_skills`):** Kapsam kesinleştirilmiştir; tablo v1 karar destek raporlarında (`/api/reports/top-skills`) ve çoklu JOIN keşif ekranında (`/api/explore/internship-skills`) aktif olarak kullanılmaktadır.
5. **Silme kuralları** (`CASCADE`, `RESTRICT`, `SET NULL`) kavramsal modelin dışındadır, P2-06'da ele alınır.

## 7. Sürüm Notu

- **v1:** İlk sürüm. Chen gösterimiyle 6 temel varlık, 5 adet 1:N ve 3 adet M:N ilişki. PK/FK adayları 9 tablo üzerinde gösterildi.
- **v2 (Final — 4. Hafta):** Bölüm 3 Mermaid diyagramına ve Bölüm 5 anahtar adaylarına `users.username` ve `users.student_number` (`UK`) alanları işlendi; `er-diyagrami-v1.svg` kavramsal Chen gösterimi korundu.
