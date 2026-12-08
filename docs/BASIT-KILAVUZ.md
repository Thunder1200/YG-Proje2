# Basit Kullanım Kılavuzu (Terminal Bilmeden)

> **Staj ve Sektör Yetkinlik Haritası** — Karadeniz Teknik Üniversitesi (KTÜ) Fen Fakültesi, **Yazılım Geliştirme Bölümü**

Bu kılavuz, hiç komut satırı (terminal) kullanmadan uygulamayı bilgisayarınızda kurmanız, açmanız, güncellemeniz ve istediğiniz zaman güvenle kaldırmanız için hazırlanmıştır.

---

## Bu Uygulama Ne İşe Yarar?

- Öğrencilerin sahip olduğu yetkinlikleri (SQL, Python, Vue.js, iletişim vb.) sektördeki staj pozisyonlarının beklentileriyle karşılaştırır.
- Eksik kalan becerileri yüzde ve öncelik sırasıyla gösterir.
- Danışman/Koordinatör ve Admin rollerine genel raporlar, filtreleme ve firma/pozisyon yönetimi sunar.
- **Tamamen bilgisayarınızda yerel çalışır:** İnternet üzerinden reklam, takip kodu veya harici yazı tipi çekmez.

---

## 1. İlk Kurulum (Onaylı ve Şeffaf)

Kurulum sihirbazı önce bilgisayarınızda nelerin zaten kurulu olduğunu kontrol eder ve kurulu olanları atlar. Yalnızca eksik parçaları **ne işe yaradığı** ve **yaklaşık kaç MB indireceği** bilgisiyle listeler; siz **`E`** yazıp onay vermeden tek bayt bile indirmez.

### Windows
1. Proje klasöründeki `scripts/windows` klasörünü açın.
2. **`kurulum.bat`** dosyasına çift tıklayın.
3. Ekrandaki listeyi inceleyin, onaylıyorsanız **`E`** yazıp `Enter` tuşuna basın.
4. Kurulum bittiğinde sistem sağlık kontrolü otomatik olarak çalışır.

### macOS
1. `scripts/macos` klasörünü açın.
2. **`Kurulum.command`** dosyasına çift tıklayın *(ilk kez açarken macOS uyarı verirse sağ tık → **Aç** seçin)*.
3. Ekrandaki özeti onaylayarak kurulumu tamamlayın.

### Linux (Ubuntu, Fedora / Atomic, Arch — Wayland & X11)
1. Tek seferlik uygulama menüsü kısayollarını oluşturmak için dosya yöneticisinde `scripts/linux/kisayollari-olustur.sh` dosyasını çalıştırın *(veya terminalde `./scripts/linux/kisayollari-olustur.sh` yazın; masaüstüne de kısayol isterseniz `--desktop` ekleyin)*.
2. Artık uygulama menüsünde **"YG-Proje2"** aratarak tüm işlemleri (**Kurulum, Başlat, Durdur, Güncelle, Sağlık Kontrolü, Kaldır**) tek tıkla açabilirsiniz.

> **Linux Dağıtım Notları (Temiz Kurulum)**
> - **Fedora (`dnf`) ve Arch (`pacman`):** PostgreSQL ilk kez kuruluyorsa tek seferlik veritabanını hazırlayıp servisi başlatın ve şifre atayın:
>   ```bash
>   # Fedora: sudo postgresql-setup --initdb
>   # Arch:   sudo -iu postgres initdb -D /var/lib/postgres/data
>   sudo systemctl enable --now postgresql
>   sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD 'sifreniz';"
>   ```
> - **Ubuntu 22.04:** Varsayılan depoda eski Node.js gelirse Node 18+ sürümünü `nvm` veya NodeSource ile kurun.
> - **Fedora Atomic (Silverblue / Kinoite / Bazzite):** `rpm-ostree` kurulumu sonrası sistemi yeniden başlatın veya projeyi `toolbox`/`distrobox` içinde çalıştırın.

**Önemli Ayar Notu:** İlk kurulumda `src/backend/.env` dosyası oluşturulduysa içine yerel PostgreSQL şifrenizi (`PGPASSWORD=...`) yazıp kaydedin. Ardından veritabanını örnek verilerle doldurmak için **Veritabanını Sıfırla** kısayolunu bir kez çalıştırın.

---

## 2. Uygulamayı Başlatma ve Durdurma

