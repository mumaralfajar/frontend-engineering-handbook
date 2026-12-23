# P01 · Filosofi, Ekosistem & Pasar Kerja Frontend Indonesia

> **Bagian:** 04 · Perbandingan · **Level:** Lanjut · **Estimasi:** ±3 jam
> **Prasyarat:** Telah menyelesaikan minimal Bagian II pada dua track framework di handbook ini.

Modul ini membedah filosofi arsitektur, batas tanggung jawab runtime, dan implikasi organisasi dari tiga ekosistem frontend baseline handbook: React 19.3 + Vite 8, Next.js 16.5 (App Router), dan Angular 22. Fokus utamanya adalah membantu tim engineering Indonesia mengambil keputusan objektif berbasis kebutuhan produk, siklus pemeliharaan, dan realitas pasar kerja.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Membandingkan** filosofi desain serta trade-off antara library UI (React 19.3 + Vite 8), full-stack meta-framework (Next.js 16.5 App Router), dan platform batteries-included (Angular 22).
2. **Menjelaskan** alasan perbedaan baseline TypeScript (7.0 strict pada React/Next.js versus 6.0 strict pada Angular 22) dan dampaknya terhadap toolchain.
3. **Mengevaluasi** risiko upgrade mayor, fragmentasi dependency, dan total biaya kepemilikan (TCO) selama 3–5 tahun.
4. **Memilih** ekosistem yang proporsional untuk lanskap industri Indonesia (SaaS B2B, e-commerce, perbankan, BUMN) tanpa bias popularitas.
5. **Merancang** [ADR](../../05-lampiran/glosarium.md#adr) pemilihan stack frontend yang mengaitkan kebutuhan teknis, kepatuhan [UU PDP](../../05-lampiran/glosarium.md#uu-pdp), dan profil talenta.

---

## Konsep

### Masalah yang diselesaikan

Pertanyaan "framework mana yang paling bagus?" jarang menghasilkan keputusan tepat karena mengabaikan konteks masalah. Memilih stack frontend bukan sekadar membandingkan sintaks JSX melawan HTML template. Keputusan itu sebenarnya menentukan **siapa yang menanggung beban integrasi** saat aplikasi tumbuh menjadi ratusan layar yang dirawat banyak squad selama bertahun-tahun.

Pada bulan pertama, ketiga ekosistem terasa sama-sama cepat. Masalah muncul di tahun kedua dan ketiga: developer awal mulai berpindah, requirement SEO atau audit keamanan berubah, library pihak ketiga berhenti dirawat, atau upgrade mayor TypeScript dan Node.js memaksa migrasi serentak. Karena itu, kita perlu memahami **kenapa** ketiga filosofi ini ada sebelum membahas **bagaimana** kode ditulis pada modul perbandingan berikutnya.

### Spektrum kontrol: library, meta-framework, dan platform

Cara paling jernih membandingkan ketiga stack adalah melihat seberapa banyak keputusan arsitektur disediakan oleh pengelola inti versus diserahkan kepada tim Anda.

```mermaid
flowchart LR
    K["Kebutuhan Produk dan Tim"] --> L["React 19.3 + Vite 8 (Library UI)"]
    K --> M["Next.js 16.5 (Meta-Framework Full-Stack)"]
    K --> P["Angular 22 (Platform Terpadu)"]

    L --> L1["Tim memilih Router, State, Query, Form"]
    L --> L2["Deploy statis CSR lewat CDN atau Nginx"]

    M --> M1["App Router, RSC, Cache Components, Proxy"]
    M --> M2["Deploy Node.js atau Serverless (BFF tipis)"]

    P --> P1["DI, Router, Signals, Forms, HttpClient, CLI"]
    P --> P2["Zoneless, OnPush default, ng update resmi"]
```

Di **React 19.3 + Vite 8**, fleksibilitas menjadi kekuatan utama bagi tim senior dengan kebutuhan UI spesifik seperti konsol operasional interaktif. Namun kebebasan yang sama dapat melahirkan dua arsitektur berbeda dalam satu perusahaan bila tidak dikawal standar internal.

**Next.js 16.5** menggeser keseimbangan ke konvensi full-stack dengan menjadikan [App Router](../../05-lampiran/glosarium.md#app-router) dan [RSC](../../05-lampiran/glosarium.md#rsc) sebagai default. Pemanggilan data sensitif lewat [Data Access Layer](../../05-lampiran/glosarium.md#data-access-layer), mutasi melalui [Server Actions](../../05-lampiran/glosarium.md#server-actions), serta gerbang jaringan [`proxy.ts`](../../05-lampiran/glosarium.md#proxy-nextjs) menyatukan backend tipis dan UI. Trade-off utamanya adalah beban mental lebih tinggi karena batas eksekusi server versus browser wajib dijaga disiplin agar tidak memicu kebocoran bundle atau [Hydration mismatch](../../05-lampiran/glosarium.md#hydration-mismatch).

**Angular 22** berdiri sebagai platform paling opiniated. Router, [Dependency injection (DI)](../../05-lampiran/glosarium.md#dependency-injection), sistem form, HTTP client, hingga CLI build dan testing dirancang satu tim inti. Fleksibilitasnya lebih ketat dan struktur awalnya terasa formal untuk prototipe kecil, tetapi developer yang berpindah antar-perusahaan Angular biasanya cepat beradaptasi karena pola proyeknya seragam.

| Dimensi | React 19.3 + Vite 8 | Next.js 16.5 (App Router) | Angular 22 (Zoneless / Signals) |
|---|---|---|---|
| **Kategori** | Library UI + bundler SPA | Full-stack meta-framework | Platform batteries-included |
| **Rendering bawaan** | [CSR](../../05-lampiran/glosarium.md#csr) statis | [SSR](../../05-lampiran/glosarium.md#ssr), [SSG](../../05-lampiran/glosarium.md#ssg), Streaming, [Cache Components](../../05-lampiran/glosarium.md#cache-components) | Hybrid: CSR default, opsi `@angular/ssr` dan [Incremental hydration](../../05-lampiran/glosarium.md#incremental-hydration) |
| **Routing** | Pilihan tim (mis. React Router) | [File-based routing](../../05-lampiran/glosarium.md#file-based-routing) (`app/`) | `@angular/router` resmi |
| **Server state** | Pilihan tim ([TanStack Query](../../05-lampiran/glosarium.md#tanstack-query)) | DAL server + cache opt-in | `HttpClient`, RxJS, `httpResource()` |
| **Client state** | `useState`, Context, [Zustand](../../05-lampiran/glosarium.md#zustand) | State di [Client component](../../05-lampiran/glosarium.md#client-component) + store per-tree | [Signal](../../05-lampiran/glosarium.md#signal), `computed()`, [LinkedSignal](../../05-lampiran/glosarium.md#linked-signal), [NgRx SignalStore](../../05-lampiran/glosarium.md#ngrx-signalstore) |
| **Layer [BFF](../../05-lampiran/glosarium.md#bff)** | Service eksternal terpisah | Bawaan (`route.ts`, `proxy.ts`, Server Actions) | Eksternal terpisah atau `@angular/ssr` |
| **Toolchain** | [Vite](../../05-lampiran/glosarium.md#vite) 8 ([Rolldown](../../05-lampiran/glosarium.md#rolldown) + [Oxc](../../05-lampiran/glosarium.md#oxc)) | Turbopack / pipeline Next.js | Angular CLI (esbuild Application Builder) |
| **TypeScript** | TypeScript 7.0 strict | TypeScript 7.0 strict | TypeScript 6.0 strict (compiler [AOT](../../05-lampiran/glosarium.md#aot)) |
| **Deployment** | CDN / Nginx / object storage | Runtime Node.js / container / edge | CDN/Nginx (SPA) atau Node.js (SSR) |

### Anatomi teknis baseline handbook

Pada **React 19.3 + Vite 8 + TypeScript 7.0 strict**, primitif [Form Actions](../../05-lampiran/glosarium.md#form-actions), [`use()` API](../../05-lampiran/glosarium.md#use-api), dan [`useOptimistic`](../../05-lampiran/glosarium.md#use-optimistic) berpadu dengan [React Compiler](../../05-lampiran/glosarium.md#react-compiler) yang mengotomatisasi memoization selama kode mematuhi [Rules of React](../../05-lampiran/glosarium.md#rules-of-react). Di lapisan build, Vite 8 memakai Rolldown dan Oxc berbasis Rust sehingga HMR maupun bundling production sangat cepat. TypeScript 7.0 strict berjalan mulus karena JSX/TSX tidak membutuhkan compiler template kustom.

Pada **Next.js 16.5 (App Router) + React 19.3 + TypeScript 7.0 strict**, fokus utamanya adalah kejelasan caching dan batas jaringan. [Cache Components](../../05-lampiran/glosarium.md#cache-components) lewat direktif `"use cache"` menggantikan caching implisit versi lama yang rawan mengejutkan developer. Konvensi `proxy.ts` menggantikan `middleware.ts` untuk menegaskan fungsi redirect optimistik, rewrite, dan header [CSP](../../05-lampiran/glosarium.md#csp) nonce tanpa membebani jalur request dengan logika data berat. Seluruh pola ini membantu menjaga [Core Web Vitals](../../05-lampiran/glosarium.md#core-web-vitals) ([LCP](../../05-lampiran/glosarium.md#lcp), [INP](../../05-lampiran/glosarium.md#inp), [CLS](../../05-lampiran/glosarium.md#cls)) pada halaman publik.

Pada **Angular 22 (Standalone, Signals, Zoneless, `OnPush` default) + TypeScript 6.0 strict**, tonggak terbesarnya adalah terlepas dari `Zone.js`. Mode [Zoneless](../../05-lampiran/glosarium.md#zoneless) dengan [Standalone component](../../05-lampiran/glosarium.md#standalone-component) dan Signals membuat bundle lebih ringan, stack trace lebih jelas, serta pembaruan DOM terlokalisasi. Angular 22 tetap menambatkan baseline di **TypeScript 6.0 strict** bukan karena tertinggal, melainkan karena compiler [AOT](../../05-lampiran/glosarium.md#aot) dan Language Service template HTML terintegrasi erat dengan API internal TypeScript. Kenaikan mayor TypeScript memerlukan validasi penuh agar type checking template tetap stabil bagi sistem enterprise berskala besar.

Bagi pengambil keputusan teknis, perbedaan versi TypeScript ini membawa dua pelajaran praktis. Pertama, ekosistem yang mengandalkan tooling standar ECMAScript dan TSX (React/Vite dan Next.js) umumnya lebih cepat mengadopsi rilis mayor compiler dan bundler modern. Kedua, platform yang menyatukan compiler template kustom (Angular) cenderung bergerak lebih konservatif demi menjaga kompatibilitas ribuan komponen dalam satu workspace perusahaan. Kedua pendekatan sama-sama rasional; yang berbahaya adalah berasumsi bahwa semua paket lintas ekosistem harus selalu memakai nomor versi TypeScript identik.

### Struktur inisialisasi berdampingan

Potongan berikut memperlihatkan lokasi tanggung jawab arsitektur pada entry point ketiga ekosistem:

```tsx
// Pseudo-code, tidak untuk dijalankan
// React 19.3 + Vite 8: tim merangkai sendiri provider dan router
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { router } from './app/router';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
```

Di React + Vite, tidak ada aturan bawaan untuk autentikasi server atau pembentukan HTML awal; semua kontrol ada di tangan tim.

```tsx
// Pseudo-code, tidak untuk dijalankan
// Next.js 16.5 App Router: Server Component default, pulau Client eksplisit
import { Suspense } from 'react';
import { getPublicCatalog } from '@/lib/dal/catalog';
import { AddToCartButton } from '@/components/add-to-cart-button'; // "use client"

export default async function CatalogPage() {
  const products = await getPublicCatalog();
  return (
    <main>
      <h1>Katalog Pilihan</h1>
      <Suspense fallback={<p>Memuat katalog...</p>}>
        {products.map((item) => (
          <article key={item.id}>
            <h2>{item.title}</h2>
            <AddToCartButton sku={item.sku} />
          </article>
        ))}
      </Suspense>
    </main>
  );
}
```

Di Next.js, file `page.tsx` langsung menjalankan DAL di server sehingga mapping DTO dan kredensial tidak bocor ke browser, sementara hanya interaksi klik yang di-hydrate.

```ts
// Pseudo-code, tidak untuk dijalankan
// Angular 22 Standalone & Zoneless: DI dan pipeline HTTP resmi terpusat
import { ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor])),
  ],
};
```

Di Angular 22, change detection tanpa `Zone.js`, router, dan interceptor HTTP menyatu lewat satu mekanisme DI resmi sehingga kontrak lintas squad seragam.

### Siklus rilis, upgrade mayor, dan TCO 3–5 tahun

Estimasi awal proyek kerap melupakan biaya menjaga aplikasi tetap aman dan mutakhir selama bertahun-tahun.

```mermaid
flowchart TD
    T["Horizon 3 sampai 5 Tahun"] --> R["React 19.3 + Vite 8"]
    T --> N["Next.js 16.5 (App Router)"]
    T --> A["Angular 22 (Zoneless)"]

    R --> R1["Core stabil; risiko di fragmentasi library pihak ketiga"]
    N --> N1["Rilis cepat; butuh adaptasi berkala pada cache dan proxy"]
    A --> A1["Rilis terjadwal 6 bulanan; ng update otomatis bila disiplin"]
```

Empat pemicu utama total biaya kepemilikan (TCO) lintas ketiganya meliputi:

1. **Kurasi dan audit dependency.** Stack React biasanya merangkai 6–10 library pihak ketiga. Setiap kenaikan mayor React atau audit keamanan [SBOM](../../05-lampiran/glosarium.md#sbom) menuntut uji kompatibilitas lintas vendor. Angular menekan risiko ini karena paket inti berada di `@angular/*`.
2. **Biaya operasional infrastruktur.** SPA React + Vite (atau Angular SPA) hanya menyajikan file statis murah di CDN/Nginx dan mendukung [Runtime Config](../../05-lampiran/glosarium.md#runtime-config). Sebaliknya, SSR Next.js memerlukan pemantauan memori Node.js, isolasi cache multi-tenant, serta skala CPU saat trafik puncak.
3. **Ritme migrasi.** Next.js berevolusi cepat sehingga tim harus rutin menjalankan codemod tahunan. Angular menawarkan rilis terjadwal dengan `ng update` berbasis schematic; namun jika dibiarkan tertinggal lima versi mayor, biaya lompatannya tetap besar.
4. **Onboarding dan rotasi developer.** Pelamar React di Indonesia memang terbanyak, tetapi waktu adaptasi ditentukan kejelasan arsitektur repositori. Proyek React tanpa konvensi bisa memakan 6–8 minggu onboarding, sementara repositori Angular 22 yang rapi sering cukup 2–3 minggu bagi engineer berpengalaman TypeScript atau Java/.NET.

| Faktor TCO | React 19.3 + Vite 8 | Next.js 16.5 (App Router) | Angular 22 (Zoneless) |
|---|---|---|---|
| **Biaya infra** | Paling rendah (aset statis) | Menengah–tinggi (runtime SSR) | Rendah (SPA) / sedang (SSR) |
| **Risiko library terbengkalai** | Tinggi tanpa kurasi ketat | Sedang | Rendah (`@angular/*` terpadu) |
| **Kecepatan hiring Indonesia** | Sangat cepat | Cepat | Lebih selektif |
| **Kompleksitas debug prod** | Rendah–sedang (browser saja) | Tinggi (Server, Client, Cache) | Rendah–sedang (Zoneless rapi) |
| **Konsistensi 5+ squad** | Bergantung tim platform | Baik di routing/layout | Sangat tinggi secara bawaan |

### Pasar kerja frontend Indonesia

Adopsi teknologi di Indonesia terbelah tegas mengikuti model bisnis, regulasi, dan ukuran organisasi:

| Sektor Industri | Ekosistem Dominan | Alasan Utama |
|---|---|---|
| **Startup SaaS B2B, EdTech, HealthTech** | React + Vite (atau Next.js untuk halaman publik) | Iterasi MVP cepat, pasokan talenta melimpah, deploy hemat. |
| **E-commerce, marketplace, media, OTA** | Next.js App Router | SEO organik krusial, HTML cepat di jaringan seluler, BFF checkout. |
| **Perbankan, multifinance, asuransi, BUMN** | Angular (bermigrasi ke v19–22) | Standarisasi lintas squad, siklus LTS panjang, selaras tim enterprise. |
| **Software house & agensi digital** | Campuran React & Next.js | Variasi proyek dari company profile hingga dashboard internal. |

Bagi karier pribadi, React dan Next.js membuka volume lowongan terbesar, sedangkan keahlian Angular 22 modern (Signals, Zoneless, [ComponentHarness](../../05-lampiran/glosarium.md#component-harness)) sering memiliki persaingan kandidat lebih rendah dengan kompensasi kompetitif di sektor finansial. Namun aset paling tahan lama tetap penguasaan fundamental: HTTP caching, reaktivitas, [WCAG](../../05-lampiran/glosarium.md#wcag), keamanan [XSS](../../05-lampiran/glosarium.md#xss)/[CSRF](../../05-lampiran/glosarium.md#csrf), serta kepekaan konteks Indonesia (perangkat Android menengah, zona waktu WIB/WITA/WIT, integer rupiah, dan masking NIK/NPWP sesuai [UU PDP](../../05-lampiran/glosarium.md#uu-pdp)).

#### Implikasi rekrutmen, retensi, dan bus factor

Dalam evaluasi hiring di Indonesia, jumlah pelamar tidak pernah berbanding lurus dengan kecepatan tim memproduksi kode yang aman di production. Pada ekosistem React, banyaknya kandidat junior dan menengah juga berarti proses penyaringan teknis harus ekstra ketat: apakah kandidat memahami perbedaan server state dan client state, konsekuensi stale closure, serta cara mencegah re-render berlebih tanpa bergantung pada hafalan pola lama.

Di sisi lain, organisasi perbankan dan BUMN kerap bekerja sama dengan vendor system integrator (SI) atau konsultan eksternal yang silih berganti tiap kontrak tahunan. Dalam kondisi seperti ini, Angular 22 menawarkan keunggulan *bus factor* yang nyata: ketika tim eksternal selesai dan menyerahkan repositori ke tim internal, struktur folder, aturan [DI](../../05-lampiran/glosarium.md#dependency-injection), dan pola pengujiannya tetap mudah diaudit tanpa memerlukan dokumen onboarding setebal buku manual. Sementara itu, startup dengan tim inti kecil yang berpengalaman justru diuntungkan oleh kelincahan React + Vite atau integrasi full-stack Next.js karena seluruh keputusan desain bisa disepakati cepat di dalam satu ruang rapat.

---

## Konvensi & best practice production

Terapkan prinsip berikut saat memilih atau mengelola ketiga ekosistem di production:

1. **Catat keputusan dalam ADR.** Setiap pemilihan stack wajib menimbang kebutuhan SEO, profil tim, 2–3 alternatif yang ditolak, risiko [UU PDP](../../05-lampiran/glosarium.md#uu-pdp), serta jadwal tinjauan ulang 12–18 bulan.
2. **Batasi variasi ekosistem.** Kombinasi lebih dari satu framework hanya sehat bila batas domain jelas dan seluruh aplikasi berbagi kontrak [OpenAPI](../../05-lampiran/glosarium.md#openapi), [design tokens](../../05-lampiran/glosarium.md#design-tokens), serta standar trace [OpenTelemetry](../../05-lampiran/glosarium.md#opentelemetry).
3. **Sediakan "golden path" pada React.** Kunci satu standar router, [TanStack Query](../../05-lampiran/glosarium.md#tanstack-query), [Zod](../../05-lampiran/glosarium.md#zod), [Vitest](../../05-lampiran/glosarium.md#vitest), dan [Playwright](../../05-lampiran/glosarium.md#playwright) beserta struktur folder berbasis [FSD](../../05-lampiran/glosarium.md#fsd) atau fitur agar tim tidak saling menciptakan konvensi.
4. **Upgrade rutin tiap kuartal.** Jalankan pembaruan minor/patch berkala, manfaatkan `ng update` di Angular serta codemod resmi Next.js, dan lindungi alur kritis dengan tes otomatis di CI.
5. **Jaga disiplin supply chain dan performa.** Gunakan lockfile pnpm ketat, aktifkan [bundle budget](../../05-lampiran/glosarium.md#bundle-budget) di CI, hasilkan [SBOM](../../05-lampiran/glosarium.md#sbom) tiap rilis, dan pantau [RUM](../../05-lampiran/glosarium.md#rum) pada perangkat nyata pengguna.

> [!IMPORTANT]
> **Di production:** Kebebasan React memilih library sering berubah menjadi beban pemeliharaan lima tahun kemudian ketika router atau state manager pilihan tim berhenti dirawat, sedangkan Angular dan Next.js menyatukan pembaruan inti melalui satu tim pengelola resmi. Namun perlindungan itu tetap mengharuskan Anda aktif mengikuti ritme rilis resmi agar utang upgrade tidak menumpuk menjadi rewrite besar.

---

## Kesalahan umum (anti-pattern)

### 1. Memilih Next.js untuk dashboard internal tertutup hanya karena populer

- **Keputusan salah:** Membangun admin gudang atau portal HR yang seluruhnya di belakang login SSO dengan Next.js App Router, SSR dinamis, dan Server Actions tanpa kebutuhan SEO publik.
- **Akibatnya:** Muncul biaya server Node.js tambahan, kerumitan batas `"use client"` vs `"use server"`, risiko kebocoran cache antar-user pada data privat, serta error [Hydration mismatch](../../05-lampiran/glosarium.md#hydration-mismatch) tanpa manfaat organik.
- **Pendekatan benar:** Gunakan React 19.3 + Vite 8 (atau Angular 22 SPA) yang di-build statis di balik CDN/Nginx dan terhubung ke API/BFF yang sudah ada.

> [!WARNING]
> **Jebakan:** Memilih Next.js hanya karena "lebih populer" untuk dashboard internal di belakang login justru menambah kompleksitas server Node.js/BFF dan risiko [Hydration mismatch](../../05-lampiran/glosarium.md#hydration-mismatch) tanpa memperoleh manfaat SEO apa pun.

### 2. Memaksa rewrite total aplikasi stabil demi mengikuti tren

- **Keputusan salah:** Menghentikan roadmap produk untuk menulis ulang portal Angular atau React lama yang masih menguntungkan hanya karena terasa "ketinggalan zaman".
- **Akibatnya:** Fitur bisnis tertunda 6–18 bulan, aturan bisnis tersembunyi (pajak, rekonsiliasi, approval) rawan hilang, dan tim menanggung dua codebase aktif sekaligus.
- **Pendekatan benar:** Migrasikan bertahap di ekosistem yang sama (misalnya ke Angular Standalone/Zoneless per fitur) atau terapkan [Strangler Fig pattern](../../05-lampiran/glosarium.md#strangler-fig) rute demi rute hanya bila ada justifikasi bisnis terukur.

### 3. Mengizinkan setiap squad React merangkai stack mikro berbeda

- **Keputusan salah:** Dalam satu produk, squad A memakai Zustand + Axios, squad B memakai Redux Toolkit + wrapper `fetch`, dan squad C menaruh request API langsung di `useEffect`.
- **Akibatnya:** Duplikasi bundle, alur refresh token [PKCE](../../05-lampiran/glosarium.md#pkce) maupun pembersihan cache saat logout tidak seragam, dan rotasi engineer antar-squad melambat drastis.
- **Pendekatan benar:** Tegakkan satu lapisan HTTP, satu server-state library, dan satu skema validasi lintas squad melalui template standar serta aturan linter.

### 4. Memaksa satu versi TypeScript root pada monorepo campuran

- **Keputusan salah:** Menyeragamkan `typescript` 7.0 di root [monorepo](../../05-lampiran/glosarium.md#monorepo) yang menampung aplikasi React/Next.js sekaligus Angular 22.
- **Akibatnya:** Compiler [AOT](../../05-lampiran/glosarium.md#aot) Angular gagal membangun atau mendorong workaround berbahaya seperti mematikan `strictTemplates`.
- **Pendekatan benar:** Pin versi TypeScript per paket aplikasi (7.0 strict untuk React/Next.js, 6.0 strict untuk Angular 22) dan jaga paket kontrak bersama memakai sintaks kompatibel lintas versi termasuk [erasable syntax](../../05-lampiran/glosarium.md#erasable-syntax-only) bila diperlukan.

---

## Di dunia nyata

Ketiga proyek capstone handbook ini sengaja memetakan kekuatan alamiah masing-masing ekosistem ke kasus bisnis Indonesia:

### AntreRapi Console (`PT Antre Rapi Nusantara` — `*.antrerapi.test`)

AntreRapi Console adalah konsol SaaS reservasi multi-tenant di belakang login staf outlet tanpa kebutuhan SEO. Beban utamanya berupa interaktivitas browser tinggi: papan kalender real-time, filter cabang lintas zona waktu WIB/WITA/WIT, dan penjadwalan ulang cepat. **React 19.3 + Vite 8 + TypeScript 7.0 strict** paling tepat karena aset statisnya murah di-deploy, talenta React paling mudah direkrut, dan ketiadaan SSR meniadakan risiko kebocoran cache antar-tenant di server.

### NusaMarket (`PT Nusa Niaga Digital` — `*.nusamarket.test`)

NusaMarket adalah marketplace dan kanal editorial publik yang bergantung pada trafik organik, preview Open Graph, dan kecepatan tampil awal di jaringan seluler Indonesia. Selain katalog publik, ia memproses checkout QRIS dan sesi sensitif. **Next.js 16.5 (App Router) + React 19.3 + TypeScript 7.0 strict** ideal karena katalog memanfaatkan [Cache Components](../../05-lampiran/glosarium.md#cache-components), artikel tampil dengan JavaScript minimal, dan transaksi dilindungi BFF tipis (`route.ts`/Server Actions) serta [HttpOnly cookie](../../05-lampiran/glosarium.md#httponly-cookie).

### FinCore Portal (`Bank Nusantara Digital` — `*.fincore.test`)

FinCore Portal adalah portal internal perbankan dengan form kompleks, kontrol ganda Maker-Checker (`BR-01`), validasi ketat NIK/NPWP/rekening (`BR-02`), dan kepatuhan audit [UU PDP](../../05-lampiran/glosarium.md#uu-pdp). Tantangan utamanya adalah konsistensi lintas puluhan squad di tengah rotasi vendor dan staf. **Angular 22 (Standalone, Signals, Zoneless, `OnPush` default) + TypeScript 6.0 strict** memberi stabilitas tertinggi melalui DI terstruktur, [ComponentHarness](../../05-lampiran/glosarium.md#component-harness), dan migrasi terjadwal lewat `ng update`.

### Realitas arsitektur hibrida di Indonesia

Banyak perusahaan menengah Indonesia memadukan dua ekosistem secara sadar: situs pemasaran atau pusat bantuan memakai Next.js demi SEO, sementara aplikasi kerja inti di balik login memakai React + Vite (atau Angular di sektor finansial). Pola ini efektif selama keduanya dipisahkan batas domain jelas dan berbagi kontrak API serta design tokens, bukan kode internal.

Perhatikan juga perbedaan implikasi operasional dan kepatuhan data pada ketiga domain capstone tersebut: di AntreRapi Console, isolasi data antar-tenant berfokus penuh pada validasi token di backend serta pembersihan cache [TanStack Query](../../05-lampiran/glosarium.md#tanstack-query) saat pengguna berpindah akun atau keluar. Di NusaMarket, tim harus menambahkan satu lapisan kewaspadaan ekstra agar respons terautentikasi tidak pernah tercampur ke dalam cache publik [Cache Components](../../05-lampiran/glosarium.md#cache-components) maupun CDN. Sementara di FinCore Portal, jejak audit `MAKER` dan `CHECKER`, masking NIK/NPWP pada tampilan tabel, serta pembatasan log console diawasi seragam lewat interceptor HTTP dan layanan keamanan bawaan Angular sehingga kepatuhan [UU PDP](../../05-lampiran/glosarium.md#uu-pdp) tidak bergantung pada ingatan masing-masing developer fitur.

---

## Latihan

1. **[Dasar] Pemetaan skenario produk ke ekosistem**
   Analisis tiga kasus: (a) aplikasi kasir web (POS) internal di tablet Android untuk 120 kedai kopi, (b) situs tiket konser dan artikel hiburan nasional dengan trafik presale tinggi, dan (c) portal klaim asuransi dengan empat tahap approval lintas 6 squad. Tentukan stack pilihan Anda beserta alasan teknis dan non-teknis.
   - *Kriteria selesai:* Terdapat tabel 3 baris berisi pilihan stack, 2 alasan teknis spesifik (mis. SEO, CSR/SSR, DI, infra), 1 faktor bisnis/SDM Indonesia, dan 1 risiko utama tiap pilihan.

2. **[Menengah] Audit risiko dependency dan TCO 3 tahun**
   Bandingkan aplikasi React + Vite yang merangkai 9 library pihak ketiga terhadap aplikasi Angular 22 berbasis `@angular/*`. Jelaskan titik rawan upgrade di kedua sisi serta kebijakan isolasi TypeScript 7.0 versus 6.0 bila keduanya hidup dalam satu organisasi.
   - *Kriteria selesai:* Dokumen minimal 350 kata yang mencantumkan minimal 3 risiko upgrade per ekosistem, solusi kompatibilitas TypeScript di monorepo, dan jadwal pemeliharaan kuartalan yang realistis.

3. **[Menengah] Evaluasi bias migrasi**
   Sebuah tim berisi 5 developer React mengusulkan migrasi dashboard analitik internal tertutup ke Next.js 16.5 App Router. Susun argumen tandingan objektif untuk menguji apakah migrasi tersebut didasari kebutuhan bisnis atau tren.
   - *Kriteria selesai:* Anda menuliskan minimal 3 pertanyaan evaluasi kritis, membandingkan opsi bertahan dengan perbaikan terarah melawan migrasi penuh, dan merumuskan metrik keputusan terukur ([LCP](../../05-lampiran/glosarium.md#lcp), [INP](../../05-lampiran/glosarium.md#inp), biaya infra).

4. **[Tantangan] Draf ADR arsitektur lintas framework**
   Susun `ADR-001-pemilihan-stack-frontend.md` untuk platform logistik antarpulau Indonesia yang memiliki **halaman cek resi & tarif publik** sekaligus **konsol internal kurir & gudang**. Tentukan apakah perlu satu stack atau dua aplikasi terpisah, lengkap dengan strategi berbagi [OpenAPI](../../05-lampiran/glosarium.md#openapi), [design tokens](../../05-lampiran/glosarium.md#design-tokens), dan kepatuhan [UU PDP](../../05-lampiran/glosarium.md#uu-pdp).
   - *Kriteria selesai:* ADR memuat bagian Konteks, Keputusan, minimal 3 Opsi yang Dipertimbangkan, Konsekuensi Positif/Negatif (minimal 2 poin per sisi), Rencana Kepatuhan UU PDP, dan Kriteria Tinjauan Ulang 18 bulan.

---

## Ringkasan

- Pemilihan antara React 19.3 + Vite 8, Next.js 16.5, dan Angular 22 adalah trade-off antara **kontrol bawaan framework** versus **beban integrasi internal tim**.
- **React 19.3 + Vite 8** unggul dalam kesederhanaan deploy statis, fleksibilitas UI, dan pasokan talenta Indonesia terbesar, namun menuntut standar internal ketat.
- **Next.js 16.5 (App Router)** unggul untuk permukaan publik yang menuntut SEO, [Cache Components](../../05-lampiran/glosarium.md#cache-components), dan [BFF](../../05-lampiran/glosarium.md#bff) terintegrasi, dengan konsekuensi kompleksitas server/client.
- **Angular 22 (Zoneless, Signals, Standalone, `OnPush` default)** unggul pada konsistensi lintas squad, sistem DI/form resmi, dan migrasi terjadwal lewat `ng update`.
- Perbedaan **TypeScript 7.0 strict** (React/Next.js) dan **TypeScript 6.0 strict** (Angular 22) berasal dari integrasi compiler template [AOT](../../05-lampiran/glosarium.md#aot) dan wajib diisolasi di monorepo campuran.
- TCO 3–5 tahun ditentukan oleh audit dependency, biaya infra SSR, onboarding talenta, dan disiplin upgrade—bukan kecepatan prototipe awal.
- Dokumentasikan keputusan lewat [ADR](../../05-lampiran/glosarium.md#adr) yang jujur mempertimbangkan konteks bisnis lokal dan kepatuhan [UU PDP](../../05-lampiran/glosarium.md#uu-pdp).

---

## Referensi resmi

- [React Documentation: Thinking in React](https://react.dev/learn/thinking-in-react)
- [React Documentation: Server Components](https://react.dev/reference/rsc/server-components)
- [Next.js Documentation: App Router](https://nextjs.org/docs/app)
- [Next.js Documentation: Cache Components](https://nextjs.org/docs/app/getting-started/cache-components)
- [Angular Documentation: Overview](https://angular.dev/overview)
- [Angular Documentation: Zoneless](https://angular.dev/guide/zoneless)
- [Vite Documentation: Guide](https://vite.dev/guide/)
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)
- [web.dev: Core Web Vitals](https://web.dev/articles/vitals)
- [UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (BPK)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)

---

**Navigasi:** [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P02 · Rosetta Stone: Pola UI & Kode →](../P02-rosetta-stone-pola-ui-dan-kode-di-tiga-framework/README.md)
