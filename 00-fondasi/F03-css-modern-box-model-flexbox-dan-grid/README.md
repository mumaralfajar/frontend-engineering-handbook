# F03 · CSS modern: Box Model, Flexbox & Grid

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±5 jam
>
> **Prasyarat:** [F02 · HTML semantik & aksesibilitas dasar](../F02-html-semantik-dan-aksesibilitas-dasar/README.md)

Di proyek React, Next.js, maupun Angular modern, Anda mungkin membungkus styling lewat utility class Tailwind CSS, modul CSS scoped, atau design system siap pakai. Namun begitu komponen kartu memiliki panjang judul berbeda, toolbar header meluap di layar sempit, atau dropdown dengan `z-index: 9999` tetap tertutup bilah navigasi, framework CSS tidak lagi menolong tanpa pemahaman langsung mengenai mekanisme layout native browser. Modul ini membedah empat mesin tata letak inti CSS modern — [Box Model](../../05-lampiran/glosarium.md#box-model), [Stacking Context](../../05-lampiran/glosarium.md#stacking-context), [Flexbox](../../05-lampiran/glosarium.md#flexbox), dan [CSS Grid](../../05-lampiran/glosarium.md#css-grid) beserta [Subgrid](../../05-lampiran/glosarium.md#subgrid) — langsung dengan kode murni yang dapat Anda ukur dan uji.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Memprediksi dimensi total elemen pada [Box Model](../../05-lampiran/glosarium.md#box-model) (`content-box` vs `border-box`), menghitung aturan [margin collapse](../../05-lampiran/glosarium.md#margin-collapse), serta memilih satuan responsif (`rem`, `%`, `dvh` dengan fallback `vh`, dan `clamp()`).
2. Mendiagnosis penyebab elemen overlay kalah urutan lapis meskipun sudah memakai `z-index` tinggi dengan memeriksa pemicu [Stacking Context](../../05-lampiran/glosarium.md#stacking-context) (`position`, `opacity`, `transform`, `filter`, `isolation`, dan flex/grid item) serta efek pemotongan `overflow`.
3. Membangun baris navigasi, toolbar, dan grup kontrol satu dimensi menggunakan [Flexbox](../../05-lampiran/glosarium.md#flexbox) lengkap dengan trik `min-width: 0` agar pemotongan elipsis tidak merusak lebar halaman.
4. Menyusun app shell halaman dua dimensi lewat `grid-template-areas`, merangkai deck kartu responsif dengan `repeat(auto-fit, minmax(min(260px, 100%), 1fr))` tanpa scrollbar horizontal, serta menyelaraskan baris internal kartu lintas kolom memakai [Subgrid](../../05-lampiran/glosarium.md#subgrid).

## Konsep

### Masalah yang diselesaikan

Masalah layout paling sering muncul bukan karena sintaks CSS yang rumit, melainkan karena asumsi yang keliru tentang bagaimana browser menghitung ruang kotak, batas vertikal, dan lapisan kedalaman. Dalam pengembangan tampilan aplikasi bisnis sehari-hari, empat bug berikut paling sering menguras waktu debugging tim frontend:

- **Kotak meluap akibat `content-box` default:** Anda memberi kartu lebar `width: 100%` di dalam panel lalu menambahkan `padding: 20px` dan `border: 2px solid`, namun hasilnya kartu justru memicu scrollbar horizontal selebar 44 px karena spesifikasi bawaan HTML menganggap `width` hanya mengukur area isi bagian dalam.
- **Toolbar terpotong paksa di layar mobile:** Di dalam kontainer `display: flex`, nama proyek atau judul dokumen yang sangat panjang mendorong tombol aksi ke luar sisi kanan layar walaupun Anda sudah menulis `overflow: hidden` dan `text-overflow: ellipsis`, karena nilai default `min-width` pada flex item adalah `auto` (sepanjang teks terpanjang tanpa patah baris).
- **Modal dan dropdown terkunci di balik header:** Seorang developer menaikkan `z-index` tooltip dari `10` menjadi `9999`, lalu `999999`, tetapi tooltip tetap terselip di bawah header yang hanya ber-`z-index: 10`. Biang keladinya adalah leluhur terdekat yang diam-diam membentuk Stacking Context baru lewat animasi `transform` atau `opacity` di bawah `1`.
- **Kartu fitur tidak sejajar antar kolom dan tinggi `100vh` terpotong di ponsel:** Judul tiga baris di kartu tengah membuat garis footer dan tombol beli turun tidak rata dibanding kartu sebelah kiri yang hanya satu baris. Sementara itu di Safari iOS atau Chrome Android, kontainer hero `height: 100vh` terpotong oleh bilah alamat browser bawah sehingga tombol utama tersembunyi di balik kontrol navigasi.

Memahami spesifikasi resmi di balik keempat kasus ini membuat solusi Anda ringkas, bebas hack CSS rapuh, dan konsisten di seluruh mesin rendering Chromium, Firefox, maupun Safari.

### Box Model, margin collapse, dan satuan responsif

Setiap elemen blok di web pada dasarnya berbentuk kotak persegi panjang berlapis empat dari dalam ke luar: area konten (**content**), bantalan dalam (**padding**), garis tepi (**border**), dan jarak luar antar-elemen (**margin**). Pada mode bawaan browser (`box-sizing: content-box`), properti `width` dan `height` **hanya menentukan luas area konten**. Begitu Anda menambahkan `padding` atau `border`, ukuran total kotak ikut membengkak di luar perkiraan.

Sebaliknya, ketika kita mendeklarasikan `box-sizing: border-box`, angka `width` sudah mencakup area konten **ditambah** `padding` dan `border`. Lebar area konten di bagian dalam secara otomatis menyusut agar lebar terluar kotak tetap tepat sebesar nilai `width` yang diminta.

```mermaid
flowchart LR
    W["Deklarasi width: 300px, padding: 20px, border: 2px"] --> CB["content-box (default): total kotak = 344px"]
    W --> BB["border-box (direkomendasikan): total kotak = 300px, area konten = 256px"]
```

Aturan kedua yang kerap mengejutkan adalah [margin collapse](../../05-lampiran/glosarium.md#margin-collapse). Pada alur blok normal (**Block Flow**), apabila dua elemen bertetangga secara vertikal saling bertemu — elemen atas memiliki `margin-bottom: 24px` dan elemen bawah memiliki `margin-top: 16px` — jarak di antara keduanya **tidak dijumlahkan menjadi 40 px**. Browser menggabungkan (meng-collapse) kedua margin tersebut sesuai tiga aturan:

1. **Kedua margin bernilai positif:** Jarak efektif mengambil nilai terbesar (`max(24, 16) = 24px`).
2. **Kedua margin bernilai negatif:** Jarak efektif mengambil nilai paling negatif (`min(-12, -20) = -20px`).
3. **Satu positif dan satu negatif:** Keduanya dijumlahkan secara aljabar (`24 + (-8) = 16px`).

Namun begitu pembungkusnya diubah menjadi `display: flex`, `display: grid`, atau `display: flow-root`, kedua elemen tidak lagi berada dalam alur blok normal sehingga margin vertikal tidak pernah bergabung; keduanya dijumlahkan penuh (`24 + 16 = 40px`). Itulah sebabnya di layout modern berbasis Flexbox dan Grid, kita hampir selalu memakai properti `gap` sebagai sumber jarak antar-elemen agar tidak terpengaruh perhitungan margin yang bercabang.

Implementasi kalkulator di `kode/src/css-layout-analyzer.mjs` menunjukkan aturan aritmetika tersebut secara presisi:

```javascript
// File: src/css-layout-analyzer.mjs
export function computeBoxMetrics({
  widthPx,
  paddingInline = 0,
  borderInline = 0,
  boxSizing = 'border-box',
}) {
  if (typeof widthPx !== 'number' || Number.isNaN(widthPx) || widthPx < 0) {
    throw new RangeError('widthPx harus berupa angka non-negatif.');
  }
  if (paddingInline < 0 || borderInline < 0) {
    throw new RangeError('paddingInline dan borderInline harus non-negatif.');
  }
  if (boxSizing !== 'border-box' && boxSizing !== 'content-box') {
    throw new RangeError(`boxSizing tidak valid: ${boxSizing}`);
  }

  const chromePx = 2 * paddingInline + 2 * borderInline;
  if (boxSizing === 'content-box') {
    return {
      boxSizing,
      declaredWidthPx: widthPx,
      contentWidthPx: widthPx,
      totalBoxWidthPx: widthPx + chromePx,
      chromePx,
    };
  }

  return {
    boxSizing,
    declaredWidthPx: widthPx,
    contentWidthPx: Math.max(0, widthPx - chromePx),
    totalBoxWidthPx: widthPx,
    chromePx,
  };
}
```

Untuk satuan ukuran di CSS modern, jangan mengandalkan piksel statis (`px`) untuk seluruh dimensi:

- **Gunakan `rem` untuk ukuran huruf, padding kartu, dan lebar kolom:** Satu `rem` mengikuti ukuran huruf pada elemen akar `<html>` (default browser adalah `16px`). Apabila pengguna dengan gangguan penglihatan mengubah preferensi ukuran font browser dari `16px` ke `20px`, seluruh halaman yang ditulis dengan `rem` ikut membesar secara proporsional tanpa merusak keterbacaan. Sebaliknya, ukuran teks dengan `px` mengabaikan pengaturan font browser tersebut.
- **Gunakan `dvh` dengan fallback `vh` untuk tinggi layar penuh:** Satuan klasik `100vh` selalu mengasumsikan bilah alamat browser mobile dalam keadaan tersembunyi, sehingga bagian bawah layar tertutup saat pengguna baru membuka halaman. Satuan modern `100dvh` (dynamic viewport height — tinggi viewport dinamis) otomatis menyesuaikan tinggi bersih yang benar-benar terlihat setiap kali bilah alamat muncul atau menyusut. Selalu tulis `min-height: 100vh;` terlebih dahulu satu baris tepat di atas `min-height: 100dvh;` sebagai jaring pengaman browser lawas.
- **Gunakan `clamp(min, preferred, max)` untuk tipografi dan jarak fluid:** Alih-alih menulis tiga media query terpisah hanya untuk mengubah ukuran `<h1>`, tuliskan `font-size: clamp(1.25rem, 1rem + 2vw, 2.25rem)`. Nilai tengahnya bergerak mulus mengikuti lebar layar, tetapi tidak akan pernah mengecil di bawah `1.25rem` pada ponsel kecil maupun membesar melewati `2.25rem` pada monitor ultrawide. Di sisi lain, Anda juga bisa tetap memakai `px` secara sadar untuk batas tipis seperti `border: 1px solid` yang memang tidak perlu ikut membengkak saat font user diperbesar.

### Positioning, Stacking Context, dan jebakan `z-index`

Banyak developer beranggapan bahwa `z-index` bekerja seperti nomor urut global di seluruh halaman HTML: semakin besar angkanya, semakin tinggi posisi elemen tersebut di atas segalanya. Pemahaman itu salah besar. Di dalam mesin rendering browser, **`z-index` hanya dibandingkan terhadap saudara kandung di dalam [Stacking Context](../../05-lampiran/glosarium.md#stacking-context) yang sama.**

Bayangkan setiap Stacking Context seperti sebuah folder tertutup bernama "Lapisan A" dan "Lapisan B". Bila folder "Lapisan A" memiliki urutan lapis `1` dan folder tetangganya "Lapisan B" memiliki urutan lapis `10`, maka dokumen apa pun di dalam "Lapisan A" — walaupun Anda beri label `z-index: 9999` — akan tetap dilukis bersama induknya pada posisi `1`, kalah dari seluruh isi folder "Lapisan B" yang berada pada level `10`.

```mermaid
flowchart TB
    ROOT["Root Stacking Context (html)"] --> SIDEBAR["Sidebar: transform translateZ(0) + z-index 1 (Konteks Tertutup)"]
    ROOT --> TOPBAR["Topbar: position sticky + z-index 10"]
    SIDEBAR --> TOOLTIP["Tooltip: z-index 9999 (Kalah oleh Topbar karena terkunci di Sidebar 1!)"]
```

Lalu apa saja hal yang menciptakan Stacking Context baru selain `position: relative/absolute` dengan angka `z-index`? Mesin komposisi CSS memicunya melalui beberapa kondisi yang sering tidak Anda sadari:

1. **`position: fixed` atau `position: sticky`:** Selalu menciptakan konteks baru bahkan ketika Anda tidak menulis `z-index` sama sekali (nilai z-index efektifnya dianggap `0` atau `auto`).
2. **Anak langsung container Flexbox atau Grid dengan `z-index` bulat:** Anda tidak lagi wajib menambahkan `position: relative` agar `z-index` berfungsi di atas flex/grid item.
3. **`opacity` lebih kecil dari `1`:** Misalnya `opacity: 0.99` untuk animasi fade-in kartu.
4. **`transform`, `filter`, `backdrop-filter`, atau `clip-path` selain `none`:** Sangat sering dipasang pada kartu interaktif yang memberi efek `transform: translateY(-2px)` saat cursor melayang. Seketika itu juga, dropdown apa pun di dalam kartu tersebut terisolasi ke Stacking Context milik kartu!
5. **`isolation: isolate`:** Cara modern dan paling bersih apabila Anda *sengaja* ingin mengurung elemen ber-`z-index` di dalam komponen modular (seperti komponen tabel atau tombol bertumpuk) agar tidak bocor mengotori layer global aplikasi lain.
6. **`contain` dengan nilai `layout`, `paint`, `strict`, atau `content`:** Sering dipakai untuk optimasi kinerja area besar agar perubahan bagian dalam tidak memicu [layout reflow](../../05-lampiran/glosarium.md#layout-reflow) global.

Kode berikut di `kode/src/css-layout-analyzer.mjs` merangkum pemeriksaan seluruh pemicu tersebut:

```javascript
// File: src/css-layout-analyzer.mjs
export function createsStackingContext(node = {}) {
  const reasons = [];
  const zIndex = node.zIndex;
  const hasIntegerZ = Number.isInteger(zIndex);

  if ((node.position === 'relative' || node.position === 'absolute') && hasIntegerZ) {
    reasons.push(`position: ${node.position} dengan z-index: ${zIndex}`);
  }
  if (node.position === 'fixed' || node.position === 'sticky') {
    reasons.push(`position: ${node.position}`);
  }
  if (node.isFlexOrGridItem && hasIntegerZ) {
    reasons.push(`anak flex/grid dengan z-index: ${zIndex}`);
  }
  if (typeof node.opacity === 'number' && node.opacity < 1) {
    reasons.push(`opacity: ${node.opacity} (< 1)`);
  }
  if (node.transform && node.transform !== 'none') {
    reasons.push(`transform: ${node.transform}`);
  }
  if (node.filter && node.filter !== 'none') {
    reasons.push(`filter: ${node.filter}`);
  }
  if (node.isolation === 'isolate') {
    reasons.push('isolation: isolate');
  }
  if (
    typeof node.contain === 'string' &&
    /\b(layout|paint|strict|content)\b/.test(node.contain)
  ) {
    reasons.push(`contain: ${node.contain}`);
  }

  return {
    createsContext: reasons.length > 0,
    effectiveZIndex: hasIntegerZ ? zIndex : 0,
    reasons,
  };
}
```

Selain jebakan urutan lapis, overlay di dalam wadah yang memakai `overflow: hidden` atau `overflow: auto` (seperti wrapper tabel horizontal atau kartu dengan sudut bulat `border-radius`) juga dapat **terpotong secara fisik** walaupun `z-index` menang, selama posisi overlay masih `absolute` relatif terhadap leluhur tersebut. Solusi arsitektural paling kokoh di framework UI modern adalah me-render overlay mengambang (modal, popover, menu dropdown tabel) ke ujung akhir `<body>` melalui portal DOM atau memanfaatkan elemen `<dialog>` / Popover API native yang menaruh overlay di **Top Layer** terpisah dari pohon DOM biasa.

### Flexbox untuk tata letak satu dimensi dan overflow `min-width: 0`

**[Flexbox](../../05-lampiran/glosarium.md#flexbox)** (`display: flex`) dirancang untuk mengatur sebaran ruang pada **satu sumbu utama pada satu waktu** — secara horizontal (`row`) atau vertikal (`column`). Walaupun mendukung `flex-wrap: wrap` agar item melompat ke baris berikutnya saat ruang habis, tiap baris menghitung lebarnya secara independen dan tidak mengunci kelurusan kolom dengan baris di atas maupun di bawahnya.

Tiga konsep penting Flexbox yang menentukan kualitas komponen UI harian Anda:

- **Sumbu utama (`justify-content`) vs sumbu silang (`align-items`):** Jika `flex-direction: row` (default), `justify-content` mengatur distribusi mendatar (kiri, tengah, kanan, atau jarak merata lewat `space-between`), sedangkan `align-items` mengatur keselarasan vertikal (`center`, `stretch`, atau `baseline`). Ketika Anda mengganti arah ke `flex-direction: column`, kedua sumbu tersebut ikut bertukar peran.
- **Ringkas dan akurat memakai `flex: <grow> <shrink> <basis>`:** Menulis `flex: 1` sama artinya dengan `flex: 1 1 0%`, membagi sisa ruang kosong merata mulai dari basis nol sehingga dua kolom teks pendek maupun panjang mendapat jatah lebar sama persis. Sementara nilai default flex item tanpa shorthand (`flex: 0 1 auto`) tidak ikut membesar mengisi ruang sisa. Untuk kelompok tombol aksi di ujung toolbar, berikan `flex-shrink: 0` agar label tombol seperti "Simpan Perubahan" tidak tergencet menjadi dua baris berantakan ketika judul di sebelah kirinya sangat panjang.
- **Penyebab dan obat bug klasik `min-width: 0`:** Secara standar CSS Flexbox, setiap anak flex memiliki batas minimum `min-width: auto` yang berarti anak tidak boleh diperkecil lebih sempit dari panjang konten teks terpanjangnya (`min-content size`). Itulah alasan mengapa paragraf atau judul panjang ber-`white-space: nowrap; overflow: hidden; text-overflow: ellipsis;` tetap mendorong saudaranya ke luar tepi layar! Menambahkan **`min-width: 0`** secara eksplisit pada anak flex teks tersebut (serta pada kolom `shell-main` atau wrapper Grid dengan `minmax(0, 1fr)`) memberi izin kepada browser untuk menyusutkan kontainer teks sampai batas ruang tersedia sehingga titik elipsis (`...`) muncul tepat waktu.

### CSS Grid dua dimensi: `auto-fit`, `grid-template-areas`, dan `subgrid`

Apabila Flexbox unggul untuk baris kontrol tunggal seperti navbar, kelompok tag, atau bilah tab, **[CSS Grid](../../05-lampiran/glosarium.md#css-grid)** (`display: grid`) adalah penguasa tata letak **dua dimensi** yang mengontrol kolom dan baris secara bersamaan.

Tiga fitur CSS Grid modern meniadakan hampir seluruh kebutuhan wrapper grid tambahan atau helper CSS dari pihak ketiga:

1. **Peta visual App Shell dengan `grid-template-areas`:** Anda dapat menggambar sketsa kerangka seluruh halaman langsung dalam string teks yang mudah dibaca di CSS (misalnya header penuh di baris atas, sidebar berdampingan dengan konten utama di tengah, serta footer di dasar halaman), lalu mengubah peta tersebut hanya dengan beberapa baris di dalam media query mobile vs desktop tanpa mengubah struktur HTML sama sekali. Menggabungkan `minmax(0, 1fr)` pada kolom utama sekaligus melindunginya dari luapan tabel atau blok kode lebar (selaras dengan pelajaran `min-width: 0` di atas).
2. **Grid kartu responsif tanpa breakpoint: `repeat(auto-fit, minmax(min(260px, 100%), 1fr))`:**
   - Pola lama `minmax(260px, 1fr)` mengandung bug kecil berbahaya: di ponsel lama atau panel sempit selebar `240px`, kolom dipaksa minimum `260px` sehingga muncul horizontal overflow sebesar `20px`. Membungkus angka minimum menjadi **`min(260px, 100%)`** memastikan kartu turun aman menjadi `100%` lebar wadah bila ruang yang tersedia kurang dari `260px`.
   - Memilih antara **`auto-fit`** dan **`auto-fill`** sangat krusial saat jumlah kartu lebih sedikit daripada jumlah kolom maksimal baris (misalnya hanya ada 2 kartu di layar selebar `1000px` yang sebenarnya muat 4 kolom). Mode `auto-fit` **melipat track kosong** menjadi lebar nol sehingga 2 kartu yang ada melebar rapi mengisi penuh 100% baris container. Sebaliknya, mode `auto-fill` **mempertahankan slot track kosong tersebut tetap terbuka**, membuat 2 kartu menempati separuh kiri baris sedangkan separuh kanan tampak melompong — perilaku yang justru Anda inginkan jika daftar produk harus menjaga lebar kartu tetap konsisten per item.

Logika perhitungan selisih antara kedua mode tersebut teruji langsung dalam fungsi `analyzeGridTracks` di `kode/src/css-layout-analyzer.mjs`:

```javascript
// File: src/css-layout-analyzer.mjs
export function analyzeGridTracks({
  containerWidthPx,
  minTrackPx,
  gapPx = 0,
  mode = 'auto-fit',
  itemCount = 1,
}) {
  if (
    !Number.isFinite(containerWidthPx) ||
    containerWidthPx <= 0 ||
    !Number.isFinite(minTrackPx) ||
    minTrackPx <= 0 ||
    !Number.isFinite(gapPx) ||
    gapPx < 0 ||
    !Number.isInteger(itemCount) ||
    itemCount < 0
  ) {
    throw new RangeError('Dimensi grid harus berupa angka valid positif dan itemCount bilangan bulat non-negatif.');
  }
  if (mode !== 'auto-fit' && mode !== 'auto-fill') {
    throw new RangeError(`mode grid harus auto-fit atau auto-fill, diterima: ${mode}`);
  }

  const guardedMin = Math.min(minTrackPx, containerWidthPx);
  const rawSlots = Math.floor((containerWidthPx + gapPx) / (guardedMin + gapPx));
  const totalTrackSlots = Math.max(1, rawSlots);
  const effectiveItems = itemCount === 0 ? 1 : itemCount;
  const occupiedColumns =
    mode === 'auto-fit' ? Math.max(1, Math.min(totalTrackSlots, effectiveItems)) : totalTrackSlots;

  const totalGap = Math.max(0, occupiedColumns - 1) * gapPx;
  const columnWidthPx = Number(((containerWidthPx - totalGap) / occupiedColumns).toFixed(2));

  return {
    mode,
    guardedMinPx: guardedMin,
    totalTrackSlots,
    renderedColumns: occupiedColumns,
    collapsedEmptyTracks: mode === 'auto-fit' ? Math.max(0, totalTrackSlots - occupiedColumns) : 0,
    columnWidthPx,
  };
}
```

3. **Menyelaraskan garis internal kartu lintas kolom memakai [Subgrid](../../05-lampiran/glosarium.md#subgrid):** Sebelum adanya Subgrid, apabila kartu memiliki tiga bagian — judul, deskripsi, dan footer — setiap kartu membentuk baris internalnya sendiri-sendiri. Akibatnya judul 2 baris di kartu sebelah kanan mendorong batas footer-nya turun lebih rendah dibanding kartu berjudul 1 baris di sebelahnya. Dengan memberikan `grid-row: span 3; display: grid; grid-template-rows: subgrid;` pada elemen `.card`, setiap kartu mewarisi definisi lintasan baris milik induk `.card-grid` sehingga seluruh judul, isi paragraf, maupun footer **sejajar satu garis lurus secara horizontal di semua kolom**, seberapa pun panjang teks masing-masing kartu.

## Praktik

Pada direktori `kode/` modul F03, tersedia laboratorium lengkap tanpa dependensi eksternal yang terdiri atas modul kalkulasi layout (`src/css-layout-analyzer.mjs`), demo app shell & subgrid (`public/index.html` dan `public/layout.css`), serta server Node.js (`src/server.mjs`) lengkap dengan API perhitungan metrik grid dan fluid `clamp()`.

### Langkah 1 · Bedah app shell Grid, Flexbox truncation, dan Subgrid pada `public/layout.css`

Perhatikan bagaimana potongan CSS produksi di `kode/public/layout.css` menggabungkan `border-box`, fallback `100dvh`, `grid-template-areas`, header `sticky`, dan Flexbox toolbar dengan elipsis aman tanpa overflow:

```css
/* File: public/layout.css */
.app-shell {
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  grid-template-columns: 1fr;
  grid-template-rows: auto auto 1fr auto;
  grid-template-areas:
    "header"
    "sidebar"
    "main"
    "footer";
  gap: 1rem;
}

@media (min-width: 768px) {
  .app-shell {
    grid-template-columns: 16rem minmax(0, 1fr);
    grid-template-rows: auto 1fr auto;
    grid-template-areas:
      "header  header"
      "sidebar main"
      "footer  footer";
  }
}

.shell-header {
  grid-area: header;
  position: sticky;
  top: 0;
  z-index: 20;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-subtle);
  padding: 0.75rem 1.25rem;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.toolbar__title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

Selanjutnya amati bagian deck kartu layanan yang menggabungkan formula `minmax(min(260px, 100%), 1fr)` dengan `grid-template-rows: subgrid`:

```css
/* File: public/layout.css */
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
  gap: 1rem;
}

.metric-card {
  display: grid;
  grid-row: span 3;
  grid-template-rows: subgrid;
  gap: 0.5rem;
  padding: 1rem;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 0.5rem;
}
```

### Langkah 2 · Jalankan lab visual di browser dan endpoint metrik

Buka terminal pada direktori `kode/` modul F03 lalu jalankan server:

```powershell
Set-Location .\00-fondasi\F03-css-modern-box-model-flexbox-dan-grid\kode
npm start
```

Lakukan dua pengamatan langsung:

1. Buka `http://127.0.0.1:3104` di browser, kemudian perkecil jendela browser perlahan dari lebar desktop ke mobile (~`360px`):
   - Amati judul panjang toolbar terpotong elipsis `...` tanpa menabrak tautan menu di kanan.
   - Amati ketiga kartu di bagian Grid berpindah halus dari 3 kolom menjadi 1 kolom, sementara pada tampilan multi-kolom seluruh garis footer kartu sejajar meskipun paragraf kartu tengah sangat panjang.
   - Pada bagian demo **Stacking Context**, perhatikan kotak gelap bertuliskan `Tooltip z-index: 9999` terselip di bawah kotak kuning `Header Tetangga (z-index: 10)` karena leluhurnya memakai `transform: translateZ(0)` dan `z-index: 1`.
2. Dari terminal lain, panggil endpoint `/api/layout-metrics?width=1000&items=2` untuk membandingkan perbedaan kolom ter-render antara `auto-fit` dan `auto-fill` pada container selebar `1000px`:

```powershell
curl.exe "http://127.0.0.1:3104/api/layout-metrics?width=1000&items=2"
```

Hentikan server dengan menekan `Ctrl+C`.

### Langkah 3 · Jalankan automated test dan pemeriksaan menyeluruh modul

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: seluruh `11` test pada `kode/` ditambah test di `solusi/latihan-1..4` lulus tanpa pesan kesalahan dan berakhir dengan baris:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F03).
```

## Konvensi & best practice production

- **Wajibkan reset global `box-sizing: border-box` sejak awal proyek:** Letakkan aturan `*, *::before, *::after { box-sizing: border-box; }` di lapisan gaya terendah agar seluruh komponen baik kustom maupun dari library luar memakai model dimensi yang konsisten.
- **Sediakan `min-height: 100vh` tepat sebelum `min-height: 100dvh`:** Menulis fallback tepat di atas unit modern memastikan layar penuh tetap bekerja normal di browser desktop lama maupun mobile WebView terkini.
- **Gunakan `gap` alih-alih `margin-right` / `margin-bottom` bersyarat (`:last-child`):** Di dalam Flex maupun Grid, properti `gap` hanya menyisipkan ruang di *antara* item tanpa bocor ke sisi terluar container dan terbebas sepenuhnya dari mekanisme margin collapse.
- **Lindungi kontainer anak Flex & Grid dari overflow teks tak terduga:** Pasang `min-width: 0` pada item flex teks panjang maupun `minmax(0, 1fr)` pada kolom konten utama CSS Grid supaya tabel data lebar atau URL panjang tidak melebarkan keseluruhan halaman.
- **Definisikan skala `z-index` terpusat lewat token daripada angka acak:** Hindari perang `z-index: 999999`. Gunakan lapisan berurutan yang kecil dan jelas maknanya — misalnya base `0`, dropdown `20`, sticky header `30`, backdrop modal `40`, dialog/toast `50` — dan kurung komponen internal memakai `isolation: isolate`.

> [!IMPORTANT]
> **Di production:** pergantian ukuran layout yang tiba-tiba ketika gambar atau kartu selesai di-render merupakan penyumbang terbesar skor [Cumulative Layout Shift (CLS)](../../05-lampiran/glosarium.md#cls) pada metrik Core Web Vitals, dan memicu [layout reflow](../../05-lampiran/glosarium.md#layout-reflow) berulang pada main thread browser. Pastikan setiap wadah gambar memberi proporsi dimensi (lewat atribut HTML `width`/`height` atau properti CSS `aspect-ratio`), reservasi ruang skeleton card setinggi komponen asli dengan Grid/Subgrid, dan hindari menggeser elemen di DOM menggunakan perubahan `top`/`left`/`margin` — delegasikan perpindahan animasi ke properti [layer compositor](../../05-lampiran/glosarium.md#composite) seperti `transform`.

## Kesalahan umum (anti-pattern)

### 1. Memakai `width: 100%` + `padding` di mode `content-box` & membiarkan flex child tanpa `min-width: 0`

Banyak bug horizontal scroll di layar smartphone berasal dari kombinasi lebar penuh pada kotak non-`border-box` dan teks panjang di dalam Flexbox:

```css
/* File: public/layout.css (salah) */
/* Pseudo-code, tidak untuk dijalankan */
.panel {
  box-sizing: content-box;
  width: 100%;
  padding: 1rem;
  border: 2px solid #cbd5e1;
}

.toolbar__title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

Akibatnya: kotak `.panel` membengkak menjadi `100% + 2rem + 4px` (keluar dari lebar layar), sedangkan `.toolbar__title` tetap mempertahankan `min-width: auto` bawaan Flexbox sehingga tombol menu di kanannya terdorong keluar kotak pembungkus.

```css
/* File: public/layout.css (benar) */
.toolbar__title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

Pastikan juga reset `box-sizing: border-box` selalu aktif dan kolom konten utama pada `display: grid` ditulis `minmax(0, 1fr)` bukan sekadar `1fr` (karena `1fr` secara implisit setara dengan `minmax(auto, 1fr)` yang juga mempertahankan batas minimum konten!).

> [!WARNING]
> **Jebakan:** di CSS Grid, `grid-template-columns: 16rem 1fr` sering dikira sudah aman. Faktanya `1fr` adalah singkatan dari `minmax(auto, 1fr)`, sehingga kode panjang `<pre>` atau tabel data tanpa scroll pembungkus di dalam kolom utama akan memaksa kolom melebar melewati 100% layar! Ganti dengan `minmax(0, 1fr)` agar konten di dalam kolom utama dapat di-scroll internal tanpa merusak lebar halaman.

### 2. Perang `z-index: 99999` di dalam leluhur yang membentuk Stacking Context & memotong `overflow: hidden`

Menuliskan angka `z-index` sangat tinggi tidak mampu menyelamatkan popover apabila leluhurnya memiliki `transform`, `opacity < 1`, `position + z-index` rendah, atau `overflow: hidden`:

```css
/* File: public/layout.css (salah) */
/* Pseudo-code, tidak untuk dijalankan */
.card-animated {
  transform: translateY(-2px);
  overflow: hidden;
}

.card-animated .dropdown-menu {
  position: absolute;
  z-index: 999999;
}
```

Akibatnya: `transform` mengurung seluruh anak di dalam Stacking Context baru pada level `0` (sehingga tetap kalah terhadap header ber-`z-index: 10`), sementara `overflow: hidden` memotong habis bagian dropdown yang menjulur ke luar batas kartu. Solusi yang tepat adalah mengangkat dropdown atau modal keluar ke layer root dokumen (misalnya melalui React `createPortal`, Angular CDK Overlay, atau elemen native `<dialog>`/`popover`), atau me-render tanpa `transform` persisten pada pembungkus trigger overlay tersebut.

## Di dunia nyata

- **Dashboard analitik korporasi (FinCore):** Tim frontend FinCore mengganti perhitungan lebar sidebar JavaScript dan tiga tingkat breakpoint media query pada layout dasbor rekening dengan `grid-template-areas` + `minmax(0, 1fr)`. Tabel mutasi ribuan kolom kini bergulir bersih di dalam kontainer tabel saja tanpa pernah mendorong header dan sidebar keluar layar monitor laptop 13 inci.
- **Etalase produk multi-kategori (NusaMarket):** Nama SKU produk UMKM bervariasi dari dua kata sampai empat baris lengkap dengan nama varian dan diskon. Dengan beralih ke `repeat(auto-fit, minmax(min(260px, 100%), 1fr))` ditambah `grid-template-rows: subgrid`, tombol "Tambah ke Keranjang" di seluruh baris katalog sejajar persis tanpa perlu merapikan teks judul secara manual di sisi server.
- **Layar reservasi mobile-first (AntreRapi):** Pada halaman checkout singkat antrean klinik, tombol konfirmasi yang berada di bawah container sempat tertutup oleh bilah alamat browser iOS Safari saat pengguna mengetuk kolom input. Mengganti aturan `min-height: 100vh` menjadi pasangan fallback `min-height: 100vh; min-height: 100dvh;` langsung menuntaskan keluhan tombol terpotong di perangkat mobile.

## Latihan

Setiap latihan di bawah dilengkapi implementasi referensi dan suite test otomatis di folder `solusi/latihan-1` hingga `solusi/latihan-4`. Coba rancang solusi Anda terlebih dahulu sebelum memeriksa berkas jawaban.

1. **[Dasar] Kalkulator Box Model & Fluid `clamp()` (`solusi/latihan-1`)**: implementasikan `compareBoxModels()`, `remToPx()`, serta `calculateFluidClamp()` yang menghitung dimensi nyata kotak `content-box` vs `border-box`, mendukung preferensi `rootFontSizePx` pengguna (`16px` dan `20px`), dan menentukan apakah ukuran font ter-render terkunci di batas `min`, `preferred`, atau `max`.
   - *Kriteria selesai:* test unit pada `solusi/latihan-1` memverifikasi selisih `contentBoxTotalPx` (`356`) vs `borderBoxTotalPx` (`320`), `remToPx(1.5, 20) === 30`, serta clamping aktif.
2. **[Menengah] App Shell Grid + Flexbox Anti-Overflow Toolbar (`solusi/latihan-2`)**: susun pasangan HTML dan CSS app shell lengkap (`grid-template-areas` header/sidebar/main/footer pada desktop >= `768px`, fallback `100vh` sebelum `100dvh`, header `position: sticky`, dan `.toolbar-title` bermodel `min-width: 0`) lalu bangun fungsi `auditShellCss()` untuk memverifikasi kelengkapannya.
   - *Kriteria selesai:* test di `solusi/latihan-2` meloloskan `src/shell.css` dan menolak stylesheet contoh yang lupa mencantumkan `min-width: 0`.
3. **[Menengah] Deck Kartu Grid Responsif & Subgrid (`solusi/latihan-3`)**: bangun layout `.deck` dengan pola `repeat(auto-fit, minmax(min(240px, 100%), 1fr))` dan `.card` berbasis `grid-row: span 3; grid-template-rows: subgrid;` beserta `computeAutoColumns()` untuk membandingkan lebar kartu hasil `auto-fit` vs `auto-fill`.
   - *Kriteria selesai:* validasi regex `validateSubgridDeckCss()` pada `src/cards.css` lulus tanpa temuan dan lebar kolom `auto-fit` lebih besar dari `auto-fill` ketika jumlah kartu lebih sedikit daripada kapasitas baris.
4. **[Tantangan] Debugger Jebakan Stacking Context (`solusi/latihan-4`)**: tulis `detectContextTrigger()` dan `diagnoseTrappedOverlay()` yang memeriksa rantai leluhur terhadap `position: fixed/sticky`, `relative/absolute` + `z-index`, `opacity < 1`, `transform`, `filter`, `isolation: isolate`, serta clipping `overflow`, lalu menghasilkan saran perbaikan konkret.
   - *Kriteria selesai:* `solusi/latihan-4` mengidentifikasi `.animated-card` (`transform: translateY(0)`) sebagai pemicu terkuncinya `.card-tooltip` (`z-index: 9999`) di bawah `.sticky-nav` (`z-index: 10`).

## Ringkasan

- Aktifkan `*, *::before, *::after { box-sizing: border-box; }` di seluruh proyek agar nilai `width` langsung mencerminkan ukuran kotak terluar.
- Gunakan `rem` (untuk menghormati skala font user), `100vh` + `100dvh` (agar bebas potongan bilah browser mobile), dan `clamp()` untuk ukuran responsif mulus.
- Di alur blok normal, margin vertikal saling bergabung (collapse); di dalam Flexbox dan Grid tidak terjadi margin collapse sehingga selalu gunakan `gap`.
- `z-index` hanya berlaku antar-elemen di Stacking Context yang sama; perhatikan pemicu tersembunyi seperti `transform`, `opacity < 1`, `fixed/sticky`, `filter`, dan gunakan `isolation: isolate` untuk membendung lapis lokal.
- Gunakan Flexbox (`min-width: 0` pada item teks elipsis) untuk baris 1 dimensi dan CSS Grid (`grid-template-areas`, `minmax(min(260px, 100%), 1fr)`, `subgrid`, dan `minmax(0, 1fr)`) untuk kerangka halaman serta grid kartu dua dimensi.

## Referensi resmi

- [MDN · Introduction to the CSS basic box model](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_box_model/Introduction_to_the_CSS_box_model)
- [MDN · Stacking context](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_positioned_layout/Understanding_z-index/Stacking_context)
- [MDN · Basic concepts of flexbox](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_flexible_box_layout/Basic_concepts_of_flexbox)
- [MDN · CSS grid layout & Subgrid](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Subgrid)

---

← [F02 · HTML semantik & aksesibilitas dasar](../F02-html-semantik-dan-aksesibilitas-dasar/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F04 · CSS arsitektur: Custom Properties, @layer & Container Query](../F04-css-arsitektur-custom-properties-layer-dan-container-query/README.md) →
