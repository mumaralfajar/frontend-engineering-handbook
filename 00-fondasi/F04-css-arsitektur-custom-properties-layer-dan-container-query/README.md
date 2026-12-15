# F04 · CSS arsitektur: Custom Properties, `@layer` & Container Query

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [F03 · CSS modern: Box Model, Flexbox & Grid](../F03-css-modern-box-model-flexbox-dan-grid/README.md)

Saat aplikasi React, Next.js, maupun Angular berkembang melewati puluhan halaman dan memadukan style buatan internal dengan komponen pihak ketiga, kerusakan gaya hampir tidak pernah berasal dari kurangnya fitur visual melainkan dari konflik **cascade**, **inheritance**, dan **specificity**. Di tim besar, satu tombol sederhana bisa ditumpuki belasan override `!important` hingga tidak ada lagi yang berani menghapus CSS lama. Modul ini membahas fondasi arsitektur CSS modern agar stylesheet Anda tetap terprediksi di skala produksi: menghitung bobot [specificity](../../05-lampiran/glosarium.md#specificity), menata prioritas dengan [Cascade Layers (`@layer`)](../../05-lampiran/glosarium.md#cascade-layers), membangun sistem tema dua tingkat lewat [CSS Custom Properties](../../05-lampiran/glosarium.md#css-custom-properties), merancang komponen modular menggunakan [Container Query (`@container`)](../../05-lampiran/glosarium.md#container-query) dan selector `:has()`, serta menjaga animasi tetap mulus 60fps di GPU tanpa mengorbankan pengguna [prefers-reduced-motion](../../05-lampiran/glosarium.md#prefers-reduced-motion).

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menghitung bobot [specificity](../../05-lampiran/glosarium.md#specificity) selector klasik maupun fungsional (`:where()`, `:is()`, `:not()`, `:has()`), serta memprediksi pemenang cascade termasuk aturan inversi `!important` di dalam [Cascade Layers](../../05-lampiran/glosarium.md#cascade-layers).
2. Mengganti perang selector panjang dan `!important` dengan arsitektur `@layer reset, tokens, base, components, utilities;` yang ringkas dan bebas konflik dengan UI eksternal.
3. Merancang arsitektur tema Light/Dark berbasis [design token](../../05-lampiran/glosarium.md#design-tokens) dua tingkat menggunakan [CSS Custom Properties](../../05-lampiran/glosarium.md#css-custom-properties) yang tetap mempertahankan kontras [WCAG 2.2 AA](../../05-lampiran/glosarium.md#wcag) di kedua mode.
4. Membangun komponen adaptif mandiri via [Container Query](../../05-lampiran/glosarium.md#container-query) dan `:has()`, serta membatasi animasi pada properti [compositor](../../05-lampiran/glosarium.md#composite) (`transform`, `opacity`) disertai jaring pengaman `@media (prefers-reduced-motion: reduce)`.

## Konsep

### Masalah yang diselesaikan

Tanpa arsitektur CSS yang disepakati sejak awal, kode styling aplikasi skala menengah kerap tergelincir ke empat gejala berikut:

- **Perlombaan senjata `!important` dan selector terlalu spesifik:** Untuk menimpa warna tombol dari library UI luar yang memakai selector `#modal .footer .btn.btn-primary`, developer pertama menulis `.my-btn { background: red !important; }`, lalu developer berikutnya menambahkan `#app .panel .my-btn.active { background: teal !important; }`. Lama-kelamaan stylesheet tidak lagi bisa diprediksi hanya dengan membaca urutan kode.
- **Konstanta warna dan jarak tersebar acak:** Ratusan file CSS mengulang `#0f766e` atau `#0f172a` secara langsung. Begitu perusahaan meluncurkan mode gelap (dark theme) atau rebranding warna korporat, seluruh tim harus memburu ratusan baris kode sambil berisiko meninggalkan teks yang tidak terbaca.
- **Komponen UI pecah saat dipindah ke wadah berbeda:** Kartu profil yang dirancang rapi memakai media query layar penuh (`@media (min-width: 768px)`) langsung berubah melebar horisontal padahal sedang ditempelkan di sidebar sempit selebar `260px` pada layar desktop lebar.
- **Animasi mematahkan frame rate di perangkat menengah ke bawah:** Developer menganimasikan `top`, `left`, `width`, atau `box-shadow` selama hover dan membuka drawer sehingga main thread dipaksa menghitung ulang layout berulang-ulang di setiap frame 16,6 milidetik, membuat animasi patah-patah sekaligus memicu pusing bagi pengguna sensitif gerak apabila `@media (prefers-reduced-motion: reduce)` terlewat.

Keempat masalah tersebut kini memiliki solusi native CSS standar yang berjalan langsung di browser tanpa memerlukan plugin preprocessor tambahan.

### Specificity, inheritance, dan Cascade Layers (`@layer`)

Ketika dua deklarasi CSS menarget elemen dan properti yang sama (misalnya `background`), mesin cascade browser memutuskan pemenang mengikuti hierarki ketat dari prioritas tertinggi ke terendah: **Origins & `!important`** -> **Cascade Layers (`@layer`)** -> **Specificity** -> **Urutan sumber (Source Order)**.

Bobot **[specificity](../../05-lampiran/glosarium.md#specificity)** ditulis sebagai tupel tiga angka `(A, B, C)`:
- **`A` (ID selector):** `#header`, `#main-form`.
- **`B` (Class, atribut, & pseudo-class):** `.btn-primary`, `[data-open="true"]`, `:hover`, `:invalid`.
- **`C` (Tipe elemen & pseudo-element):** `button`, `article`, `::before`, `::after`.

Universal selector (`*`) serta kombinator (`>`, `+`, `~`, spasi) bernilai nol `(0, 0, 0)`. Di CSS Selectors Level 4, pseudo-class fungsional memiliki aturan khusus yang sangat penting untuk desain library komponen:
- **`:where(...)` selalu bernilai `(0, 0, 0)`:** Bahkan `:where(#modal .header button)` tetap punya bobot nol sehingga pengguna komponen dapat menimpanya dengan class tunggal `.btn` `(0, 1, 0)`.
- **`:is(...)`, `:not(...)`, dan `:has(...)` mewarisi specificity tertinggi dari argumen di dalamnya:** Contohnya `.card:is(article, #featured)` bernilai `(1, 1, 0)` karena `#featured` berbobot `(1, 0, 0)`.

Namun terobosan arsitektural terbesar ada pada **[Cascade Layers (`@layer`)](../../05-lampiran/glosarium.md#cascade-layers)**. Dengan mendeklarasikan urutan layer satu kali di baris paling atas stylesheet utama — `@layer reset, tokens, base, components, utilities;` — aturan pada layer yang muncul belakangan **selalu mengalahkan** aturan di layer sebelumnya **berapa pun tingginya specificity selector di layer awal**. Akibatnya, `.u-danger` `(0, 1, 0)` di layer `utilities` menang bersih atas `#app .panel .btn.btn-primary` `(1, 3, 0)` di layer `components` tanpa satu pun `!important`.

```mermaid
flowchart TB
    L4["Prioritas Tertinggi: !important di dalam @layer awal (inversi protektif!)"] --> L3["Prioritas 2: !important di luar @layer (unlayered)"]
    L3 --> L2["Prioritas 3: Aturan normal di luar @layer (unlayered author CSS)"]
    L2 --> L1["Prioritas Terendah: Aturan normal di dalam @layer (urutan utilities mengalahkan components)"]
```

Hal yang jarang diketahui programmer pemula adalah aturan dua arah antara style unlayered dan `!important` dalam spesifikasi CSS Cascade Level 5:
1. Untuk deklarasi **normal** (tanpa `!important`), CSS unlayered selalu mengalahkan CSS di dalam `@layer`, sehingga saat Anda memigrasikan proyek lama secara bertahap dan membungkus style vendor pihak ketiga ke `@layer vendor { ... }`, style kustom milik tim yang masih unlayered otomatis menang.
2. Untuk deklarasi **`!important`**, prioritas layer justru **dibalik**. Aturan `!important` di layer paling awal (`reset` atau `base`) lebih kuat dibanding `!important` di layer akhir (`utilities`) maupun unlayered `!important`, guna menjamin aturan pertahanan inti seperti reset aksesibilitas atau `[hidden] { display: none !important; }` tidak mudah rusak tertimpa layer komponen di bawahnya.

Fungsi `resolveCascadeWinner` pada `kode/src/cascade-engine.mjs` merepresentasikan mekanisme peringkat Cascade Level 5 tersebut ke dalam kode yang dapat langsung Anda verifikasi:

```javascript
// File: src/cascade-engine.mjs
export function resolveCascadeWinner(declarations, layerOrder = []) {
  if (!Array.isArray(declarations) || declarations.length === 0) {
    throw new Error('Minimal satu deklarasi CSS diperlukan untuk menentukan pemenang cascade.');
  }

  const totalLayers = layerOrder.length;
  const layerIdx = (layerName) => {
    if (!layerName) return null;
    const idx = layerOrder.indexOf(layerName);
    return idx === -1 ? totalLayers : idx;
  };

  const ranked = declarations.map((decl, index) => {
    const spec = calculateSpecificity(decl.selector);
    const order = decl.order ?? index;
    const isImportant = Boolean(decl.important);
    const lIdx = layerIdx(decl.layer ?? null);

    // CSS Cascade Level 5 priority bucket (higher wins):
    // 1: normal layered (sub-rank = layer index ascending -> later layer wins)
    // 2: normal unlayered
    // 3: important unlayered
    // 4: important layered (sub-rank = inverted layer index -> earlier layer wins!)
    let bucket;
    let layerRank = 0;
    if (!isImportant) {
      if (lIdx !== null) {
        bucket = 1;
        layerRank = lIdx;
      } else {
        bucket = 2;
      }
    } else if (lIdx !== null) {
      bucket = 4;
      layerRank = -lIdx;
    } else {
      bucket = 3;
    }

    return {
      ...decl,
      specificity: spec,
      order,
      bucket,
      layerRank,
    };
  });

  ranked.sort((a, b) => {
    if (a.bucket !== b.bucket) return b.bucket - a.bucket;
    if (a.layerRank !== b.layerRank) return b.layerRank - a.layerRank;
    const specCmp = compareSpecificity(a.specificity, b.specificity);
    if (specCmp !== 0) return -specCmp;
    return b.order - a.order;
  });

  return {
    winner: ranked[0],
    ranked,
  };
}
```

Sementara itu untuk **inheritance**, ingatlah bahwa properti tipografi (`color`, `font-family`, `font-size`, `line-height`) otomatis diwariskan dari leluhur ke turunan, sedangkan properti kotak dan layout (`padding`, `border`, `margin`, `background`, `display`) tidak diwariskan kecuali Anda menuliskan nilai `inherit` secara eksplisit. Memanfaatkan sifat pewarisan alami pada `body` membuat file komponen jauh lebih hemat deklarasi berulang.

### CSS Custom Properties untuk design token & tema Light/Dark

Berbeda dengan variabel Sass atau LESS yang mati menjadi nilai statis saat proses build, **[CSS Custom Properties](../../05-lampiran/glosarium.md#css-custom-properties)** (`--nama-token`) hidup di dalam DOM, mengikuti aturan inheritance CSS, dan dapat dibaca atau diganti secara instan saat runtime oleh `@media`, `[data-theme="dark"]`, maupun JavaScript tanpa kompilasi ulang stylesheet.

Dalam arsitektur [design token](../../05-lampiran/glosarium.md#design-tokens) profesional, kita memisahkan token menjadi **dua tingkat** yang jelas perannya:

1. **Tingkat 1 — Token Primitif:** Palet bahan mentah yang mendeskripsikan *nilai apa adanya* tanpa konteks penggunaan (`--primitive-slate-900: #0f172a`, `--primitive-teal-700: #0f766e`). File komponen **dilarang** memakai token tingkat ini secara langsung agar tema tidak terkunci ke satu skema warna.
2. **Tingkat 2 — Token Semantik:** Variabel yang menjelaskan *peran dan niat UI* (`--bg-page`, `--bg-surface`, `--text-main`, `--accent-bg`, `--accent-text`). Di mode terang (`[data-theme="light"]`), `--bg-surface` menunjuk `#ffffff` dan `--accent-bg` menunjuk `--primitive-teal-700` dengan `--accent-text: #ffffff` (kontras `5.47:1`). Saat pengguna mengetuk switch ke mode gelap (`[data-theme="dark"]`), `--bg-surface` berubah ke `--primitive-slate-800` dan `--accent-bg` digeser ke warna lebih cerah `--primitive-teal-400` dengan teks gelap `#0f172a` supaya rasio kontras [WCAG 2.2 AA](../../05-lampiran/glosarium.md#wcag) di atas `4.5:1` tetap terjaga tanpa menyilaukan mata.

Saat membangun komponen portabel yang dapat dimuat terpisah (seperti widget micro-frontend tanpa stylesheet global), Anda dapat menyematkan nilai fallback pada `var()`, misalnya `color: var(--text-main, #0f172a);`, sehingga teks tetap terbaca meskipun token induk belum tersedia.

### Container Query (`@container`) dan selector `:has()`

Selama lebih dari satu dekade, desain responsif bertumpu pada `@media (min-width: ...)` yang hanya memeriksa ukuran **keseluruhan viewport browser**. Masalahnya, komponen kartu atau widget modern di React/Angular bersifat modular dan bisa ditempelkan di kolom utama yang luas maupun di sidebar sempit dalam satu layar yang sama.

**[Container Query (`@container`)](../../05-lampiran/glosarium.md#container-query)** membalik paradigma tersebut: komponen kini menanyakan lebar pembungkus terdekatnya sendiri! Caranya terdiri dari dua langkah sederhana:
1. Pada elemen pembungkus luar (wadah slot), aktifkan pelacakan dimensi mendatar dengan `container-type: inline-size;` dan beri nama spesifik misalnya `container-name: profile-slot;` agar komponen tidak salah membaca kontainer induk lain.
2. Di dalam komponen anak, tuliskan `@container profile-slot (min-width: 34rem) { ... }`. Kapan pun lebar wadah `.card-slot` melewati `34rem`, `.profile-card` beralih mulus dari susunan vertikal bertumpuk menjadi baris horizontal tiga kolom — bahkan ketika lebar monitor pengguna tetap 1440px dan komponen sekadar dipindahkan antara main column dan sidebar.

Catatan teknis penting: jangan memberikan `container-type: inline-size` pada elemen yang tingginya tidak boleh membengkak atau yang ukurannya sendiri harus mengikuti ukuran anak tanpa basis lebar tetap, sebab kontainer `inline-size` menonaktifkan penentuan lebar container berdasarkan isi anaknya (containment). Karena itulah pemisahan elemen `.card-slot` (induk slot) dari `.profile-card` (kartu anak yang ditata ulang) adalah pola paling aman di produksi.

Melengkapi `@container`, selector **`:has()`** menghadirkan kemampuan parent selector yang bertahun-tahun tidak dimiliki CSS. Anda dapat menata elemen induk berdasarkan keberadaan atau kondisi elemen turunannya — tanpa menulis event listener JavaScript maupun mengganti class `.is-checked` / `.has-error` secara manual:
- `.consent-box:has(input:checked)` langsung menyorot border kotak persetujuan ketika pengguna mencentang input di dalamnya.
- `.field-group:has(input:invalid)` atau `.field-group:has([aria-invalid="true"])` otomatis mewarnai label dan tepi kotak input bermasalah.
- `.toolbar:has(.badge-unread)` memberi jarak tambahan hanya bila lencana notifikasi memang sedang di-render.

### Animasi 60fps berbasis GPU compositor & `prefers-reduced-motion`

Setiap kali browser me-render perubahan frame CSS, ia melewati jalur pipa render: **Style -> Layout -> Paint -> Composite**.
- Mengubah `width`, `height`, `top`, `left`, `margin`, atau `padding` saat animasi memaksa browser kembali ke tahap **Layout** ([layout reflow](../../05-lampiran/glosarium.md#layout-reflow)) dan **Paint**, menghitung ulang geometri elemen sekitarnya di main thread JavaScript/CPU setiap 16,6 ms.
- Mengubah `background-color` atau `box-shadow` melewati Layout, namun tetap memicu tahap **Paint** ulang tekstur piksel di CPU (khusus `box-shadow` blur besar berulang pada banyak kartu bisa terasa berat di ponsel kelas menengah).
- Sebaliknya, menganimasikan **`transform`** (translasi `translate3d`/`translateY`, `scale`, `rotate`) dan **`opacity`** dapat dipromosikan langsung ke **[GPU compositor layer](../../05-lampiran/glosarium.md#composite)** sehingga kartu bergeser mulus 60fps hingga 120fps sekalipun main thread CPU sedang sibuk mem-parse data JSON. Hindari pula menulis `transition: all 200ms;` yang mengikutsertakan seluruh properti tak terduga; tulis eksplisit `transition: transform 160ms ease, opacity 160ms ease;`.

Yang tidak kalah krusial adalah aspek aksesibilitas gerak: sebagian pengguna mengaktifkan pengaturan sistem operasi **Reduce Motion** karena gangguan vestibular (pusing atau mual melihat efek geser dan paralaks). Wajib sertakan blok `@media (prefers-reduced-motion: reduce)` yang mematikan atau mengganti animasi pergeseran dengan transisi instan agar produk Anda nyaman bagi seluruh pengguna.

## Praktik

Pada direktori `kode/` modul F04, tersedia engine resolusi cascade & auditor animasi (`src/cascade-engine.mjs`), halaman demo langsung (`public/index.html`, `public/architecture.css`, `public/theme.js`), serta server HTTP (`src/server.mjs`) dengan API kalkulasi specificity.

### Langkah 1 · Amati arsitektur `@layer`, token dual-theme, `@container`, dan `:has()` pada `public/architecture.css`

Perhatikan bagaimana baris awal `kode/public/architecture.css` menata urutan layer serta memisahkan token primitif dan token semantik untuk tema Light dan Dark:

```css
/* File: public/architecture.css */
@layer reset, tokens, base, components, utilities;

@layer reset {
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  body {
    margin: 0;
  }
}

@layer tokens {
  :root {
    --primitive-slate-50: #f8fafc;
    --primitive-slate-100: #f1f5f9;
    --primitive-slate-800: #1e293b;
    --primitive-slate-900: #0f172a;
    --primitive-teal-700: #0f766e;
    --primitive-teal-400: #2dd4bf;
    --primitive-red-700: #b91c1c;
    --space-sm: 0.75rem;
    --space-md: 1.25rem;
  }

  :root,
  [data-theme="light"] {
    --bg-page: var(--primitive-slate-50);
    --bg-surface: #ffffff;
    --border-subtle: #cbd5e1;
    --text-main: var(--primitive-slate-900);
    --accent-bg: var(--primitive-teal-700);
    --accent-text: #ffffff;
  }

  [data-theme="dark"] {
    --bg-page: var(--primitive-slate-900);
    --bg-surface: var(--primitive-slate-800);
    --border-subtle: #475569;
    --text-main: var(--primitive-slate-100);
    --accent-bg: var(--primitive-teal-400);
    --accent-text: #0f172a;
  }
}
```

Kemudian amati bagian `@container`, `:has()`, dan proteksi `@media (prefers-reduced-motion: reduce)` di dalam layer `components`:

```css
/* File: public/architecture.css */
@layer components {
  .card-slot {
    container-type: inline-size;
    container-name: profile-slot;
    width: 100%;
  }

  .profile-card {
    display: grid;
    gap: var(--space-sm);
    padding: var(--space-md);
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: 0.5rem;
  }

  .profile-card__badge {
    width: 3rem;
    height: 3rem;
    border-radius: 0.5rem;
    display: grid;
    place-items: center;
    font-weight: 700;
    background: var(--accent-bg);
    color: var(--accent-text);
  }

  @container profile-slot (min-width: 34rem) {
    .profile-card {
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
    }
  }

  .consent-box {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    padding: var(--space-sm) var(--space-md);
    background: var(--bg-surface);
    border: 2px solid var(--border-subtle);
    border-radius: 0.5rem;
  }

  .consent-box:has(input:checked) {
    border-color: var(--accent-bg);
  }

  @media (prefers-reduced-motion: reduce) {
    .btn {
      transition: none;
    }

    .btn:hover {
      transform: none;
    }
  }
}
```

### Langkah 2 · Jalankan lab interaktif di browser & uji API specificity

```powershell
Set-Location .\00-fondasi\F04-css-arsitektur-custom-properties-layer-dan-container-query\kode
npm start
```

Buka `http://127.0.0.1:3105` dan lakukan tiga pengamatan:

1. **Perang `@layer` selesai tanpa `!important`:** Tombol `.btn.btn-primary.u-danger` mengambil warna merah dari layer `utilities` mengalahkan `.btn.btn-primary` di layer `components`, meskipun specificity `.btn.btn-primary` `(0, 2, 0)` lebih tinggi daripada `.u-danger` `(0, 1, 0)`.
2. **Ubah slider lebar kontainer (260px – 760px):** Tanpa mengubah ukuran jendela browser sama sekali, `.profile-card` berubah otomatis dari susunan vertikal menjadi baris tiga kolom begitu wadah melewati `34rem` (`544px`).
3. **Ketuk tombol "Ganti ke Tema Gelap" & centang kotak consent:** Tema seluruh halaman berganti instan hanya lewat pergantian atribut `data-theme="dark"` di `<html>`, sedangkan border kotak consent berubah warna murni oleh `.consent-box:has(input:checked)`.

Anda juga dapat menguji perhitungan specificity via HTTP pada terminal kedua:

```powershell
curl.exe "http://127.0.0.1:3105/api/specificity?selector=.card:where(%23ignored):has(%3E.badge)"
```

Hentikan server dengan menekan `Ctrl+C`.

### Langkah 3 · Jalankan automated test dan verifikasi menyeluruh

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: seluruh `12` test pada `kode/` ditambah suite di `solusi/latihan-1..4` lulus sempurna hingga tercetak:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F04).
```

## Konvensi & best practice production

- **Bungkus CSS pihak ketiga yang tidak Anda kontrol ke dalam layer awal:** Saat mengimpor stylesheet library UI eksternal, gunakan sintaks `@import url("vendor.css") layer(vendor);` lalu letakkan `@layer vendor` paling awal sebelum `components` dan `utilities`. Dengan cara ini tim Anda bisa menimpa gaya komponen eksternal dengan satu class sederhana.
- **Standarisasi urutan layer global proyek:** Deklarasikan selalu `@layer reset, tokens, base, components, utilities;` pada entry CSS utama sebelum CSS lain dimuat sehingga urutan prioritas tetap deterministik walaupun file komponen di-lazy-load belakangan.
- **Pisahkan token primitif dari token semantik serta audit kontras tiap tema:** Jangan membalik warna hanya dengan fungsi filter `invert(1)`! Petakan token semantik Light dan Dark secara sadar dan uji rasio kontras WCAG AA otomatis melalui CI untuk kedua mode.
- **Selalu lindungi animasi CSS dengan `prefers-reduced-motion` dan batasi ke properti compositor:** Gunakan `transform` dan `opacity`, hindari `transition: all`, serta sediakan reset durasi/gerakan di dalam `@media (prefers-reduced-motion: reduce)`.
- **Jaga penggunaan `will-change` sangat hemat:** Hanya tambahkan `will-change: transform;` pada satu-dua elemen yang benar-benar sedang dianimasikan berat (dan lepaskan kembali setelah selesai); memasang `will-change: transform` di ratusan kartu daftar justru memboroskan VRAM GPU secara sia-sia dan dapat menurunkan frame rate ponsel.

> [!IMPORTANT]
> **Di production:** meletakkan animasi berbasis `top`, `left`, atau `height` pada drawer navigasi, akordeon, maupun progress bar sering menimbulkan penurunan skor frame rate UI dan menyumbang lonjakan [Cumulative Layout Shift (CLS)](../../05-lampiran/glosarium.md#cls) saat elemen menggeser konten lain di bawahnya. Dalam pipeline CI tim frontend berpengalaman, aturan stylelint melarang `transition: all` serta menganimasikan properti pemicu [layout reflow](../../05-lampiran/glosarium.md#layout-reflow), sementara setiap `@layer` CSS diuji agar nol penggunaan `!important` untuk override styling biasa.

## Kesalahan umum (anti-pattern)

### 1. Memakai `transition: all` + menganimasikan `width`/`left` tanpa `prefers-reduced-motion`

Menulis shorthand `transition: all` sering dianggap jalan pintas yang praktis, padahal menyertakan perubahan tak terduga seperti warna border, padding, hingga lebar kotak:

```css
/* File: public/architecture.css (salah) */
/* Pseudo-code, tidak untuk dijalankan */
@keyframes slide-panel {
  from { left: -240px; width: 200px; }
  to   { left: 0; width: 260px; }
}

.drawer {
  position: relative;
  animation: slide-panel 300ms ease forwards;
  transition: all 200ms ease;
}
```

Akibatnya: setiap frame memaksa browser menjalankan ulang Layout + Paint seluruh subtree `.drawer` di CPU, sementara pengguna yang menyalakan Reduce Motion di Windows/macOS/iOS tetap terpaksa melihat panel bergeser penuh melintasi layar.

```css
/* File: public/architecture.css (benar) */
@layer components {
  .btn {
    border: 1px solid var(--border-subtle);
    background: var(--bg-surface);
    color: var(--text-main);
    padding: 0.55rem 1rem;
    border-radius: 0.375rem;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
    transition: transform 160ms ease, opacity 160ms ease;
  }

  .btn:hover {
    transform: translateY(-2px);
    opacity: 0.92;
  }

  .btn.btn-primary {
    background: var(--accent-bg);
    color: var(--accent-text);
    border-color: transparent;
  }
}
```

> [!WARNING]
> **Jebakan:** memindahkan elemen ke `@layer` membuat beberapa developer mengira menambahkan `!important` di layer `utilities` akan selalu menang seperti dulu. Sebaliknya, pada aturan Cascade Level 5, `!important` mengalami **inversi prioritas**: deklarasi `!important` di layer yang dideklarasikan **lebih awal** (seperti `reset` atau `base`) justru mengalahkan `!important` di layer akhir (`utilities`)! Karena itu di CSS modern yang sudah memakai `@layer`, hentikan kebiasaan memakai `!important` sama sekali kecuali pada utilitas darurat di luar layer atau rule `prefers-reduced-motion`.

### 2. Menggunakan token mentah di komponen & meletakkan `:where()` secara keliru tanpa paham bobotnya

Mengunci komponen langsung ke warna primitif membuat mode gelap dan multi-brand mustahil dirawat:

```css
/* File: public/architecture.css (salah) */
/* Pseudo-code, tidak untuk dijalankan */
.alert-card {
  background: #ffffff;
  color: #0f172a;
}

.alert-card:is(#page-home, .highlight) {
  border-color: #0f766e;
}
```

Akibatnya: saat `data-theme="dark"` diaktifkan, `.alert-card` tetap memantulkan background putih menyilaukan, dan selector `:is(#page-home, .highlight)` diam-diam menaikkan bobot specificity seluruh aturan menjadi `(1, 1, 0)` meskipun halaman sedang tidak berada di `#page-home`! Gunakan selalu token semantik (`var(--bg-surface)`, `var(--text-main)`) serta bungkus selector default library komponen menggunakan `:where(...)` bila Anda ingin agar class pengguna di layer yang sama tetap menang dengan bobot ringan.

## Di dunia nyata

- **Design system multi-brand perusahaan induk (FinCore):** FinCore mengelola aplikasi cabang perbankan konvensional dan unit syariah dengan kode komponen Angular yang persis sama. Seluruh styling cukup mengonsumsi token semantik (`--bg-surface`, `--accent-bg`, `--accent-text`), sementara masing-masing cabang hanya mengganti definisi pemetaan token primitif ke semantik di layer `@layer tokens` tanpa mengubah satu baris templat komponen pun.
- **Dashboard dan widget marketplace yang dapat digeser (NusaMarket):** Widget ringkasan penjualan dapat ditempelkan oleh merchant pada grid penuh 4 kolom maupun pada kolom samping sempit. Dengan membungkus slot widget menggunakan `container-type: inline-size` dan `@container`, tampilan kartu ringkasan beradaptasi otomatis menjadi horizontal atau kompak tanpa prop JavaScript `isCompact` maupun `ResizeObserver`.
- **Form validasi interaktif ringan (AntreRapi):** Grup form klinik menyorot label dan ikon status error hanya dengan `.field:has(:user-invalid)` / `.field:has([aria-invalid="true"])`, membuang puluhan baris kode sinkronisasi state class error di layer UI.

## Latihan

Implementasi rujukan dan unit test tersedia di folder `solusi/latihan-1` sampai `solusi/latihan-4`. Susun percobaan Anda terlebih dahulu sebelum membandingkannya dengan referensi.

1. **[Dasar] Kalkulator CSS Specificity Selectors 4 (`solusi/latihan-1`)**: implementasikan `specificityOf()` dan `compareSpec()` yang menghitung `[ids, classesAttrPseudo, typesPseudoEl]` termasuk `:where()` bernilai nol serta `:is()`, `:not()`, dan `:has()` yang mewarisi bobot argumen tertinggi di antara daftar selectornya.
   - *Kriteria selesai:* test unit pada `solusi/latihan-1` memastikan `:where(#modal .header button)` menghasilkan `[0, 0, 0]`, `.card:is(section, #featured)` menghasilkan `[1, 1, 0]`, dan `.group:has(> input:invalid)` menghasilkan `[0, 2, 1]`.
2. **[Menengah] Refaktor Perang `!important` ke `@layer` (`solusi/latihan-2`)**: ubah stylesheet penuh `!important` menjadi deklarasi terstruktur `@layer reset, tokens, base, components, utilities;` agar `.u-danger` di layer `utilities` menang atas `#app .panel .btn.btn-primary` di layer `components`, lalu lengkapi fungsi `auditLayeredCss()`.
   - *Kriteria selesai:* seluruh pemeriksaan di `solusi/latihan-2` lulus dengan nol `!important` dan urutan 5 layer standar tervalidasi.
3. **[Menengah] Sistem Token Dual-Theme Light/Dark & Audit WCAG AA (`solusi/latihan-3`)**: definisikan token CSS Custom Property 2-tier (`--raw-*` primitif + `--surface-card`, `--ink-primary`, `--action-bg`, `--action-ink` untuk `[data-theme="light"]` dan `[data-theme="dark"]`), lalu bangun `auditThemeCssTokens()` untuk memeriksa kontras kedua tema minimal `4.5:1`.
   - *Kriteria selesai:* test `solusi/latihan-3` meloloskan pasangan warna valid pada kedua tema dan menolak kombinasi teks putih di atas teal terang pada mode gelap.
4. **[Tantangan] Komponen Adaptif `@container` + `:has()` + Auditor Keamanan Motion (`solusi/latihan-4`)**: buat `adaptive-card.css` yang menggabungkan `container-type: inline-size`, `@container`, `:has(input:invalid)`, transisi compositor-safe (`transform` & `opacity`), dan blok `@media (prefers-reduced-motion: reduce)`, lalu lengkapi `auditAdaptiveAndMotionCss()` untuk memvalidasi aturan CSS lain secara otomatis.
   - *Kriteria selesai:* `adaptive-card.css` lulus semua pemeriksaan di `solusi/latihan-4` dan stylesheet tidak aman dengan `transition: width` tanpa guard ditolak oleh auditor.

## Ringkasan

- Urutan penentu pemenang CSS Cascade Level 5 adalah **Origins & `!important`** -> **`@layer`** (normal: layer akhir menang; `!important`: layer awal menang!) -> **Specificity `(A, B, C)`** -> **Source order**.
- Gunakan `:where(...)` saat menulis aturan dasar ber-specificity nol, dan pahami bahwa `:is()`, `:not()`, serta `:has()` mewarisi bobot argumen tertinggi di dalamnya.
- Terapkan `@layer reset, tokens, base, components, utilities;` agar perang `!important` berakhir total.
- Pisahkan Custom Properties menjadi token primitif dan token semantik (`[data-theme="light"]` & `[data-theme="dark"]`) dengan kontras ter-audit WCAG AA.
- Bangun komponen adaptif sejati lewat `@container` + `container-type: inline-size` serta parent styling dengan `:has()`, dan batasi animasi hanya pada `transform` + `opacity` dengan perlindungan `@media (prefers-reduced-motion: reduce)`.

## Referensi resmi

- [MDN · Cascade Layers (`@layer`)](https://developer.mozilla.org/en-US/docs/Web/CSS/@layer)
- [MDN · CSS Custom Properties (Cascading Variables)](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_cascading_variables/Using_CSS_custom_properties)
- [MDN · CSS Container Queries](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries)
- [MDN · `:has()` relational pseudo-class & `prefers-reduced-motion`](https://developer.mozilla.org/en-US/docs/Web/CSS/:has)

---

← [F03 · CSS modern: Box Model, Flexbox & Grid](../F03-css-modern-box-model-flexbox-dan-grid/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F05 · Terminal, Git & GitHub workflow](../F05-terminal-git-dan-github-workflow/README.md) →
