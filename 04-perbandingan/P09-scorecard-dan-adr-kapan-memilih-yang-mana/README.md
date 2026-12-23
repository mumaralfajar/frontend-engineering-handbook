# P09 · Scorecard & ADR: Kapan Memilih React, Next.js, atau Angular

> **Bagian:** 04 · Perbandingan · **Level:** Lanjut · **Estimasi:** ±3 jam
> **Prasyarat:** Telah meninjau perbandingan P01–P08.

Modul ini merangkum temuan P01–P08 ke dalam matriks scorecard 21 dimensi berbobot, model Total Cost of Ownership (TCO), dan template [ADR](../../05-lampiran/glosarium.md#adr) siap pakai. Tujuannya adalah membantu Anda memilih React 19.3 + Vite 8, Next.js 16.5 (App Router), atau Angular 22 (Signals, Zoneless) secara objektif dan dapat dipertanggungjawabkan kepada CTO maupun auditor.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Membandingkan** React 19.3 + Vite 8, Next.js 16.5 (App Router), dan Angular 22 secara objektif melalui scorecard 21 dimensi tanpa bias pribadi.
2. **Mengevaluasi** kecocokan stack dengan memisahkan hard constraint, bobot bisnis, dan uji sensitivitas skor.
3. **Menjelaskan** dampak pilihan framework terhadap TCO 3–5 tahun (infrastruktur, onboarding, pajak upgrade, dan risiko library).
4. **Memilih** pendekatan tunggal maupun hibrida ([Strangler Fig pattern](../../05-lampiran/glosarium.md#strangler-fig) atau [Next.js Multi-Zones](../../05-lampiran/glosarium.md#nextjs-multi-zones)) saat satu stack tidak cocok untuk seluruh produk.
5. **Merancang** [ADR](../../05-lampiran/glosarium.md#adr) lengkap berisi konteks, opsi, trade-off, mitigasi CI, dan kriteria peninjauan ulang.

## Konsep

### Masalah yang diselesaikan

Sepanjang P01–P08, kita melihat bahwa tidak ada satu framework pun yang unggul di seluruh sisi. React 19.3 + [Vite](../../05-lampiran/glosarium.md#vite) 8 menonjol dalam deployment statis sederhana, fleksibilitas, dan suplai talenta. Next.js 16.5 ([App Router](../../05-lampiran/glosarium.md#app-router) dan [RSC](../../05-lampiran/glosarium.md#rsc)) menyatukan performa server rendering, SEO, dan [BFF](../../05-lampiran/glosarium.md#bff) tipis. Angular 22 ([standalone component](../../05-lampiran/glosarium.md#standalone-component), [Signal](../../05-lampiran/glosarium.md#signal), dan [Zoneless](../../05-lampiran/glosarium.md#zoneless)) unggul dalam konsistensi multi-squad, keamanan bawaan, dan upgrade terstruktur.

Kegagalan di lapangan jarang disebabkan kurangnya pemahaman API. Akar masalahnya justru keputusan stack yang berbasis tren, meniru perusahaan berskala berbeda, atau tunduk pada preferensi satu engineer paling vokal. Enam bulan kemudian, keputusan tanpa catatan konteks tersebut memicu perdebatan ulang setiap muncul bottleneck performa atau temuan audit.

Scorecard berbobot memaksa tim mengubah syarat abstrak ("aman", "cepat") menjadi kriteria terukur. ADR menjaga jejak konteks dan trade-off agar keputusan tetap dapat dipahami ketika tim berganti.

### Memisahkan hard constraint dari preferensi berbobot

Sebelum mengisi angka skor, pisahkan **hard constraint** (syarat mutlak yang tidak dapat dinegosiasikan) dari **preferensi berbobot**. Nilai rata-rata selalu menyembunyikan pelanggaran fatal: satu kandidat bisa mendapat skor tinggi di dua puluh dimensi lain, namun jika gagal memenuhi kewajiban [SSR](../../05-lampiran/glosarium.md#ssr) untuk trafik organik atau melanggar aturan hosting statis tanpa runtime Node.js di zona DMZ, kandidat tersebut langsung gugur.

Hard constraint umumnya muncul dari empat area:

- **Akuisisi dan model bisnis:** Apakah pendapatan bergantung pada crawler mesin pencari, pratinjau OpenGraph dinamis, dan [LCP](../../05-lampiran/glosarium.md#lcp) halaman publik di jaringan seluler lambat?
- **Regulasi dan keamanan:** Apakah sistem tunduk pada audit [UU PDP](../../05-lampiran/glosarium.md#uu-pdp), isolasi perbankan, larangan runtime eksternal, atau kewajiban [SBOM](../../05-lampiran/glosarium.md#sbom) ketat?
- **Kesiapan operasional:** Apakah tim platform siap mengelola server Node.js/container yang melakukan autoscaling, atau hanya mendukung Nginx dan CDN statis?
- **Jadwal dan talenta:** Apakah ada waktu 2–3 bulan untuk melatih tim pada [RSC](../../05-lampiran/glosarium.md#rsc) atau RxJS, atau MVP wajib rilis dalam 6 minggu dengan tim sekarang?

Menyaring lewat gerbang hard constraint membuat diskusi lebih cepat dan jujur.

### Pohon keputusan awal sebelum mengisi skor

Diagram berikut adalah penyaring awal sebelum Anda menjalankan evaluasi 21 dimensi secara rinci.

```mermaid
flowchart LR
    Start["Mulai Keputusan Stack"] --> Seo{"Butuh SEO Publik dan SSR Instan?"}
    Seo -->|"Ya"| PubCheck{"Perlu BFF Terintegrasi atau Konten Dinamis?"}
    PubCheck -->|"Ya"| Next["Next.js 16 (App Router) Kandidat Utama"]
    PubCheck -->|"Hanya Marketing Statis"| Split["Evaluasi Split Publik + Aplikasi SPA"]
    Seo -->|"Tidak (Di Belakang Login)"| Org{"Multi-Squad Enterprise 5+ Tahun?"}
    Org -->|"Ya"| Ang["Angular 22 (Signals, Zoneless) Kandidat Utama"]
    Org -->|"Tidak / Tim Kecil-Menengah"| React["React 19 + Vite 8 Kandidat Utama"]
    Next --> Score["Validasi dengan Scorecard dan ADR"]
    Split --> Score
    Ang --> Score
    React --> Score
```

### Matriks scorecard keputusan 21 dimensi

Skor dasar memakai skala **1–5** berdasarkan perilaku default ekosistem sebelum dikalikan bobot proyek: **5** (kelas satu bawaan, minim boilerplate), **4** (sangat kuat atau standar de facto matang), **3** (memadai namun perlu disiplin atau paket tambahan), **2** (butuh workaround signifikan), **1** (bertentangan dengan model default framework).

| # | Dimensi | React 19.3 + Vite 8 | Next.js 16.5 | Angular 22 | Trade-off Kunci |
|---|---|---|---|---|---|
| 1 | SEO dan Organic Traffic | 1 (CSR) | **5 (SSR/ISR/PPR)** | 3 (Hybrid SSR) | CSR butuh prerender eksternal. |
| 2 | Kesederhanaan Hosting | **5 (CDN)** | 3 (Node/Container) | **5 (CDN/Nginx)** | SSR perlu kelola memori server. |
| 3 | Onboarding Tim Kecil | **5** | 3 (RSC vs Client) | 3 (DI, RxJS) | Mental model SPA paling ringkas. |
| 4 | Konsistensi 5+ Squad | 2 | 3 | **5** | React besar rawan fragmentasi. |
| 5 | BFF dan Server Actions | 1 | **5** | 2 | Action memperluas permukaan keamanan. |
| 6 | Forms Kompleks | 3 (RHF+Zod) | 3 | **5 (Reactive/Signal)** | Async validator rapi di Angular. |
| 7 | Talenta Lokal | **5** | **4** | 3 | Senior Angular lebih langka. |
| 8 | Risiko Abandonment | 3 | 4 | **5** | Paket inti Angular satu vendor. |
| 9 | Dev Server dan HMR | **5 (Vite 8)** | 4 (Turbopack) | 4 | Vite 8 paling ringan untuk SPA. |
| 10 | Pisah Server vs Client | 3 | **5 (`server-only`)** | 3 | Batas RSC cegah bocor secret. |
| 11 | Initial JS Publik | 3 | **5 (RSC 0 JS)** | 3 (`@defer`) | Unggul di halaman kaya konten. |
| 12 | Realtime / Backpressure | 4 | 3 (Client island) | **5 (RxJS+Signals)** | `bufferTime`/`switchMap` native. |
| 13 | Offline / PWA | 4 | 3 (Serwist) | **4 (`service-worker`)** | Invalidasi cache SSR perlu teliti. |
| 14 | Upgrade 3–5 Tahun | 3 | 3 | **5 (`ng update`)** | Schematics tekan biaya migrasi. |
| 15 | XSRF/CSP Bawaan | 2 | 3 (`proxy.ts`) | **5 (`CSP_NONCE`)** | [DomSanitizer](../../05-lampiran/glosarium.md#dom-sanitizer) aktif default. |
| 16 | Aksesibilitas Bawaan | 3 (Radix) | 3 (Radix) | **5 (CDK A11y)** | Uji manual [WCAG](../../05-lampiran/glosarium.md#wcag) AA tetap wajib. |
| 17 | Testing Terintegrasi | **4 (Vitest/MSW)** | 3 (RSC/Playwright) | **5 (Harness)** | RSC sering butuh E2E penuh. |
| 18 | Generator / Schematics | 2 | 2 | **5 (CLI)** | Jaga keseragaman struktur squad. |
| 19 | Micro-Frontends | 3 | 3 ([Multi-Zones](../../05-lampiran/glosarium.md#nextjs-multi-zones)) | **5 (Native Fed.)** | Multi-Zones bisa full reload. |
| 20 | Audit Regulasi Bank | 3 | 3 | **5** | [DI](../../05-lampiran/glosarium.md#dependency-injection) dan minim paket mempermudah audit. |
| 21 | Efisiensi Biaya Server | **5** | 3 (Compute SSR) | **5 (Mode SPA)** | Trafik internal jarang balik modal SSR. |

Skor rendah bukan berarti framework tersebut buruk. Skor **1** pada SEO untuk React + Vite mencerminkan pilihan desain murni [CSR](../../05-lampiran/glosarium.md#csr) tanpa server rendering. Sebaliknya, skor **3** pada kesederhanaan hosting untuk Next.js wajar dibandingkan CDN statis; bagi e-commerce publik, biaya compute server tersebut terbayar oleh konversi trafik organik dan pratinjau tautan dinamis.

Perhatikan pula tiga pola struktural yang menonjol dari dua puluh satu dimensi tersebut:

- **Konsolidasi vs komposisi:** Angular 22 unggul di dimensi governance (konsistensi multi-squad, forms, generator, keamanan bawaan, upgrade, dan audit) karena seluruh blok bangunan inti dikembangkan sebagai satu paket resmi terpadu. Sebaliknya, React 19.3 + Vite 8 memberi kebebasan memilih library terbaik untuk setiap masalah, namun memindahkan beban kurasi dan risiko fragmentasi sepenuhnya ke bahu tim arsitektur Anda.
- **Batas eksekusi jaringan:** Next.js 16.5 menempatkan diri tepat di tengah dengan memindahkan sebagian kerja rendering, orkestrasi API, dan pengamanan secret ke sisi server ([RSC](../../05-lampiran/glosarium.md#rsc) dan [BFF](../../05-lampiran/glosarium.md#bff)). Hasilnya adalah ukuran JavaScript awal paling kecil untuk halaman publik, tetapi menambah kompleksitas operasional dan permukaan audit pada batas `"use server"` maupun `"use client"`.
- **Biaya talenta dan kecepatan awal:** Pada proyek berjangka pendek dengan tim kecil yang sudah terbiasa dengan React, keuntungan kecepatan hari pertama dan ketersediaan kandidat lokal sering mengalahkan manfaat jangka panjang schematics atau [dependency injection](../../05-lampiran/glosarium.md#dependency-injection). Karena itulah bobot spesifik proyek wajib masuk sebelum kesimpulan diambil.

### Analisis bobot dan uji sensitivitas

Menjumlahkan 21 dimensi dengan bobot sama menyesatkan. Bagi SaaS B2B internal, SEO berbobot kecil sementara hosting, onboarding, dan talenta mendominasi. Bagi portal perbankan, keamanan, audit, konsistensi squad, dan biaya upgrade mengambil porsi terbesar.

Sertakan **uji sensitivitas**: geser bobot dimensi terpenting ±5–10% untuk melihat apakah pemenang berubah. Berikut ilustrasi bobot lima kelompok (total 100%) untuk tiga profil:

| Kelompok Dimensi | SaaS B2B | E-Commerce Publik | Core Banking |
|---|---|---|---|
| SEO, Initial JS & TTFB (1, 10, 11) | 5% | **35%** | 5% |
| Hosting & Biaya Infra (2, 21) | **20%** | 10% | 10% |
| Onboarding, DX & Talenta (3, 7, 9) | **30%** | 20% | 10% |
| BFF, Offline & Realtime (5, 12, 13) | 20% | 15% | 15% |
| Governance, Keamanan & Upgrade (4, 6, 8, 14–20) | 25% | 20% | **60%** |
| **Skor Estimasi (1–5)** | **React 4,15** / Next 3,30 / Ng 3,65 | React 3,05 / **Next 4,15** / Ng 3,45 | React 3,05 / Next 3,25 / **Ng 4,55** |

Jika selisih skor akhir peringkat pertama dan kedua kurang dari **0,25 poin**, anggap hasil **seri**. Dalam kondisi seri, putuskan memakai kesiapan tim saat ini, maturity observability, dan risiko rekrutmen 12 bulan ke depan.

Uji sensitivitas juga membantu menguji ketahanan keputusan terhadap perubahan arah bisnis. Pada simulasi SaaS B2B di atas, React 19.3 + Vite 8 menang di angka 4,15; namun bila strategi akuisisi berubah dan menuntut halaman katalog publik berbasis SEO (bobot SEO naik dari 5% menjadi 30%), keunggulan segera bergeser ke Next.js 16.5 atau pemisahan situs hibrida. Pada profil Core Banking, Angular 22 tetap dominan (4,55) selama bobot governance dan audit bertahan di atas 45%; tetapi apabila produk hanyalah micro-site kampanye berumur 6 bulan dengan 3 engineer React, pergeseran bobot ke arah kecepatan onboarding dan jadwal rilis akan membuat React atau Next.js jauh lebih masuk akal secara ekonomis.

```ts
// Pseudo-code, tidak untuk dijalankan
type FrameworkId = 'react-vite' | 'nextjs' | 'angular';

interface DimensionScore {
  id: string;
  weight: number; // jumlah seluruh weight wajib 1.0
  scores: Record<FrameworkId, 1 | 2 | 3 | 4 | 5>;
  rationale: string;
}

function evaluateScorecard(dimensions: DimensionScore[]) {
  const sumWeight = dimensions.reduce((acc, d) => acc + d.weight, 0);
  if (Math.abs(sumWeight - 1) > 0.001) {
    throw new Error(`Total bobot harus 1.0, ditemukan ${sumWeight}`);
  }

  const totals: Record<FrameworkId, number> = {
    'react-vite': 0,
    nextjs: 0,
    angular: 0,
  };

  for (const dim of dimensions) {
    for (const fw of Object.keys(totals) as FrameworkId[]) {
      totals[fw] += dim.scores[fw] * dim.weight;
    }
  }

  return Object.entries(totals).sort((a, b) => b[1] - a[1]);
}
```

### Model Total Cost of Ownership (TCO) 3–5 tahun

Kecepatan hari pertama (Day-1 velocity) sering menipu. Mayoritas biaya perangkat lunak berada pada **Day-2 maintenance**. Evaluasi lima pos berikut selama 3–5 tahun:

1. **Infrastruktur dan runtime:** Aplikasi CSR di-host sebagai berkas statis CDN dengan biaya nyaris nol. Next.js SSR, [ISR](../../05-lampiran/glosarium.md#isr), atau [Cache Components](../../05-lampiran/glosarium.md#cache-components) membutuhkan server compute aktif, distribusi cache lintas instance, dan proteksi lonjakan CPU saat kampanye promo.
2. **Rekrutmen dan onboarding:** React unggul pada suplai talenta lokal. Namun bila tiap squad memakai router dan state management berbeda, biaya transfer pengetahuan antar-squad menghapus keunggulan tersebut.
3. **Pajak upgrade:** Proyek React/Next menengah sering memuat 15–30 paket pihak ketiga; satu breaking change dapat menahan upgrade mayor berbulan-bulan. Angular menekan pajak ini lewat rilis terpadu dan `ng update`.
4. **Blast radius insiden:** Salah batas `"use client"` dan [Server Component](../../05-lampiran/glosarium.md#server-component) dapat membocorkan data atau memicu [hydration](../../05-lampiran/glosarium.md#hydration) mismatch pada alur checkout. Di Angular, sanitasi default dan mode [Zoneless](../../05-lampiran/glosarium.md#zoneless) mempersempit risiko dan memperjelas stack trace.
5. **Biaya audit:** Makin sedikit dependensi pihak ketiga tak terstandar, makin cepat tim keamanan memverifikasi [SBOM](../../05-lampiran/glosarium.md#sbom) dan header [CSP](../../05-lampiran/glosarium.md#csp).

### Anatomi ADR dan siklus hidupnya

ADR disimpan langsung di repositori kode (misalnya `docs/adr/0001-pemilihan-framework-frontend.md`) dan di-review melalui Pull Request. Prinsip utamanya adalah **immutability**: bila konteks berubah dua tahun mendatang, ADR lama tidak dihapus, melainkan diberi status `Superseded by ADR-0008` dan diikuti ADR baru.

```mermaid
stateDiagram-v2
    [*] --> Draft: Riset & Scorecard
    Draft --> Proposed: PR Review Dibuka
    Proposed --> Accepted: Disetujui Stakeholder
    Proposed --> Rejected: Ditolak dengan Bukti
    Accepted --> Superseded: Diganti ADR Baru
    Accepted --> Deprecated: Sistem Dihentikan
    Rejected --> [*]
    Superseded --> [*]
    Deprecated --> [*]
```

```markdown
# ADR-0001: Pemilihan Framework Frontend untuk [Nama Produk]

- **Status:** Proposed
- **Tanggal:** 2026-12-23
- **Pengambil Keputusan:** Frontend Lead, Principal Engineer, Head of Infrastructure

## 1. Konteks & Hard Constraints
Tujuan produk, kebutuhan SEO, profil perangkat pengguna, regulasi (UU PDP/audit),
dan kesiapan tim operasional. Sebutkan kandidat yang gugur di gerbang awal.

## 2. Opsi yang Dipertimbangkan
1. React 19.3 + Vite 8 (TS 7.0 strict) — skor: X,XX / 5,00
2. Next.js 16.5 App Router (TS 7.0 strict) — skor: X,XX / 5,00
3. Angular 22 Standalone/Signals/Zoneless (TS 6.0 strict) — skor: X,XX / 5,00

## 3. Keputusan
Memilih **[Framework]** karena [2–3 alasan terukur sesuai hard constraint & skor].

## 4. Konsekuensi & Mitigasi
- Positif: [Keuntungan biaya, kecepatan, atau keamanan]
- Negatif (trade-off): [Kelemahan sadar yang diterima]
- Mitigasi CI: bundle budget, audit SBOM, aturan linting batas modul

## 5. Revisit Trigger
Tinjau ulang bila jumlah squad, kebutuhan SEO, SLA Core Web Vitals,
atau syarat regulasi berubah melewati ambang yang disepakati.
```

### Strategi hibrida dan batas domain

Anda tidak wajib memaksakan satu framework untuk semua permukaan produk. Memisahkan situs publik berkebutuhan SEO (Next.js SSG/ISR) dari console B2B di balik login (React + Vite) lewat [Strangler Fig pattern](../../05-lampiran/glosarium.md#strangler-fig) di reverse proxy sering jauh lebih hemat risiko. Keduanya cukup berbagi [design tokens](../../05-lampiran/glosarium.md#design-tokens) di [monorepo](../../05-lampiran/glosarium.md#monorepo) serta sesi [HttpOnly cookie](../../05-lampiran/glosarium.md#httponly-cookie) yang konsisten.

```nginx
# Pseudo-code, tidak untuk dijalankan
server {
    server_name produk.contoh.test;

    location / {
        proxy_pass http://nextjs_public_upstream;
    }

    location /app/ {
        root /var/www/console-spa;
        try_files $uri $uri/ /app/index.html;
    }
}
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Keputusan framework yang sehat selalu berawal dari **kebutuhan produk, batas regulasi, dan kapasitas tim**, bukan tren media sosial. Kunci alasan keputusan dalam ADR yang terhubung langsung ke aturan otomatis di CI agar arsitektur tetap konsisten bertahun-tahun kemudian.

Terapkan praktik berikut agar evaluasi benar-benar berjalan di organisasi:

- **Workshop bobot lintas fungsi:** Libatkan Frontend, Backend, SRE, Security, dan Product untuk mengunci bobot sebelum memperdebatkan skor framework. Kesepakatan awal mencegah bias pembenaran.
- **Time-boxed PoC maksimal 5 hari kerja:** Jika skor berakhir seri atau ada risiko belum teruji (nonce CSP di [proxy.ts](../../05-lampiran/glosarium.md#proxy-nextjs), [backpressure](../../05-lampiran/glosarium.md#backpressure) streaming, autentikasi [PKCE](../../05-lampiran/glosarium.md#pkce)), bangun satu irisan vertikal nyata dan ukur performanya langsung, bukan hanya membaca klaim vendor.
- **Fitness check otomatis di CI:** Ubah mitigasi pada ADR menjadi guard otomatis. React + Vite memakai `size-limit` ([bundle budget](../../05-lampiran/glosarium.md#bundle-budget)) dan lint batas impor. Next.js menjaga modul sensitif dengan `server-only` di [Data Access Layer](../../05-lampiran/glosarium.md#data-access-layer). Angular mengaktifkan `budgets` di `angular.json` dan strict templates.
- **Isolasi domain dan Runtime Config:** Taruh logika domain murni (nominal rupiah integer, validasi skema, mapper DTO) di paket TypeScript tanpa ketergantungan framework, serta gunakan pola [Runtime Config](../../05-lampiran/glosarium.md#runtime-config) agar satu image dapat dipromosikan lintas environment dan mudah di-rollback.
- **Tinjauan ADR berkala dan kepemilikan jelas:** Tetapkan pemilik dokumen (biasanya Frontend Lead bersama Principal Engineer) dan evaluasi ulang seluruh ADR berstatus `Accepted` setiap enam bulan atau saat terjadi insiden besar. Bila sebuah aturan di ADR sudah tidak relevan lagi, segera tulis ADR pengganti alih-alih membiarkan tim diam-diam melanggar dokumen lama di kode produksi.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Melakukan big-bang rewrite di tengah proyek aktif tanpa bukti bottleneck terukur hampir selalu memakan waktu berbulan-bulan, memicu regresi lama, dan tidak memberi nilai bisnis baru bagi pengguna.

### 1. Memakai Next.js penuh untuk console internal di balik login

- **Keputusan keliru:** Membangun admin dashboard tanpa halaman publik menggunakan Next.js 16 SSR dinamis, lengkap dengan autoscaling server Node.js dan debugging batas `"use client"` untuk chart real-time.
- **Akibatnya:** Biaya server meningkat, risiko [hydration](../../05-lampiran/glosarium.md#hydration) mismatch bertambah, dan pengujian lebih lambat tanpa manfaat SEO apa pun.
- **Pendekatan benar:** Gunakan React 19.3 + Vite 8 statis bila seluruh produk di balik login dan sudah memiliki backend terpisah. Pilih Next.js bila SSR, SEO, [PPR](../../05-lampiran/glosarium.md#ppr), atau BFF terpadu benar-benar dibutuhkan.

### 2. Menggunakan rata-rata skor polos atau mengubah bobot demi favorit

- **Keputusan keliru:** Menilai semua dimensi berbobot sama atau menaikkan bobot "DX favorit" hingga kandidat pilihan awal menang.

```ts
// Pseudo-code, tidak untuk dijalankan
// Salah: SEO dan biaya hosting dianggap setara untuk intranet VPN
const avg = (seo + hosting + dx + audit + forms) / 5;
if (avg >= 4.0) selectFramework(candidate); // Pelanggaran hard constraint terlewat
```

- **Akibatnya:** ADR kehilangan kredibilitas sebagai dokumen teknis dan risiko fatal baru terlihat setelah proyek berjalan jauh.
- **Pendekatan benar:** Kunci hard constraint dan bobot bersama sebelum menempelkan nama framework, lalu laporkan margin kurang dari 0,25 poin sebagai seri.

### 3. Arsitektur React tanpa "paved road" di organisasi multi-squad

- **Keputusan keliru:** Memilih React 19 + Vite 8 untuk 8 squad karena fleksibel, tanpa ADR turunan soal router, state, form, styling, dan batas modul.
- **Akibatnya:** Setahun kemudian satu repo menampung banyak library tumpang tindih; perpindahan engineer antar-squad justru memakan waktu lebih mahal daripada belajar Angular.
- **Pendekatan benar:** Lengkapi keputusan React/Next.js di tim besar dengan standar resmi (mis. [TanStack Query](../../05-lampiran/glosarium.md#tanstack-query), [Zustand](../../05-lampiran/glosarium.md#zustand), [Zod](../../05-lampiran/glosarium.md#zod)) dan aturan linter batas folder di [monorepo](../../05-lampiran/glosarium.md#monorepo).

### 4. Mengaktifkan SSR Angular secara global tanpa kebutuhan nyata

- **Keputusan keliru:** Menyalakan `@angular/ssr` untuk seluruh rute portal transaksi internal tanpa [TransferState](../../05-lampiran/glosarium.md#transfer-state) atau [incremental hydration](../../05-lampiran/glosarium.md#incremental-hydration).
- **Akibatnya:** Beban API backend berlipat ganda saat hydration dan risiko kebocoran cache antar-pengguna meningkat bila header cache keliru.
- **Pendekatan benar:** Jalankan Angular 22 mode SPA [Zoneless](../../05-lampiran/glosarium.md#zoneless) di belakang Nginx untuk aplikasi internal, dan aktifkan SSR/prerender hanya pada rute publik yang membutuhkannya.

## Di dunia nyata

Ketiga domain handbook ini membuktikan bahwa scorecard yang sama menghasilkan pemenang berbeda karena konteks bisnis berbeda:

- **AntreRapi Console (`PT Antre Rapi Nusantara`, `*.antrerapi.test`) — React 19.3 + Vite 8 + TypeScript 7.0 strict:**
  Dashboard SaaS B2B manajemen antrean multi-outlet berada seluruhnya di balik login. Hard constraint utamanya adalah biaya hosting minimal, kecepatan iterasi tim kecil, dan rekrutmen developer React yang cepat. React + Vite menang lewat CDN statis, HMR cepat berbasis [Rolldown](../../05-lampiran/glosarium.md#rolldown)/Oxc, serta ekosistem [Vitest](../../05-lampiran/glosarium.md#vitest) + [MSW](../../05-lampiran/glosarium.md#msw). Trade-off yang diterima adalah disiplin menyepakati konvensi internal sejak awal.

- **NusaMarket (`PT Nusa Niaga Digital`, `*.nusamarket.test`) — Next.js 16.5 (App Router) + React 19.3 + TypeScript 7.0 strict:**
  Marketplace publik ini bertumpu pada trafik organik Google, OpenGraph dinamis, dan kecepatan akses di ponsel kelas menengah. Next.js 16.5 unggul lewat [RSC](../../05-lampiran/glosarium.md#rsc), [PPR](../../05-lampiran/glosarium.md#ppr), [Cache Components](../../05-lampiran/glosarium.md#cache-components), serta Route Handler/[BFF](../../05-lampiran/glosarium.md#bff) tipis untuk orkestrasi API. Mitigasi wajib dalam ADR mencakup anggaran autoscaling SSR saat promo, pengamanan [Server Actions](../../05-lampiran/glosarium.md#server-actions) dan [idempotency key](../../05-lampiran/glosarium.md#idempotency-key) checkout, serta pengujian [Playwright](../../05-lampiran/glosarium.md#playwright).

- **FinCore Portal (`Bank Nusantara Digital`, `*.fincore.test`) — Angular 22 (Standalone, Signals, Zoneless, `OnPush` default) + TypeScript 6.0 strict:**
  Portal perbankan internal beralur persetujuan ganda (maker-checker) dengan banyak squad menuntut konsistensi 5+ tahun, jejak audit ketat ([CSP](../../05-lampiran/glosarium.md#csp) nonce, sanitasi DOM, XSRF, kepatuhan [UU PDP](../../05-lampiran/glosarium.md#uu-pdp)), dan minim dependensi eksternal. Angular 22 unggul berkat [dependency injection](../../05-lampiran/glosarium.md#dependency-injection), form terstandar, [ComponentHarness](../../05-lampiran/glosarium.md#component-harness), dan `ng update`. Trade-off berupa waktu rekrutmen senior Angular diatasi lewat onboarding terstruktur dan CLI schematics.

Untuk tim engineering di Indonesia, masukkan pula tiga realitas lokal berikut ke dalam ADR:

1. **Pasar talenta dan biaya rotasi:** Suplai developer React dan Next.js di Indonesia jauh lebih luas untuk startup yang perlu merekrut cepat dalam hitungan minggu. Sebaliknya, pada organisasi perbankan atau korporasi besar dengan perputaran anggota lintas divisi, keseragaman konvensi Angular 22 sering memangkas biaya onboarding ulang dan mencegah munculnya pola kode berbeda di tiap squad.
2. **Jaringan dan perangkat pengguna akhir:** Mayoritas pengguna ritel Indonesia mengakses aplikasi dari koneksi 4G tidak stabil dan ponsel Android kelas menengah ke bawah. Keputusan memilih [RSC](../../05-lampiran/glosarium.md#rsc), code splitting agresif, atau mode [PWA](../../05-lampiran/glosarium.md#pwa) wajib divalidasi lewat data [RUM](../../05-lampiran/glosarium.md#rum) dan [OpenTelemetry](../../05-lampiran/glosarium.md#opentelemetry) pada kondisi throttle realistis, bukan sekadar pengujian di laptop pengembang dengan Wi-Fi kantor.
3. **Regulasi nasional dan kesiapan audit:** Untuk sistem yang memproses data pribadi sensitif atau transaksi finansial, rancang kepatuhan [UU PDP](../../05-lampiran/glosarium.md#uu-pdp) sejak hari pertama—bersihkan cache browser saat logout, larang pengiriman PII di URL query string, dan siapkan arsip ADR bersama [SBOM](../../05-lampiran/glosarium.md#sbom) otomatis agar proses audit tidak menunda jadwal rilis.

## Latihan

1. **`[Dasar]` Scorecard 21 dimensi untuk proyek Anda:** Pilih satu aplikasi nyata atau ide produk. Tulis minimal 3 hard constraint, tetapkan bobot 5 kelompok dimensi (total 100%), lalu hitung skor tertimbang ketiga framework.
   - *Kriteria selesai:* Total bobot tepat 100%, setiap skor 1–5 memiliki alasan satu kalimat, dan status gugur hard constraint dinyatakan eksplisit.

2. **`[Menengah]` Uji sensitivitas dan draf ADR:** Dari hasil Latihan 1, geser bobot kelompok terpenting ±10% (sesuaikan sisanya ke 100%), lalu susun dokumen ADR lengkap berisi konteks, trade-off, dan minimal 3 fitness check CI.
   - *Kriteria selesai:* ADR memuat status, tanggal, skor sebelum dan sesudah uji sensitivitas, minimal 2 trade-off sadar, dan revisit trigger terukur.

3. **`[Menengah]` Desain arsitektur hibrida:** Sebuah SaaS React + Vite (seperti `*.antrerapi.test`) membutuhkan 500 halaman direktori tenant publik untuk SEO tanpa menulis ulang console internal. Bandingkan migrasi penuh ke Next.js 16.5 vs pemisahan edge routing publik dan SPA internal.
   - *Kriteria selesai:* Perbandingan mencakup alur path routing (diagram Mermaid atau tabel), strategi cookie sesi dan design tokens bersama, serta estimasi risiko kedua opsi.

4. **`[Tantangan]` Paket ADR eksekutif untuk migrasi portal bank:** Susun proposal kepada VP Engineering/CTO untuk menentukan upgrade bertahap ke Angular 22 (Zoneless) vs rewrite ke React/Next.js, lengkap dengan TCO 4 tahun, rencana PoC 5 hari kerja, dan `ADR-0002` pengganti keputusan lama.
   - *Kriteria selesai:* Tabel TCO menampilkan asumsi transparan (infra, rekrutmen, pelatihan, upgrade, audit), PoC memuat minimal 4 metrik lolos/gagal objektif, dan risiko rekrutmen dibahas seimbang tanpa menyembunyikan biaya rewrite.

## Ringkasan

- Tidak ada framework terbaik universal; pilihan tepat ditentukan oleh produk, regulasi, hosting, dan struktur organisasi dalam horizon 3–5 tahun.
- Pisahkan hard constraint dari preferensi berbobot sebelum menilai agar rata-rata skor tidak menutupi pelanggaran fatal.
- Lakukan uji sensitivitas bobot; selisih di bawah 0,25 poin dianggap seri dan diputuskan melalui kesiapan tim serta risiko talenta.
- Evaluasi TCO mencakup biaya server, rekrutmen, pajak upgrade, blast radius insiden, dan audit—bukan hanya kecepatan prototipe awal.
- Pemisahan hibrida di batas domain (publik SSR/SSG dan internal SPA) sering lebih aman daripada big-bang rewrite.
- [ADR](../../05-lampiran/glosarium.md#adr) disimpan di repositori, bersifat immutable (`Superseded` bila diganti), dan menautkan mitigasi ke fitness check CI.
- Baseline handbook: AntreRapi Console (React 19.3 + Vite 8), NusaMarket (Next.js 16.5), dan FinCore Portal (Angular 22 Zoneless).

## Referensi resmi

- [React Documentation — Learn](https://react.dev/learn)
- [Next.js Documentation — App Router](https://nextjs.org/docs/app)
- [Angular Documentation — Overview](https://angular.dev/overview)
- [Vite Guide — Features & Build](https://vite.dev/guide/)
- [Architectural Decision Records (ADR) GitHub Organization](https://adr.github.io/)
- [Cognitect — Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
- [web.dev — Core Web Vitals](https://web.dev/articles/vitals)
- [OWASP Top Ten](https://owasp.org/www-project-top-ten/)
- [JDIH BPK RI — UU No. 27 Tahun 2022 (UU PDP)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)

---

**Navigasi:** [← P08 · Benchmark Bundle Size, CWV & Footprint](../P08-benchmark-bundle-size-cwv-dan-footprint/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md)
