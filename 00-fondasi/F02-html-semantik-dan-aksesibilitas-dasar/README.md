# F02 · HTML semantik & aksesibilitas dasar

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [F01 · Cara kerja browser, HTTP & web platform](../F01-cara-kerja-browser-http-dan-web-platform/README.md)

Di dunia React, Next.js, maupun Angular, setiap komponen pada akhirnya menghasilkan **HTML** yang dibaca browser dan teknologi bantu seperti screen reader. Jika fondasi HTML-nya penuh `<div>` tidak bermakna dan kontrol yang tidak dapat dijangkau keyboard, seluruh framework tercanggih pun tetap menghasilkan produk yang rapuh bagi pengguna disabilitas, gagal lolos audit aksesibilitas enterprise, dan kehilangan sinyal struktur bagi mesin pencari.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menyusun struktur halaman dengan [landmark HTML](../../05-lampiran/glosarium.md#landmark-html) (`<header>`, `<nav>`, `<main>`, `<section>`, `<aside>`, `<footer>`), [skip link](../../05-lampiran/glosarium.md#skip-link), dan hierarki heading (`h1`–`h6`) tanpa melompati level.
2. Memilih elemen interaktif native (`<button>` vs `<a href>`) serta memahami dampak navigasi keyboard (`Tab`, `Enter`, `Space`, `Escape`) dan bahaya [`tabindex`](../../05-lampiran/glosarium.md#tabindex) bernilai positif.
3. Membangun formulir dengan [HTML semantik](../../05-lampiran/glosarium.md#semantic-html) lengkap (`<fieldset>`, `<legend>`, `<label for>`, `autocomplete`, `aria-invalid`, `aria-describedby`, serta `role="alert"`/`aria-live="polite"`).
4. Menghitung [relative luminance](../../05-lampiran/glosarium.md#relative-luminance) dan memverifikasi pasangan warna terhadap standar kontras [WCAG 2.2 AA](../../05-lampiran/glosarium.md#wcag) (`4.5:1` teks normal, `3.0:1` teks besar) serta menyematkan `alt` dan [ARIA](../../05-lampiran/glosarium.md#aria) secara proporsional.

## Konsep

### Masalah yang diselesaikan

Seorang developer pemula sering membangun halaman pendaftaran seperti ini: judul memakai `<div class="title">`, menu atas tidak diberi `<nav>`, tombol "Kirim" dibuat dari `<div onclick="...">`, dan nama kolom hanya ditulis sebagai teks `placeholder` di dalam `<input>`. Secara visual halaman itu tampak rapi di layar monitor besar — tetapi begitu diuji tanpa mouse atau dibuka lewat screen reader:

- Pengguna yang hanya memakai keyboard (`Tab` / `Shift+Tab`) **tidak bisa melompat ke tombol `<div>`** karena elemen non-interaktif tidak masuk daftar fokus browser.
- Jika navigasi header punya 20 tautan, pengguna keyboard harus menekan `Tab` dua puluh kali di setiap perpindahan halaman bila tidak ada tautan lewati (skip link).
- Saat email salah, pengguna dengan gangguan penglihatan tidak mendengar pesan error karena input tidak ditautkan dengan pesan lewat `aria-describedby`, tidak bertanda `aria-invalid`, dan notifikasi status tidak memakai live region.
- Teks abu-abu terang di atas latar putih terlihat "estetik" oleh desainer di layar berkalibrasi tinggi, tetapi gagal dibaca di luar ruangan atau oleh pengguna low vision.

### Landmark HTML5 dan hierarki heading

**[HTML semantik](../../05-lampiran/glosarium.md#semantic-html)** berarti memilih tag HTML sesuai **makna dan perannya**, bukan semata tampilannya. Browser modern otomatis memetakan tag landmark HTML5 menjadi pohon aksesibilitas (Accessibility Tree) berdampingan dengan DOM visual. Pembaca layar seperti NVDA (Windows), JAWS, VoiceOver (macOS/iOS), maupun TalkBack (Android) membaca Accessibility Tree tersebut — bukan pixel CSS — untuk membangun daftar pintasan langsung ke setiap area dan mengumumkan peran (`button`, `link`, `textbox`, `navigation`) beserta status (`expanded`, `invalid`, `disabled`) setiap elemen:

```mermaid
flowchart TB
    B["body"] --> S["a.skip-link (href=#main-content)"]
    B --> H["header (logo + nav aria-label)"]
    B --> M["main#main-content (tepat 1 per halaman)"]
    B --> F["footer (informasi & hak cipta)"]
    M --> SEC["section (form atau konten utama)"]
    M --> ASD["aside (konten pendukung terkait)"]
```

Mengapa investasi menata landmark dan heading ini langsung terasa bagi pengguna teknologi bantu? Di pembaca layar, pengguna hampir tidak pernah mendengarkan halaman dibacakan kata demi kata dari paling atas ke bawah. Sebaliknya, mereka menekan pintasan **tombol huruf `H`** untuk melompat cepat antar-judul (`<h1>`–`<h6>`) atau membuka **menu Landmarks (`D`)** guna mencari konten utama secara instan.

Aturan penting struktur halaman dan heading:

1. **Tepat satu `<main>` yang terlihat per halaman:** membantu pengguna melompat langsung ke inti konten. Letakkan `<a class="skip-link" href="#main-content">Lewati ke konten utama</a>` sebagai anak pertama `<body>` yang muncul jelas ketika menerima `:focus`. Pastikan target `<main id="main-content" tabindex="-1">` dapat menerima fokus programatik saat tautan ditekan di semua browser.
2. **Beri `aria-label` saat ada lebih dari satu `<nav>` atau `<section>` penting:** misalnya `aria-label="Navigasi utama"` dan `aria-label="Navigasi footer"` agar pembaca layar dapat membedakannya. Khusus `<section>`, tag ini hanya dipromosikan menjadi region landmark apabila diberi nama aksesibel lewat `aria-labelledby` (menunjuk `id` heading di dalamnya) atau `aria-label`; tanpa itu, `<section>` diperlakukan hampir sama netralnya dengan `<div>`.
3. **Hierarki heading berurutan (`<h1>` → `<h2>` → `<h3>`):** mulai dengan satu `<h1>` utama di dalam `<main>`, lalu turun berjenjang. Jangan memilih `<h4>` hanya karena ukuran hurufnya lebih kecil — ukuran visual selalu diatur di CSS, bukan di level heading. Melompati `<h2>` langsung ke `<h4>` membuat pengguna pembaca layar mengira ada bagian `<h2>` yang terlewat atau rusak di antara keduanya.

### Elemen interaktif native: `<button>` vs `<a href>` vs `<div>`

Aturan praktis paling tegas dalam aksesibilitas UI adalah **aturan pertama ARIA**: bila elemen HTML native sudah menyediakan semantik dan perilaku yang Anda butuhkan, jangan bangun ulang memakai `<div>` + ARIA. Elemen native sudah menyertakan dukungan keyboard lintas browser, fokus otomatis, status `disabled`, dan pemetaan Accessibility Tree tanpa satu baris JavaScript ekstra pun.

| Kebutuhan interaksi | Tag yang benar | Mengapa tidak memakai tag lain? |
|---|---|---|
| **Navigasi ke URL atau anchor lain** | `<a href="...">` | Mendukung buka di tab baru (`Ctrl+Klik`), salin URL, preview alamat di sudut browser, dan diumumkan screen reader sebagai link. |
| **Memicu aksi** (submit, buka modal, hapus baris) | `<button type="button\|submit\|reset">` | Otomatis dapat dijangkau `Tab`, aktif lewat `Enter` **maupun** `Space`, serta memiliki atribut `disabled` bawaan. Di dalam `<form>`, `<button>` tanpa `type` default menjadi `submit` — biasakan selalu menulis `type` eksplisit! |
| **Mengelompokkan tata letak visual** | `<div>`, `<span>` | Tidak punya peran interaktif dan tidak dapat difokus. Memaksa `<div onclick>` melanggar keyboard accessibility. |

Dalam navigasi keyboard sehari-hari, setiap tombol keyboard membawa harapan interaksi baku di hampir semua browser dan sistem operasi:

- **`Tab` dan `Shift+Tab`:** berpindah maju dan mundur antar-elemen interaktif (tautan ber-`href`, tombol aktif, kolom input, kontrol bertabindex `0`). Elemen dengan atribut `disabled` otomatis dilewati dari urutan tab, berbeda dengan `aria-disabled="true"` yang tetap membiarkan elemen menerima fokus (berguna jika tombol nonaktif perlu menampilkan tooltip alasan kenapa tidak aktif).
- **`Enter` vs `Space`:** tautan `<a href>` hanya terpicu oleh `Enter` (tombol `Space` menggulir halaman ke bawah), sedangkan `<button>` terpicu baik oleh `Enter` maupun `Space` — salah satu alasan utama mengapa menyamar menjadi tombol memakai `<a>` tetap gagal saat diuji pengguna keyboard.
- **`Escape` & manajemen fokus dialog:** saat modal atau dropdown terbuka, tombol `Escape` harus menutupnya, elemen latar belakang tidak boleh ikut menerima fokus (pakai elemen native `<dialog>` dengan `.showModal()` atau mekanisme inert/focus trap), dan begitu dialog ditutup, **kembalikan fokus secara programatik** (`triggerElement.focus()`) ke tombol pembuka agar pengguna tidak terlempar kembali ke awal `<body>`.

Terkait urutan fokus keyboard, nilai [`tabindex`](../../05-lampiran/glosarium.md#tabindex) punya tiga kategori:
- `tabindex="0"`: memasukkan elemen custom ke urutan `Tab` alami dokumen (hanya dipakai bila elemen memang widget interaktif dengan peran ARIA & handler keyboard lengkap).
- `tabindex="-1"`: elemen tidak ikut urutan `Tab` biasa, tetapi **bisa dipindahkan fokusnya lewat JavaScript** (`el.focus()`, sangat berguna untuk `<main id="main-content" tabindex="-1">` sebagai target skip link atau memfokuskan heading ringkasan error).
- `tabindex="1"` atau angka positif lainnya: **anti-pattern** karena membajak urutan alami DOM dan membuat pengguna keyboard meloncat tidak menentu antar-bagian layar.

### Form semantik, validasi & live region

Formulir di web tidak cukup hanya berfungsi lewat klik mouse. Data bisnis paling bernilai di aplikasi perbankan, klinik, hingga e-commerce mengalir melewati form; setiap kontrol form wajib memenuhi empat kontrak berikut:

1. **Pengelompokan `<fieldset>` & `<legend>`:** menggabungkan beberapa field terkait (seperti "Data Pelanggan" dan "Pilihan Layanan", serta wajib untuk grup `<input type="radio">` maupun `<input type="checkbox">`) sehingga screen reader membacakan konteks kelompok saat pengguna memasuki field pertama di dalamnya.
2. **Label permanen (`<label for="id">`) & `autocomplete`:** placeholder menghilang segera setelah pengguna mengetik satu huruf, kerap memiliki rasio kontras rendah, dan tidak dibacakan konsisten sebagai nama field saat fokus berpindah. Selain membuat teks dapat diklik untuk memfokuskan input, menyematkan token **`autocomplete`** yang tepat (`autocomplete="name"`, `autocomplete="email"`, `autocomplete="tel"`, `autocomplete="one-time-code"`) membantu browser, pengelola kata sandi, serta memenuhi kriteria WCAG 1.3.5 (Identify Input Purpose).
3. **Error terasosiasi (`aria-invalid` & `aria-describedby`):** gelembung error native browser saat validasi default aktif berbeda bentuk antar-browser, cepat hilang, dan sering tidak serasi dengan desain halaman. Praktik produksi umumnya memasang atribut `novalidate` pada `<form>` bila memakai UI validasi kustom JavaScript — dengan syarat wajib menyetel `aria-invalid="true"` pada setiap input bermasalah, menautkan hint maupun pesan kesalahannya melalui `aria-describedby="id-hint id-error"`, serta memindahkan fokus ke summary error atau field error pertama saat submit gagal.
4. **Live region (`role="status"` / `role="alert"`):** ketika status berubah secara dinamis via JavaScript tanpa reload halaman (seperti pesan "Form berhasil diproses" atau jumlah hasil pencarian tersaring), elemen wadah pesan harus **sudah ter-mount di DOM sebelum teks diisi** dan dilengkapi live region. Atribut `role="status"` (`aria-live="polite"`) menunggu pembaca layar menyelesaikan kalimat yang sedang diucapkan sebelum membacakan pembaruan, sedangkan `role="alert"` (`aria-live="assertive"`) langsung menyela untuk peringatan kesalahan mendesak.

### WCAG 2.2 AA, media `alt`, dan kontras warna

**[WCAG](../../05-lampiran/glosarium.md#wcag) (Web Content Accessibility Guidelines) 2.2 Level AA** adalah standar rujukan internasional yang dibangun di atas empat prinsip **POUR**: konten harus dapat dirasakan (**Perceivable**), dioperasikan dari keyboard dan beragam input (**Operable**), dipahami konsisten (**Understandable**), dan tangguh di berbagai browser maupun pembaca layar (**Robust**). Dua pemeriksaan terpenting yang harus hadir sejak lapisan HTML/CSS paling dasar adalah alternatif media dan kecukupan kontras warna:

- **Panduan teks alternatif gambar & SVG:**
  - **Gambar informatif (`<img>`):** wajib membawa `alt` deskriptif singkat yang menyampaikan informasi relevan pada konteks ("Grafik lonjakan antrean pukul 09.00", bukan "gambar123.jpg" atau mengulang kata "Gambar dari...").
  - **Gambar murni dekoratif:** ikon kecil di sebelah label teks yang sudah jelas (misalnya ikon kalender tepat di samping teks tombol "Pilih Tanggal") harus memakai `alt=""` (kosong, bukan atribut `alt` dihilangkan!) pada `<img>` atau `aria-hidden="true"` pada `<svg>` inline supaya pembaca layar tidak mengumumkan nama file mentah atau sekadar berbunyi "image tanpa nama".
  - **Diagram kompleks atau SVG berdiri sendiri:** apabila `<svg>` satu-satunya isi tombol ikon (tombol tutup `X` atau ikon pencarian), beri `aria-label` pada tag `<button>` pembungkusnya lalu tandai `<svg aria-hidden="true">`; untuk grafik data mandiri gunakan `<figure>` berpasangan dengan `<figcaption>` deskriptif.
- **Matematika kontras warna & Non-text Contrast:** WCAG AA mensyaratkan rasio kontras minimal **`4.5:1`** untuk teks normal (atau **`3.0:1`** untuk large text minimal `18pt` / `24px`, maupun teks tebal bold `14pt` / `18.67px`), serta minimal **`3.0:1`** pula untuk elemen non-teks penting seperti batas kolom input dan cincin indikator fokus keyboard (`WCAG 1.4.11`). Setiap kanal warna sRGB `0–255` terlebih dulu dinormalisasi dan dilinearisasi gamma (ambang batas `0.04045` menurut spesifikasi WCAG 2.2) untuk menghasilkan [relative luminance](../../05-lampiran/glosarium.md#relative-luminance) berkisar dari `0` (hitam mutlak) hingga `1` (putih mutlak), lalu dihitung rasionya mulai `1:1` hingga maksimum `21:1` (`#000000` di atas `#ffffff`):

```javascript
// File: src/a11y-checker.mjs
export function relativeLuminance(hex) {
  const full = normalizeHex(hex);
  const channels = [0, 2, 4].map((offset) => {
    const srgb = Number.parseInt(full.slice(offset, offset + 2), 16) / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * Menghitung rasio kontras antara dua warna hex (1..21).
 */
export function contrastRatio(hexA, hexB) {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}
```

## Praktik

Pada project `kode/` modul F02, kita memiliki halaman pendaftaran outlet **AntreRapi** (`public/index.html`) lengkap dengan validasi keyboard-first (`public/app.js`) dan auditor statis Node.js (`src/a11y-checker.mjs`).

### Langkah 1 · Periksa markup semantik & logika validasi fokus

Amati potongan formulir dan penanganan validasi pada `kode/public/index.html` serta `kode/public/app.js`:

```html
<!-- File: public/index.html -->
            <div class="field">
              <label for="customer-name">Nama lengkap</label>
              <input
                id="customer-name"
                name="customerName"
                type="text"
                autocomplete="name"
                required
                aria-describedby="customer-name-hint customer-name-error"
              />
              <small id="customer-name-hint">Sesuai nama panggilan pada konfirmasi WhatsApp.</small>
              <p id="customer-name-error" class="error-text" hidden></p>
            </div>
```

Saat pengguna menekan submit dalam kondisi nama atau email tidak valid, script memindahkan fokus ke field bermasalah pertama agar pengguna keyboard tidak perlu mencari ulang ke atas:

```javascript
// File: public/app.js
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const nameInput = document.getElementById('customer-name');
  const emailInput = document.getElementById('customer-email');

  let firstInvalid = null;

  if (!nameInput.value.trim()) {
    setFieldError('customer-name', 'customer-name-error', 'Nama lengkap wajib diisi.');
    firstInvalid = firstInvalid ?? nameInput;
  } else {
    setFieldError('customer-name', 'customer-name-error', '');
  }

  if (!emailInput.value.includes('@')) {
    setFieldError('customer-email', 'customer-email-error', 'Masukkan alamat email yang valid.');
    firstInvalid = firstInvalid ?? emailInput;
  } else {
    setFieldError('customer-email', 'customer-email-error', '');
  }

  if (firstInvalid) {
    statusBox.textContent = 'Form memiliki isian yang perlu diperbaiki.';
    firstInvalid.focus();
    return;
  }

  statusBox.textContent = `Reservasi untuk ${nameInput.value.trim()} siap diproses.`;
});
```

### Langkah 2 · Jalankan halaman di browser & uji navigasi keyboard saja

```powershell
Set-Location .\00-fondasi\F02-html-semantik-dan-aksesibilitas-dasar\kode
npm start
```

Buka `http://127.0.0.1:3103` dan uji **tanpa menyentuh mouse**:

1. Tekan `Tab` pertama kali → tombol biru **Lewati ke konten utama** muncul di pojok kiri atas; tekan `Enter` untuk melompat melewati header langsung ke `<main>`.
2. Tekan `Tab` hingga tombol **Kirim Reservasi**, lalu tekan `Enter` dalam keadaan kosong → fokus berpindah ke input Nama lengkap, border berubah merah, dan teks error muncul tepat di bawahnya.

Hentikan server dengan `Ctrl+C`.

### Langkah 3 · Jalankan automated test dan verifikasi penuh

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F02).
```

## Konvensi & best practice production

- **Selalu sertakan skip link, `scroll-margin-top`, dan `:focus-visible` yang kontras:** jangan pernah menulis `outline: none` tanpa menggantinya dengan indikator fokus lain yang jelas; `:focus-visible` menampilkan cincin fokus bagi pengguna keyboard tanpa memunculkan garis kotak mengganggu saat pengguna mouse sekadar mengklik tombol. Berikan pula `scroll-margin-top` pada elemen ber-anchor agar tombol atau heading yang difokuskan tidak tertindih header sticky.
- **Penuhi Target Size Minimum 24×24 CSS piksel (`WCAG 2.2 SC 2.5.8`):** pastikan tombol ikon kecil, tautan pagination, dan kotak centang memiliki area klik serta jarak memadai agar mudah diketuk pengguna layar sentuh maupun motorik terbatas (lebih ideal lagi `44×44` px untuk kontrol utama mobile).
- **Tulis aturan ESLint / template lint sejak fondasi:** aturan seperti `jsx-a11y` (React/Next.js) dan `@angular-eslint/template/accessibility-*` (Angular) mencegah `div` yang dapat diklik atau `<img>` tanpa `alt` masuk ke branch utama.
- **Validasi fokus dan pengumuman error pada setiap alur form:** pindahkan fokus ke error summary atau field error pertama ketika form gagal submit.
- **Sertakan atribut `type` pada setiap `<button>`:** `type="submit"` untuk tombol kirim utama, `type="button"` untuk tombol pemicu modal/batal.

> [!IMPORTANT]
> **Di production:** pengujian aksesibilitas otomatis (seperti auditor statis atau `axe-core`) rata-rata hanya mampu mendeteksi sekitar 30–50% masalah aksesibilitas (kontras warna, `alt` kosong, ID ganda, `label` putus). Masalah kritis seperti urutan `Tab` yang tidak logis, fokus hilang saat modal ditutup, pengumuman live region yang bertabrakan, atau teks `alt` yang tidak bermakna tetap memerlukan verifikasi manusia. Sebelum merilis fitur kritis seperti form checkout atau portal transaksi, tim profesional melakukan uji keyboard-only (`Tab`/`Shift+Tab`/`Enter`/`Escape`) minimal 5 menit serta uji cepat memakai screen reader (NVDA di Windows atau VoiceOver di macOS).

## Kesalahan umum (anti-pattern)

### 1. Memakai `<div>` + `onclick` dan menghilangkan `:focus` outline

```html
<!-- File: public/index.html (salah) -->
<!-- Pseudo-code, tidak untuk dijalankan -->
<div class="btn-submit" onclick="kirimForm()">Kirim Reservasi</div>
```

Akibatnya: elemen `<div>` tidak muncul saat pengguna menekan `Tab`, tidak aktif ketika pengguna menekan `Enter` atau `Space`, dan screen reader tidak mengenalnya sebagai tombol aksi.

```html
<!-- File: public/index.html (benar) -->
          <div class="actions">
            <button type="submit" class="btn-primary">Kirim Reservasi</button>
            <button type="reset" class="btn-secondary">Reset Isian</button>
          </div>
```

> [!WARNING]
> **Jebakan:** menyisipkan `<button>` di dalam `<form>` tanpa menulis `type="button"` menjadikan tombol "Batal" atau tombol "Tutup Dialog" secara default bertindak sebagai `type="submit"`. Akibatnya mengklik tombol batal justru mengirimkan form!

### 2. Mengganti `<label>` dengan `placeholder` & menurunkan kontras demi estetika

```html
<!-- File: public/index.html (salah) -->
<!-- Pseudo-code, tidak untuk dijalankan -->
<input type="email" placeholder="Masukkan email Anda" style="color: #94a3b8; background: #ffffff;" />
```

Akibatnya: begitu pengguna mengetik satu huruf, placeholder menghilang sehingga pengguna dengan gangguan memori atau yang baru kembali dari tab lain lupa isi apa yang diminta field tersebut, sementara warna teks `#94a3b8` di atas `#ffffff` hanya menghasilkan rasio `2.56:1` (jauh di bawah syarat minimum WCAG AA `4.5:1`).

```html
<!-- File: public/index.html (benar) -->
            <div class="field">
              <label for="customer-email">Email konfirmasi</label>
              <input
                id="customer-email"
                name="customerEmail"
                type="email"
                autocomplete="email"
                required
                aria-describedby="customer-email-error"
              />
              <p id="customer-email-error" class="error-text" hidden></p>
            </div>
```

## Di dunia nyata

- **Portal perbankan & pemerintahan (FinCore):** kepatuhan WCAG 2.2 AA kerap menjadi syarat formal pengadaan sistem keuangan dan layanan publik agar teller, petugas verifikasi, serta nasabah berbagai usia dapat bekerja akurat dengan navigasi keyboard cepat tanpa mouse.
- **E-commerce publik (NusaMarket):** struktur HTML semantik (`<header>`, `<main>`, heading bertingkat, `alt` gambar produk, serta teks tombol yang bermakna) sekaligus meningkatkan akurasi pembacaan crawler mesin pencari untuk SEO organik.
- **Komponen headless di React/Angular (Radix UI & Angular CDK):** library komponen modern dibangun tepat di atas prinsip modul ini — mengelola [focus trap](../../05-lampiran/glosarium.md#focus-trap), ARIA state (`aria-expanded`, `aria-controls`), dan navigasi panah keyboard secara otomatis.

## Latihan

1. **[Dasar] Refaktor Div Soup ke Landmark Semantik (`solusi/latihan-1`)**: tulis ulang halaman katalog produk dari kumpulan `<div>` menjadi struktur lengkap (`skip link`, `<header>`, `<nav aria-label>`, satu `<main>`, `<section>`, `<footer>`) dengan urutan heading `h1` → `h2` → `h3`.
   - *Kriteria selesai:* test unit di `solusi/latihan-1` memverifikasi tepat 1 `<main>`, skip link aktif, `aria-label` di `<nav>`, serta urutan heading berjenjang `[1, 2, 3]`.
2. **[Menengah] Formulir Aksesibel & Live Region (`solusi/latihan-2`)**: susun HTML form transfer yang mengelompokkan input dengan `<fieldset>`/`<legend>`, `<label for>`, `autocomplete="name"`, `aria-invalid`, `aria-describedby`, dan `role="status"` live region.
   - *Kriteria selesai:* seluruh assertion kontrak atribut dan tombol `type="submit"` di `solusi/latihan-2` lulus.
3. **[Menengah] Kalkulator Kontras WCAG 2.2 AA (`solusi/latihan-3`)**: implementasikan `relativeLuminance`, `contrastRatio`, dan `meetsWcagAA(fg, bg, { largeText })` yang mendukung `#RGB` pendek maupun `#RRGGBB` penuh.
   - *Kriteria selesai:* test di `solusi/latihan-3` memverifikasi `#000` vs `#ffffff` = `21`, `#767676` vs `#ffffff` lulus teks normal (`>= 4.5`), dan `#ea580c` vs `#ffffff` hanya lulus untuk `largeText: true` (`>= 3.0`).
4. **[Tantangan] Auditor Kontrol Interaktif & Media (`solusi/latihan-4`)**: buat fungsi `auditInteractiveAndMedia(html)` yang melaporkan empat pola bug sekaligus: `<div onclick>`, `<button>` di dalam `<form>` tanpa atribut `type`, `<img>` tanpa `alt`, serta `<svg>` tanpa `aria-hidden="true"` maupun nama aksesibel (`aria-label`/`<title>`).
   - *Kriteria selesai:* menangkap keempat error pada HTML bermasalah dan meloloskan HTML valid dengan `0` temuan pada test `solusi/latihan-4`.

## Ringkasan

- Gunakan landmark HTML5 (`<header>`, `<nav>`, `<main>`, `<section>`, `<aside>`, `<footer>`), skip link di baris awal `<body>`, serta heading bertingkat tanpa melompati level.
- Gunakan `<a href>` untuk navigasi, `<button type="...">` untuk aksi (selalu nyatakan `type` di dalam `<form>`), dan hindari `<div onclick>` maupun `tabindex` positif.
- Setiap field form wajib memiliki `<label for>` terhubung, `autocomplete` bila relevan, `aria-describedby` + `aria-invalid` saat error, dan live region `role="status"` / `role="alert"`.
- Target minimal kontras WCAG 2.2 AA adalah `4.5:1` untuk teks normal dan `3.0:1` untuk teks besar; lengkapi gambar bermakna dengan `alt` deskriptif dan tandai ikon dekoratif dengan `alt=""` atau `aria-hidden="true"`.

## Referensi resmi

- [MDN · HTML Accessibility & Landmarks](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Accessibility/HTML)
- [MDN · WAI-ARIA Live Regions](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions)
- [W3C · Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [WAI-ARIA Authoring Practices Guide (APG)](https://www.w3.org/WAI/ARIA/apg/)

---

← [F01 · Cara kerja browser, HTTP & web platform](../F01-cara-kerja-browser-http-dan-web-platform/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F03 · CSS modern: Box Model, Flexbox & Grid](../F03-css-modern-box-model-flexbox-dan-grid/README.md) →
