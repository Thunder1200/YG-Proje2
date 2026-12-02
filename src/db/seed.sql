-- ============================================================================
-- Staj ve Sektör Yetkinlik Haritası — Sentetik / Anonim Örnek Veri (Seed)
-- ============================================================================
-- Not: Bu dosyadaki tüm kişi, e-posta, şifre özeti ve firma kayıtları tamamen
-- sentetik ve anonimdir (RFC 2606 example.com); hiçbir gerçek kişi veya kurum
-- verisi içermez. Önce src/db/schema.sql dosyasının çalıştırılmış olması gerekir.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Sektörler (sectors — 5 kayıt)
-- ----------------------------------------------------------------------------
INSERT INTO sectors (id, name, description) VALUES
    (1, 'Yazılım Geliştirme',           'Web, mobil ve kurumsal yazılım uygulama geliştirme alanı.'),
    (2, 'Veri Bilimi ve Yapay Zeka',    'Veri analizi, makine öğrenmesi ve karar destek sistemleri alanı.'),
    (3, 'Siber Güvenlik',               'Uygulama güvenliği, ağ savunması ve zafiyet yönetimi alanı.'),
    (4, 'Bulut ve DevOps',              'Bulut altyapısı, konteynerizasyon ve CI/CD otomasyon alanı.'),
    (5, 'Gömülü Sistemler ve IoT',      'Mikrodenetleyici yazılımı, donanım arayüzleri ve IoT çözümleri.');

-- ----------------------------------------------------------------------------
-- 2. Firmalar (companies — 8 sentetik kurum; Firma 8 staj kaydı içermez)
-- ----------------------------------------------------------------------------
INSERT INTO companies (id, name, sector_id, city, company_size, website) VALUES
    (1, 'Alfa Sentetik Yazılım A.Ş.',      1, 'İstanbul', 'medium',  'https://alfa-sentetik.example.com'),
    (2, 'Beta Bulut Sistemleri Ltd.',      4, 'Ankara',   'small',   'https://beta-bulut.example.com'),
    (3, 'Gama Veri Analitiği A.Ş.',        2, 'İstanbul', 'large',   'https://gama-veri.example.com'),
    (4, 'Delta Siber Teknoloji A.Ş.',      3, 'Ankara',   'medium',  'https://delta-siber.example.com'),
    (5, 'Epsilon Dijital Ürünler Ltd.',    1, 'İzmir',    'startup', 'https://epsilon-dijital.example.com'),
    (6, 'Zeta Gömülü Çözümler A.Ş.',       5, 'Bursa',    'medium',  'https://zeta-gomulu.example.com'),
    (7, 'Eta Yapay Zeka Laboratuvarı A.Ş.',2, 'İstanbul', 'startup', 'https://eta-yz.example.com'),
    (8, 'Teta Siber Savunma Ltd.',         3, 'İzmir',    'small',   'https://teta-siber.example.com');

-- ----------------------------------------------------------------------------
-- 3. Sektör Pozisyonları / Roller (career_roles — 11 kayıt; intern/junior/mid)
-- ----------------------------------------------------------------------------
INSERT INTO career_roles (id, sector_id, title, description, seniority_target) VALUES
    (1,  1, 'Frontend Geliştirici',         'Modern web arayüzleri geliştirme ve API entegrasyonu.',       'intern'),
    (2,  1, 'Backend Geliştirici',          'REST API, iş mantığı ve ilişkisel veritabanı geliştirme.',    'intern'),
    (3,  1, 'Full-Stack Geliştirici',       'Uçtan uca ön yüz, arka yüz ve veritabanı geliştirme.',        'junior'),
    (4,  2, 'Veri Analisti',                'Veri temizleme, SQL sorgulama ve raporlama çalışmaları.',     'intern'),
    (5,  2, 'Makine Öğrenmesi Stajyeri',    'Model eğitimi, veri ön işleme ve değerlendirme süreçleri.',   'intern'),
    (6,  3, 'Siber Güvenlik Analisti',      'Güvenlik izleme, temel ağ analizi ve zafiyet değerlendirme.', 'junior'),
    (7,  4, 'DevOps Mühendisi Stajyeri',    'Konteyner yönetimi, Linux otomasyonu ve dağıtım hatları.',    'intern'),
    (8,  5, 'Gömülü Yazılım Stajyeri',      'C/C++ ile donanım sürücüsü ve gömülü uygulama geliştirme.',   'intern'),
    (9,  3, 'Sızma Testi Stajyeri',         'Web ve ağ güvenliği testleri, zafiyet raporlama süreçleri.',  'intern'),
    (10, 4, 'Bulut Altyapı Mühendisi',      'Bulut mimarisi, otomasyon, gözlemlenebilirlik ve ölçekleme.', 'mid'),
    (11, 5, 'IoT Sistem Geliştirici',       'Sensör ağları, gömülü Linux ve kenar cihaz iletişimi.',       'junior');

