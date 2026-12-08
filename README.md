<div align="center">

# Staj ve Sektör Yetkinlik Haritası

**Karadeniz Teknik Üniversitesi (KTÜ) Fen Fakültesi — Yazılım Geliştirme Bölümü** kapsamında geliştirilen; öğrenci yetkinliklerini sektör ve pozisyon beklentileriyle ilişkisel veritabanı üzerinde karşılaştıran yetkinlik boşluğu analizi ve karar destek uygulaması.

<p>
  <img src="https://img.shields.io/badge/Vue.js-3.5-4FC08D?style=flat-square&logo=vuedotjs&logoColor=white" alt="Vue.js 3.5" />
  <img src="https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Node.js-18+-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 18+" />
  <img src="https://img.shields.io/badge/Express-4.22-111827?style=flat-square&logo=express&logoColor=white" alt="Express 4.22" />
  <img src="https://img.shields.io/badge/PostgreSQL-13+-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 13+" />
  <img src="https://img.shields.io/badge/Tests-213%20Passing-16A34A?style=flat-square" alt="213 Passing Tests" />
  <img src="https://img.shields.io/badge/OS-Windows%20%7C%20macOS%20%7C%20Linux-0284C7?style=flat-square" alt="Cross Platform" />
</p>

<p>
  <a href="docs/BASIT-KILAVUZ.md"><strong>Basit Kullanım Kılavuzu</strong></a> &middot;
  <a href="docs/TEKNIK-KILAVUZ.md"><strong>Teknik Geliştirici Kılavuzu</strong></a> &middot;
  <a href="#30-saniyede-başlangıç">Hızlı Başlangıç</a> &middot;
  <a href="#demo-hesapları-ve-ekran-görüntüleri">Demo &amp; Görseller</a> &middot;
  <a href="presentation/YG-Proje2-Final-Sunumu.pdf">Sunum (PDF)</a>
</p>

</div>

---

## Öne Çıkan Özellikler

- **Rol Bazlı Kimlik Doğrulama (JWT & RBAC):** Öğrenci, Koordinatör/Danışman ve Admin rolleri için 3 sekmeli giriş ekranı, tek tıkla demo doldurma, tuzlu `scrypt` parola güvenliği ve rota/API yetkilendirmesi (`401`/`403`).
- **Yetkinlik Boşluğu (Skill Gap) & Karar Destek Raporları:** Öğrenci–pozisyon/sektör kıyaslaması, hazırlık yüzdesi, en çok talep edilen yetkinlikler ve öğrenci boşluk özetleri.
- **Çoklu Tablo (JOIN) Keşif & Katalog CRUD:** 3 sekmeli dinamik JOIN filtreleme, firma/pozisyon/yetkinlik/staj yönetimi ve modal ile yeni öğrenci ekleme (`POST /api/students`, `409` tekillik koruması).
- **3NF/BCNF İlişkisel Güvenlik:** 9 tablo, `PK`/`FK`/`UNIQUE`/`CHECK` kısıtları, `ON DELETE RESTRICT/CASCADE/SET NULL` ve `%100` parametreli ham SQL (`pg`).
- **Cross-Platform & Sıfır Sürtünme:** Windows (`.bat`), macOS (`.command`) ve Linux (Wayland/X11 `.desktop`) için çift tıkla kurulum, güncelleme, sağlık kontrolü (Doctor), güvenli kaldırma, gizlilik korumalı loglama ve tamamen çevrimdışı arayüz.

---

## 30 Saniyede Başlangıç

> **Terminal bilmiyor musunuz?** Adım adım görsel/basit anlatım için **[Basit Kullanım Kılavuzu](docs/BASIT-KILAVUZ.md)** dosyasını açın.
> **Geliştirici misiniz?** Mimari diyagram, ER şeması, API tablosu ve manuel komutlar için **[Teknik Geliştirici Kılavuzu](docs/TEKNIK-KILAVUZ.md)** dosyasına geçin.

| Platform | İlk Kurulum (Onaylı) | Başlat / Durdur | Güncelle / Sağlık Kontrolü / Kaldır |
| --- | --- | --- | --- |
| **Windows** | `scripts/windows/kurulum.bat` | `projeyi-baslat.bat` · `projeyi-durdur.bat` | `guncelle.bat` · `saglik-kontrolu.bat` · `kaldir.bat` |
| **macOS** | `scripts/macos/Kurulum.command` | `Projeyi-Baslat.command` · `Projeyi-Durdur.command` | `Guncelle.command` · `Saglik-Kontrolu.command` · `Kaldir.command` |
| **Linux** *(Ubuntu, Fedora/Atomic, Arch)* | `./scripts/linux/kisayollari-olustur.sh` → Menüden **YG-Proje2: Kurulum** *(veya `./scripts/linux/kurulum.sh`)* | `./scripts/linux/projeyi-baslat.sh` · `projeyi-durdur.sh` | `guncelle.sh` · `saglik-kontrolu.sh` · `kaldir.sh` |