| İşlem | Windows (`scripts/windows/`) | macOS (`scripts/macos/`) | Linux (Uygulama Menüsü / `scripts/linux/`) |
| --- | --- | --- | --- |
| **Başlat** | `projeyi-baslat.bat` | `Projeyi-Baslat.command` | `YG-Proje2: Projeyi Başlat` (`projeyi-baslat.sh`) |
| **Durdur** | `projeyi-durdur.bat` | `Projeyi-Durdur.command` | `YG-Proje2: Projeyi Durdur` (`projeyi-durdur.sh`) |
| **Veritabanını Sıfırla** | `veritabanini-sifirla.bat` | `Veritabanini-Sifirla.command` | `YG-Proje2: Veritabanını Sıfırla` (`veritabanini-sifirla.sh`) |

- Başlatma tamamlandığında tarayıcınızda otomatik olarak **`http://localhost:5173`** açılır.
- İşiniz bitince **Durdur** dosyasına çift tıklayarak arka plandaki sunucuları güvenle kapatabilirsiniz.

---

## 3. Demo Giriş Hesapları

Giriş ekranındaki **Örnek Hesaplar** bölümünde her rol için tek tıkla **"Doldur"** butonu bulunur. İsterseniz aşağıdaki bilgileri elle de girebilirsiniz:

| Rol | E-posta | Kullanıcı Adı | Öğrenci No | Şifre |
| --- | --- | --- | --- | --- |
| **Öğrenci** | `ogrenci01@example.com` *(..`ogrenci10`)* | `ogrenci01` | `20260101` | `Ogrenci123!` |
| **Koordinatör / Danışman** | `danisman01@example.com` | `danisman01` | — | `Danisman123!` |
| **Admin** | `admin01@example.com` | `admin01` | — | `Admin123!` |

---

## 4. Güncelleme ve Sorun Giderme (Doctor)

### Projeyi Güvenle Güncelleme
- **Windows:** `scripts/windows/guncelle.bat`
- **macOS:** `scripts/macos/Guncelle.command`
- **Linux:** `YG-Proje2: Güncelle` (`scripts/linux/guncelle.sh`)

Güncelleme aracı önce yerel ayarlarınızı (`.env`) ve veritabanınızı korur, çakışma varsa işlemi güvenle durdurur; yeni sürümü çektikten sonra yalnızca değişen paketler için onayınızı ister ve sonunda otomatik sağlık kontrolü yapar.

### Bir Sorun Çıkarsa: Sağlık Kontrolü (Doctor)
- **Windows:** `scripts/windows/saglik-kontrolu.bat`
- **macOS:** `scripts/macos/Saglik-Kontrolu.command`
- **Linux:** `YG-Proje2: Sağlık Kontrolü` (`scripts/linux/saglik-kontrolu.sh`)

Sağlık kontrolü; Node.js, PostgreSQL, `.env` dosyası, veritabanı bağlantısı, portlar (`3000` ve `5173`) ve bağımlılıkları tek tek denetler. Hata varsa teknik terimler yerine **Ne oldu / Neden oldu / Şimdi ne yapmalısın** şeklinde 3 adımda çözüm önerir.

### Hata Kaydını Güvenle Paylaşma (`logs/last-run.log`)
Tüm araçlar çalışma özetini **`logs/last-run.log`** dosyasına kaydeder. Bu dosyada:
- Kullanıcı adınız `<USER>`,
- Ev klasörü yolunuz `<HOME>`,
- Bilgisayar adınız `<HOST>`,
- Veritabanı şifreniz ve oturum anahtarınız `[REDACTED]`

olarak otomatik maskelenir. Destek isterken bu dosyayı güvenle paylaşabilirsiniz.

---

## 5. Güvenli Kaldırma (Uninstall)

Uygulamanın oluşturduğu paketleri ve kısayolları temizlemek için:
- **Windows:** `scripts/windows/kaldir.bat`
- **macOS:** `scripts/macos/Kaldir.command`
- **Linux:** `YG-Proje2: Kaldır (Uninstall)` (`scripts/linux/kaldir.sh`)

Kaldırma aracı size 3 güvenli seçenek sunar:
1. **Bu projeden önce olmayan her şeyi temizle:** Yalnızca kurulum sırasında oluşturulan proje paketlerini ve kısayollarını kaldırır.
2. **Tek tek seçerek sil:** Her klasör/dosya için ayrı ayrı `E/H` sorar.
3. **Önizleme (Dry-Run):** Hiçbir şey silmeden nelerin silineceğini gösterir.

> **Güvenlik Garantisi:** Bilgisayarınızda zaten kurulu olan Node.js, PostgreSQL, veritabanınız ve kendi belgeleriniz hiçbir zaman silinmez.

---

> Geliştirici mimarisi, API tabloları, ER diyagramı ve otomatik test komutları için: **[Teknik Geliştirici Kılavuzu](TEKNIK-KILAVUZ.md)**