-- ----------------------------------------------------------------------------
-- 4. Yetkinlikler (skills — 20 kayıt)
-- ----------------------------------------------------------------------------
INSERT INTO skills (id, name, category, description) VALUES
    (1,  'Vue.js',                                   'technical',   'Bileşen tabanlı modern frontend çerçevesi.'),
    (2,  'JavaScript',                               'technical',   'Web ve Node.js ekosistemi programlama dili.'),
    (3,  'HTML & CSS',                               'technical',   'Web arayüz iskeleti ve responsive stil tasarımı.'),
    (4,  'Node.js',                                  'technical',   'Sunucu taraflı JavaScript çalışma ortamı.'),
    (5,  'Express.js',                               'technical',   'Node.js için hafif ve esnek web API çatısı.'),
    (6,  'PostgreSQL',                               'technical',   'İlişkisel veritabanı yönetim sistemi.'),
    (7,  'SQL',                                      'technical',   'İlişkisel veri sorgulama ve şema yönetimi dili.'),
    (8,  'REST API Tasarımı',                        'technical',   'Kaynak odaklı HTTP servis tasarımı ve standartları.'),
    (9,  'Python',                                   'technical',   'Veri analizi, otomasyon ve betik geliştirme dili.'),
    (10, 'C / C++',                                  'technical',   'Sistem ve gömülü yazılım geliştirme dilleri.'),
    (11, 'Ağ Güvenliği Temelleri',                   'technical',   'TCP/IP, güvenlik duvarı ve temel tehdit kavramları.'),
    (12, 'Git ve GitHub',                            'tool',        'Sürüm kontrolü, dal yönetimi ve PR inceleme akışı.'),
    (13, 'Docker',                                   'tool',        'Uygulama konteynerleştirme ve ortam tutarlılığı.'),
    (14, 'Linux Komut Satırı',                       'tool',        'Sunucu yönetimi, shell kullanımı ve dosya izinleri.'),
    (15, 'Postman',                                  'tool',        'API uç noktalarını test etme ve dokümantasyon.'),
    (16, 'Çevik Yazılım Geliştirme (Agile/Scrum)',   'methodology', 'Sprint planlama, görev takibi ve iteratif teslimat.'),
    (17, 'Birim ve Entegrasyon Testi',               'methodology', 'Otomatik test yazımı ve yazılım kalite güvencesi.'),
    (18, 'Teknik İngilizce',                         'language',    'Teknik dokümantasyon okuma ve yazılı iletişim.'),
    (19, 'Takım Çalışması',                          'soft_skill',  'Ortak hedef doğrultusunda etkili ekip iş birliği.'),
    (20, 'Problem Çözme ve Analitik Düşünme',        'soft_skill',  'Karmaşık problemleri parçalara ayırıp çözüm üretme.');

