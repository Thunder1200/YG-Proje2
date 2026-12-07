# P2-03: Varlıklar ve Veri Sözlüğü

**Proje:** Staj ve Sektör Yetkinlik Haritası (`YG-Proje2`)  
**Bölüm:** Yazılım Geliştirme (Fen Fakültesi, KTÜ)  
**Rol:** Analist (Grup 4)  
**İlgili Issue:** #6  
**Sürüm:** v1 → Final (4. Hafta Senkronize)  
**Bağlı Dokümanlar:** P2-01 (Senaryolar), P2-02 (FR/NFR)

---

## 1. Amaç

Bu doküman sistemdeki veri varlıklarını, her varlığın alanlarını, veri türlerini ve kurallarını listeler. Liste, `schema.sql` dosyasındaki tablolarla birebir eşleşecek şekilde hazırlanmıştır. Geliştiriciler ve ER diyagramını hazırlayan ekip bu dokümanı kullanır.

## 2. Varlık Listesi

| Varlık (Türkçe) | Tablo (`schema.sql`) | Açıklama |
|---|---|---|
| Kullanıcı | `users` | Öğrenci, danışman ve admin hesapları. Rol alanıyla ayrılır. |
| Sektör | `sectors` | Yazılım, Siber Güvenlik gibi alanlar. |
| Firma | `companies` | Bir sektöre bağlı firmalar. |
| Pozisyon | `career_roles` | Bir sektöre bağlı stajyer ya da giriş seviyesi pozisyonlar. |
| Yetkinlik | `skills` | Teknoloji, araç, dil, metodoloji ve yumuşak beceri sözlüğü. |
| Pozisyon Yetkinliği | `role_skills` | Bir pozisyonun beklediği yetkinlik ve minimum seviye. |
| Öğrenci Yetkinliği | `student_skills` | Bir öğrencinin sahip olduğu yetkinlik ve seviyesi. |
| Staj | `internships` | Bir öğrencinin yaptığı ya da yapmakta olduğu staj. |
| Staj Yetkinliği | `internship_skills` | Bir stajda kullanılan yetkinlik ve kullanım düzeyi. |

## 3. Veri Sözlüğü

Zorunlu alanlar **Z** ile, isteğe bağlı alanlar **İ** ile işaretlenmiştir. Anahtarlar: **PK** birincil anahtar, **FK** yabancı anahtar, **B** benzersiz.

### 3.1 Kullanıcı (`users`)

| Alan | Tür | Z/İ | Kural |
|---|---|---|---|
| id | tamsayı | Z | PK, otomatik artar |
| full_name | metin (120) | Z | Ad soyad (boşluk-only olamaz) |
| username | metin (60) | İ | B (büyük/küçük harf duyarsız), `^[a-zA-Z0-9._-]+$`, giriş için kullanılabilir |
| student_number | metin (30) | İ | B (büyük/küçük harf duyarsız), yalnızca `student` rolü için (`chk_users_student_number_role`) |
| email | metin (160) | Z | B (büyük/küçük harf duyarsız), giriş için kullanılır |
| password_hash | metin (255) | Z | Tuzlu `scrypt` parola özeti (`scrypt$<salt>$<hash>`), düz metin saklanmaz |
| role | metin (20) | Z | `student`, `advisor` veya `admin` |
| department | metin (120) | İ | Bölüm, öğrenciler için |
| grade_level | küçük tamsayı | İ | 1–4 arası, yalnızca `student` rolü için (`chk_users_grade_role`) |
| created_at | tarih-saat | Z | Varsayılan: kayıt anı |
| updated_at | tarih-saat | Z | Her güncellemede otomatik değişir |

### 3.2 Sektör (`sectors`)

| Alan | Tür | Z/İ | Kural |
|---|---|---|---|
| id | tamsayı | Z | PK |
| name | metin (120) | Z | B |
| description | metin | İ | Kısa açıklama |
| created_at | tarih-saat | Z | Varsayılan: kayıt anı |

### 3.3 Firma (`companies`)

