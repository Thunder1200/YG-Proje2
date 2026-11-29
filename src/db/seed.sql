-- ============================================================================
-- Örnek (sentetik / anonim) veriler. schema.sql çalıştırıldıktan sonra yüklenir.
-- Kişi adları ve e-postalar tamamen kurgusaldır (example.edu).
-- ============================================================================

BEGIN;

TRUNCATE position_skills, student_skills, positions, companies, skills, students RESTART IDENTITY CASCADE;

INSERT INTO students (full_name, email, department, grade) VALUES
 ('Ayşe Yılmaz',   'ayse.yilmaz@example.edu',   'Bilgisayar Mühendisliği', 3),
 ('Mehmet Demir',  'mehmet.demir@example.edu',  'Yazılım Mühendisliği',    4),
 ('Zeynep Kaya',   'zeynep.kaya@example.edu',   'Bilgisayar Mühendisliği', 2),
 ('Can Şahin',     'can.sahin@example.edu',     'Yönetim Bilişim Sistemleri', 3),
 ('Elif Çelik',    'elif.celik@example.edu',    'Yazılım Mühendisliği',    3),
 ('Burak Aydın',   'burak.aydin@example.edu',   'Elektrik-Elektronik Müh.', 4),
 ('Selin Arslan',  'selin.arslan@example.edu',  'Bilgisayar Mühendisliği', 4),
 ('Emre Koç',      'emre.koc@example.edu',      'Endüstri Mühendisliği',   3);

INSERT INTO skills (name, category) VALUES
 ('JavaScript',        'Programlama Dili'),
 ('Python',            'Programlama Dili'),
 ('Java',              'Programlama Dili'),
 ('C#',                'Programlama Dili'),
 ('SQL',               'Veritabanı'),
 ('PostgreSQL',        'Veritabanı'),
 ('MongoDB',           'Veritabanı'),
 ('Vue.js',            'Frontend'),
 ('React',             'Frontend'),
 ('HTML/CSS',          'Frontend'),
 ('Node.js',           'Backend'),
 ('Spring Boot',       'Backend'),
 ('REST API',          'Backend'),
 ('Git',               'Araç'),
 ('Docker',            'DevOps'),
 ('Linux',             'DevOps'),
 ('Makine Öğrenmesi',  'Veri Bilimi'),
 ('Veri Analizi',      'Veri Bilimi'),
 ('Takım Çalışması',   'Sosyal Yetkinlik'),
 ('İletişim',          'Sosyal Yetkinlik'),
 ('Test Otomasyonu',   'Kalite');

INSERT INTO companies (name, sector, city) VALUES
 ('Anadolu Yazılım A.Ş.',   'Yazılım',      'İstanbul'),
 ('Marmara Veri Teknolojileri', 'Veri Analitiği', 'İstanbul'),
 ('Ege Finans Teknolojileri',   'Finans',       'İzmir'),
 ('Başkent Savunma Sistemleri', 'Savunma',      'Ankara'),
 ('Karadeniz E-Ticaret',        'E-Ticaret',    'Trabzon');

INSERT INTO positions (company_id, title, area, description) VALUES
 ((SELECT id FROM companies WHERE name='Anadolu Yazılım A.Ş.'), 'Full-Stack Stajyeri', 'Web Geliştirme', 'Vue.js ve Node.js ile kurumsal web uygulamaları geliştirme.'),
 ((SELECT id FROM companies WHERE name='Anadolu Yazılım A.Ş.'), 'Backend Stajyeri',    'Web Geliştirme', 'REST API ve veritabanı tasarımı.'),
 ((SELECT id FROM companies WHERE name='Marmara Veri Teknolojileri'), 'Veri Analisti Stajyeri', 'Veri Bilimi', 'SQL ve Python ile raporlama ve analiz.'),
 ((SELECT id FROM companies WHERE name='Marmara Veri Teknolojileri'), 'Makine Öğrenmesi Stajyeri', 'Veri Bilimi', 'Model geliştirme ve değerlendirme çalışmaları.'),
 ((SELECT id FROM companies WHERE name='Ege Finans Teknolojileri'), 'Java Geliştirici Stajyeri', 'Kurumsal Yazılım', 'Spring Boot ile ödeme servisleri.'),
 ((SELECT id FROM companies WHERE name='Başkent Savunma Sistemleri'), 'Gömülü Yazılım Stajyeri', 'Sistem', 'Linux tabanlı sistemlerde yazılım geliştirme ve test.'),
 ((SELECT id FROM companies WHERE name='Karadeniz E-Ticaret'), 'Frontend Stajyeri', 'Web Geliştirme', 'Vue.js ile mağaza arayüzü geliştirme.'),
 ((SELECT id FROM companies WHERE name='Karadeniz E-Ticaret'), 'Kalite Güvence Stajyeri', 'Kalite', 'Test senaryoları ve otomasyon.');

