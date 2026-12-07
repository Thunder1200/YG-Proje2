# P2-01: Paydaş ve Kullanım Senaryoları

**Proje:** Staj ve Sektör Yetkinlik Haritası (`YG-Proje2`)  
**Bölüm:** Yazılım Geliştirme (Fen Fakültesi, KTÜ)  
**Rol:** Analist (Grup 4)  
**İlgili Issue:** #4  
**Sürüm:** v1 → Final (4. Hafta Senkronize)

---

## 1. Amaç ve Kapsam

Sistemin amacı, öğrencilerin sahip olduğu yetkinlikleri sektörlerdeki pozisyon beklentileriyle karşılaştırarak her birinin hangi alanda ne kadar hazır olduğunu göstermektir. Öğrenci bir sektör ve pozisyon seçerek kendi durumunu görür. Danışman ise tüm öğrencilerin yetkinlik durumunu sektör bazında izleyerek güçlü ve eksik alanları görür ve bu bilgiye dayanarak kendi yönlendirme kararlarını verir.

Analiz firma bazında değil, sektör ve pozisyon bazında yürütülür. Her pozisyonun beklediği yetkinlikler ve seviyeler sistemde tanımlıdır. Firmalar, öğrencilerin yaptığı stajlar üzerinden sisteme dolaylı olarak bağlanır. Böylece öğrencinin odağı hangi firmada çalıştığından çok, ilgilendiği alanda neye sahip olması gerektiğidir.

Sistemin asıl kullanıcıları öğrenci ve danışmandır. Sektör, firma, pozisyon ve yetkinlik bilgileri admin tarafından manuel olarak girilir. Firma girişi, iş ilanı yayınlama ve başvuru süreçleri bu projenin kapsamı dışındadır.

## 2. Paydaşlar

**Persona 1: Ayşe Yılmaz (Öğrenci), ana kullanıcı**
- **Kim:** 3. sınıf Yazılım Geliştirme öğrencisi.
- **Hedef:** Staja hazır olmak ve ilgilendiği sektörde hangi yetkinliklerde eksiği olduğunu bilmek.
- **Sorun:** Hangi teknolojileri öğrenmesi gerektiğini net bilmiyor. Pozisyon beklentilerini kendi bilgisiyle karşılaştırmakta zorlanıyor.

**Persona 2: Dr. Mehmet Kaya (Danışman / Staj Koordinatörü), asıl kullanıcı**
- **Kim:** Bölümün staj koordinatörü.
- **Hedef:** Tüm öğrencilerin yetkinlik durumunu ve raporlarını görmek, sektör bazında güçlü ve eksik alanları bilmek.
- **Sorun:** Her öğrencinin profiline tek tek bakmak çok zaman alıyor.

**Persona 3: Admin (sistem yöneticisi), veri girişi**
- **Kim:** Sektör, firma, pozisyon ve yetkinlik bilgilerini sisteme giren, test verisi hazırlayan kişi. Staj koordinatörü gibi çalışır.
- **Hedef:** Sistemin doğru ve güncel bilgilerle çalışmasını sağlamak.
- **Sorun:** Firmalardan gelen bilgilerin sisteme elle girilmesi gerekiyor.

**Persona 4: Burak Demir (Firma Temsilcisi), veri kaynağı**
- **Kim:** Bir firmada stajyer alımından sorumlu kişi.
- **Hedef:** Stajyer pozisyonu için beklenen yetkinlik ve seviyelerin sisteme doğru aktarılması.
- **Sisteme erişimi:** Yok. Bilgilerini admin aracılığıyla iletir.

## 3. Kullanıcı Hikâyeleri

Her hikâyede tek bir kullanıcı tipi vardır.

### US-01: Yetkinlik seviyesi ekleme ve güncelleme
**Hikâye:** Bir **öğrenci** olarak, bir yetkinlik için kendi seviyemi (1–5) girebilmek ve güncelleyebilmek istiyorum; böylece profilim güncel kalsın.