-- ----------------------------------------------------------------------------
-- 5. Kullanıcılar (users — 12 kayıt: 10 öğrenci, 1 danışman, 1 yönetici)
-- ----------------------------------------------------------------------------
INSERT INTO users (id, full_name, email, password_hash, role, department, grade_level) VALUES
    (1,  'Öğrenci 01',          'ogrenci01@example.com',  '$2b$10$syntheticPlaceholderHash00000000000000000000000000001', 'student', 'Bilgisayar Mühendisliği',    3),
    (2,  'Öğrenci 02',          'ogrenci02@example.com',  '$2b$10$syntheticPlaceholderHash00000000000000000000000000002', 'student', 'Yazılım Mühendisliği',       4),
    (3,  'Öğrenci 03',          'ogrenci03@example.com',  '$2b$10$syntheticPlaceholderHash00000000000000000000000000003', 'student', 'Bilgisayar Mühendisliği',    3),
    (4,  'Öğrenci 04',          'ogrenci04@example.com',  '$2b$10$syntheticPlaceholderHash00000000000000000000000000004', 'student', 'Yönetim Bilişim Sistemleri', 4),
    (5,  'Öğrenci 05',          'ogrenci05@example.com',  '$2b$10$syntheticPlaceholderHash00000000000000000000000000005', 'student', 'Elektrik-Elektronik Müh.',   3),
    (6,  'Öğrenci 06',          'ogrenci06@example.com',  '$2b$10$syntheticPlaceholderHash00000000000000000000000000006', 'student', 'Yazılım Mühendisliği',       2),
    (7,  'Danışman 01',         'danisman01@example.com', '$2b$10$syntheticPlaceholderHash00000000000000000000000000007', 'advisor', 'Bilgisayar Mühendisliği',    NULL),
    (8,  'Sistem Yöneticisi 01','admin01@example.com',    '$2b$10$syntheticPlaceholderHash00000000000000000000000000008', 'admin',   NULL,                         NULL),
    (9,  'Öğrenci 07',          'ogrenci07@example.com',  '$2b$10$syntheticPlaceholderHash00000000000000000000000000009', 'student', 'Bilgisayar Mühendisliği',    4),
    (10, 'Öğrenci 08',          'ogrenci08@example.com',  '$2b$10$syntheticPlaceholderHash00000000000000000000000000010', 'student', 'Siber Güvenlik Mühendisliği',3),
    (11, 'Öğrenci 09',          'ogrenci09@example.com',  '$2b$10$syntheticPlaceholderHash00000000000000000000000000011', 'student', 'Yazılım Mühendisliği',       4),
    (12, 'Öğrenci 10',          'ogrenci10@example.com',  '$2b$10$syntheticPlaceholderHash00000000000000000000000000012', 'student', 'Bilgisayar Mühendisliği',    1);

-- ----------------------------------------------------------------------------
-- 6. Rol–Yetkinlik Haritası (role_skills — 67 kayıt)
-- ----------------------------------------------------------------------------
INSERT INTO role_skills (role_id, skill_id, required_level, importance) VALUES
    -- Frontend Geliştirici (role_id = 1)
    (1,  1,  3, 'must_have'),     -- Vue.js
    (1,  2,  4, 'must_have'),     -- JavaScript
    (1,  3,  4, 'must_have'),     -- HTML & CSS
    (1,  8,  2, 'nice_to_have'),  -- REST API Tasarımı
    (1,  12, 3, 'must_have'),     -- Git ve GitHub
    (1,  19, 3, 'must_have'),     -- Takım Çalışması

    -- Backend Geliştirici (role_id = 2)
    (2,  2,  4, 'must_have'),     -- JavaScript
    (2,  4,  4, 'must_have'),     -- Node.js
    (2,  5,  3, 'must_have'),     -- Express.js
    (2,  6,  3, 'must_have'),     -- PostgreSQL
    (2,  7,  4, 'must_have'),     -- SQL
    (2,  8,  4, 'must_have'),     -- REST API Tasarımı
    (2,  12, 3, 'must_have'),     -- Git ve GitHub
    (2,  15, 3, 'nice_to_have'),  -- Postman
    (2,  17, 3, 'nice_to_have'),  -- Birim ve Entegrasyon Testi

    -- Full-Stack Geliştirici (role_id = 3)
    (3,  1,  3, 'must_have'),     -- Vue.js
    (3,  2,  4, 'must_have'),     -- JavaScript
    (3,  3,  3, 'must_have'),     -- HTML & CSS
    (3,  4,  4, 'must_have'),     -- Node.js
    (3,  5,  3, 'must_have'),     -- Express.js
    (3,  6,  3, 'must_have'),     -- PostgreSQL
    (3,  7,  3, 'must_have'),     -- SQL
    (3,  8,  4, 'must_have'),     -- REST API Tasarımı
    (3,  12, 4, 'must_have'),     -- Git ve GitHub
    (3,  13, 2, 'nice_to_have'),  -- Docker
    (3,  16, 3, 'nice_to_have'),  -- Agile/Scrum

    -- Veri Analisti (role_id = 4)
    (4,  7,  4, 'must_have'),     -- SQL
    (4,  6,  3, 'nice_to_have'),  -- PostgreSQL
    (4,  9,  4, 'must_have'),     -- Python
    (4,  18, 3, 'must_have'),     -- Teknik İngilizce
    (4,  20, 4, 'must_have'),     -- Problem Çözme

    -- Makine Öğrenmesi Stajyeri (role_id = 5)
    (5,  9,  4, 'must_have'),     -- Python
    (5,  7,  3, 'must_have'),     -- SQL
    (5,  12, 3, 'must_have'),     -- Git ve GitHub
    (5,  14, 2, 'nice_to_have'),  -- Linux Komut Satırı
    (5,  18, 4, 'must_have'),     -- Teknik İngilizce
    (5,  20, 4, 'must_have'),     -- Problem Çözme

    -- Siber Güvenlik Analisti (role_id = 6)
    (6,  11, 4, 'must_have'),     -- Ağ Güvenliği Temelleri
    (6,  14, 4, 'must_have'),     -- Linux Komut Satırı
    (6,  9,  3, 'nice_to_have'),  -- Python
    (6,  18, 4, 'must_have'),     -- Teknik İngilizce
    (6,  20, 4, 'must_have'),     -- Problem Çözme

    -- DevOps Mühendisi Stajyeri (role_id = 7)
    (7,  13, 4, 'must_have'),     -- Docker
    (7,  14, 4, 'must_have'),     -- Linux Komut Satırı
    (7,  12, 4, 'must_have'),     -- Git ve GitHub
    (7,  16, 3, 'nice_to_have'),  -- Agile/Scrum
    (7,  19, 3, 'must_have'),     -- Takım Çalışması

    -- Gömülü Yazılım Stajyeri (role_id = 8)
    (8,  10, 4, 'must_have'),     -- C / C++
    (8,  14, 3, 'must_have'),     -- Linux Komut Satırı
    (8,  12, 3, 'must_have'),     -- Git ve GitHub
    (8,  20, 4, 'must_have'),     -- Problem Çözme

    -- Sızma Testi Stajyeri (role_id = 9)
    (9,  11, 4, 'must_have'),     -- Ağ Güvenliği Temelleri
    (9,  14, 4, 'must_have'),     -- Linux Komut Satırı
    (9,  8,  3, 'nice_to_have'),  -- REST API Tasarımı
    (9,  9,  3, 'nice_to_have'),  -- Python
    (9,  18, 3, 'must_have'),     -- Teknik İngilizce

    -- Bulut Altyapı Mühendisi (role_id = 10 — mid)
    (10, 13, 5, 'must_have'),     -- Docker
    (10, 14, 5, 'must_have'),     -- Linux Komut Satırı
    (10, 11, 3, 'must_have'),     -- Ağ Güvenliği Temelleri
    (10, 12, 4, 'must_have'),     -- Git ve GitHub
    (10, 16, 3, 'nice_to_have'),  -- Agile/Scrum
    (10, 17, 3, 'nice_to_have'),  -- Birim ve Entegrasyon Testi

    -- IoT Sistem Geliştirici (role_id = 11 — junior)
    (11, 10, 4, 'must_have'),     -- C / C++
    (11, 14, 4, 'must_have'),     -- Linux Komut Satırı
    (11, 9,  3, 'nice_to_have'),  -- Python
    (11, 11, 2, 'nice_to_have'),  -- Ağ Güvenliği Temelleri
    (11, 12, 3, 'must_have');     -- Git ve GitHub

