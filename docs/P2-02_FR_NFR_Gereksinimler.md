# P2-02: Fonksiyonel ve Fonksiyonel Olmayan Gereksinimler

**Proje:** Staj ve Sektör Yetkinlik Haritası (`YG-Proje2`)
**Rol:** Analist (Grup 4)
**İlgili Issue:** #5
**Sürüm:** v1
**Bağlı Doküman:** P2-01 Paydaş ve Kullanım Senaryoları (v1)

---

## 1. Amaç

Bu doküman, sistemin ne yapması gerektiğini (fonksiyonel gereksinimler, FR) ve nasıl olması gerektiğini (fonksiyonel olmayan gereksinimler, NFR) listeler. Her FR, P2-01'deki bir kullanıcı hikâyesine bağlanır ve test edilebilir bir kabul kriteri içerir.

Staj, firma ve yetkinlik kayıtları için ekleme, listeleme, güncelleme ve silme (CRUD) işlemleri yapılır. Sektör ve pozisyon için ekleme ve listeleme yapılır; bu iki varlığın güncelleme ve silme işlemleri ileri sürüme bırakılmıştır. Bir kayıt başka bir kayda bağlıysa silme engellenir ve bağlı kayıtların durumu hata mesajında belirtilir.

## 2. Fonksiyonel Gereksinimler (FR)

### 2.1 Öğrenci

| No | Gereksinim | Kabul kriteri | Hikâye |
|---|---|---|---|
| FR-01 | Öğrenci, bir yetkinlik için kendi seviyesini (1–5) ekler, günceller, listeler ve siler. | Aynı yetkinlik tekrar girildiğinde yeni kayıt oluşmaz, seviye güncellenir. 1–5 dışındaki değer reddedilir ve hata mesajı görünür. Öğrencinin kendi kaydını silmesi, yetkinlik sözlüğünü etkilemez. | US-01 |
| FR-02 | Öğrenci, kendi profilini (ad, bölüm, sınıf) görür ve günceller. | Sınıf 1–4 arasında kabul edilir. Diğer değerler kabul edilmez. | US-01 |
| FR-03 | Öğrenci, kendi yetkinlik profilinin özetini görür. | Özet, sahip olduğu tüm yetkinlikleri ve seviyelerini listeler. | US-01 |
| FR-04 | Öğrenci, bir sektör ve o sektörün bir pozisyonunu seçerek kendi yetkinliklerini "Yeterli" ve "Eksik" olarak görür. | Seviyesi beklenen seviyeyi karşılayan yetkinlikler "Yeterli", karşılamayan ya da kaydı olmayan yetkinlikler "Eksik" listesinde yer alır. | US-02 |
| FR-05 | Öğrenci, staj kaydı oluşturur, listeler, günceller ve siler. | Bkz. Bölüm 2.4 (staj kuralları). | US-03 |

### 2.2 Admin: sektör, firma, pozisyon ve yetkinlik tanımları

| No | Gereksinim | Kabul kriteri | Hikâye |
|---|---|---|---|
| FR-06 | Admin, sektör ekler ve listeler. | Sektör adı zorunludur. Aynı isimde ikinci sektör eklenemez. | US-04 |
| FR-07 | Admin, firma ekler, listeler, günceller ve siler. | Ad, sektör ve şehir zorunludur. Eksik alan varsa kayıt yapılmaz ve eksik alan belirtilir. Staj kaydında kullanılan firma silinmeye çalışıldığında kayıt silinmez ve bağlı staj sayısı hata mesajında belirtilir. | US-04 |
| FR-08 | Admin, bir sektöre bağlı pozisyon ekler ve listeler. | Pozisyon bir sektöre bağlı kaydedilir. Aynı sektörde aynı isimde ikinci pozisyon eklenemez. | US-04 |
| FR-09 | Admin, bir pozisyona beklenen yetkinliği, minimum seviyesini (1–5) ve zorunlu/isteğe bağlı bilgisini ekler ve listeler. | Aynı yetkinlik bir pozisyona iki kez eklenemez. Seviye 1–5 dışındaysa kayıt yapılmaz. | US-04 |
| FR-10 | Admin, yetkinlik sözlüğünü ekler, listeler, günceller ve siler. | Aynı isimde ikinci yetkinlik eklenemez. Kategori (teknik, araç, yumuşak beceri, dil, metodoloji) seçilmelidir. Öğrenci profilinde, pozisyon beklentisinde veya staj kaydında kullanılan yetkinlik silinemez. Hata mesajı, yetkinliğin kaç öğrencide, kaç pozisyonda ve kaç stajda kullanıldığını belirtir. | US-04 |

### 2.3 Danışman: görüntüleme, filtreleme ve raporlar

| No | Gereksinim | Kabul kriteri | Hikâye |
|---|---|---|---|
| FR-11 | Danışman, bir sektör seçerek o sektördeki öğrencilerin güçlü ve eksik yetkinliklerini toplu görür. | Her öğrenci için yetkinlikler "Yeterli" ve "Eksik" olarak ayrı listelenir. Sonuç boşsa bilgi mesajı görünür. | US-05 |
| FR-12 | Sistem, öğrenci ve staj verisine göre filtreleme yapar (sektör, firma, yetkinlik, seviye). | En az dört filtre tek tek ve birlikte uygulanabilir. Sonuç yoksa "Bu kriterlere uyan kayıt bulunamadı" mesajı görünür. | US-05 |
| FR-13 | Danışman, "En çok talep edilen yetkinlikler" raporunu görür. | Yetkinlikler, pozisyonlardaki zorunlu kullanım sayısına göre çoktan aza sıralıdır. | US-06 |
| FR-14 | Danışman, "Öğrenci yetkinlik boşlukları" raporunu görür. | Her öğrenci için eksik yetkinlik sayısı gösterilir. | US-06 |