Uygulama açıldığında tarayıcınızda **`http://localhost:5173`** adresinde hazırdır *(API Sağlık: `http://localhost:3000/api/health`)*.

### Desteklenen İşletim Sistemleri ve Linux Dağıtımları

| Platform / Dağıtım | Taban & Paket Yöneticisi | Başlatıcı | Not |
| --- | --- | --- | --- |
| **Windows 10 / 11** | Windows · `winget` | `scripts/windows/*.bat` | Çift tıkla kurulum, başlatma ve kaldırma (PowerShell 5.1+ / 7+) |
| **macOS** *(Apple Silicon & Intel)* | macOS · `brew` | `scripts/macos/*.command` | Çift tıkla başlatıcı; keg-only `postgresql@16` yolu otomatik eklenir |
| **Debian (12+)** | Debian · `apt` | `scripts/linux/*.sh` + `.desktop` | Doğrudan uyumlu; PostgreSQL servisi kurulumda otomatik başlar |
| **Ubuntu** *(24.04+ / 22.04)* | Debian/Ubuntu · `apt` | `scripts/linux/*.sh` + `.desktop` | 24.04+ doğrudan uyumlu; 22.04 için Node 18+ gerekir ([kılavuz](docs/BASIT-KILAVUZ.md)) |
| **Linux Mint** | Ubuntu · `apt` | `scripts/linux/*.sh` + `.desktop` | Doğrudan uyumlu; Cinnamon menüsü için `.desktop` kısayolları üretilir |
| **Pop!_OS** | Ubuntu · `apt` | `scripts/linux/*.sh` + `.desktop` | Doğrudan uyumlu; 22.04 tabanlı sürümde Node 18+ önerilir ([kılavuz](docs/BASIT-KILAVUZ.md)) |
| **Zorin OS** | Ubuntu · `apt` | `scripts/linux/*.sh` + `.desktop` | Doğrudan uyumlu; uygulama menüsünden tek tıkla açılır |
| **elementary OS** | Ubuntu · `apt` | `scripts/linux/*.sh` + `.desktop` | Doğrudan uyumlu; `.desktop` veya mevcut terminalden çalıştırılır |
| **KDE neon** | Ubuntu · `apt` | `scripts/linux/*.sh` + `.desktop` | Doğrudan uyumlu; `konsole` ile otomatik açılır |
| **Fedora Workstation** | Fedora · `dnf` | `scripts/linux/*.sh` + `.desktop` | Temiz PostgreSQL kurulumunda tek seferlik `initdb` gerekir ([kılavuz](docs/BASIT-KILAVUZ.md)) |
| **Fedora KDE Plasma** | Fedora · `dnf` | `scripts/linux/*.sh` + `.desktop` | Temiz PostgreSQL kurulumunda tek seferlik `initdb` gerekir ([kılavuz](docs/BASIT-KILAVUZ.md)) |
| **Fedora Silverblue** *(Atomic)* | Fedora Atomic · `rpm-ostree` | `scripts/linux/*.sh` + `.desktop` | `rpm-ostree` sonrası yeniden başlatma veya `toolbox`/`distrobox` ([kılavuz](docs/BASIT-KILAVUZ.md)) |
| **Fedora Kinoite** *(Atomic)* | Fedora Atomic · `rpm-ostree` | `scripts/linux/*.sh` + `.desktop` | `rpm-ostree` sonrası yeniden başlatma veya `toolbox`/`distrobox` ([kılavuz](docs/BASIT-KILAVUZ.md)) |
| **Bazzite** | Fedora Atomic · `rpm-ostree` | `scripts/linux/*.sh` + `.desktop` | `rpm-ostree` sonrası yeniden başlatma veya `toolbox`/`distrobox` ([kılavuz](docs/BASIT-KILAVUZ.md)) |
| **Nobara** | Fedora · `dnf` | `scripts/linux/*.sh` + `.desktop` | Temiz PostgreSQL kurulumunda tek seferlik `initdb` gerekir ([kılavuz](docs/BASIT-KILAVUZ.md)) |
| **Arch Linux** | Arch · `pacman` | `scripts/linux/*.sh` + `.desktop` | Temiz PostgreSQL kurulumunda tek seferlik `initdb` gerekir ([kılavuz](docs/BASIT-KILAVUZ.md)) |
| **EndeavourOS** | Arch · `pacman` | `scripts/linux/*.sh` + `.desktop` | Temiz PostgreSQL kurulumunda tek seferlik `initdb` gerekir ([kılavuz](docs/BASIT-KILAVUZ.md)) |
| **CachyOS** | Arch · `pacman` | `scripts/linux/*.sh` + `.desktop` | Temiz PostgreSQL kurulumunda tek seferlik `initdb` gerekir ([kılavuz](docs/BASIT-KILAVUZ.md)) |