-- ----------------------------------------------------------------------------
-- 7. Öğrenci Yetkinlik Profilleri (student_skills — 55 kayıt; seviye 1..5)
--    Not: Öğrenci 10 (id=12, 1. sınıf) bilinçli olarak 0 yetkinliklidir.
-- ----------------------------------------------------------------------------
INSERT INTO student_skills (user_id, skill_id, proficiency_level, acquired_via) VALUES
    -- Öğrenci 01 (Frontend odaklı, bazı yetkinlik açıkları mevcut)
    (1,  1,  3, 'internship'),
    (1,  2,  3, 'course'),
    (1,  3,  4, 'project'),
    (1,  12, 3, 'project'),
    (1,  19, 4, 'course'),

    -- Öğrenci 02 (Backend / Full-Stack odaklı; yüksek hazırlık, 1 eksik)
    (2,  1,  3, 'project'),
    (2,  2,  4, 'internship'),
    (2,  4,  4, 'internship'),
    (2,  5,  4, 'internship'),
    (2,  6,  3, 'course'),
    (2,  7,  4, 'course'),
    (2,  8,  4, 'internship'),
    (2,  12, 4, 'internship'),
    (2,  15, 3, 'internship'),

    -- Öğrenci 03 (DevOps & Bulut odaklı)
    (3,  12, 4, 'internship'),
    (3,  13, 4, 'internship'),
    (3,  14, 4, 'self_study'),
    (3,  16, 3, 'internship'),
    (3,  19, 3, 'course'),

    -- Öğrenci 04 (Veri Analizi odaklı)
    (4,  7,  5, 'internship'),
    (4,  6,  3, 'course'),
    (4,  9,  4, 'internship'),
    (4,  18, 4, 'course'),
    (4,  20, 4, 'project'),

    -- Öğrenci 05 (Gömülü Sistemler odaklı)
    (5,  10, 4, 'course'),
    (5,  14, 3, 'project'),
    (5,  12, 2, 'self_study'),
    (5,  20, 4, 'course'),

    -- Öğrenci 06 (2. sınıf, temel seviye, siber güvenlik stajı planlıyor)
    (6,  2,  2, 'course'),
    (6,  3,  3, 'course'),
    (6,  12, 2, 'self_study'),
    (6,  18, 3, 'course'),

    -- Öğrenci 07 (Backend Geliştirici için %100 tam hazır + seviye 5 örneği)
    (9,  2,  5, 'internship'),
    (9,  4,  5, 'internship'),
    (9,  5,  4, 'internship'),
    (9,  6,  4, 'internship'),
    (9,  7,  5, 'internship'),
    (9,  8,  4, 'internship'),
    (9,  12, 4, 'internship'),
    (9,  13, 3, 'project'),
    (9,  15, 4, 'internship'),
    (9,  17, 4, 'internship'),

    -- Öğrenci 08 (Siber Güvenlik odaklı; Rol 6 için %100 tam hazır)
    (10, 11, 4, 'internship'),
    (10, 14, 4, 'internship'),
    (10, 9,  3, 'project'),
    (10, 12, 3, 'self_study'),
    (10, 18, 4, 'course'),
    (10, 20, 4, 'project'),

    -- Öğrenci 09 (Web → Yapay Zeka / Veri kariyer geçişi; seviye 1 örneği)
    (11, 2,  4, 'project'),
    (11, 3,  4, 'project'),
    (11, 7,  2, 'course'),
    (11, 9,  2, 'self_study'),
    (11, 12, 3, 'project'),
    (11, 14, 1, 'self_study'),
    (11, 18, 3, 'course');