| Alan | Tür | Z/İ | Kural |
|---|---|---|---|
| id | tamsayı | Z | PK |
| name | metin (160) | Z | B |
| sector_id | tamsayı | Z | FK → `sectors.id`, silinmesi kısıtlı |
| city | metin (80) | Z | Şehir |
| company_size | metin (20) | Z | `startup`, `small`, `medium` veya `large` |
| website | metin (255) | İ | Web adresi |
| created_at | tarih-saat | Z | Varsayılan: kayıt anı |

### 3.4 Pozisyon (`career_roles`)

| Alan | Tür | Z/İ | Kural |
|---|---|---|---|
| id | tamsayı | Z | PK |
| sector_id | tamsayı | Z | FK → `sectors.id`, silinmesi kısıtlı |
| title | metin (120) | Z | Pozisyon adı (ör. Frontend, Backend). Aynı sektörde tekrar edemez. |
| description | metin | İ | Kısa açıklama |
| seniority_target | metin (20) | Z | `intern`, `junior` veya `mid`. Varsayılan: `intern` |
| created_at | tarih-saat | Z | Varsayılan: kayıt anı |

### 3.5 Yetkinlik (`skills`)

| Alan | Tür | Z/İ | Kural |
|---|---|---|---|
| id | tamsayı | Z | PK |
| name | metin (120) | Z | B |
| category | metin (30) | Z | `technical`, `tool`, `soft_skill`, `language` veya `methodology` |
| description | metin | İ | Kısa açıklama |
| created_at | tarih-saat | Z | Varsayılan: kayıt anı |

### 3.6 Pozisyon Yetkinliği (`role_skills`)

| Alan | Tür | Z/İ | Kural |
|---|---|---|---|
| role_id | tamsayı | Z | PK (bileşik), FK → `career_roles.id`. Pozisyon silinirse bağlı yetkinlik beklentileri de silinir (`CASCADE`). |
| skill_id | tamsayı | Z | PK (bileşik), FK → `skills.id`, silinmesi kısıtlı (`RESTRICT`) |
| required_level | küçük tamsayı | Z | 1–5 arası minimum seviye |
| importance | metin (20) | Z | `must_have` veya `nice_to_have`. Varsayılan: `must_have` |

### 3.7 Öğrenci Yetkinliği (`student_skills`)

| Alan | Tür | Z/İ | Kural |
|---|---|---|---|
| user_id | tamsayı | Z | PK (bileşik), FK → `users.id`. Kullanıcı silinince kayıt da silinir. |
| skill_id | tamsayı | Z | PK (bileşik), FK → `skills.id`, silinmesi kısıtlı (`RESTRICT`) |
| proficiency_level | küçük tamsayı | Z | 1–5 arası seviye |
| acquired_via | metin (20) | Z | `course`, `internship`, `project` veya `self_study`. Varsayılan: `self_study` |
| updated_at | tarih-saat | Z | Her güncellemede otomatik değişir |

### 3.8 Staj (`internships`)

| Alan | Tür | Z/İ | Kural |
|---|---|---|---|
| id | tamsayı | Z | PK |
| student_id | tamsayı | Z | FK → `users.id`. Öğrenci silinince staj da silinir. |
| company_id | tamsayı | Z | FK → `companies.id`, silinmesi kısıtlı |
| role_id | tamsayı | İ | FK → `career_roles.id`. Opsiyoneldir; seçilirse firmanın sektörüyle aynı olmalıdır. Pozisyon silinirse boşalır (`SET NULL`). |
| start_date | tarih | Z | Başlangıç tarihi |
| end_date | tarih | İ | Bitiş tarihi. Başlangıçtan önce olamaz. Durum "tamamlandı" ise zorunludur. |
| work_mode | metin (20) | Z | `onsite`, `hybrid` veya `remote` |
| status | metin (20) | Z | `planned`, `ongoing` veya `completed`. Varsayılan: `planned` |
| overall_rating | küçük tamsayı | İ | 1–5 arası değerlendirme. Opsiyoneldir, analiz ve raporlarda kullanılmaz. |
| summary | metin | İ | Staj özeti. Opsiyoneldir, analiz ve raporlarda kullanılmaz. |
| created_at | tarih-saat | Z | Varsayılan: kayıt anı |