-- Öğrenci yetkinlikleri (1-5)
INSERT INTO student_skills (student_id, skill_id, level)
SELECT s.id, k.id, v.level FROM (VALUES
 ('ayse.yilmaz@example.edu','JavaScript',4), ('ayse.yilmaz@example.edu','Vue.js',3), ('ayse.yilmaz@example.edu','HTML/CSS',4),
 ('ayse.yilmaz@example.edu','Git',3), ('ayse.yilmaz@example.edu','Node.js',2), ('ayse.yilmaz@example.edu','SQL',2),
 ('mehmet.demir@example.edu','Java',4), ('mehmet.demir@example.edu','Spring Boot',3), ('mehmet.demir@example.edu','SQL',4),
 ('mehmet.demir@example.edu','PostgreSQL',3), ('mehmet.demir@example.edu','REST API',4), ('mehmet.demir@example.edu','Git',4),
 ('mehmet.demir@example.edu','Docker',2),
 ('zeynep.kaya@example.edu','Python',3), ('zeynep.kaya@example.edu','Veri Analizi',2), ('zeynep.kaya@example.edu','SQL',2),
 ('zeynep.kaya@example.edu','Takım Çalışması',4),
 ('can.sahin@example.edu','SQL',4), ('can.sahin@example.edu','Veri Analizi',4), ('can.sahin@example.edu','Python',2),
 ('can.sahin@example.edu','İletişim',5),
 ('elif.celik@example.edu','JavaScript',3), ('elif.celik@example.edu','React',3), ('elif.celik@example.edu','HTML/CSS',5),
 ('elif.celik@example.edu','Test Otomasyonu',3), ('elif.celik@example.edu','Git',2),
 ('burak.aydin@example.edu','Linux',4), ('burak.aydin@example.edu','Python',3), ('burak.aydin@example.edu','Docker',3),
 ('burak.aydin@example.edu','Git',3),
 ('selin.arslan@example.edu','Python',5), ('selin.arslan@example.edu','Makine Öğrenmesi',4), ('selin.arslan@example.edu','Veri Analizi',4),
 ('selin.arslan@example.edu','SQL',3), ('selin.arslan@example.edu','Git',3),
 ('emre.koc@example.edu','Veri Analizi',3), ('emre.koc@example.edu','SQL',2), ('emre.koc@example.edu','İletişim',4)
) AS v(email, skill, level)
JOIN students s ON s.email = v.email
JOIN skills   k ON k.name  = v.skill;

-- Pozisyon beklentileri (minimum seviye 1-5)
INSERT INTO position_skills (position_id, skill_id, min_level)
SELECT p.id, k.id, v.min_level FROM (VALUES
 ('Full-Stack Stajyeri','JavaScript',3), ('Full-Stack Stajyeri','Vue.js',3), ('Full-Stack Stajyeri','Node.js',3),
 ('Full-Stack Stajyeri','PostgreSQL',2), ('Full-Stack Stajyeri','Git',3), ('Full-Stack Stajyeri','REST API',3),
 ('Backend Stajyeri','Node.js',3), ('Backend Stajyeri','SQL',3), ('Backend Stajyeri','REST API',3), ('Backend Stajyeri','Git',3),
 ('Backend Stajyeri','Docker',2),
 ('Veri Analisti Stajyeri','SQL',4), ('Veri Analisti Stajyeri','Python',3), ('Veri Analisti Stajyeri','Veri Analizi',3),
 ('Veri Analisti Stajyeri','İletişim',3),
 ('Makine Öğrenmesi Stajyeri','Python',4), ('Makine Öğrenmesi Stajyeri','Makine Öğrenmesi',3), ('Makine Öğrenmesi Stajyeri','Veri Analizi',3),
 ('Makine Öğrenmesi Stajyeri','Git',2),
 ('Java Geliştirici Stajyeri','Java',3), ('Java Geliştirici Stajyeri','Spring Boot',3), ('Java Geliştirici Stajyeri','SQL',3),
 ('Java Geliştirici Stajyeri','Git',3), ('Java Geliştirici Stajyeri','Docker',2),
 ('Gömülü Yazılım Stajyeri','Linux',3), ('Gömülü Yazılım Stajyeri','Python',2), ('Gömülü Yazılım Stajyeri','Git',3),
 ('Gömülü Yazılım Stajyeri','Takım Çalışması',3),
 ('Frontend Stajyeri','Vue.js',3), ('Frontend Stajyeri','JavaScript',3), ('Frontend Stajyeri','HTML/CSS',4), ('Frontend Stajyeri','Git',2),
 ('Kalite Güvence Stajyeri','Test Otomasyonu',3), ('Kalite Güvence Stajyeri','JavaScript',2), ('Kalite Güvence Stajyeri','İletişim',3),
 ('Kalite Güvence Stajyeri','Git',2)
) AS v(title, skill, min_level)
JOIN positions p ON p.title = v.title
JOIN skills    k ON k.name  = v.skill;

COMMIT;