-- ----------------------------------------------------------------------------
-- 8. Staj Kayıtları (internships — 10 kayıt; çoklu staj, NULL bitiş, puan 2..5)
-- ----------------------------------------------------------------------------
INSERT INTO internships (id, student_id, company_id, role_id, start_date, end_date, work_mode, status, overall_rating, summary) VALUES
    (1,  2,  1, 2, '2026-06-29', '2026-08-21', 'hybrid', 'completed', 5,    'Express.js ve PostgreSQL tabanlı dahili REST API modüllerinin geliştirilmesine katkı sağlandı.'),
    (2,  3,  2, 7, '2026-07-06', '2026-08-28', 'remote', 'completed', 4,    'Docker konteyner yapılandırmaları ve temel CI/CD test adımları üzerinde çalışıldı.'),
    (3,  4,  3, 4, '2026-06-22', '2026-08-14', 'hybrid', 'completed', 5,    'SQL ve Python kullanarak haftalık performans veri setleri temizlendi ve özet raporlar oluşturuldu.'),
    (4,  1,  5, 1, '2026-10-05', '2026-12-25', 'remote', 'ongoing',   4,    'Vue.js bileşen kütüphanesi ve duyarlı arayüz ekranları üzerinde dönem içi staj devam ediyor.'),
    (5,  5,  6, 8, '2026-07-13', '2026-09-04', 'onsite', 'completed', 4,    'C/C++ tabanlı sensör okuma ve seri haberleşme testleri gerçekleştirildi.'),
    (6,  6,  4, 6, '2027-06-28', '2027-08-20', 'onsite', 'planned',   NULL, 'Yaz dönemi zorunlu siber güvenlik stajı için ön kabul alındı.'),
    (7,  9,  1, 2, '2026-06-15', '2026-08-28', 'hybrid', 'completed', 5,    'Yüksek trafikli Node.js/PostgreSQL servisleri ve otomatik entegrasyon testleri geliştirildi.'),
    (8,  9,  5, 3, '2026-10-12', NULL,         'remote', 'ongoing',   NULL, 'Full-Stack ürün ekibinde dönem içi uzun dönem staj devam ediyor.'),
    (9,  10, 4, 6, '2026-07-01', '2026-08-25', 'onsite', 'completed', 3,    'SIEM log izleme ve ağ trafiği analizi yapıldı; süreç dokümantasyonu sınırlı kaldı.'),
    (10, 11, 7, 5, '2026-07-20', '2026-09-10', 'hybrid', 'completed', 2,    'Veri ön işleme betikleri yazıldı ancak mentor desteği yetersiz kaldığı için deneyim düşük puanlandı.');