**Kabul kriterleri:**
- Öğrenci, listedeki bir yetkinliği seçip 1–5 arası bir seviye kaydedebilir.
- Aynı yetkinlik için tekrar kayıt yapıldığında yeni kayıt oluşmaz, mevcut seviye güncellenir.
- 1–5 dışında bir değer girildiğinde kayıt yapılmaz ve hata mesajı görünür.

### US-02: Sektör ve pozisyon seçerek kendi uygunluğunu görme
**Hikâye:** Bir **öğrenci** olarak, bir sektör ve o sektörde bir pozisyon seçip hangi yetkinliklerimin yeterli, hangilerinin eksik olduğunu görmek istiyorum; böylece hangi alana hazırlanmam gerektiğini bileyim.

**Kabul kriterleri:**
- Öğrenci bir sektör seçtiğinde o sektöre bağlı pozisyonlar listelenir.
- Bir pozisyon seçildiğinde, pozisyonun beklenen yetkinlikleri "Yeterli" ve "Eksik" olarak ayrı listelenir.
- Öğrencinin seviyesi beklenen seviyeyi karşılıyorsa yetkinlik "Yeterli", karşılamıyorsa ya da hiç kaydı yoksa "Eksik" listesindedir.
- Seçilen sektörde pozisyon yoksa "Bu sektör için henüz pozisyon tanımlanmamış" mesajı görünür.

### US-03: Yaptığı stajı kaydetme
**Hikâye:** Bir **öğrenci** olarak, yaptığım stajı firma ve pozisyon bilgisiyle kaydedebilmek istiyorum; böylece staj geçmişim sisteme yansısın.

**Kabul kriterleri:**
- Öğrenci, sistemdeki bir firmayı ve o sektörün pozisyonlarından birini seçerek staj kaydı oluşturabilir.
- Başlangıç ve bitiş tarihi girilir. Bitiş tarihi başlangıçtan önceyse kayıt yapılmaz ve hata mesajı görünür.
- Kaydedilen staj, öğrencinin profilinde listelenir.

### US-04: Sektör, firma, pozisyon ve yetkinlikleri tanımlama
**Hikâye:** Bir **admin** olarak, sektörleri, bu sektörlere bağlı firmaları, sektörlerdeki pozisyonları ve her pozisyonun beklediği yetkinlik ve seviyeleri sisteme girebilmek istiyorum; böylece öğrenciler ve danışman güncel bilgilerle çalışabilsin.

**Kabul kriterleri:**
- Sektör kaydı için ad zorunludur. Aynı isimde ikinci sektör eklenemez.
- Firma kaydı bir sektöre bağlı olarak yapılır. Ad, sektör ve şehir zorunludur.
- Pozisyon bir sektöre bağlı olarak kaydedilir.
- Pozisyona yetkinlik eklenirken minimum seviye (1–5) ve zorunlu/isteğe bağlı bilgisi girilir. Aynı yetkinlik bir pozisyona iki kez eklenemez.
- Kullanılan bir yetkinlik silinmeye çalışıldığında kullanıcıya uyarı gösterilir.

### US-05: Sektöre göre öğrencilerin güçlü ve eksik yetkinliklerini görme
**Hikâye:** Bir **danışman** olarak, bir sektör seçip o sektörün pozisyon beklentilerine göre öğrencilerin hangi yetkinliklerde güçlü, hangilerinde eksik olduğunu toplu olarak görmek istiyorum; böylece öğrencilerin genel durumunu bilip kendi kararlarımı verebileyim.

**Kabul kriterleri:**
- Danışman bir sektör seçtiğinde, o sektörün pozisyonlarına göre tüm öğrenciler listelenir.
- Her öğrenci için yetkinlikler "Yeterli" ve "Eksik" olarak ayrı gösterilir.
- Hiç öğrenci yoksa "Bu sektör için öğrenci verisi bulunamadı" mesajı görünür.

### US-06: Özet raporları görüntüleme
**Hikâye:** Bir **danışman** olarak, en çok talep edilen yetkinlikleri ve öğrenci yetkinlik boşluklarını özet rapor olarak görmek istiyorum; böylece kararlarımı veriye dayandırabileyim.

