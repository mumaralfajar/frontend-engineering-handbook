# Modul 10 · Styling modern, design system & aksesibilitas

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±4 jam
>
> **Prasyarat:** [Modul 09 · Integrasi API, caching & anti-corruption layer](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md), [WCAG](../../../05-lampiran/glosarium.md#wcag), Node.js `>= 26`, dan pnpm `>= 10`

Membangun konsol operasional **AntreRapi Console** untuk layanan SaaS booking multi-tenant seperti `salon-melati.antrerapi.test` menuntut lebih dari sekadar merakit utility class di JSX. Resepsionis bekerja di bawah tekanan antrean fisik menggunakan keyboard, layar bervariasi, dan pencahayaan ruang tunggu yang berubah-ubah sepanjang hari; tanpa [design tokens](../../../05-lampiran/glosarium.md#design-tokens) terpusat, penyelesai konflik class yang deterministik, [focus trap](../../../05-lampiran/glosarium.md#focus-trap), dan [roving tabindex](../../../05-lampiran/glosarium.md#roving-tabindex), antarmuka cepat melenceng secara visual sekaligus memutus alur kerja pengguna teknologi bantu.

Modul ini membedah arsitektur **Tailwind CSS 4.3** berbasis CSS-first (`@theme`), penggabungan class bebas konflik (`clsx` + `tailwind-merge` + `class-variance-authority`), pola kepemilikan komponen [Headless UI](../../../05-lampiran/glosarium.md#headless-ui) dengan **Radix UI Dialog**, kepatuhan **WCAG 2.2 AA** mulai dari navigasi keyboard hingga verifikasi matematis kontras warna, serta transisi dari **CSS-in-JS runtime** yang umum pada codebase legacy.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengonfigurasi **Tailwind CSS 4.3** secara CSS-first melalui plugin `@tailwindcss/vite` dan direktif `@theme` di atas Vite 8 untuk mendefinisikan design tokens semantik lintas komponen.
2. Membangun utilitas `cn()` berbasis `clsx` dan `tailwind-merge` serta mendefinisikan matriks varian komponen terketik menggunakan `class-variance-authority` (`cva`) agar override `className` dari pemanggil selalu menang secara deterministik.
3. Mengomposisikan primitif headless **Radix UI Dialog** menjadi dialog konfirmasi reservasi yang memenuhi standar aksesibilitas: portal DOM, focus trap, penutupan lewat `Escape`, pengembalian fokus ke elemen pemicu, relasi ARIA otomatis, dan pengumuman `role="status"`.
4. Mengimplementasikan pola navigasi keyboard **roving tabindex** (`ArrowRight`, `ArrowLeft`, `ArrowUp`, `ArrowDown`, `Home`, `End`) pada kelompok pilihan slot jadwal AntreRapi di dalam `role="radiogroup"`.
5. Menghitung rasio kontras warna berdasarkan [relative luminance](../../../05-lampiran/glosarium.md#relative-luminance) sRGB untuk memverifikasi kelayakan token teks normal terhadap batas minimal **WCAG 2.2 AA (`>= 4.5:1`)**.
6. Menjelaskan trade-off performa, ukuran bundle, dan kompatibilitas Concurrent rendering yang mendorong tim frontend modern meninggalkan **CSS-in-JS runtime** menuju kompilasi CSS pada waktu build.

---

## Konsep

### Masalah yang diselesaikan

Saat skala aplikasi operasional seperti AntreRapi Console tumbuh melampaui puluhan layar jadwal staf, antrean check-in, dan dialog pembatalan reservasi, tiga kategori kegagalan arsitektur UI hampir selalu muncul berulang kali.

Kegagalan pertama adalah **drift visual dan konflik CSS yang tidak deterministik**. Ketika dua developer menggabungkan class utility menggunakan template literal mentah seperti `` `px-4 py-2 ${props.className}` ``, browser tidak peduli class mana yang ditulis paling belakang di JSX. Yang menentukan pemenang di DOM adalah urutan deklarasi aturan di dalam file stylesheet CSS hasil kompilasi. Jika class `px-2` dari pemanggil ternyata didefinisikan lebih awal di stylesheet dibandingkan `px-4` bawaan komponen, override tersebut diam-diam gagal. Di layar resepsionis yang padat, perbedaan padding atau warna latar yang kalah oleh specificity CSS membuat tombol bahaya (`danger`) tampak seperti tombol netral, atau badge status check-in meluber keluar dari baris tabel.

Kegagalan kedua adalah **aksesibilitas modal dan komponen dinamis yang rapuh**. Membuat dialog konfirmasi dari elemen `<div>` dengan `position: fixed` terlihat sederhana saat diuji memakai mouse. Namun begitu diuji memakai keyboard dan screen reader, seluruh kontrak interaksi runtuh: tombol `Tab` terus melarikan diri ke tombol di belakang backdrop gelap, menekan `Escape` tidak menutup dialog, layar di belakang tetap bisa di-scroll dan difokuskan, fokus tidak kembali ke tombol pemicu saat dialog ditutup, dan pembaca layar tidak pernah mendengar judul maupun deskripsi tujuan dialog. Menyelesaikan seluruh edge case ini secara manual pada setiap modal di dalam aplikasi bisnis hanya menghasilkan kode yang panjang dan rawan regresi.

Kegagalan ketiga adalah **kelelahan navigasi keyboard pada kontrol berkelompok**. Pada layar pemesanan AntreRapi, satu staf bisa memiliki delapan hingga dua puluh slot waktu dalam sehari. Jika setiap tombol slot diberi `tabIndex={0}` secara naif, pengguna keyboard atau switch device harus menekan tombol `Tab` sebanyak dua puluh kali hanya untuk melewati satu baris jam layanan menuju tombol **Konfirmasi slot**. Selain melanggar ekspektasi pola **WAI-ARIA Authoring Practices**, desain ini menghambat produktivitas staf front-desk yang terbiasa bekerja cepat tanpa mouse.

```mermaid
flowchart LR
    A["Tailwind CSS 4.3 (@theme tokens)"] --> B["Helper cn() (clsx + twMerge)"]
    C["Matriks Varian (cva)"] --> B
    B --> D["Komponen UI Milik Sendiri (src/components/ui)"]
    E["Radix UI Primitives (Portal & Focus Trap)"] --> F["Komponen Pola Interaksi (ConfirmBookingDialog)"]
    D --> F
    G["Roving Tabindex (Arrow / Home / End)"] --> H["Pemilih Slot (SlotRovingToolbar)"]
    A --> I["Audit Kontras WCAG 2.2 AA (>= 4.5:1)"]
```

Arsitektur pada diagram di atas memisahkan tanggung jawab menjadi tiga lapisan yang saling melengkapi: lapisan token dan resolusi style di waktu build, lapisan primitif perilaku aksesibel yang headless, serta lapisan komposisi komponen domain milik tim sendiri.

### Arsitektur CSS-first Tailwind CSS 4.3 dan token `@theme`

Pada generasi sebelumnya, konfigurasi design system Tailwind terbelah di antara dua dunia: file JavaScript `tailwind.config.js` yang menyimpan palet warna, tipografi, dan spacing, serta file CSS yang hanya berisi tiga baris direktif `@tailwind`. Pemisahan ini menciptakan gesekan mental karena Anda harus menulis konfigurasi warna dalam objek JavaScript padahal konsumen akhirnya adalah engine CSS browser, dan saat runtime Anda tetap perlu menjembatani nilai tersebut secara manual jika ingin memakainya sebagai [CSS Custom Properties](../../../05-lampiran/glosarium.md#css-custom-properties).

Tailwind CSS 4.3 mengubah paradigma tersebut menjadi **CSS-first**. Seluruh konfigurasi token dideklarasikan langsung di file stylesheet utama (`src/styles.css`) melalui `@import "tailwindcss";` diikuti blok `@theme`. Engine Tailwind 4 yang dibangun dengan arsitektur compiler modern membaca token seperti `--color-brand-primary: #0f172a;` dan melakukan dua hal sekaligus secara otomatis:

1. Memancarkan custom property `:root { --color-brand-primary: #0f172a; }` ke output CSS sehingga token tersebut bisa dibaca oleh aturan CSS biasa, library grafik, atau skrip runtime tanpa kompilasi ulang.
2. Menghasilkan utility class yang terhubung dengan token tersebut, seperti `bg-brand-primary`, `text-brand-primary`, `border-brand-primary`, atau `outline-brand-primary`.

Mengapa ini sangat penting bagi AntreRapi Console yang bersifat multi-tenant? Karena nama token semantik seperti `--color-brand-primary` dan `--color-brand-surface` memisahkan **niat desain** dari **nilai warna mentah**. Di komponen tombol utama, Anda tidak menulis `#0f172a` atau bahkan `bg-slate-900` yang terikat pada estetika satu merek; Anda menulis `bg-brand-primary`. Ketika tenant baru seperti `salon-melati.antrerapi.test` atau `klinik-sehat.antrerapi.test` meminta identitas warna berbeda pada tahap lanjutan, Anda cukup mengganti nilai custom property di scope root tenant tersebut tanpa menyentuh ratusan baris JSX.

Integrasi dengan Vite 8 pun menjadi sangat ringkas melalui plugin `@tailwindcss/vite`. Anda tidak lagi memerlukan rantai PostCSS terpisah beserta plugin `autoprefixer` manual hanya untuk menyalakan Tailwind. Pipeline Vite langsung memproses `src/styles.css`, mengekstrak hanya utility class yang benar-benar dipakai di seluruh file sumber (`src/`), lalu menghasilkan CSS statis minimal ketika `vite build` dijalankan. Tidak ada kode JavaScript styling tambahan yang ikut ter-bundle ke browser pengguna.

### Determinisme konflik utilitas: `clsx`, `tailwind-merge`, dan `cva`

Meskipun token `@theme` menjaga konsistensi warna dan skala, komponen UI yang reusable tetap harus menerima prop `className` dari pemanggil agar fleksibel dalam berbagai tata letak. Di sinilah kombinasi tiga utilitas kecil membentuk fondasi komponen design system modern ala shadcn/ui:

- **`clsx`** menangani komposisi class kondisional dengan sintaks ringkas. Anda dapat meneruskan string, array, objek boolean, maupun `undefined` tanpa menulis rangkaian operator ternary yang berantakan. Misalnya `clsx('btn', isActive && 'bg-brand-primary', undefined)` menghasilkan `'btn bg-brand-primary'`.
- **`tailwind-merge` (`twMerge`)** adalah penyelesai konflik cerdas yang memahami struktur grup utilitas Tailwind. Berbeda dari penggabungan string biasa, `twMerge` mengetahui bahwa `px-4` dan `px-2` sama-sama mengatur `padding-inline`, sementara `py-2` mengatur `padding-block` yang tidak berkonflik. Ketika menerima `'px-4 py-2 px-2'`, ia membuang `px-4` dan mempertahankan `'py-2 px-2'`. Hal yang sama berlaku untuk warna latar (`bg-white` vs `bg-slate-900`), ukuran teks, radius sudut, hingga modifier responsif dan state (`hover:bg-slate-800` vs `hover:bg-red-800`).
- **`class-variance-authority` (`cva`)** memformalkan matriks varian komponen ke dalam definisi deklaratif sekaligus mengekspor tipe TypeScript melalui `VariantProps<typeof buttonVariants>`. Dengan `cva`, pemanggil mendapatkan autocomplete ketat untuk prop `variant` (`'primary' | 'secondary' | 'danger'`) dan `size` (`'sm' | 'md'`), plus fallback aman lewat `defaultVariants`.

Kunci determinisme terletak pada **urutan argumen** di dalam helper `cn()`:

```tsx
// Ringkasan konsep: argumen terakhir selalu menang di twMerge
className={cn(buttonVariants({ variant, size }), className)}
```

Perlu diingat bahwa `twMerge` tidak berjalan secara gratis di sisi CPU jika dipanggil di dalam daftar ribuan baris tanpa batas, namun untuk komponen tombol, badge, input, dan header operasional jumlahnya sangat kecil dibandingkan biaya layout dan paint browser. Sebagai gantinya, Anda memperoleh jaminan mutlak bahwa class dari luar komponen selalu mengalahkan class bawaan varian tanpa pernah tergoda memakai hack `!important`.

Satu detail penting lain pada baseline **React 19.3**: komponen fungsi tidak lagi membutuhkan pembungkus `forwardRef` hanya untuk meneruskan referensi DOM `<button>`. Anda cukup mendeklarasikan `ref?: Ref<HTMLButtonElement>` di dalam interface props dan meneruskannya ke elemen `<button ref={ref} ... />`. Ini menyederhanakan tumpukan komponen di React DevTools dan membuat kontrak tipe TypeScript 7 (`strict: true`, `exactOptionalPropertyTypes: true`) jauh lebih bersih.

### Pola kepemilikan komponen dan Headless UI berbasis Radix

Dalam ekosistem React, ada dua pendekatan ekstrem saat mengadopsi library komponen UI. Pendekatan pertama adalah menginstal paket UI serba jadi yang membungkus markup, perilaku, sekaligus CSS ke dalam `node_modules`. Pendekatan ini terasa cepat pada minggu pertama, tetapi berubah menjadi beban saat tim produk meminta penyesuaian struktur DOM, perilaku animasi, atau token warna di luar konfigurasi API yang diekspos pembuat paket. Ketika Anda meng-upgrade versi major, seluruh tema sering pecah karena mengandalkan selector internal library.

Pendekatan kedua adalah menulis seluruh perilaku interaktif dari nol, termasuk portal DOM, focus trap, koordinasi `Escape`, dan manajemen atribut [ARIA](../../../05-lampiran/glosarium.md#aria). Pendekatan ini memberi kendali penuh atas tampilan, namun memaksa tim produk menghabiskan berbulan-bulan mengulang pekerjaan kompleks yang sudah diuji bertahun-tahun oleh komunitas aksesibilitas.

Pola **Headless UI dengan kepemilikan kode** (populer lewat shadcn/ui dan Radix UI) mengambil titik tengah terbaik dari kedua ekstrem tersebut:

- **Radix UI Primitives** (`@radix-ui/react-dialog`) mengurus seluruh lapisan *perilaku* dan *semantik aksesibilitas* yang sulit: merender konten di `Portal` di akhir `document.body` agar terbebas dari `overflow: hidden` parent, menonaktifkan interaksi pointer dan pembaca layar pada konten latar (`aria-hidden` di elemen luar), mengunci fokus `Tab` dan `Shift+Tab` di dalam konten dialog, menutup dialog saat pengguna menekan `Escape` atau mengklik overlay, mengembalikan fokus secara presisi ke tombol `Dialog.Trigger` setelah dialog ditutup, serta menautkan ID `Dialog.Title` ke `aria-labelledby` dan `Dialog.Description` ke `aria-describedby`.
- **Komponen lokal milik tim** (`src/components/ui/button.tsx`, `src/components/confirm-booking-dialog.tsx`) mengurus seluruh lapisan *tampilan visual*, *copywriting domain*, dan *tata letak Tailwind*. Kode tersebut hidup di repositori Anda sendiri sehingga bisa dibaca, di-review di pull request, dan diuji seperti kode bisnis lainnya.

Perhatikan pula peran prop `asChild` pada `Dialog.Trigger` dan `Dialog.Close`. Secara default, Radix me-render elemen `<button>` pembungkusnya sendiri. Jika di dalamnya Anda menaruh `<Button variant="primary">`, HTML yang dihasilkan menjadi `<button><button>...</button></button>`, yang **tidak valid** secara spesifikasi HTML dan merusak perilaku klik serta screen reader. Dengan menambahkan `asChild`, Radix menyuntikkan event handler dan atribut ARIA (`aria-haspopup`, `aria-expanded`, `aria-controls`) langsung ke elemen `<Button>` milik Anda lewat mekanisme slot composition.

### Aksesibilitas keyboard: roving tabindex dan model interaksi WAI-ARIA

Untuk komponen pilihan tunggal seperti slot jam layanan (`09:00`, `10:00`, `11:00`, `13:00`), pola **WAI-ARIA `radiogroup`** bersama **roving tabindex** adalah standar emas navigasi keyboard. Mari kita pahami perbedaan antara tiga mekanisme `tabIndex` di HTML:

- **`tabIndex={0}`** memasukkan elemen ke dalam urutan tabulasi alami dokumen.
- **`tabIndex={-1}`** mengeluarkan elemen dari urutan `Tab`, tetapi elemen tetap **dapat menerima fokus secara programatik** melalui panggilan `element.focus()`.
- **`tabIndex > 0`** (misalnya `tabIndex={1}`) merupakan anti-pattern karena mengacaukan urutan fokus logis dokumen dan sangat sulit dipelihara.

Pada pola roving tabindex, seluruh grup `role="radiogroup"` bertindak sebagai **satu perhentian `Tab` tunggal**. Hanya item yang sedang aktif (`isSelected === true`) yang diberi `tabIndex={0}`, sedangkan seluruh saudara lainnya di grup yang sama diberi `tabIndex={-1}`. Saat pengguna berada di dalam grup, tombol panah mengambil alih navigasi internal:

- `ArrowRight` dan `ArrowDown` memindahkan pilihan dan fokus ke slot berikutnya, lalu berputar (*wrap around*) dari item terakhir kembali ke item pertama menggunakan operasi modulo `(index + 1) % total`.
- `ArrowLeft` dan `ArrowUp` memindahkan pilihan dan fokus ke slot sebelumnya, lalu berputar dari item pertama ke item terakhir menggunakan `(index - 1 + total) % total`.
- `Home` langsung melompat ke slot pertama (`index = 0`).
- `End` langsung melompat ke slot terakhir (`index = total - 1`).
- `Tab` langsung membawa pengguna **keluar dari seluruh grup** menuju kontrol berikutnya, yaitu tombol **Konfirmasi slot**.

Penting untuk memanggil `event.preventDefault()` saat tombol panah, `Home`, atau `End` ditangani. Tanpa `preventDefault()`, browser akan ikut menggulir halaman ke bawah atau ke atas setiap kali resepsionis menekan `ArrowDown` atau `ArrowUp`. Selain itu, memanggil `buttonRefs.current[nextIndex]?.focus()` secara eksplisit memastikan `document.activeElement` selalu sinkron dengan state `isSelected`, sehingga fokus keyboard tidak pernah tertinggal di tombol lama.

```mermaid
sequenceDiagram
    actor User as Pengguna Keyboard
    participant Slot0 as Slot 09:00 (tabIndex 0)
    participant Slot1 as Slot 10:00 (tabIndex -1)
    participant Trigger as Tombol Konfirmasi
    participant Dialog as Radix Dialog (Portal)
    participant Live as Region role="status"

    User->>Slot0: Tekan Tab (masuk grup)
    User->>Slot0: Tekan ArrowRight
    Slot0->>Slot1: preventDefault() + onSelect + focus()
    Note over Slot0,Slot1: tabIndex pindah ke Slot 10:00
    User->>Trigger: Tekan Tab (keluar grup)
    User->>Trigger: Tekan Enter / Klik
    Trigger->>Dialog: Buka modal + aktifkan focus trap
    User->>Dialog: Tekan Escape
    Dialog-->>Trigger: Tutup modal + kembalikan fokus
    User->>Trigger: Buka ulang & klik Ya, konfirmasi
    Dialog-->>Live: Update teks konfirmasi + tutup modal
```

### Perhitungan kontras warna WCAG 2.2 AA dan relative luminance sRGB

Estetika minimalis dengan teks abu-abu muda di atas latar putih sering tampak rapi pada monitor kalibrasi tinggi di ruang ber-AC, tetapi berubah menjadi tidak terbaca di laptop resepsionis yang terkena pantulan cahaya jendela siang hari atau di mata pengguna dengan penurunan ketajaman visual. Karena itu, **WCAG 2.2 level AA** menetapkan ambang kontras objektif:

- **Teks normal** (di bawah `18pt` / `24px`, atau bold di bawah `14pt` / `18.67px`): rasio kontras minimal **`4.5:1`**.
- **Teks besar** (`>= 18pt` regular atau `>= 14pt` bold) dan komponen UI non-teks: rasio kontras minimal **`3:1`**.

Rasio kontras tidak dihitung dengan sekadar mengurangkan nilai RGB, sebab persepsi kecerahan mata manusia bersifat non-linear dan lebih peka terhadap kanal hijau dibandingkan merah maupun biru. Langkah pertama dalam rumus W3C adalah mengonversi setiap kanal warna sRGB 8-bit (`0..255`) menjadi nilai terlinearisasi:

1. Normalisasi ke rentang `0..1`: $s = c / 255$.
2. Linearisasi gamma: jika $s \le 0.04045$, gunakan $s / 12.92$; selain itu gunakan $((s + 0.055) / 1.055)^{2.4}$.
3. Hitung **relative luminance** $L$ dengan pembobotan persepsi manusia:

$$L = 0.2126 \cdot R_{\text{lin}} + 0.7152 \cdot G_{\text{lin}} + 0.0722 \cdot B_{\text{lin}}$$

4. Bandingkan luminance warna yang lebih terang ($L_1$) dan lebih gelap ($L_2$) dengan offset `0.05` untuk memperhitungkan pantulan layar:

$$\text{Contrast Ratio} = \frac{L_1 + 0.05}{L_2 + 0.05}$$

Rentang hasilnya bergerak dari `1:1` (warna identik) hingga `21:1` (hitam mutlak `#000000` di atas putih mutlak `#ffffff`). Sebagai gambaran nyata pada token AntreRapi di `src/styles.css`, teks `--color-brand-primary` (`#0f172a`) di atas permukaan `--color-brand-surface` (`#f8fafc`) menghasilkan rasio kontras di atas `15:1` — jauh melampaui syarat WCAG 2.2 AA bahkan mendekati standar AAA. Sebaliknya, teks abu-abu pucat `#cbd5e1` di atas `#ffffff` hanya menghasilkan rasio sekitar `1.5:1` sehingga harus ditolak otomatis di pengujian unit atau pipeline CI.

### Aliran status dinamis dengan `aria-live` dan `role="status"`

Ketika pengguna menekan tombol **Ya, konfirmasi** di dalam modal, dialog akan langsung ditutup dan fokus kembali ke tombol pemicu. Jika pesan sukses seperti *"Booking slot 09:00 (Rp 120.000) dikonfirmasi."* hanya muncul sebagai banner visual baru tanpa anotasi semantik, pengguna screen reader mungkin sama sekali tidak mengetahui apakah aksi mereka berhasil atau gagal.

Atribut `role="status"` (yang secara implisit setara dengan `aria-live="polite"` dan `aria-atomic="true"`) memecahkan masalah tersebut. Browser memberi tahu screen reader agar membacakan perubahan teks di dalam elemen tersebut secara sopan pada jeda berikutnya tanpa memotong kalimat penting yang sedang dibacakan. Perhatikan satu detail teknis yang sangat krusial di implementasi AntreRapi: elemen `<p role="status">` tetap **selalu terpasang di DOM** sejak awal render. Saat belum ada pesan, ia disembunyikan secara visual menggunakan class Tailwind `sr-only` (bukan `display: none` atau conditional rendering yang membuang node DOM). Strategi menjaga node live region tetap mounted memastikan seluruh kombinasi browser dan screen reader (NVDA, VoiceOver, JAWS) secara andal mendeteksi mutasi teks ketika status konfirmasi berubah.

### Legacy Bridge Note

Apabila Anda memelihara aplikasi React generasi 2018–2022 sebelum berpindah ke proyek modern berbasis React 19.3 dan Tailwind CSS 4.3, besar kemungkinan Anda akan menemukan **CSS-in-JS runtime** seperti `styled-components` atau Emotion, pola `forwardRef`, serta file konfigurasi `tailwind.config.js` besar milik Tailwind v3.

Contoh pola legacy yang masih sering dijumpai saat migrasi:

```tsx
// Pseudo-code, tidak untuk dijalankan
const ActionButton = styled.button<{ $danger?: boolean }>`
  background: ${(props) => (props.$danger ? '#b91c1c' : '#0f172a')};
  color: #ffffff;
  padding: 8px 16px;
  border-radius: 6px;
`;

const LegacyButton = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function LegacyButton(props, ref) {
    return <ActionButton ref={ref} {...props} />;
  },
);
```

Ada empat alasan arsitektur mengapa codebase modern meninggalkan CSS-in-JS runtime:

- **Overhead CPU pada setiap render:** setiap kali komponen dengan prop dinamis di-render ulang, library harus melakukan hashing template literal, menyerialisasi deklarasi CSS menjadi string, lalu memeriksa apakah rule tersebut sudah pernah disuntikkan ke stylesheet. Di aplikasi AntreRapi dengan tabel antrean yang sering berubah tiap detik, pekerjaan ini menambah beban main thread.
- **Ukuran bundle JavaScript:** pengguna harus mengunduh dan mengeksekusi engine parsing CSS-in-JS di browser, padahal browser sendiri sudah punya parser CSS native yang jauh lebih cepat.
- **Ketidakcocokan dengan Server Components & streaming:** CSS-in-JS runtime bergantung pada React Context di client untuk mengumpulkan `<style>` saat render. Di arsitektur React modern (React 19, Next.js App Router, maupun Concurrent rendering), pendekatan compile-time CSS seperti Tailwind CSS 4.3 bekerja mulus karena tidak bergantung pada konteks runtime.
- **Migrasi bertahap yang pragmatis:** Anda tidak harus menulis ulang seluruh aplikasi legacy dalam satu sprint. Mulailah dengan memasang Tailwind CSS 4.3 dan token `@theme`, petakan token warna legacy ke CSS custom properties yang sama, lalu migrasikan komponen daun (*leaf components*) seperti `Button`, `Badge`, dan `Dialog` satu per satu ke pola `cva` + `cn()` + Radix UI.

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m10-design-system-a11y`) menyatukan seluruh konsep modul ini dalam skala yang ringkas dan siap diuji dengan Vitest 5 (`happy-dom`) serta TypeScript 7 strict mode (`noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`).

### Langkah 1 · Konfigurasi Vite 8 dengan Plugin Tailwind CSS 4.3

Tailwind CSS 4.3 dipasang langsung sebagai plugin Vite sehingga tidak membutuhkan file `postcss.config.js` maupun `tailwind.config.js`. Di `vite.config.ts`, plugin `tailwindcss()` berjalan berdampingan dengan `react()`, sementara konfigurasi `test` memakai lingkungan `happy-dom`.

```ts
// File: vite.config.ts
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'happy-dom',
    clearMocks: true,
    mockReset: true,
  },
});
```

Perhatikan pula `src/main.tsx` yang mengimpor `./styles.css` langsung di titik masuk aplikasi sehingga seluruh CSS token dan utilitas ikut diproses oleh pipeline Vite dan dibundel secara teroptimasi saat build production.

```tsx
// File: src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

### Langkah 2 · Mendefinisikan Design Tokens `@theme` di CSS-First

Di `src/styles.css`, kita mendeklarasikan palet semantik AntreRapi di dalam blok `@theme`. Token `--color-brand-primary` (`#0f172a`), `--color-brand-surface` (`#f8fafc`), `--color-danger` (`#b91c1c`), dan `--color-success` (`#15803d`) langsung dapat digunakan sebagai utility class seperti `bg-brand-primary`, `bg-danger`, maupun `outline-brand-primary`, sekaligus tetap tersedia sebagai CSS custom property bagi elemen `body`.

```css
/* File: src/styles.css */
@import "tailwindcss";

@theme {
  --color-brand-primary: #0f172a;
  --color-brand-surface: #f8fafc;
  --color-danger: #b91c1c;
  --color-success: #15803d;
}

body {
  background-color: var(--color-brand-surface);
  color: var(--color-brand-primary);
  font-family: system-ui, -apple-system, sans-serif;
}
```

Seluruh warna teks utama di atas latar terang tersebut telah dipilih agar memenuhi kontras tinggi untuk operasional seharian di meja resepsionis.

### Langkah 3 · Membangun Helper `cn()` dan Komponen `Button` Berbasis `cva`

Helper `cn()` di `src/lib/cn.ts` hanya berisi beberapa baris, tetapi menjadi pintu tunggal resolusi class di seluruh komponen design system kita.

```ts
// File: src/lib/cn.ts
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
```

Selanjutnya, `src/components/ui/button.tsx` menggabungkan `buttonVariants` dari `cva`, `cn()`, serta dukungan `ref` langsung sebagai prop sesuai konvensi React 19. Perhatikan tiga keputusan penting di dalam komponen ini:

1. `type = 'button'` menjadi default agar tombol di dalam `<form>` tidak memicu submit yang tidak disengaja.
2. Indikator fokus memakai `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900` sehingga cincin fokus hanya tampil untuk pengguna keyboard/programatik namun tetap sangat jelas.
3. Prop `className` eksternal selalu menjadi argumen terakhir `cn(buttonVariants({ variant, size }), className)` sehingga override seperti `className="px-6"` dari pemanggil secara deterministik menggantikan `px-3` milik varian `sm`.

```tsx
// File: src/components/ui/button.tsx
import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes, Ref } from 'react';
import { cn } from '../../lib/cn.ts';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-brand-primary text-white hover:bg-slate-800',
        secondary: 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100',
        danger: 'bg-danger text-white hover:bg-red-800',
      },
      size: {
        sm: 'px-3 py-1.5 text-sm',
        md: 'px-4 py-2 text-base',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  className,
  variant,
  size,
  type = 'button',
  ref,
  ...props
}: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
```

### Langkah 4 · Mengimplementasikan Roving Tabindex di `SlotRovingToolbar`

Komponen `SlotRovingToolbar` di `src/components/slot-roving-toolbar.tsx` menampilkan daftar slot jadwal staf AntreRapi (`09:00 WIB · Rani`, `10:00 WIB · Dimas`, `11:00 WIB · Rani`, `13:00 WIB · Sinta`) lengkap dengan harga dalam integer Rupiah. Pola `role="radiogroup"` membungkus tombol-tombol `role="radio"`, sementara `buttonRefs` menyimpan referensi setiap elemen DOM untuk memindahkan fokus secara instan begitu pengguna menekan tombol panah, `Home`, atau `End`.

Perhatikan pula cara kita menjaga kepatuhan terhadap opsi TypeScript 7 `noUncheckedIndexedAccess: true`: hasil indexing `SLOT_CHOICES[nextIndex]` selalu diperiksa dengan `if (targetSlot)` sebelum diteruskan ke `onSelect(targetSlot)`.

```tsx
// File: src/components/slot-roving-toolbar.tsx
import { type KeyboardEvent, useRef } from 'react';

export interface SlotChoice {
  id: string;
  label: string;
  priceRupiah: number;
}

export const SLOT_CHOICES: readonly SlotChoice[] = [
  { id: '09:00', label: '09:00 WIB · Rani', priceRupiah: 120000 },
  { id: '10:00', label: '10:00 WIB · Dimas', priceRupiah: 150000 },
  { id: '11:00', label: '11:00 WIB · Rani', priceRupiah: 120000 },
  { id: '13:00', label: '13:00 WIB · Sinta', priceRupiah: 185000 },
];

export function SlotRovingToolbar({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (slot: SlotChoice) => void;
}) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % SLOT_CHOICES.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + SLOT_CHOICES.length) % SLOT_CHOICES.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = SLOT_CHOICES.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const targetSlot = SLOT_CHOICES[nextIndex];
    if (targetSlot) {
      onSelect(targetSlot);
      buttonRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label="Pilih slot jadwal AntreRapi"
      className="flex flex-wrap gap-2"
    >
      {SLOT_CHOICES.map((slot, index) => {
        const isSelected = slot.id === selectedId;
        return (
          <button
            key={slot.id}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(slot)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={
              isSelected
                ? 'rounded-md bg-brand-primary px-3 py-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary'
                : 'rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary'
            }
          >
            {slot.label}
          </button>
        );
      })}
    </div>
  );
}
```

### Langkah 5 · Merakit Dialog Konfirmasi Radix UI & Live Region `role="status"`

Pada `src/components/confirm-booking-dialog.tsx`, harga layanan selalu diformat dari integer Rupiah menggunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` agar bebas error floating-point dan konsisten menampilkan pemisah ribuan lokal Indonesia. `Dialog.Root` mengendalikan status buka/tutup modal, `Dialog.Trigger asChild` dan `Dialog.Close asChild` menempelkan perilaku aksesibel langsung ke komponen `Button` milik kita, sementara elemen `<p role="status">` tetap terpasang di DOM memakai `sr-only` saat kosong dan berubah menjadi banner hijau berkontras tinggi saat konfirmasi selesai.

```tsx
// File: src/components/confirm-booking-dialog.tsx
import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import type { SlotChoice } from './slot-roving-toolbar.tsx';
import { Button } from './ui/button.tsx';

function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

export function ConfirmBookingDialog({ selectedSlot }: { selectedSlot: SlotChoice }) {
  const [open, setOpen] = useState(false);
  const [confirmedNote, setConfirmedNote] = useState<string | null>(null);

  function handleConfirm() {
    setConfirmedNote(
      `Booking slot ${selectedSlot.id} (${formatRupiah(selectedSlot.priceRupiah)}) dikonfirmasi.`,
    );
    setOpen(false);
  }

  return (
    <div className="space-y-3">
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>
          <Button variant="primary">Konfirmasi slot {selectedSlot.id}</Button>
        </Dialog.Trigger>

        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-slate-950/50" />
          <Dialog.Content className="fixed top-1/2 left-1/2 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-slate-200 bg-white p-6 shadow-xl focus:outline-none">
            <Dialog.Title className="text-lg font-semibold text-slate-900">
              Konfirmasi reservasi AntreRapi
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-slate-700">
              Pastikan pelanggan siap check-in pada slot {selectedSlot.label} dengan tarif{' '}
              {formatRupiah(selectedSlot.priceRupiah)}.
            </Dialog.Description>

            <div className="mt-5 flex justify-end gap-2">
              <Dialog.Close asChild>
                <Button variant="secondary" size="sm">
                  Batal
                </Button>
              </Dialog.Close>
              <Button variant="primary" size="sm" onClick={handleConfirm}>
                Ya, konfirmasi
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <p
        role="status"
        className={
          confirmedNote
            ? 'rounded-md border border-green-700 bg-green-50 px-3 py-2 text-sm text-green-900'
            : 'sr-only'
        }
      >
        {confirmedNote ?? ''}
      </p>
    </div>
  );
}
```

Seluruh bagian tersebut dirangkai di `src/app.tsx` dengan struktur landmark HTML semantik (`<header>`, `<main>`, `<section>`) dan identitas tenant fiktif `salon-melati.antrerapi.test`:

```tsx
// File: src/app.tsx
import { useState } from 'react';
import { ConfirmBookingDialog } from './components/confirm-booking-dialog.tsx';
import { SLOT_CHOICES, SlotRovingToolbar } from './components/slot-roving-toolbar.tsx';

export function App() {
  const [selectedSlot, setSelectedSlot] = useState(SLOT_CHOICES[0]!);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">
          AntreRapi Console · Modul 10 Design System &amp; WCAG 2.2 AA
        </h1>
        <p className="text-sm text-slate-600">
          Tenant aktif: salon-melati.antrerapi.test (WIB · Asia/Jakarta)
        </p>
      </header>

      <main>
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold">Pilih slot (Navigasi panah / Home / End)</h2>
          <SlotRovingToolbar selectedId={selectedSlot.id} onSelect={setSelectedSlot} />
          <ConfirmBookingDialog selectedSlot={selectedSlot} />
        </section>
      </main>
    </div>
  );
}
```

### Langkah 6 · Memverifikasi Perilaku Aksesibilitas Lewat Testing Library

Test suite di `test/design-system-a11y.test.tsx` menguji perilaku sebagaimana dialami pengguna sungguhan — memakai query berbasis role (`getByRole('radio')`, `getByRole('button')`, `findByRole('dialog')`, `findByRole('status')`) dan simulasi interaksi `userEvent`. Cara ini secara alami gagal apabila seseorang tanpa sengaja mengganti `<button>` dengan `<div>` atau merusak pengembalian fokus Radix Dialog.

```tsx
// File: test/design-system-a11y.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { Button } from '../src/components/ui/button.tsx';
import { cn } from '../src/lib/cn.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 10 · Design System & WCAG 2.2 AA', () => {
  it('menyelesaikan konflik class Tailwind memakai cn dan varian Button cva', () => {
    expect(cn('px-4 py-2 bg-white', 'px-2 bg-slate-900')).toBe('py-2 px-2 bg-slate-900');

    render(
      <Button variant="danger" size="sm" className="px-6">
        Batalkan
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Batalkan' });
    expect(btn.className).toContain('bg-danger');
    expect(btn.className).toContain('px-6');
  });

  it('menggerakkan fokus keyboard dan tabIndex dengan roving tabindex', async () => {
    const user = userEvent.setup();
    render(<App />);

    const firstRadio = screen.getByRole('radio', { name: /09:00 WIB/ });
    const secondRadio = screen.getByRole('radio', { name: /10:00 WIB/ });
    const lastRadio = screen.getByRole('radio', { name: /13:00 WIB/ });

    firstRadio.focus();
    expect(firstRadio.tabIndex).toBe(0);
    expect(secondRadio.tabIndex).toBe(-1);

    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(secondRadio);
    expect(secondRadio.tabIndex).toBe(0);
    expect(firstRadio.tabIndex).toBe(-1);

    await user.keyboard('{End}');
    expect(document.activeElement).toBe(lastRadio);

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(firstRadio);
  });

  it('membuka Radix Dialog aksesibel, menutup lewat Escape, dan mengumumkan status konfirmasi', async () => {
    const user = userEvent.setup();
    render(<App />);

    const trigger = screen.getByRole('button', { name: 'Konfirmasi slot 09:00' });
    await user.click(trigger);
    expect(await screen.findByRole('dialog')).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    await user.click(trigger);
    await user.click(await screen.findByRole('button', { name: 'Ya, konfirmasi' }));

    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('Booking slot 09:00');
    expect(status.textContent).toContain('120.000');
  });
});
```

### Menjalankan dan menguji

Buka terminal PowerShell di direktori modul lalu jalankan instalasi, unit test, build, dan skrip verifikasi lengkap `uji.ps1`:

```powershell
cd 01-react/bagian-2-state-data-dan-ui/10-styling-modern-design-system-dan-aksesibilitas/kode
pnpm install --frozen-lockfile
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 10 React · Design System & Aksesibilitas ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production Tailwind CSS 4.3 + Radix UI Dialog terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 10 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah menghapus `outline` fokus (`outline-none`) pada elemen interaktif tanpa menyediakan indikator pengganti yang memiliki kontras jelas (misalnya `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900`). Menghilangkan cincin fokus memutus visibilitas navigasi pengguna keyboard dan langsung gagal pada audit kepatuhan WCAG 2.2 AA.

Terapkan konvensi berikut saat membangun dan memelihara design system di repositori tim:

- **Jadikan `cn()` sebagai aturan wajib di seluruh komponen UI:** Pastikan `className` eksternal selalu ditempatkan sebagai argumen paling akhir — `cn(variants({ variant, size }), className)` — dan hindari penggunaan template literal atau penggabungan string `+` untuk menggabungkan class Tailwind.
- **Beri nama token berdasarkan fungsi semantik, bukan nilai warna:** Gunakan `--color-brand-primary`, `--color-brand-surface`, atau `--color-danger` di `@theme` alih-alih `--color-navy-900`. Strategi ini memungkinkan white-labeling antar-tenant (`salon-melati.antrerapi.test`, `barber-raya.antrerapi.test`) maupun dukungan Dark Mode tanpa refactor JSX.
- **Selalu pasangkan `Dialog.Title` dan `Dialog.Description`:** Radix UI membutuhkan kedua komponen tersebut agar dapat membentuk tautan `aria-labelledby` dan `aria-describedby` yang valid. Jika secara visual Anda tidak ingin menampilkan deskripsi panjang, sembunyikan secara visual memakai class `sr-only` — jangan pernah menghapus komponennya dari DOM.
- **Uji komponen dengan query berbasis role:** Di Vitest dan Testing Library, utamakan `getByRole`, `getByLabelText`, dan simulasi `userEvent` dibandingkan `querySelector('.btn-primary')`. Jika markup kehilangan semantik aksesibel, test akan otomatis merah sebelum kode masuk branch utama.
- **Otomatiskan audit kontras token warna di CI:** Tambahkan unit test yang membaca nilai hex dari palet token tema lalu menjalankannya melewati kalkulator `meetsWcagAaNormalText` (`>= 4.5:1`). Pendekatan ini mencegah perubahan desain kecil diam-diam menurunkan keterbacaan teks di production.
- **Hindari `aria-label` ganda atau berlebihan:** Jika sebuah `<button>` sudah memiliki teks terlihat yang jelas seperti `Konfirmasi slot 09:00`, jangan menimpanya dengan `aria-label` berbeda karena dapat mengacaukan fitur navigasi suara (*voice control*). Gunakan `aria-label` hanya pada tombol ikon atau kontainer `radiogroup` yang tidak mempunyai teks label terlihat.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menggunakan `<div onClick={...}>` untuk tombol pemilih slot, kartu reservasi interaktif, atau tombol penutup modal menghilangkan fokus `Tab`, aktivasi tombol `Enter`/`Space`, role semantik bagi screen reader, dan atribut `disabled`. Meskipun secara visual diberi `cursor-pointer`, elemen tersebut tidak pernah benar-benar bisa dioperasikan oleh pengguna keyboard.

### 1. Menggabungkan class Tailwind dengan template literal mentah

```tsx
// Pseudo-code, tidak untuk dijalankan
export function BadButton({ className = '', children }: { className?: string; children: string }) {
  return <button className={`rounded-md bg-slate-900 px-4 py-2 text-white ${className}`}>{children}</button>;
}
```

**Akibatnya:** Saat pemanggil mengirim `className="px-2 bg-red-700"`, browser tetap memuat `px-4` dan `bg-slate-900` bersamaan dengan `px-2` dan `bg-red-700`. Pemenang ditentukan oleh urutan aturan di file CSS output Tailwind, bukan oleh posisi class di JSX — menghasilkan bug tampilan yang acak dan sulit direproduksi.

```tsx
// Kode benar: twMerge menyelesaikan konflik utilitas secara deterministik
export function GoodButton({ className, children }: { className?: string; children: string }) {
  return (
    <button
      type="button"
      className={cn('rounded-md bg-slate-900 px-4 py-2 text-white', className)}
    >
      {children}
    </button>
  );
}
```

### 2. Membuat kontrol pilihan slot dari `<div>` tanpa roving tabindex

```tsx
// Pseudo-code, tidak untuk dijalankan
<div className="flex gap-2">
  {slots.map((slot) => (
    <div key={slot.id} onClick={() => selectSlot(slot)} className="cursor-pointer rounded border p-2">
      {slot.label}
    </div>
  ))}
</div>
```

**Akibatnya:** Tombol `Tab` melompati seluruh pilihan slot seolah-olah tidak ada kontrol interaktif di halaman tersebut. Pengguna screen reader pun hanya melihat teks biasa tanpa informasi apakah slot tersebut dapat dipilih atau sedang aktif.

```tsx
// Kode benar: button semantik di dalam radiogroup dengan roving tabindex
<div role="radiogroup" aria-label="Pilih slot jadwal AntreRapi" className="flex gap-2">
  {slots.map((slot, index) => {
    const isSelected = slot.id === selectedId;
    return (
      <button
        key={slot.id}
        type="button"
        role="radio"
        aria-checked={isSelected}
        tabIndex={isSelected ? 0 : -1}
        onClick={() => onSelect(slot)}
        onKeyDown={(e) => handleKeyDown(e, index)}
      >
        {slot.label}
      </button>
    );
  })}
</div>
```

### 3. Menghapus cincin fokus global dan memakai teks berkontras rendah

```css
/* Pseudo-code, tidak untuk dijalankan */
button:focus {
  outline: none;
}

.muted-hint {
  color: #cbd5e1;
  background-color: #ffffff;
}
```

**Akibatnya:** Pengguna keyboard kehilangan jejak posisi kursor aktif di tengah form penjadwalan padat, dan rasio kontras `#cbd5e1` di atas `#ffffff` (sekitar `1.5:1`) gagal total pada audit WCAG 2.2 AA (`4.5:1`).

```css
/* Kode benar: indikator fokus hanya saat focus-visible dan kontras token memadai */
button:focus-visible {
  outline: 2px solid var(--color-brand-primary);
  outline-offset: 2px;
}

.muted-hint {
  color: #475569; /* rasio kontras > 7:1 di atas #ffffff */
  background-color: #ffffff;
}
```

### 4. Membungkus `<Button>` di dalam `Dialog.Trigger` tanpa `asChild`

```tsx
// Pseudo-code, tidak untuk dijalankan
<Dialog.Trigger>
  <Button variant="primary">Konfirmasi slot 09:00</Button>
</Dialog.Trigger>
```

**Akibatnya:** DOM me-render elemen `<button>` bersarang di dalam `<button>`. Struktur HTML ini tidak valid, memicu peringatan hydration atau validasi aksesibilitas, menyebabkan area fokus ganda (*double tab stop*), serta bisa membuat event klik tidak konsisten antar-browser.

```tsx
// Kode benar: delegasikan atribut ARIA & handler langsung ke Button lewat asChild
<Dialog.Trigger asChild>
  <Button variant="primary">Konfirmasi slot 09:00</Button>
</Dialog.Trigger>
```

---

## Di dunia nyata

Di lingkungan produk SaaS operasional multi-tenant seperti **AntreRapi Console** — tempat ratusan cabang salon, barbershop, atau klinik mengelola jadwal staf, antrean check-in, dan perubahan slot secara simultan — kualitas design system berdampak langsung pada kecepatan rilis fitur sekaligus keluhan operasional harian.

Pada praktiknya, banyak tim skala menengah awalnya tergiur membangun library komponen dari nol atau membeli paket UI raksasa penuh styling opini. Masalah muncul enam bulan kemudian ketika tenant korporat meminta *theme override* sesuai identitas brand mereka (`klinik-prima.antrerapi.test`), atau ketika tim pengadaan mensyaratkan bukti kepatuhan aksesibilitas **WCAG 2.2 AA**. Dengan memadukan **Tailwind CSS 4.3 `@theme`**, `cva` + `cn()`, dan primitif headless **Radix UI**, tim dapat memenuhi kedua kebutuhan tersebut tanpa meledakkan ukuran bundle JavaScript: seluruh styling dikompilasi menjadi CSS statis ringan di waktu build, sementara perilaku fokus, `Escape`, dan semantik ARIA diwarisi langsung dari primitif yang sudah teruji secara luas.

Di sisi produktivitas resepsionis, pola **roving tabindex** juga terasa dampaknya pada jam sibuk. Ketika antrean di lobi menumpuk, staf meja depan tidak harus bolak-balik menggerakkan tangan dari keyboard ke mouse hanya untuk memindahkan reservasi pelanggan dari slot `09:00` ke `11:00`, menekan `Tab` sekali ke tombol konfirmasi, lalu menekan `Enter` untuk mengesahkan transaksi bernilai `Rp 120.000` dengan pengumuman `role="status"` yang langsung terverifikasi.

---

## Latihan

Seluruh latihan beserta proyek pengujian mandirinya tersedia di folder `solusi/latihan-1` sampai `solusi/latihan-4`. Jalankan `pnpm install --frozen-lockfile && pnpm run typecheck && pnpm test` di masing-masing folder untuk memverifikasi solusi Anda.

1. **[Dasar]** Buat helper `getStatusBadgeClass` memakai `cva` dan `twMerge(clsx(...))` untuk memetakan tiga tone status antrean (`waiting`, `checkedIn`, `cancelled`) dengan default `waiting` (`solusi/latihan-1/`).
   - *Kriteria selesai:* Memanggil `getStatusBadgeClass({ tone: 'checkedIn' }, 'px-4 bg-emerald-200')` menghasilkan string class yang memuat `px-4` dan `bg-emerald-200`, sekaligus membuang `px-2.5` dan `bg-green-100` pada `pnpm test`.
2. **[Dasar]** Implementasikan fungsi `relativeLuminance`, `contrastRatio`, dan `meetsWcagAaNormalText` berdasarkan rumus relative luminance sRGB yang mendukung format `#RGB` maupun `#RRGGBB` serta melempar error yang jelas untuk format hex tidak valid (`solusi/latihan-2/`).
   - *Kriteria selesai:* `contrastRatio('#0f172a', '#f8fafc')` lebih besar dari `15`, `meetsWcagAaNormalText('#0f172a', '#fff')` bernilai `true`, `meetsWcagAaNormalText('#cbd5e1', '#ffffff')` bernilai `false`, dan input `'#zzz'` melempar error berpesan tidak valid di `pnpm test`.
3. **[Menengah]** Bangun komponen `RovingSlotGroup` untuk daftar slot `['09:00', '10:00', '11:00']` di dalam `role="radiogroup"` yang menangani navigasi `ArrowRight`, `ArrowDown`, `ArrowLeft`, `ArrowUp`, `Home`, dan `End` (`solusi/latihan-3/`).
   - *Kriteria selesai:* `tabIndex={0}` dan `document.activeElement` berpindah presisi mengikuti tombol panah, melakukan wrap dari ujung awal ke akhir (dan sebaliknya), serta melompat ke `09:00` pada `Home` dan `11:00` pada `End` di `pnpm test`.
4. **[Tantangan]** Implementasikan komponen `CancelBookingDialog` berbasis `@radix-ui/react-dialog` lengkap dengan `Dialog.Trigger asChild`, `Dialog.Title`, `Dialog.Description`, penutupan lewat tombol `Escape`, tombol batal (`Dialog.Close`), dan pengumuman status pembatalan di `role="status"` (`solusi/latihan-4/`).
   - *Kriteria selesai:* Mengklik tombol pemicu menampilkan elemen `role="dialog"`, menekan `Escape` menutup dialog tanpa membatalkan reservasi, dan mengklik `Ya, batalkan` menutup dialog sekaligus menampilkan teks `Reservasi AR-404 dibatalkan.` di elemen `role="status"` pada `pnpm test`.

---

## Ringkasan

- **Tailwind CSS 4.3** mengusung konfigurasi CSS-first lewat `@tailwindcss/vite` dan blok `@theme`, sehingga design tokens semantik otomatis tersedia sebagai CSS custom properties sekaligus utility class tanpa overhead runtime.
- Kombinasi **`cva`**, **`clsx`**, dan **`tailwind-merge`** dalam helper `cn()` memastikan varian komponen terketik ketat dan override `className` dari pemanggil selalu menang secara deterministik.
- Pola **Headless UI** dengan kepemilikan kode (`@radix-ui/react-dialog`) memisahkan logika aksesibilitas kompleks (portal, focus trap, `Escape`, pengembalian fokus, relasi ARIA) dari styling visual milik tim Anda.
- Gunakan `asChild` pada `Dialog.Trigger` dan `Dialog.Close` saat membungkus komponen `Button` agar DOM tidak me-render elemen `<button>` bersarang.
- Terapkan **roving tabindex** (`tabIndex={0}` hanya untuk item aktif, lainnya `-1`) bersama `ArrowRight`/`ArrowLeft`/`ArrowUp`/`ArrowDown`/`Home`/`End` pada kelompok kontrol `radiogroup`.
- Verifikasi rasio kontras warna secara matematis menggunakan rumus **relative luminance sRGB** agar seluruh teks normal memenuhi batas minimal **WCAG 2.2 AA (`>= 4.5:1`)** serta jaga node `role="status"` tetap terpasang di DOM memakai `sr-only`.
- Meninggalkan **CSS-in-JS runtime** ke CSS compile-time menghilangkan beban serialisasi style di main thread, memangkas bundle JavaScript, dan membuat komponen siap untuk arsitektur React 19 modern.

---

## Referensi resmi

- [Tailwind CSS v4 Documentation (`@theme` & Theme Variables)](https://tailwindcss.com/docs/theme)
- [Radix UI Dialog Primitives](https://www.radix-ui.com/primitives/docs/components/dialog)
- [W3C WAI-ARIA Authoring Practices · Roving Tabindex](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/#kbd_roving_tabindex)
- [W3C WCAG 2.2 · Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- [MDN Web Docs · ARIA Live Regions](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions)
- [React Documentation · `ref` as a Prop (React 19)](https://react.dev/blog/2024/12/05/react-19#ref-as-a-prop)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M2):

- [ ] Token `@theme` Tailwind CSS 4.3, helper `cn()`, dan komponen `Button` berbasis `cva` terpasang secara konsisten di layar konsol AntreRapi (`*.antrerapi.test`).
- [ ] Modal konfirmasi, check-in, dan reschedule memakai primitif headless Radix UI Dialog dengan focus trap, penutupan `Escape`, pengembalian fokus ke pemicu, dan pengumuman `role="status"`.
- [ ] Pemilih slot jadwal mendukung navigasi keyboard panah/`Home`/`End` (roving tabindex) dan seluruh kombinasi warna teks normal lulus audit kontras WCAG 2.2 AA (`>= 4.5:1`).

---

← [09 · Integrasi API, caching & anti-corruption layer](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [11 · Real-time UI: SSE, WebSocket & backpressure](../11-realtime-ui-sse-websocket-dan-backpressure/README.md) →
