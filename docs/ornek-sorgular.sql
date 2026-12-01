-- ============================================================================
-- Staj ve Sektör Yetkinlik Haritası — Çoklu Tablo (JOIN) Örnek Sorguları
-- İlgili Issue: #14 ([P2-11] Çoklu tablo (JOIN) sorguları ve filtreleme)
-- ============================================================================
-- Kullanım (schema.sql ve seed.sql yüklenmiş bir PostgreSQL veritabanında):
--   psql -U postgres -d yg_proje2 -v ON_ERROR_STOP=1 -f docs/ornek-sorgular.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- SORGU 1: Öğrenci – Yetkinlik Profili (3 tablo JOIN: users + student_skills + skills)
-- Amaç: Teknik kategoride ve düzeyi 3 ve üzeri olan öğrenci yetkinliklerini listelemek.
-- Uygulamadaki karşılığı: GET /api/explore/student-skills?category=technical&min_level=3
-- ----------------------------------------------------------------------------
SELECT
    u.id                AS student_id,
    u.full_name         AS ogrenci,
    u.department        AS bolum,
    u.grade_level       AS sinif,
    sk.name             AS yetkinlik,
    sk.category         AS kategori,
    ss.proficiency_level AS duzey,
    ss.acquired_via     AS kazanim_kaynagi
FROM users u
JOIN student_skills ss ON ss.user_id = u.id
JOIN skills sk         ON sk.id = ss.skill_id
WHERE u.role = 'student'
  AND sk.category = 'technical'
  AND ss.proficiency_level >= 3
ORDER BY ss.proficiency_level DESC, u.full_name ASC, sk.name ASC;

-- ----------------------------------------------------------------------------
-- SORGU 2: Sektör – Pozisyon – Yetkinlik Matrisi
-- (4 tablo JOIN: sectors + career_roles + role_skills + skills)
-- Amaç: Seçilen sektörde ("Yazılım Geliştirme") zorunlu (must_have) ve beklenen
-- düzeyi 3+ olan pozisyon–yetkinlik beklentilerini listelemek.
-- Uygulamadaki karşılığı: GET /api/explore/role-skills?sector_id=1&importance=must_have&min_level=3
-- ----------------------------------------------------------------------------
SELECT
    s.name              AS sektor,
    r.title             AS pozisyon,
    r.seniority_target  AS kidem,
    sk.name             AS yetkinlik,
    sk.category         AS kategori,
    rs.required_level   AS beklenen_duzey,
    rs.importance       AS onem
FROM sectors s
JOIN career_roles r ON r.sector_id = s.id
JOIN role_skills rs ON rs.role_id = r.id
JOIN skills sk      ON sk.id = rs.skill_id
WHERE s.id = 1
  AND rs.importance = 'must_have'
  AND rs.required_level >= 3
ORDER BY r.title ASC, rs.required_level DESC, sk.name ASC;

-- ----------------------------------------------------------------------------
-- SORGU 3: Firma – Staj – Pozisyon – Yetkinlik Görünümü
-- (7 tablo JOIN: internships + users + companies + sectors + career_roles + internship_skills + skills)
-- Amaç: Staj kayıtlarında hangi firmada, hangi pozisyonda, hangi teknolojilerin
-- hangi düzeyde kullanıldığını çoklu filtre ile incelemek.
-- Uygulamadaki karşılığı: GET /api/explore/internship-skills?min_level=3
-- ----------------------------------------------------------------------------
SELECT
    i.id                AS staj_id,
    u.full_name         AS ogrenci,
    c.name              AS firma,
    c.city              AS sehir,
    s.name              AS sektor,
    COALESCE(r.title, 'Belirtilmemiş') AS pozisyon,
    i.work_mode         AS calisma_modeli,
    i.status            AS durum,
    sk.name             AS yetkinlik,
    sk.category         AS kategori,
    isk.usage_level     AS kullanim_duzeyi
FROM internships i
JOIN users u              ON u.id = i.student_id
JOIN companies c          ON c.id = i.company_id
JOIN sectors s            ON s.id = c.sector_id
LEFT JOIN career_roles r  ON r.id = i.role_id
JOIN internship_skills isk ON isk.internship_id = i.id
JOIN skills sk            ON sk.id = isk.skill_id
WHERE isk.usage_level >= 3
ORDER BY isk.usage_level DESC, c.name ASC, sk.name ASC;

-- ----------------------------------------------------------------------------
-- SORGU 4: Sektör – Firma – Staj Yoğunluğu ve Ortalama Değerlendirme
-- (3 tablo LEFT JOIN + GROUP BY: sectors + companies + internships)
-- Amaç: Firmaların sektör bazında toplam staj sayısı ve ortalama değerlendirme puanı.
-- ----------------------------------------------------------------------------
SELECT
    s.name                                AS sektor,
    c.name                                AS firma,
    c.city                                AS sehir,
    c.company_size                        AS olcek,
    COUNT(i.id)::INT                      AS staj_sayisi,
    ROUND(AVG(i.overall_rating)::NUMERIC, 2) AS ortalama_puan
FROM sectors s
JOIN companies c      ON c.sector_id = s.id
LEFT JOIN internships i ON i.company_id = c.id
GROUP BY s.name, c.name, c.city, c.company_size
ORDER BY staj_sayisi DESC, ortalama_puan DESC NULLS LAST, c.name ASC;

-- ----------------------------------------------------------------------------
-- SORGU 5: Sektör Bazlı En Çok Aranan Yetkinlikler
-- (4 tablo JOIN + GROUP BY: sectors + career_roles + role_skills + skills)
-- Amaç: Her sektörde hangi yetkinliğin kaç farklı pozisyonda ve hangi ortalama
-- düzeyde talep edildiğini özetlemek.
-- ----------------------------------------------------------------------------
SELECT
    s.name                                          AS sektor,
    sk.name                                         AS yetkinlik,
    sk.category                                     AS kategori,
    COUNT(DISTINCT r.id)::INT                       AS talep_eden_pozisyon_sayisi,
    COUNT(DISTINCT r.id) FILTER (WHERE rs.importance = 'must_have')::INT AS zorunlu_pozisyon_sayisi,
    ROUND(AVG(rs.required_level)::NUMERIC, 2)       AS ort_beklenen_duzey
FROM sectors s
JOIN career_roles r ON r.sector_id = s.id
JOIN role_skills rs ON rs.role_id = r.id
JOIN skills sk      ON sk.id = rs.skill_id
GROUP BY s.name, sk.name, sk.category
ORDER BY s.name ASC, talep_eden_pozisyon_sayisi DESC, ort_beklenen_duzey DESC, sk.name ASC;