### Desteklenen Linux Masaüstü Ortamları (DE) ve Pencere Yöneticileri (WM)

`scripts/linux/kisayollari-olustur.sh` tarafından oluşturulan `.desktop` başlatıcıları, `scripts/lib/terminal-ac.sh` üzerinden kurulu terminal emülatörünü (`xdg-terminal-exec`, `gnome-terminal`, `kgx`, `konsole`, `kitty`, `alacritty`, `wezterm`, `foot`, `xfce4-terminal`, `mate-terminal`, `tilix`, `terminator`, `urxvt`, `xterm`) otomatik algılayarak çalışır; etkileşimli terminalden doğrudan çalıştırıldığında ise mevcut terminalde açılır.

| Ortam | Tür | Görüntü Sunucusu | Terminal & Kısayol Desteği |
| --- | --- | --- | --- |
| **GNOME** | DE | Wayland / X11 | `.desktop` + `gnome-terminal` / `kgx` (GNOME Console) / `xdg-terminal-exec` |
| **KDE Plasma** | DE | Wayland / X11 | `.desktop` + `konsole` / `xdg-terminal-exec` |
| **XFCE** | DE | X11 / Wayland *(deneysel)* | `.desktop` + `xfce4-terminal` (`-x` ile) / `xterm` |
| **Cinnamon** | DE | X11 / Wayland *(deneysel)* | `.desktop` + `gnome-terminal` / `tilix` / `xterm` |
| **MATE** | DE | X11 | `.desktop` + `mate-terminal` (`-x` ile) / `xterm` |
| **Budgie** | DE | X11 / Wayland | `.desktop` + `gnome-terminal` / `tilix` / `xfce4-terminal` / `xdg-terminal-exec` |
| **LXQt** | DE | X11 / Wayland | `.desktop` + `xdg-terminal-exec` veya desteklenen yedek (`konsole` / `alacritty` / `xterm`) ya da doğrudan terminal |
| **COSMIC** | DE | Wayland | `.desktop` + `xdg-terminal-exec` veya desteklenen yedek (`kitty` / `alacritty` / `wezterm` / `foot`) ya da doğrudan terminal |
| **Hyprland** | WM | Wayland | Uygulama başlatıcı (`.desktop`) + `kitty` / `alacritty` / `wezterm` / `foot` / `xdg-terminal-exec` |
| **Sway** | WM | Wayland | Uygulama başlatıcı (`.desktop`) + `foot` / `kitty` / `alacritty` / `wezterm` / `xdg-terminal-exec` |
| **i3** | WM | X11 | Uygulama başlatıcı (`.desktop`) + `alacritty` / `kitty` / `urxvt` / `xterm` / `terminator` |
| **bspwm** | WM | X11 | Uygulama başlatıcı (`.desktop`) + `alacritty` / `kitty` / `urxvt` / `xterm` / `terminator` |
| **AwesomeWM** | WM | X11 | Uygulama başlatıcı (`.desktop`) + `alacritty` / `kitty` / `urxvt` / `xterm` / `terminator` |
| **Openbox** | WM | X11 | `.desktop` + `xfce4-terminal` / `terminator` / `alacritty` / `urxvt` / `xterm` |
| **River** | WM | Wayland | Uygulama başlatıcı (`.desktop`) + `foot` / `kitty` / `alacritty` / `wezterm` / `xdg-terminal-exec` |
| **Niri** | WM | Wayland | Uygulama başlatıcı (`.desktop`) + `alacritty` / `foot` / `kitty` / `wezterm` / `xdg-terminal-exec` |

---

## Ekip ve Roller

| Ad Soyad | Rol | Sorumluluk Alanı |
| --- | --- | --- |
| **Onur Uzun** | Lider | Proje yönetimi, koordinasyon, veritabanı/backend mimarisi ve kod gözden geçirme |
| **Sümeyye Erbay** | Analist | Gereksinim analizi, veri sözlüğü, normalizasyon ve çoklu JOIN filtreleme |
| **Tunahan Akargül** | Test / Kalite | ER/şema dokümantasyonu, bütünlük ve SQL Injection otomatik testleri |
| **Fatih Ulupınar** | Dokümantasyon / Sunum | Vue 3 arayüz geliştirme, entegrasyon test raporu ve sunum hazırlığı |

---