**Kabul kriterleri:**
- "En çok talep edilen yetkinlikler" raporu, yetkinlikleri pozisyonlardaki zorunlu kullanım sayısına göre sıralar.
- "Öğrenci yetkinlik boşlukları" raporu, öğrenci bazında eksik yetkinlik sayısını gösterir.
- Raporlar ham tablo yerine sıralı özet ve sayılar olarak sunulur.

## 4. Kullanım Senaryoları

**S-01: Yetkinlik profili güncelleme (US-01)**
1. Öğrenci giriş yapar ve profilini açar.
2. Bir yetkinlik seçer.
3. Seviyesini (1–5) girer ve kaydeder.
4. Profilde güncel seviye görünür.

**S-02: Sektör ve pozisyon seçerek uygunluk kontrolü (US-02)**
1. Öğrenci bir sektör seçer.
2. Sektördeki pozisyonlardan birini seçer.
3. Sistem "Yeterli" ve "Eksik" yetkinlik listelerini gösterir.

**S-03: Staj kaydı girme (US-03)**
1. Öğrenci staj ekranını açar.
2. Firma ve pozisyon seçer, tarihleri girer ve kaydeder.
3. Staj profilinde görünür.

**S-04: Sektör, firma ve pozisyon girişi (US-04)**
1. Admin bir sektör seçer ya da oluşturur.
2. Firmadan gelen bilgilerle o sektöre bağlı firma kaydını oluşturur.
3. Aynı sektöre bağlı pozisyonu ekler ve beklenen yetkinlik, minimum seviye ve zorunlu/isteğe bağlı bilgisini girer ve kaydeder.

**S-05: Sınıf durumunu izleme ve raporlar (US-05, US-06)**
1. Danışman giriş yapar ve bir sektör seçer.
2. Sistem o sektöre göre öğrencilerin güçlü ve eksik yetkinliklerini listeler.
3. Danışman "Raporlar" ekranına geçer ve en çok talep edilen yetkinlikleri ile öğrenci yetkinlik boşluklarını özet olarak görür.

## 5. Varsayımlar

- Öğrenci, danışman/koordinatör ve admin kendi e-posta, kullanıcı adı veya öğrenci numarası ile şifresini girerek (`POST /api/auth/login`) oturum açar. Bu roller `users` tablosunda tuzlu `scrypt` parola özetleriyle tutulur.
- Danışman/koordinatör tüm öğrencilerin verilerini ve raporlarını görüntüler; 4. hafta kapsamıyla birlikte Admin'e ek olarak sisteme yeni öğrenci kaydı (`POST /api/students`) da oluşturabilir.
- Admin sektör, firma, pozisyon ve yetkinlik kataloglarını yönetir ve yeni öğrenci ekleyebilir.
- Öğrenciler yalnızca kendi verilerini (kendi yetkinlik analizi ve kendi staj kayıtlarını) görür ve yönetir; yetkisiz sayfa ve API erişimleri `403 Forbidden` ile engellenir.
- Staj kaydını öğrenci (kendi adına) veya danışman/admin (tüm öğrenciler adına) girebilir.
- Tüm test verileri sentetiktir (`@example.com`); gerçek kişi verisi kullanılmaz.

## 6. Sürüm Notu

- **v1:** İlk sürüm. Asıl kullanıcılar öğrenci ve danışman. Admin veri girişini yapar. Firma kapsam dışı, veri kaynağı olarak tanımlandı. Pozisyonlar sektöre bağlı tanımlandı. Danışman hem güçlü hem eksik yetkinlikleri görür. 4 persona, 6 kullanıcı hikâyesi, 5 kullanım senaryosu.
- **v2 (Final — 4. Hafta):** Rol bazlı giriş (Login & HS256 JWT + RBAC, `#44`/`#46`) ve Admin/Koordinatör için modal üzerinden yeni öğrenci ekleme (`POST /api/students`, `#45`/`#47`) akışları eklenerek tüm senaryolar uçtan uca tamamlandı.