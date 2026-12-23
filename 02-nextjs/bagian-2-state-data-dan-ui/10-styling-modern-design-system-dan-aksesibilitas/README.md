# Modul 10 · Styling Modern, Design System & Aksesibilitas

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±4 jam  
> **Prasyarat:** Memahami Server/Client boundary serta pola Tailwind CSS dan WCAG 2.2 AA dasar.

Modul ini memandu kita merancang fondasi visual dan aksesibilitas aplikasi Next.js 16.5 berbasis [App Router](../../../05-lampiran/glosarium.md#app-router) yang tetap ringan di browser dengan memaksimalkan [Server Component](../../../05-lampiran/glosarium.md#server-component). Anda akan menyusun design system dengan [Tailwind CSS](../../../05-lampiran/glosarium.md#tailwind-css) v4.3, tipografi bebas pergeseran tata letak ([CLS](../../../05-lampiran/glosarium.md#cls)) melalui `next/font`, tema gelap bebas kedip (FOUC), serta interaksi keyboard dan [ARIA](../../../05-lampiran/glosarium.md#aria) sesuai standar [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi [Tailwind CSS](../../../05-lampiran/glosarium.md#tailwind-css) v4.3 (`@tailwindcss/postcss` dan blok `@theme`) serta membangun primitif komponen menggunakan [Class Variance Authority (`cva`)](../../../05-lampiran/glosarium.md#cva) dan `tailwind-merge` tanpa memaksa seluruh design system menjadi [Client Component](../../../05-lampiran/glosarium.md#client-component).
2. Membedakan batas eksekusi styling build-time terhadap CSS-in-JS runtime, termasuk dampaknya terhadap ukuran bundle JavaScript dan mekanisme [Streaming SSR / Suspense](../../../05-lampiran/glosarium.md#streaming-ssr).
3. Mengonfigurasi tipografi self-hosted bebas [CLS](../../../05-lampiran/glosarium.md#cls) menggunakan `next/font/google` maupun `next/font/local` beserta CSS variable pada `RootLayout`.
4. Membuat mekanisme dark mode bebas flash-of-unstyled-content (FOUC) dengan skrip sinkron inline, fallback `prefers-color-scheme`, dan penggunaan `suppressHydrationWarning` yang tepat sasaran.
5. Menguji komponen dialog dan kontrol tema yang patuh pada [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA menggunakan Vitest 5 dan Testing Library untuk memastikan navigasi keyboard, pengembalian fokus, dan semantik [ARIA](../../../05-lampiran/glosarium.md#aria) bekerja benar.
6. Men-debug dan memigrasi pola styling legacy dari Pages Router (`pages/_document.tsx`, `ServerStyleSheet`, dan CSS Modules klasik) ke arsitektur Tailwind CSS v4.3 di App Router.

## Konsep

### Masalah yang diselesaikan

Saat tim mengembangkan platform e-commerce dan editorial seperti NusaMarket, masalah styling dan aksesibilitas jarang muncul di hari pertama. Masalah baru terasa tajam ketika katalog bertambah menjadi ratusan kartu produk, tim desain meminta konsistensi tema terang-gelap, dan tim produk menjalankan promosi flash sale dengan trafik mobile tinggi.

Empat kegagalan arsitektur paling sering muncul pada tahap itu. Pertama, library styling runtime seperti `styled-components` atau Emotion menyuntikkan tag `<style>` dari JavaScript di browser sehingga memperbesar bundle client, memaksa banyak komponen visual diberi `"use client"`, dan berbenturan dengan pengiriman chunk [Streaming SSR / Suspense](../../../05-lampiran/glosarium.md#streaming-ssr). Kedua, pemuatan font eksternal lewat `<link>` pihak ketiga memicu perubahan ukuran teks mendadak saat file `.woff2` selesai diunduh, menaikkan skor [CLS](../../../05-lampiran/glosarium.md#cls) dan menggeser tombol beli tepat ketika pengguna hendak mengetuknya.

Ketiga, tema gelap yang baru dibaca di dalam `useEffect` selalu menampilkan layar terang sesaat sebelum berkedip menjadi gelap ketika pengguna me-refresh halaman. Keempat, kontrol visual yang tampak rapi bagi pengguna mouse sering rusak total bagi pengguna keyboard dan screen reader: tombol dibuat dari `<div>`, modal tidak bisa ditutup lewat tombol `Escape`, fokus melompat hilang ke atas halaman setelah modal ditutup, atau perubahan status transaksi tidak diumumkan lewat `aria-live`.

Modul ini menjawab keempat masalah tersebut sekaligus dengan satu prinsip utama: pindahkan keputusan styling, token warna, dan metrik font ke build-time serta server, lalu isolasi logika interaktif dan manajemen fokus hanya di pulau Client Component yang benar-benar membutuhkannya.

### Arsitektur design system server-first dengan Tailwind CSS 4.3 dan `cva`

Dalam arsitektur [RSC](../../../05-lampiran/glosarium.md#rsc), setiap file komponen secara default adalah [Server Component](../../../05-lampiran/glosarium.md#server-component). Komponen UI presentasional seperti `Button`, `Badge`, atau `Card` umumnya tidak memegang state lokal, tidak mendaftarkan event listener internal, dan tidak menyentuh `window` atau `document`. Jika Anda menaruh `"use client"` hanya demi memakai helper varian CSS atau objek style dinamis, Anda secara tidak perlu mengirim kode definisi varian itu ke browser untuk di-parse dan di-hydrate.

Pendekatan server-first memanfaatkan Tailwind CSS v4.3 yang seluruh utilitasnya di-compile oleh `@tailwindcss/postcss` menjadi satu stylesheet statis di waktu build. Untuk memetakan properti komponen bertipe aman (misalnya `variant="primary"` atau `variant="outline"`), kita memakai [Class Variance Authority (`cva`)](../../../05-lampiran/glosarium.md#cva). Karena `cva` hanyalah fungsi murni pembuat string kelas CSS tanpa dependensi hook React, fungsi itu berjalan aman di server maupun di client.

Ketika pemanggil komponen ingin menimpa satu utilitas spesifik—misalnya mengubah padding horizontal `px-4` menjadi `px-8`—penggabungan string biasa menghasilkan `px-4 px-8`. Di CSS, urutan kemunculan deklarasi di dalam stylesheet hasil build (bukan urutan nama kelas di atribut `class`) menentukan aturan mana yang menang. Artinya, `px-4` bisa tetap mengalahkan `px-8` secara diam-diam. Helper `cn()` menggabungkan `clsx` (untuk kondisi boolean, array, dan nilai falsy) dengan `tailwind-merge` (untuk mengenali konflik grup utilitas Tailwind dan menyimpan hanya kelas terakhir).

```mermaid
flowchart TD
    CSS["globals.css (@import tailwindcss + @theme)"] --> Layout["RootLayout (next/font + theme script)"]
    Layout --> Page["HomePage (Server Component)"]
    Page --> ServerBtn["Button (cva + twMerge, Server)"]
    Page --> ClientToggle["ThemeToggle (Client Component)"]
    Page --> ClientDialog["PromoDialog (role=dialog, Escape)"]
    ServerBtn --> Out["HTML statis + CSS ter-compile"]
    ClientToggle --> Island["Hydration selektif (DOM theme & ARIA)"]
    ClientDialog --> Island
```

Diagram di atas menunjukkan pembagian batas tanggung jawab di modul ini. Seluruh token dari `globals.css` dan primitif `Button` diselesaikan sebelum respons dikirim ke browser. Hanya `ThemeToggle` dan `PromoDialog` yang melewati proses [hydration](../../../05-lampiran/glosarium.md#hydration) karena keduanya membutuhkan state lokal, `localStorage`, serta keyboard event listener.

Trade-off yang perlu Anda sadari adalah bahwa `tailwind-merge` membawa tabel pemetaan kelas Tailwind di runtime saat dieksekusi di Client Component. Untuk komponen Server murni seperti `Button` yang hanya dipakai di Server Component, ongkos itu nol byte di bundle client. Jika banyak Client Component besar mengimpor `cn()`, ukurannya tetap jauh lebih kecil dibandingkan runtime CSS-in-JS penuh, namun tim tetap perlu memantau [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) dan menghindari penggabungan kelas dinamis dengan string concatenation acak seperti `` `bg-${color}-500` `` yang tidak bisa dideteksi scanner statis Tailwind.

### Token desain, `@theme`, dan Cascade Layers

Tailwind CSS v4 mengubah cara konfigurasi dari berkas JavaScript `tailwind.config.js` ke pendekatan CSS-first. Melalui direktif `@import "tailwindcss";` dan blok `@theme`, semua [design tokens](../../../05-lampiran/glosarium.md#design-tokens) dideklarasikan langsung sebagai [CSS Custom Properties](../../../05-lampiran/glosarium.md#css-custom-properties). Di balik layar, compiler Tailwind otomatis menghasilkan kelas utilitas yang sesuai sekaligus menaruh variabel tersebut di `:root`.

Sebagai contoh, mendefinisikan `--color-brand: #0f766e;` di dalam `@theme` langsung membuka utilitas `bg-brand`, `text-brand`, `border-brand`, hingga modifier transparansi seperti `bg-brand/10`. Keuntungan utamanya adalah satu sumber kebenaran: nilai yang sama dapat dibaca oleh kelas Tailwind, grafik SVG, maupun aturan CSS kustom tanpa sinkronisasi ganda antara file JS dan CSS.

```css
/* Contoh konseptual token semantik lintas tema terang dan gelap */
@theme {
  --color-surface-canvas: var(--surface-canvas);
  --color-surface-card: var(--surface-card);
  --color-ink-primary: var(--ink-primary);
}

:root {
  --surface-canvas: #ffffff;
  --surface-card: #f8fafc;
  --ink-primary: #0f172a;
}

:root[data-theme="dark"] {
  --surface-canvas: #020617;
  --surface-card: #0f172a;
  --ink-primary: #f8fafc;
}
```

Perhatikan pemisahan antara token primitif (skala warna mentah seperti `#0f766e`) dan token semantik (peran UI seperti `--surface-card` atau `--color-brand-foreground`). Saat NusaMarket mengganti identitas kampanye musiman atau mendukung mode kontras tinggi, komponen cukup merujuk token semantik sehingga tidak ada satu pun file TSX yang perlu disisir ulang untuk mengganti `bg-white` atau `text-slate-900`.

Tailwind v4 juga bertumpu pada [Cascade layers (`@layer`)](../../../05-lampiran/glosarium.md#cascade-layers) bawaan browser (`@layer theme`, `@layer base`, `@layer components`, `@layer utilities`). Mekanisme ini menyelesaikan konflik [specificity](../../../05-lampiran/glosarium.md#specificity) secara deterministik tanpa perang `!important`. Gaya reset berada di lapisan terbawah, kelas komponen berada di tengah, dan utilitas berada di lapisan teratas sehingga selalu dapat meng-override styling dasar bila diperlukan. Ketika tim menulis CSS kustom di luar `@layer`, aturan unlayered selalu menang atas semua `@layer`—detail penting yang sering mengejutkan developer saat bermigrasi dari CSS global lama.

### Optimasi tipografi bebas CLS dengan `next/font`

Setiap font web yang diunduh dari jaringan eksternal mengubah [Critical Rendering Path (CRP)](../../../05-lampiran/glosarium.md#crp). Jika browser me-render teks memakai font sistem terlebih dahulu lalu menukarnya saat file font selesai di-fetch, lebar huruf dan tinggi baris bisa berubah sehingga mendorong paragraf atau kartu di bawahnya. Pergeseran visual itulah yang diukur sebagai [CLS](../../../05-lampiran/glosarium.md#cls), salah satu metrik utama [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals).

Modul `next/font/google` dan `next/font/local` mengatasi dua masalah sekaligus: privasi/latensi jaringan serta metrik fallback. Pada waktu build, Next.js mengunduh file font (atau membaca `.woff2` lokal dari repository), menyimpannya sebagai aset statis origin yang sama (self-hosted), dan tidak pernah mengirim request runtime ke domain eksternal Google Fonts. Selain itu, Next.js menghitung rasio ukuran huruf berdasarkan metadata font dan membuat aturan `@font-face` fallback otomatis menggunakan properti `size-adjust`, `ascent-override`, dan `descent-override`. Hasilnya, ruang yang ditempati teks fallback nyaris identik dengan font akhir sehingga lonjakan layout dapat ditekan mendekati nol.

Penggunaan opsi `variable: '--font-jakarta'` bersama `className={plusJakarta.variable}` pada elemen `<html>` adalah pola paling bersih untuk dipadukan dengan Tailwind v4. Variabel CSS tersebut disambungkan ke blok `@theme` di `globals.css` melalui `--font-sans: var(--font-jakarta), ui-sans-serif, system-ui, sans-serif;`. Dengan cara ini, kelas `font-sans` langsung mewarisi font self-hosted dan fallback sistem tanpa menyematkan nama keluarga font hash internal Next.js di komponen.

Pilihan antara `next/font/google` dan `next/font/local` bergantung pada kendala operasional: `next/font/google` nyaman untuk prototipe dan font open-source populer selama runner CI diizinkan mengakses internet, sedangkan `next/font/local` wajib menjadi pilihan saat CI/Docker berjalan di jaringan tertutup (air-gapped) atau saat perusahaan memakai lisensi font korporat berbayar. Opsi `display: 'swap'` mencegah teks menghilang tak terlihat terlalu lama pada jaringan seluler lambat, sementara `subsets: ['latin']` membatasi ukuran file yang di-load agar tetap mendukung metrik [LCP](../../../05-lampiran/glosarium.md#lcp) yang sehat.

### Dark mode bebas FOUC, `suppressHydrationWarning`, dan keamanan CSP

Agar browser me-render warna latar yang tepat pada paint pertama, keputusan tema (`light` atau `dark`) harus sudah diterapkan pada DOM sebelum konten `<body>` digambar. Jika logika pembacaan [Web Storage](../../../05-lampiran/glosarium.md#web-storage) (`localStorage`) diletakkan di dalam `useEffect`, urutan eksekusinya terlambat: browser menampilkan HTML server terlebih dahulu, mengunduh JavaScript, melakukan [hydration](../../../05-lampiran/glosarium.md#hydration), baru kemudian menjalankan effect dan mengubah tema. Hasilnya adalah kedipan putih yang mengganggu mata pengguna mode gelap.

Solusi standar adalah menyisipkan skrip inline sinkron yang sangat pendek di dalam `RootLayout` agar dieksekusi segera saat parser HTML membacanya, sebelum elemen utama halaman selesai di-render. Skrip itu memeriksa nilai tersimpan (dibungkus `try/catch` karena akses `localStorage` bisa melempar `SecurityError` pada mode privat ketat atau iframe lintas origin), memvalidasi nilainya secara ketat hanya menerima `'dark'` atau `'light'`, lalu menyetel `document.documentElement.dataset.theme`.

Karena server tidak mengetahui isi `localStorage` milik browser, HTML awal dari server tidak memiliki atribut `data-theme`, sementara sebelum React mulai hydration, skrip inline sudah menambahkan `data-theme="dark"` pada `<html>`. Tanpa perlindungan khusus, React akan mencatat [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch). Di sinilah prop `suppressHydrationWarning` dipasang secara spesifik pada elemen `<html>`. Perlu dicatat bahwa atribut React ini bersifat shallow (hanya satu level pada elemen tempat ia ditulis) dan tidak menyembunyikan ketidaksesuaian pada elemen anak.

Dari sisi keamanan, penggunaan `<script dangerouslySetInnerHTML={{ ... }} />` perlu diselaraskan dengan kebijakan [CSP](../../../05-lampiran/glosarium.md#csp). Jika produksi menerapkan `script-src 'self'` tanpa `'unsafe-inline'`, skrip inisialisasi tema akan diblokir browser kecuali Anda memberikan atribut `nonce` dinamis per request (misalnya diteruskan dari `proxy.ts` melalui header) atau mendaftarkan hash SHA-256 isi skrip statis tersebut di header CSP. Opsi hash SHA-256 sangat menarik untuk skrip tema statis karena tidak menonaktifkan static prerendering atau [PPR](../../../05-lampiran/glosarium.md#ppr) pada halaman katalog.

```ts
// Contoh konseptual sinkronisasi tema dengan validasi defensif dan fallback sistem
export function readSystemOrStoredTheme(raw: string | null, prefersDark: boolean): 'light' | 'dark' {
  if (raw === 'dark' || raw === 'light') return raw;
  return prefersDark ? 'dark' : 'light';
}
```

### Aksesibilitas WCAG 2.2 AA pada pulau Client dan Streaming SSR

Aksesibilitas bukan lapisan kosmetik yang ditempelkan menjelang rilis, melainkan kontrak perilaku bagi seluruh pengguna, termasuk pengguna keyboard, pembaca layar (screen reader), perangkat dengan pembesaran layar 200%, serta pengguna dengan sensitivitas gerak. Target kita adalah kepatuhan [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 level AA.

Fondasi pertama adalah [Semantic HTML](../../../05-lampiran/glosarium.md#semantic-html) dan [Landmark HTML](../../../05-lampiran/glosarium.md#landmark-html). Elemen `<main id="main-content">` memberi tahu teknologi bantu di mana konten inti dimulai, sedangkan [Skip link](../../../05-lampiran/glosarium.md#skip-link) di awal `<body>` memakai utilitas `sr-only focus:not-sr-only`. Secara visual ia tersembunyi, tetapi begitu pengguna menekan tombol `Tab` pertama kali, tautan ini muncul agar mereka bisa langsung melompati puluhan tautan navigasi header menuju konten utama.

Fondasi kedua adalah indikator fokus visual yang jelas. Memakai `focus-visible:outline-2 focus-visible:outline-offset-2` alih-alih menghapus outline memberi umpan balik fokus bagi pengguna keyboard tanpa memunculkan garis kotak mencolok saat pengguna mouse mengklik tombol. Selain itu, warna teks terhadap latar belakang harus dihitung berdasarkan [relative luminance](../../../05-lampiran/glosarium.md#relative-luminance): rasio kontras minimal 4.5:1 untuk teks normal dan 3:1 untuk teks besar serta komponen UI interaktif.

Fondasi ketiga menyangkut pola interaksi dinamis seperti modal dialog dan kontrol toggle:

- **Dialog modal:** harus membawa `role="dialog"`, `aria-modal="true"`, dan nama aksesibel via `aria-labelledby` (yang terhubung ke heading menggunakan `useId()` agar ID selalu unik saat SSR maupun render ulang). Saat terbuka, menekan tombol `Escape` harus menutup dialog dan mengembalikan fokus ke tombol pemicu (`triggerRef.current?.focus()`). Pada aplikasi produksi dengan banyak input di dalam modal, lengkapi pula dengan [focus trap](../../../05-lampiran/glosarium.md#focus-trap) atau gunakan primitif [Headless UI](../../../05-lampiran/glosarium.md#headless-ui) teruji seperti Radix UI Dialog atau elemen `<dialog>` native.
- **Tombol toggle:** tombol yang mengubah mode (misalnya `ThemeToggle`) menyatakan statusnya melalui `aria-pressed={theme === 'dark'}`, bukan hanya mengandalkan perubahan warna ikon.
- **Live region dan Streaming SSR:** saat data baru selesai di-stream melewati batas `<Suspense>` atau status sistem berubah tanpa berpindah halaman, screen reader tidak otomatis membacakan node baru kecuali terbungkus region `aria-live="polite"`. Gunakan nilai `polite` untuk pembaruan non-kritis (misalnya konfirmasi filter atau status keranjang) dan simpan `assertive` khusus untuk error mendesak yang perlu memutus pembacaan saat itu juga.

Untuk elemen animasi transisi panel atau skeleton shimmer, selalu hormati preferensi sistem pengguna dengan [prefers-reduced-motion](../../../05-lampiran/glosarium.md#prefers-reduced-motion) (di Tailwind tersedia modifier `motion-reduce:transition-none` atau `motion-reduce:animate-none`). Sedangkan untuk tata letak kartu produk yang harus beradaptasi terhadap lebar kolom sidebar maupun grid utama, pertimbangkan [Container query (`@container`)](../../../05-lampiran/glosarium.md#container-query) dan [Subgrid](../../../05-lampiran/glosarium.md#subgrid) agar tinggi footer tombol beli pada satu baris kartu selalu sejajar lurus.

### Legacy Bridge Note

Tim yang masih memelihara codebase Next.js berbasis Pages Router umumnya terbiasa dengan berkas `pages/_document.tsx` untuk menyuntikkan `<link>` Google Fonts, skrip tema, serta registry SSR dari library [CSS-in-JS](../../../05-lampiran/glosarium.md#css-in-js) seperti `ServerStyleSheet` milik `styled-components` atau `extractCriticalToChunks` milik Emotion. Pola tersebut bekerja pada model render monolitik `renderPage`, tetapi menjadi hambatan serius ketika bermigrasi ke App Router dan [RSC](../../../05-lampiran/glosarium.md#rsc).

| Aspek | Pola Legacy (Pages Router) | Pola Modern (Next.js 16 App Router) |
|---|---|---|
| Shell HTML & skrip tema | `pages/_document.tsx` (`<Html>`, `<Head>`, `<Main>`) | `src/app/layout.tsx` (`RootLayout` + `suppressHydrationWarning`) |
| Optimasi font | `<link href="https://fonts.googleapis.com/...">` manual | `next/font/google` atau `next/font/local` (self-hosted, CSS variable) |
| Mesin styling SSR | `ServerStyleSheet` / Emotion registry runtime | Tailwind CSS v4.3 statis via `@tailwindcss/postcss` & `@theme` |
| Scoping gaya legacy | CSS Modules (`.module.css`) atau `styled.div` | Utilitas Tailwind + varian `cva` + `tailwind-merge` |
| Kompatibilitas Streaming | Rentan FOUC atau kehilangan CSS pada chunk terpisah | CSS statis otomatis tersedia sebelum chunk HTML di-stream |

Jika repository Anda masih memiliki komponen yang memakai CSS Modules legacy, Anda tidak perlu menulis ulang ratusan berkas dalam satu pull request. Strategi migrasi bertahap yang aman adalah memindahkan konfigurasi font dan skrip tema terlebih dahulu ke `src/app/layout.tsx`, mengaktifkan `@tailwindcss/postcss` untuk fitur baru dan komponen primitif di `src/components/ui/`, lalu menandai pemakaian `ServerStyleSheet` atau `_document` memakai auditor statis di CI (seperti yang Anda kerjakan pada Latihan 4). CSS Modules tetap dapat berjalan berdampingan sementara waktu selama tidak bertabrakan dengan aturan global di luar `@layer`.

## Praktik

Pada bagian praktik ini, kita membedah implementasi nyata di folder `./kode/`. Setiap blok kode file berikut diambil langsung dari source code modul agar Anda dapat mencocokkan penjelasan arsitektur dengan berkas yang di-test.

### Langkah 1 · Konfigurasi PostCSS dan design tokens di `globals.css`

Langkah pertama adalah mengaktifkan compiler Tailwind CSS v4.3 melalui plugin `@tailwindcss/postcss` tanpa lagi membutuhkan berkas konfigurasi JavaScript terpisah.

```js
// File: postcss.config.mjs
export default {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};
```

Selanjutnya, `globals.css` memuat seluruh layer Tailwind dan mendefinisikan token semantik merek NusaMarket beserta referensi variabel font `--font-jakarta` yang akan disuntikkan oleh `RootLayout`.

```css
/* File: src/app/globals.css */
@import "tailwindcss";

@theme {
  --color-brand: #0f766e;
  --color-brand-foreground: #ffffff;
  --font-sans: var(--font-jakarta), ui-sans-serif, system-ui, sans-serif;
}
```

Perhatikan bagaimana `--color-brand` (`#0f766e`, hijau teal tua) dipasangkan dengan `--color-brand-foreground` (`#ffffff`). Kontras keduanya berada di atas batas minimum 4.5:1 sehingga tombol utama tetap terbaca jelas oleh pengguna dengan penurunan ketajaman visual.

### Langkah 2 · Membangun helper `cn()` dan komponen `Button` server-compatible

Kita mengisolasi utilitas penggabungan kelas di `src/lib/cn.ts`. Memisahkan helper ini mempermudah reuse di seluruh komponen primitif maupun fitur.

```ts
// File: src/lib/cn.ts
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
```

Dengan helper tersebut, komponen `Button` di `src/components/ui/button.tsx` mendefinisikan varian visual menggunakan `cva`, mempertahankan seluruh atribut HTML native `<button>` melalui `ButtonHTMLAttributes<HTMLButtonElement>`, dan menyematkan indikator fokus `focus-visible:outline-2 focus-visible:outline-offset-2`. Perhatikan tidak adanya `"use client"` di baris pertama file ini.

```tsx
// File: src/components/ui/button.tsx
import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-brand-foreground hover:opacity-90',
        outline: 'border border-slate-300 bg-transparent text-slate-900',
      },
    },
    defaultVariants: {
      variant: 'primary',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant }), className)} {...props} />;
}
```

Jika pemanggil menulis `<Button variant="outline" className="px-8">`, `tailwind-merge` otomatis membuang `px-4` dari `buttonVariants` dan hanya menyisakan `px-8`, menjaga hasil DOM tetap bersih tanpa konflik CSS.

### Langkah 3 · RootLayout dengan `next/font`, skrip tema inline, dan skip link

Di `src/app/layout.tsx`, kita menyatukan tiga tanggung jawab shell dokumen global: pemuatan font self-hosted `Plus_Jakarta_Sans`, penyisipan `THEME_INIT_SCRIPT` sebelum browser me-render isi `<body>`, serta tautan skip-to-content untuk navigasi keyboard.

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jakarta',
});

const THEME_INIT_SCRIPT = `
try {
  var t = localStorage.getItem('nusamarket.theme');
  if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t;
} catch (e) {}
`;

export const metadata: Metadata = {
  title: 'Modul 10 Next.js — Design System & Aksesibilitas',
  description: 'Tailwind CSS 4.3, next/font/google, FOUC-free dark mode, dan WCAG 2.2 AA',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={plusJakarta.variable} suppressHydrationWarning>
      <body className="font-sans">
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <a href="#main-content" className="sr-only focus:not-sr-only">
          Langsung ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
```

Atribut `lang="id"` penting agar screen reader memilih intonasi dan aturan pengucapan bahasa Indonesia saat membacakan halaman. Sementara itu, `THEME_INIT_SCRIPT` secara sengaja ditulis dalam sintaks ES5 sederhana (`var`) dan hanya memproses whitelist string `'dark'` atau `'light'` agar aman dari nilai korup di `localStorage`.

### Langkah 4 · Menyusun halaman Server Component dan pulau interaktif

Halaman utama `src/app/page.tsx` tetap berupa Server Component. Ia merangkai `<main id="main-content">` (target dari skip link), tombol server-compatible `Button`, dua Client Component kecil (`ThemeToggle` dan `PromoDialog`), serta paragraf status ber-atribut `aria-live="polite"`.

```tsx
// File: src/app/page.tsx
import { PromoDialog } from '../components/promo-dialog';
import { ThemeToggle } from '../components/theme-toggle';
import { Button } from '../components/ui/button';

export default function HomePage() {
  return (
    <main id="main-content" className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-bold">NusaMarket · Design System & Aksesibilitas (M10)</h1>
      <div className="mt-4 flex gap-3">
        <Button variant="primary">Jelajahi Katalog</Button>
        <ThemeToggle />
        <PromoDialog />
      </div>
      <p aria-live="polite" className="mt-4 text-sm">
        Status sistem siap menerima interaksi keyboard dan screen reader.
      </p>
    </main>
  );
}
```

Di `src/components/theme-toggle.tsx`, perubahan tema memperbarui state React, atribut `document.documentElement.dataset.theme`, dan `localStorage` dalam blok `try/catch`. Atribut `aria-pressed={theme === 'dark'}` mengomunikasikan keadaan aktif tombol kepada teknologi bantu.

```tsx
// File: src/components/theme-toggle.tsx
'use client';

import { useState } from 'react';

export function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  function toggle() {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem('nusamarket.theme', next);
    } catch {
      // Abaikan saat storage tidak tersedia.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={theme === 'dark'}
      data-testid="theme-toggle"
    >
      Tema: {theme === 'dark' ? 'Gelap' : 'Terang'}
    </button>
  );
}
```

Catatan penting: pada implementasi produksi penuh, state awal `ThemeToggle` sebaiknya disinkronkan dengan `document.documentElement.dataset.theme` setelah mount (atau lewat store tema ringan) agar label tombol selalu akurat bila pengguna membuka halaman langsung dalam mode gelap tersimpan. Di demo minimal ini, fokus utamanya adalah membuktikan pembaruan DOM serta kontrak `aria-pressed`.

### Langkah 5 · Dialog promo aksesibel keyboard dan pengembalian fokus

Komponen `src/components/promo-dialog.tsx` menampilkan pola modal aksesibel minimal tanpa library eksternal. Ia menghasilkan ID judul unik dengan `useId()` untuk dihubungkan ke `aria-labelledby`, menandai pemicu dengan `aria-haspopup="dialog"`, menutup modal saat tombol `Escape` ditekan, dan mengembalikan fokus ke tombol pemicu melalui `triggerRef.current?.focus()`.

```tsx
// File: src/components/promo-dialog.tsx
'use client';

import { useEffect, useId, useRef, useState } from 'react';

export function PromoDialog() {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        Lihat Detail Promo
      </button>

      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby={titleId} data-testid="promo-dialog">
          <h2 id={titleId}>Promo Kurasi NusaMarket</h2>
          <p>Gratis ongkir untuk pembelian kopi Gayo minimal Rp 150.000.</p>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              triggerRef.current?.focus();
            }}
          >
            Tutup Dialog
          </button>
        </div>
      )}
    </div>
  );
}
```

### Langkah 6 · Verifikasi perilaku dengan Vitest dan Testing Library

Alih-alih menguji nama kelas internal satu per satu secara rapuh, pengujian di `test/design-system-a11y.test.tsx` memanfaatkan peran semantik (`getByRole('button')`, `getByRole('dialog')`) dan simulasi pengguna nyata melalui `@testing-library/user-event`.

```tsx
// File: test/design-system-a11y.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { PromoDialog } from '../src/components/promo-dialog';
import { ThemeToggle } from '../src/components/theme-toggle';
import { Button } from '../src/components/ui/button';

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.theme;
});

describe('Modul 10 Next.js — Tailwind 4.3 Design System & WCAG 2.2 AA', () => {
  it('menggabungkan varian cva dan twMerge pada Server-compatible Button', () => {
    render(
      <Button variant="outline" className="px-8">
        Filter Kopi
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Filter Kopi' });
    expect(btn.className).toContain('px-8');
    expect(btn.className).not.toContain('px-4');
  });

  it('membuka PromoDialog aksesibel dan menutupnya dengan tombol Escape', async () => {
    const user = userEvent.setup();
    render(<PromoDialog />);

    await user.click(screen.getByRole('button', { name: /lihat detail promo/i }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('mengubah data-theme pada documentElement melalui ThemeToggle', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    const toggle = screen.getByTestId('theme-toggle');
    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });
});
```

Perhatikan blok `afterEach` yang membersihkan `document.documentElement.dataset.theme`. Karena DOM bersifat global di jsdom, sisa atribut tema dari satu skenario test dapat mencemari hasil test berikutnya jika tidak di-reset.

### Menjalankan dan menguji

Jalankan perintah berikut di terminal PowerShell dari dalam folder modul (`10-styling-modern-design-system-dan-aksesibilitas`):

```powershell
Set-Location .\kode
pnpm install --frozen-lockfile
pnpm test
```

Keluaran `pnpm test` yang diharapkan:

```text
> nusamarket-m10-tailwind-design-a11y@1.0.0 test
> vitest run

 RUN  v5.1.2 ...

 ✓ test/design-system-a11y.test.tsx (3 tests) 219ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

Untuk menjalankan verifikasi penuh mencakup versi Node.js & pnpm, `next build`, `tsc --noEmit`, seluruh test di `kode/` dan `solusi/latihan-1..4`, pemeriksaan header `File:`, serta pengecekan konfigurasi Tailwind/font/dialog, jalankan skrip `uji.ps1`:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan:

```text
=== Menguji Modul 10 Next.js · Design System & Aksesibilitas ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Tailwind 4.3, next/font/google, Dark Mode & WCAG 2.2 AA terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 10 Next.js).
```

## Konvensi & best practice production

Pada lingkungan production, design system dan aturan aksesibilitas tidak cukup dijaga lewat review manual di pull request. Kebijakan berikut membantu tim menjaga konsistensi saat puluhan engineer berkontribusi pada aplikasi yang sama:

- **Gunakan token semantik di layer komponen, bukan nilai hex mentah.** Bungkus seluruh palet tema terang, gelap, maupun status bisnis (berhasil, menunggu, gagal) ke dalam CSS Custom Properties di `@theme`. Hindari menulis `#0f766e` atau `bg-teal-700` berulang kali di komponen fitur agar perubahan branding atau penyesuaian kontras WCAG cukup dilakukan di satu file.
- **Pertahankan primitif `src/components/ui/` bebas `"use client"` bila tidak membutuhkan API browser.** Komponen seperti `Badge`, `Card`, `Skeleton`, `Button`, dan `Typography` harus tetap berjalan sebagai Server Component. Bila sebuah dialog atau dropdown membutuhkan state, pisahkan trigger/wrapper Client-nya dan kirimkan isi konten berat sebagai prop `children` dari Server Component.
- **Gunakan primitif Headless UI teruji untuk overlay kompleks.** Komponen `PromoDialog` pada modul ini menunjukkan mekanisme dasar `role="dialog"` dan tombol `Escape`. Untuk alur checkout, drawer keranjang, atau combobox filter bertingkat di production, gunakan [Headless UI](../../../05-lampiran/glosarium.md#headless-ui) (seperti Radix UI atau React Aria) agar fitur [focus trap](../../../05-lampiran/glosarium.md#focus-trap), [roving tabindex](../../../05-lampiran/glosarium.md#roving-tabindex), scroll lock, dan interaksi screen reader lintas browser terjamin.
- **Tulis nama kelas Tailwind secara utuh dan statis.** Scanner Tailwind v4 hanya mengenali string utuh pada source code. Gunakan pemetaan objek atau `cva` alih-alih template literal terpotong seperti `` `text-${size}` `` agar utilitas tidak hilang saat production build.
- **Otomatiskan audit aksesibilitas di pipeline CI.** Gabungkan pemeriksaan [Testing Library](../../../05-lampiran/glosarium.md#testing-library) berbasis role dengan alat otomatis seperti `axe-core` (pada Vitest/Playwright) dan lakukan pengujian manual berkala menggunakan keyboard saja (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`).

> [!IMPORTANT]
> **Di production:** Untuk font korporat internal atau lingkungan build Docker/CI yang terisolasi tanpa akses internet publik ke Google Fonts, gunakan `next/font/local` dengan berkas `.woff2` lokal di repository agar build tetap deterministik dan tidak gagal saat jaringan eksternal bermasalah. Jika aplikasi menerapkan header [CSP](../../../05-lampiran/glosarium.md#csp) ketat tanpa `'unsafe-inline'`, sertakan hash SHA-256 atau `nonce` per request untuk skrip inisialisasi dark mode agar tema tetap bebas FOUC tanpa melonggarkan pertahanan XSS.

Selain aspek visual, pastikan setiap nilai uang di tampilan katalog maupun ringkasan promo menggunakan integer Rupiah yang diformat via `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` dan tambahkan kelas `tabular-nums` pada kolom harga atau tabel subtotal agar digit angka sejajar vertikal saat harga berubah.

## Kesalahan umum (anti-pattern)

### 1. Menggabungkan string kelas varian tanpa `tailwind-merge`

Kesalahan ini terlihat sepele karena hasil kelasnya tampak masuk akal di console browser, namun memicu bug visual yang bergantung pada urutan stylesheet build.

```tsx
// Salah: kelas konflik menumpuk (px-4 dan px-8 sama-sama dikirim)
export function BadButton({ className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`px-4 py-2 bg-teal-700 text-white ${className}`} {...props} />;
}
```

**Akibatnya:** saat pemanggil menulis `<BadButton className="px-8" />`, CSS hasil kompilasi bisa meletakkan definisi `.px-4` setelah `.px-8`. Tombol tetap sempit dengan padding lama walaupun `className` sudah diganti.

```tsx
// Benar: gunakan cva + cn() (clsx + tailwind-merge)
export function GoodButton({ className, variant, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant }), className)} {...props} />;
}
```

### 2. Membaca `localStorage` tema di dalam `useEffect`

Banyak engineer menaruh pembacaan tema di hook React karena merasa tidak aman menyentuh DOM sebelum mount.

```tsx
// Salah: tema baru berubah setelah HTML di-render dan di-hydrate
useEffect(() => {
  const saved = window.localStorage.getItem('nusamarket.theme');
  if (saved === 'dark') document.documentElement.dataset.theme = 'dark';
}, []);
```

**Akibatnya:** setiap pengguna dark mode mengalami kilatan layar putih terang (FOUC) selama ratusan milidetik setiap kali memuat ulang halaman, memperburuk persepsi kualitas produk terutama saat dibuka di ruangan gelap.

```tsx
// Benar: jalankan skrip sinkron inline kecil di RootLayout sebelum konten <body>
<html lang="id" suppressHydrationWarning>
  <body>
    <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
    {children}
  </body>
</html>
```

> [!WARNING]
> **Jebakan:** Menambahkan `suppressHydrationWarning` bukan berarti Anda boleh mengabaikan perbedaan struktur DOM antara server dan client. Properti ini hanya berlaku satu level pada elemen target (misalnya atribut `data-theme` pada `<html>`), bukan untuk menyembunyikan mismatch konten anak seperti tanggal lokal, angka acak, atau percabangan `window` di dalam render.

### 3. Menggunakan `<div>` dengan `onClick` alih-alih `<button>` semantik

Developer kerap memakai `<div>` untuk menghindari gaya bawaan tombol browser.

```tsx
// Salah: tidak bisa di-focus Tab, tidak memicu Enter/Space, dan peran tidak dikenal screen reader
<div onClick={openPromo} className="cursor-pointer rounded bg-brand px-4 py-2 text-white">
  Lihat Detail Promo
</div>
```

**Akibatnya:** pengguna keyboard sama sekali tidak dapat menjangkau atau mengaktifkan promo tersebut, dan screen reader membacakannya sebagai teks biasa tanpa informasi bahwa elemen tersebut bisa ditekan.

```tsx
// Benar: gunakan elemen native <button type="button">
<button type="button" onClick={openPromo} aria-haspopup="dialog">
  Lihat Detail Promo
</button>
```

### 4. Menghilangkan outline fokus tanpa pengganti `focus-visible`

Demi tampilan yang dianggap "lebih bersih", sebagian tim menambahkan reset global `*:focus { outline: none; }`.

```css
/* Salah: memutus orientasi navigasi keyboard di seluruh aplikasi */
button:focus {
  outline: none;
}
```

**Akibatnya:** pengguna keyboard tidak pernah tahu elemen mana yang sedang aktif saat menekan `Tab`, melanggar kriteria fokus terlihat di [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA.

```css
/* Benar: tampilkan indikator fokus jelas khusus navigasi keyboard lewat focus-visible */
.btn:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: 2px;
}
```

## Di dunia nyata

Pada platform e-commerce dan editorial seperti NusaMarket (`www.nusamarket.test`), halaman katalog kopi specialty dan artikel review produk menjadi pintu masuk trafik SEO sekaligus sumber konversi checkout QRIS sandbox. Bayangkan skenario kampanye musiman ketika puluhan ribu pengguna membuka tautan promosi dari perangkat Android kelas menengah melalui jaringan 4G yang tidak stabil.

Jika halaman katalog menggunakan runtime CSS-in-JS dan memuat font lewat server eksternal, perangkat pengguna harus menunggu unduhan bundle tambahan serta melewati layout shift saat harga produk seperti hasil format berikut muncul terlambat:

```ts
// Contoh pemformatan harga produk Rupiah integer di layer tampilan NusaMarket
const formatIdr = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const hargaKopiGayo = formatIdr.format(150000); // "Rp 150.000"
```

Pergeseran beberapa puluh piksel pada kartu produk membuat pengguna keliru mengetuk tautan artikel alih-alih tombol "Tambah ke Keranjang", menurunkan kepercayaan pengguna sekaligus menaikkan rasio pembatalan. Sebaliknya, dengan Tailwind CSS v4.3 statis dan `next/font/google` yang di-serve langsung dari origin `assets.nusamarket.test`, CSS dan metrik font langsung siap begitu chunk HTML pertama diterima browser.

Di sisi aksesibilitas, banner promo gratis ongkir dan drawer filter asal daerah (misalnya Aceh Tengah, Toraja, dan Manado) diuji menggunakan navigasi keyboard penuh. Pengguna dapat melewati header navigasi lewat skip link, mengaktifkan tombol toggle tema dengan indikator `aria-pressed` yang akurat, membuka dialog promo, lalu menekan `Escape` untuk kembali tepat ke tombol pemicu tanpa kehilangan posisi scroll di katalog. Untuk halaman checkout QRIS, setiap perubahan status pembayaran diumumkan lewat `aria-live="polite"` agar pelanggan pengguna screen reader segera mengetahui apakah pembayaran berhasil atau waktu tunggu QR telah habis.

## Latihan

Kerjakan seluruh latihan secara berurutan. Setiap latihan memiliki implementasi referensi dan test otomatis di subfolder `./solusi/latihan-1` hingga `./solusi/latihan-4`.

1. **[Dasar] Helper `cn()` & Varian `cva` (`solusi/latihan-1`)**  
   Buat modul `src/badge-tokens.ts` yang mengekspor fungsi `cn()`, varian `statusBadgeVariants` untuk status pesanan NusaMarket (`paid` dan `pending`), serta helper `resolveStatusBadgeClass()`. Pastikan kelas tambahan seperti `px-4` menggantikan `px-2.5` bawaan tanpa menumpuk utilitas ganda.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-1` lulus dan `resolveStatusBadgeClass({ status: 'paid' }, 'px-4')` menghasilkan string yang memuat `bg-emerald-100` serta `px-4`, namun tidak memuat `px-2.5`.

2. **[Dasar] Resolver Tema Bebas FOUC (`solusi/latihan-2`)**  
   Implementasikan tipe `NusaTheme = 'light' | 'dark'` dan fungsi murni `resolveInitialTheme(stored, prefersDark)` di `src/theme-resolver.ts`. Fungsi harus memprioritaskan nilai `localStorage` yang valid (`'dark'` atau `'light'`), lalu jatuh kembali ke preferensi sistem `prefersDark` saat nilai kosong (`null`) atau korup.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-2` lulus untuk seluruh kasus: nilai tersimpan valid (`'dark'`), nilai tersimpan tidak valid (`'korup'`), dan nilai `null` dengan fallback ke `light` atau `dark`.

3. **[Menengah] Dialog Aksesibel Keyboard & ARIA (`solusi/latihan-3`)**  
   Bangun komponen `AccessibleNotice` di `src/accessible-notice.tsx` yang menampilkan informasi pengiriman dengan atribut `role="dialog"`, `aria-modal="true"`, dan `aria-label="Info Pengiriman"`. Pastikan dialog langsung tertutup ketika pengguna menekan tombol `Escape` dan event listener dibersihkan saat unmount.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-3` lulus dengan memverifikasi atribut `aria-modal="true"` saat terbuka dan memastikan `screen.queryByRole('dialog')` bernilai `null` setelah event `user.keyboard('{Escape}')`.

4. **[Tantangan] Auditor Migrasi CSS-in-JS ke Tailwind (`solusi/latihan-4`)**  
   Tulis fungsi analisis statis `detectLegacyCssInJsPatterns(source: string): string[]` di `src/legacy-css-audit.ts` yang memindai source code lama untuk mendeteksi pemakaian `ServerStyleSheet` dan `_document`, lalu mengembalikan daftar peringatan migrasi yang dapat ditindaklanjuti ke Tailwind CSS v4.3 dan `app/layout.tsx`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-4` lulus dan memverifikasi bahwa input yang memuat `ServerStyleSheet` serta `_document` menghasilkan tepat dua pesan rekomendasi migrasi.

## Ringkasan

- Tailwind CSS v4.3 (`@tailwindcss/postcss` dan `@theme`) mengompilasi design tokens menjadi CSS statis berbasis CSS Custom Properties dan Cascade Layers tanpa runtime JavaScript.
- Memadukan `class-variance-authority` (`cva`) dengan helper `cn()` (`clsx` + `tailwind-merge`) menjaga primitif UI tetap server-compatible sekaligus mencegah konflik kelas utilitas saat meng-override gaya.
- `next/font/google` dan `next/font/local` me-host font sendiri dari origin aplikasi serta menghasilkan fallback `size-adjust` otomatis untuk menekan pergeseran tata letak ([CLS](../../../05-lampiran/glosarium.md#cls)) mendekati nol.
- Dark mode bebas FOUC memerlukan skrip inline sinkron di `RootLayout` yang memvalidasi nilai `localStorage` dalam blok `try/catch` serta memasang `suppressHydrationWarning` secara terbatas pada elemen `<html>`.
- Pada kebijakan CSP ketat di production, lindungi skrip tema inline dengan hash SHA-256 atau `nonce` per request alih-alih membuka `'unsafe-inline'`.
- Kepatuhan [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA menuntut Semantic HTML, skip link (`#main-content`), indikator `focus-visible`, `aria-pressed` pada kontrol toggle, `aria-live="polite"` untuk status streaming, serta dialog yang dapat ditutup dengan `Escape` dan mengembalikan fokus ke pemicunya.
- Pola Pages Router legacy seperti `pages/_document.tsx` dan `ServerStyleSheet` dapat diaudit secara bertahap dan digantikan oleh `src/app/layout.tsx` serta CSS statis yang kompatibel penuh dengan Streaming SSR.

## Referensi resmi

- [Tailwind CSS — Dokumentasi Resmi & v4 CSS-first Configuration](https://tailwindcss.com/docs/theme)
- [Next.js Docs — Font Optimization (`next/font`)](https://nextjs.org/docs/app/getting-started/fonts)
- [Next.js Docs — Styling with Tailwind CSS](https://nextjs.org/docs/app/getting-started/css)
- [W3C — Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [W3C ARIA Authoring Practices Guide — Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- [MDN Web Docs — CSS Cascade Layers (`@layer`)](https://developer.mozilla.org/en-US/docs/Web/CSS/@layer)
- [web.dev — Optimize Cumulative Layout Shift (CLS)](https://web.dev/articles/optimize-cls)

## Checkpoint capstone

- [x] Optimasi tipografi bebas CLS memakai `next/font/google` (`Plus_Jakarta_Sans`), struktur semantik aksesibel, serta layout responsif diterapkan pada [Capstone NusaMarket Milestone M2](../../capstone-nusamarket/README.md).
- [ ] Seluruh primitif komponen UI di `src/components/ui/` bebas `"use client"` yang tidak perlu dan memakai token semantik `@theme`.
- [ ] Dialog interaktif, toggle tema, dan live region keranjang atau status pembayaran QRIS lolos pemeriksaan keyboard manual dan test otomatis.

---

← [09 · Integrasi API, caching & anti-corruption layer](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [11 · Real-time UI: SSE, WebSocket & backpressure](../11-realtime-ui-sse-websocket-dan-backpressure/README.md) →