### 3.9 Staj Yetkinliği (`internship_skills`)

| Alan | Tür | Z/İ | Kural |
|---|---|---|---|
| internship_id | tamsayı | Z | PK (bileşik), FK → `internships.id`. Staj silinince kayıt da silinir. |
| skill_id | tamsayı | Z | PK (bileşik), FK → `skills.id`, silinmesi kısıtlı (`RESTRICT`) |
| usage_level | küçük tamsayı | Z | 1–5 arası kullanım düzeyi |

## 4. İlişkiler

| İlişki | Kardinalite | Açıklama |
|---|---|---|
| Sektör – Firma | 1 : N | Bir sektörde birden çok firma olabilir. |
| Sektör – Pozisyon | 1 : N | Bir sektörde birden çok pozisyon olabilir. |
| Pozisyon – Yetkinlik | N : N | `role_skills` ara tablosuyla kurulur. |
| Kullanıcı – Yetkinlik | N : N | `student_skills` ara tablosuyla kurulur. |
| Kullanıcı – Staj | 1 : N | Bir öğrencinin birden çok stajı olabilir. |
| Firma – Staj | 1 : N | Bir firmada birden çok staj yapılabilir. |
| Pozisyon – Staj | 0..1 : N | Veritabanında bağlanmayabilir, staj formunda bağlanması zorunludur. |
| Staj – Yetkinlik | N : N | `internship_skills` ara tablosuyla kurulur. |

## 5. Dokümanla Şema Arasındaki Uyum ve Güncel Durum

1. **Staj yetkinliği (`internship_skills`):** Kapsam kesinleştirilmiştir; tablo v1 raporlama (`/api/reports/top-skills`) ve 3. JOIN keşif ekranında (`/api/explore/internship-skills`) aktif olarak kullanılır (yazma arayüzü v2 için planlanmıştır).
2. **Pozisyon ilişkisi (`internships.role_id`):** Veritabanı ve uygulamada opsiyonel (`ON DELETE SET NULL`) tutulur; pozisyon seçildiğinde firmanın sektörüyle uyumu hem arayüzde hem DB tetikleyicisinde doğrulanır.
3. **Staj değerlendirmesi (`overall_rating`, `summary`):** Staj formunda ve tablosunda opsiyonel olarak saklanır ve görüntülenir.
4. **Tamamlanan staj ve bitiş tarihi:** `schema.sql` içine eklenen `chk_internships_completed_end_date` kısıtı ve API kontrolüyle hem DB hem uygulama katmanında zorunlu kılınmıştır.
5. **Yetkinlik silinmesi:** `role_skills`, `student_skills` ve `internship_skills` tablolarında `skill_id` `ON DELETE RESTRICT` ile korunur; kullanılan yetkinlik silinmek istendiğinde `409 Conflict` döner.
6. **Rol, kimlik ve sektör tutarlılığı:** `users.username` ve `users.student_number` alanları büyük/küçük harf duyarsız kısmi benzersiz indekslerle (`uq_users_username_lower`, `uq_users_student_number_lower`) ve `chk_users_student_number_role` kısıtıyla korunur. Ayrıca `student_skills`, `internships`, `companies`, `career_roles` ve `users` üzerindeki tetikleyiciler `role = 'student'` ve firma–pozisyon sektör uyumunu hem ekleme hem güncelleme anında garanti altına alır.

## 6. Sürüm Notu

- **v1:** İlk sürüm. 9 varlık, `schema.sql` ile birebir eşleşen alan listesi, ilişki tablosu ve şema farkları. Ekip kararları Bölüm 5'te işlendi.
- **v2 (Final — 4. Hafta):** `users` tablosuna eklenen `username`, `student_number`, tuzlu `scrypt` parola yapısı ve yeni güncelleme tetikleyicileri veri sözlüğüne işlendi.