## Kalite ve Test Güvencesi (`213 / 213`)

| Test Paketi | Dosya | Sonuç |
| --- | --- | :---: |
| **Veri Bütünlüğü & Auth/RBAC** | `src/tests/integrity.test.mjs` | `100 / 100` |
| **SQL Injection & Güvenlik** | `src/tests/sql-injection.test.mjs` | `103 / 103` |
| **Uçtan Uca Entegrasyon (E2E)** | `src/tests/integration.test.mjs` | `10 / 10` |
| **Çoklu Platform CI/CD** | `.github/workflows/ci.yml` *(Ubuntu · macOS · Windows + PostgreSQL 16)* | Aktif |

---

## Demo Hesapları ve Ekran Görüntüleri

- **Final Proje Sunumu:** [YG-Proje2-Final-Sunumu.pptx](presentation/YG-Proje2-Final-Sunumu.pptx) · [YG-Proje2-Final-Sunumu.pdf](presentation/YG-Proje2-Final-Sunumu.pdf)
- **Veri Gizliliği:** Tüm başlangıç verileri (`src/db/seed.sql`, `223` kayıt) tamamen sentetik ve anonimdir (`@example.com`).

| Rol | E-posta | Kullanıcı Adı | Öğrenci No | Şifre |
| --- | --- | --- | --- | --- |
| **Öğrenci** (`student`) | `ogrenci01@example.com` *(..`ogrenci10`)* | `ogrenci01` | `20260101` | `Ogrenci123!` |
| **Koordinatör / Danışman** (`advisor`) | `danisman01@example.com` | `danisman01` | — | `Danisman123!` |
| **Admin** (`admin`) | `admin01@example.com` | `admin01` | — | `Admin123!` |

| Rol Bazlı Giriş Ekranı (`Login` & Demo Hesaplar) | Yeni Öğrenci Ekleme Modalı (`Admin` / `Koordinatör`) |
| :---: | :---: |
| ![Rol Bazlı Giriş Ekranı](presentation/screenshots/00-giris-ekrani-login.png) | ![Yeni Öğrenci Ekleme Modalı](presentation/screenshots/05-yeni-ogrenci-ekleme-modali.png) |

| Yetkinlik Boşluğu Analizi (`Öğrenci`) | Koordinatör Raporları & KPI Özeti (`Koordinatör`) |
| :---: | :---: |
| ![Yetkinlik Boşluğu Analizi](presentation/screenshots/01-yetkinlik-boslugu-analizi.png) | ![Koordinatör Raporları](presentation/screenshots/02-koordinator-raporlari.png) |

| Çoklu Tablo JOIN Filtreleme (`Keşfet`) | Firma Kataloğu & CRUD (`Admin`) |
| :---: | :---: |
| ![Çoklu Filtreleme JOIN](presentation/screenshots/03-coklu-filtreleme-join.png) | ![Firmalar Kataloğu](presentation/screenshots/04-firmalar-katalog.png) |

---

<details>
<summary><strong>Tüm Dokümantasyon Dizini (docs/)</strong></summary>

- [Basit Kullanım Kılavuzu (Son Kullanıcı)](docs/BASIT-KILAVUZ.md)
- [Teknik Geliştirici Kılavuzu (Mimari, ER, API, CI)](docs/TEKNIK-KILAVUZ.md)
- [P2-01 — Paydaş ve Kullanım Senaryoları](docs/P2-01_Paydas_ve_Kullanim_Senaryolari.md)
- [P2-02 — Fonksiyonel ve Fonksiyonel Olmayan Gereksinimler](docs/P2-02_FR_NFR_Gereksinimler.md)
- [P2-03 — Varlıklar ve Veri Sözlüğü](docs/P2-03_Varliklar_ve_Veri_Sozlugu.md)
- [P2-04 — Kavramsal ER Diyagramı](docs/er-diyagrami-v1.md) ([SVG](docs/er-diyagrami-v1.svg))
- [P2-06 — İlişkisel Şema, Anahtarlar ve Kısıtlar](docs/iliskisel-sema-v1.md)
- [P2-07 — Normalizasyon Analizi (1NF–3NF)](docs/P2-07_Normalizasyon_Analizi.md)
- [P2-11 — Çoklu Tablo (JOIN) Örnek Sorguları](docs/ornek-sorgular.sql)
- [P2-13 — Veri Doğrulama ve Bütünlük Test Raporu](docs/butunluk-testleri.md)
- [P2-14 — Güvenli Sorgu ve Veri Anonimliği Kontrol Notu](docs/guvenlik-ve-veri-notu.md)
- [P2-15 — Entegrasyon Testleri ve Hata Düzeltme Raporu](docs/entegrasyon-test-raporu.md)

</details>