-- ----------------------------------------------------------------------------
-- 9. Stajda Kullanılan / Kazanılan Yetkinlikler (internship_skills — 35 kayıt)
-- ----------------------------------------------------------------------------
INSERT INTO internship_skills (internship_id, skill_id, usage_level) VALUES
    -- Staj 1 (Backend — Alfa Sentetik Yazılım)
    (1,  4,  4),  -- Node.js
    (1,  5,  4),  -- Express.js
    (1,  6,  3),  -- PostgreSQL
    (1,  8,  4),  -- REST API Tasarımı
    (1,  12, 4),  -- Git ve GitHub
    (1,  15, 3),  -- Postman

    -- Staj 2 (DevOps — Beta Bulut Sistemleri)
    (2,  12, 4),  -- Git ve GitHub
    (2,  13, 4),  -- Docker
    (2,  14, 4),  -- Linux Komut Satırı
    (2,  16, 3),  -- Agile/Scrum

    -- Staj 3 (Veri Analisti — Gama Veri Analitiği)
    (3,  7,  5),  -- SQL
    (3,  6,  3),  -- PostgreSQL
    (3,  9,  4),  -- Python
    (3,  20, 4),  -- Problem Çözme

    -- Staj 4 (Frontend — Epsilon Dijital Ürünler, devam eden)
    (4,  1,  3),  -- Vue.js
    (4,  2,  3),  -- JavaScript
    (4,  3,  4),  -- HTML & CSS
    (4,  12, 3),  -- Git ve GitHub

    -- Staj 5 (Gömülü Yazılım — Zeta Gömülü Çözümler)
    (5,  10, 4),  -- C / C++
    (5,  14, 3),  -- Linux Komut Satırı
    (5,  20, 4),  -- Problem Çözme

    -- Staj 7 (Backend — Alfa Sentetik Yazılım, Öğrenci 07)
    (7,  4,  5),  -- Node.js
    (7,  5,  4),  -- Express.js
    (7,  6,  4),  -- PostgreSQL
    (7,  7,  5),  -- SQL
    (7,  17, 4),  -- Birim ve Entegrasyon Testi

    -- Staj 8 (Full-Stack — Epsilon Dijital Ürünler, Öğrenci 07, devam eden)
    (8,  2,  5),  -- JavaScript
    (8,  8,  4),  -- REST API Tasarımı
    (8,  13, 3),  -- Docker

    -- Staj 9 (Siber Güvenlik — Delta Siber Teknoloji, Öğrenci 08)
    (9,  11, 4),  -- Ağ Güvenliği Temelleri
    (9,  14, 4),  -- Linux Komut Satırı
    (9,  9,  3),  -- Python

    -- Staj 10 (Makine Öğrenmesi — Eta Yapay Zeka Lab., Öğrenci 09)
    (10, 9,  2),  -- Python
    (10, 7,  2),  -- SQL
    (10, 12, 3);  -- Git ve GitHub

-- ----------------------------------------------------------------------------
-- Identity Sayaç Senkronizasyonu (Boş tablo güvenli)
-- ----------------------------------------------------------------------------
SELECT setval(pg_get_serial_sequence('users',        'id'), GREATEST(COALESCE((SELECT MAX(id) FROM users),        0), 1), (SELECT MAX(id) FROM users)        IS NOT NULL);
SELECT setval(pg_get_serial_sequence('sectors',      'id'), GREATEST(COALESCE((SELECT MAX(id) FROM sectors),      0), 1), (SELECT MAX(id) FROM sectors)      IS NOT NULL);
SELECT setval(pg_get_serial_sequence('companies',    'id'), GREATEST(COALESCE((SELECT MAX(id) FROM companies),    0), 1), (SELECT MAX(id) FROM companies)    IS NOT NULL);
SELECT setval(pg_get_serial_sequence('career_roles', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM career_roles), 0), 1), (SELECT MAX(id) FROM career_roles) IS NOT NULL);
SELECT setval(pg_get_serial_sequence('skills',       'id'), GREATEST(COALESCE((SELECT MAX(id) FROM skills),       0), 1), (SELECT MAX(id) FROM skills)       IS NOT NULL);
SELECT setval(pg_get_serial_sequence('internships',  'id'), GREATEST(COALESCE((SELECT MAX(id) FROM internships),  0), 1), (SELECT MAX(id) FROM internships)  IS NOT NULL);

COMMIT;