### 2.4 Staj kaydı kuralları (FR-05)

Staj kaydını öğrenci oluşturur, listeler, günceller ve siler. Kayıt şu kurallara uyar:

- **Firma:** Öğrenci sistemde kayıtlı bir firma seçer. Zorunludur.
- **Pozisyon:** Öğrenci firmanın sektöründeki bir pozisyonu seçer. Zorunludur ve pozisyonun sektörü firmanın sektörüyle aynı olmalıdır.
- **Başlangıç tarihi:** Zorunludur.
- **Çalışma biçimi:** Zorunludur (yerinde, hibrit, uzaktan).
- **Durum:** Planlandı, devam ediyor veya tamamlandı olarak seçilir.
  - Durum "devam ediyor" ise bitiş tarihi boş bırakılabilir.
  - Durum "tamamlandı" ise bitiş tarihi zorunludur.
- **Tarih kontrolü:** Bitiş tarihi girildiyse başlangıç tarihinden önce olamaz. Hata mesajı görünür ve kayıt yapılmaz.
- **Değerlendirme:** Puan ve özet alanları opsiyoneldir. Bu alanlar analiz ve raporlarda kullanılmaz (bkz. Bölüm 4, karar 4).

### 2.5 Kimlik ve yetkilendirme (FR-15)

| No | Gereksinim | Kabul kriteri | Hikâye |
|---|---|---|---|
| FR-15 | Kullanıcılar kullanıcı adı ve şifreyle giriş yapar. Roller (öğrenci, danışman, admin) ayrıdır. | Öğrenci yalnızca kendi verisini görür. Danışman tüm öğrencilerin verisini görür. Admin veri giriş ekranlarına erişir. Yetkisi olmayan ekrana erişim engellenir. | Tüm hikâyeler |

## 3. Fonksiyonel Olmayan Gereksinimler (NFR)

| No | Gereksinim | Ölçüt |
|---|---|---|
| NFR-01 | Veri bütünlüğü: Var olmayan firma, sektör ya da yetkinliğe bağlı kayıt oluşturulamaz. | Geçersiz referansla kayıt denendiğinde veritabanı ya da uygulama kaydı reddeder. |
| NFR-02 | Hata mesajları açıklayıcıdır. | Eksik ya da hatalı girişte mesaj hangi alanın sorunlu olduğunu belirtir. |
| NFR-03 | Raporlar makul sürede açılır. | 1000 öğrenci kaydıyla raporlar 3 saniye içinde açılır. *(Sayı öneridir, ekip onayı bekleniyor.)* |
| NFR-04 | Güvenlik: Kullanıcı girdisi SQL metnine doğrudan eklenmez, şifreler düz metin olarak saklanmaz. | Parametreli sorgu kullanılır. Şifre alanında özet (hash) değeri saklanır. |
| NFR-05 | Test verileri sentetiktir. | Veritabanındaki tüm kişi, firma ve öğrenci kayıtları uydurma ya da anonimleştirilmiştir. |

## 4. Ekip Kararları

Aşağıdaki konular ekipte karara bağlandı. Dokümandaki kurallar bu kararlara göre yazıldı.

1. **Staj kaydında pozisyon zorunludur.** Staj formunda ve API'de zorunlu alan olarak uygulanır. Veritabanında pozisyon alanı boş bırakılabilir kalır, bu bir şema ayrıntısıdır (P2-03). Pozisyon silinirse staj kaydı korunur ve pozisyon boşalır.
2. **Kullanılan yetkinlik silinemez.** Yetkinliğe bağlı öğrenci kaydı, pozisyon beklentisi ya da staj kaydı varsa silme engellenir. Bu kural veritabanında `ON DELETE RESTRICT` ile uygulanır. Şema değişikliği P2-06 tarafından yapılır.
3. **Hesap açma:** Kendi kayıt ekranı ve e-posta doğrulaması kapsam dışıdır. Demo hesapları `seed.sql` ve admin üzerinden hazırlanır. İleride kayıt eklenirse yalnızca temel format ve tekillik kontrolü yapılır.
4. **Staj değerlendirmesi:** Staj formunda opsiyonel alan olarak bulunur. Analiz ve raporlarda kullanılmaz. Zaman yetmezse tamamen kapsam dışı bırakılır.

Staj kaydını öğrenci girer.

## 5. İzlenebilirlik Özeti

| Hikâye | Bağlı FR |
|---|---|
| US-01 | FR-01, FR-02, FR-03 |
| US-02 | FR-04 |
| US-03 | FR-05 |
| US-04 | FR-06, FR-07, FR-08, FR-09, FR-10 |
| US-05 | FR-11, FR-12 |
| US-06 | FR-13, FR-14 |
| Tüm hikâyeler | FR-15 |

## 6. Sürüm Notu

- **v1:** İlk sürüm. 15 FR, 5 NFR. CRUD kapsamı hocanın metnine göre sınırlandı. Ekip kararları (pozisyon zorunluluğu, yetkinlik silme kısıtı, hesap açma, staj değerlendirmesi) Bölüm 4'te kapatıldı.