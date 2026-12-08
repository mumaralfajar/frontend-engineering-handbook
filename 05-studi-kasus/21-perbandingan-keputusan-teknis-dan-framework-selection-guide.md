# Bab 21: Perbandingan Keputusan Teknis & Framework Selection Guide

> **Bagian:** 05 — Studi Kasus Arsitektur & Perbandingan Keputusan | **Level:** Senior → Architect / Tech Lead | **Prasyarat:** [Bab 19](./19-case-study-react-consumer-ecommerce-platform.md), [Bab 20](./20-case-study-angular-enterprise-banking-erp-portal.md) | **Estimasi Baca:** 45 menit

[Daftar Isi](../README.md) | [← Bab 20: Studi Kasus Angular — Enterprise Banking & ERP Portal](./20-case-study-angular-enterprise-banking-erp-portal.md) | [Bab Berikutnya: Hands-On Labs & Tantangan Arsitektur →](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md)

---

## Mengakhiri Perang Agama Framework: Berpikir dalam Trade-off

Pertanyaan *"Mana yang lebih bagus, React atau Angular?"* adalah pertanyaan yang salah bagi seorang Software Architect. Keduanya telah menggerakkan sistem bernilai miliaran dolar. Pertanyaan yang benar adalah: **"Dengan karakteristik domain bisnis, struktur tim, target umur sistem, dan ekosistem kami, mana yang memberikan *total cost of ownership (TCO)* paling optimal?"**

---

## 1. Matriks Perbandingan Objektif 22 Dimensi: React 19+ vs Angular v19+

| # | Dimensi Evaluasi | React 19+ (+ Ekosistem Pilihan) | Angular v19+ (Platform Terpadu) |
| :--- | :--- | :--- | :--- |
| 1 | **Filosofi Inti** | Library UI (*composable*, *unopinionated*). | Full Application Platform (*batteries-included*, *opinionated*). |
| 2 | **Bahasa Template** | JSX/TSX (JavaScript penuh di dalam UI). | HTML Template + Built-in Control Flow (`@if`, `@for`, `@switch`). |
| 3 | **Paradigma Reaktivitas** | Top-down Snapshot + Fiber Reconciliation + React Compiler. | Fine-grained **Signals** (`signal`, `computed`, `linkedSignal`) + OnPush/Zoneless. |
| 4 | **Kurva Belajar Awal** | Landai untuk dasar (JSX + `useState`), curam di tingkat lanjut (`useEffect`, memoization, RSC, pilihan ekosistem). | Lebih curam di awal (TypeScript OOP, DI, RxJS, Signals), konsisten setelah dikuasai. |
| 5 | **Dependency Injection** | Tidak ada DI container bawaan; memakai Context API + props/hooks. | **Hierarchical DI Container** kelas satu (`inject()`, `InjectionToken`, `providers`). |
| 6 | **Routing** | Eksternal (React Router v7 atau TanStack Router). | Bawaan `@angular/router` (Guards, Resolvers, `withComponentInputBinding`). |
| 7 | **Forms Kompleks** | Eksternal (React Hook Form + Zod) atau React 19 Form Actions. | Bawaan **Typed Reactive Forms** (`FormGroup`, `FormArray`, `ControlValueAccessor`). |
| 8 | **Async & Concurrency** | `async/await` + `AbortController` + `useTransition`/`Suspense`/TanStack Query. | **RxJS** streams (`switchMap`/`exhaustMap`) + `httpResource` *(exp. v19.2+)* / Signals Interop. |
| 9 | **State Management** | Ekosistem beragam (Zustand, RTK, Jotai, XState). | Signal Service, **NgRx SignalStore**, atau **NgRx Store + Effects**. |
| 10 | **Styling & UI Kit** | Sangat luas: Tailwind, shadcn/ui, Radix, MUI, Panda CSS. | ViewEncapsulation bawaan; **Angular CDK + Material M3**, Spartan UI, PrimeNG. |
| 11 | **SSR, Edge & SEO** | **Sangat Matang** via Next.js App Router (RSC, Streaming, ISR, Edge). | **Kompetitif (v19+)** via `@angular/ssr` *(Hybrid Rendering Dev Preview v19, stabil v20+)* + `@defer`. |
| 12 | **Initial Bundle Minimum** | Lebih kecil untuk widget/landing page ringan. | Sedikit lebih besar di baseline runtime (terbantu `@defer` & Zoneless). |
| 13 | **Performa Update Granular** | Mengandalkan React Compiler / `memo` / atomic store selectors. | **Sangat Efisien** secara default lewat fine-grained Signal bindings. |
| 14 | **Tooling & CLI** | Vite / Next CLI; setup linter, testing, router dirakit tim. | **Angular CLI (`ng`)** terpadu (build, lint, schematics, budget check). |
| 15 | **Pengalaman Upgrade Mayor** | Manual per library pihak ketiga (*ecosystem churn* bisa terjadi saat Next/Router berubah). | **`ng update` + AST Codemods otomatis** (jalur upgrade v15→v19 sangat terprediksi). |
| 16 | **Konsistensi Antar Tim Besar** | Bergantung pada disiplin Tech Lead menyusun ESLint & arsitektur. | Tinggi secara bawaan karena seluruh developer memakai pola CLI/DI/Router yang sama. |
| 17 | **Testing Ergonomics** | Vitest + React Testing Library + MSW + Playwright. | Vitest/Jest + TestBed/ATL + **`ComponentHarness`** + MSW + Playwright. |
| 18 | **Monorepo Support** | Turborepo atau Nx. | **Nx** (dukungan mendalam) & Angular CLI workspaces. |
| 19 | **Micro-Frontends** | Module Federation (Webpack/Rspack/Vite), Single-SPA. | **Native Federation** (ESM tanpa Webpack) & `@angular/elements`. |
| 20 | **Ketersediaan Talent (Hiring)** | Sangat melimpah di semua level (namun variabilitas kualitas tinggi). | Lebih sedikit jumlahnya, tetapi rata-rata memiliki pemahaman struktur enterprise/TS kuat. |
| 21 | **Mobile Cross-Platform** | **React Native / Expo** (berbagi logika & mental model sangat mulus). | Ionic / Capacitor / NativeScript (tidak punya padanan langsung sebesar React Native). |
| 22 | **Ekosistem AI & Widget Terbuka** | Hampir semua SDK AI/visual/design baru merilis wrapper React lebih dulu. | Biasanya menyusul atau memanggil vanilla JS SDK melalui service wrapper. |

---

## 2. Analisis Lintas Domain: Bagaimana Jika Studi Kasus Bab 19 & Bab 20 Ditukar?

Menguji skenario terbalik adalah latihan berpikir terbaik bagi seorang Architect:

### Skenario A: Bagaimana Jika *NusaMarket* (E-Commerce SEO) Dibangun dengan Angular v19+?

- **Apakah bisa berhasil?** Bisa — dengan `@angular/ssr` Hybrid Rendering (`RenderMode.Server` di halaman produk, `Prerender` di homepage), `@defer (hydrate on viewport)` untuk ulasan, `NgOptimizedImage`, dan Spartan UI / Tailwind.
- **Tantangan & Biaya Tambahan yang Muncul**:
  1. **Ekosistem Edge & CDN Caching**: Next.js memiliki dukungan *on-demand ISR (`revalidateTag`)*, Edge Middleware, dan Vercel/Cloudflare deployment adapter yang jauh lebih matang untuk traffic lonjakan flash sale dibandingkan `@angular/ssr`.
  2. **Zero-Bundle Server Components**: Angular SSR tetap mengirim JS komponen ke client saat hidrasi penuh (walau ditunda lewat `@defer`), sedangkan Next.js RSC tidak pernah mengirim kode parser editorial ke browser sama sekali.
  3. **Custom Design & UI Velocity**: Merakit komponen editorial super-kustom dengan micro-animation lebih cepat menggunakan ekosistem React (Radix/shadcn/Motion) dibanding menyesuaikan Angular Material.

### Skenario B: Bagaimana Jika *FinCore* (Banking ERP Portal) Dibangun dengan React 19+?

- **Apakah bisa berhasil?** Bisa — banyak fintech besar berjalan mulus di React + TypeScript + Nx + TanStack Router/Query + RHF/Zod + Radix/MUI.
- **Tantangan & Biaya Tambahan yang Muncul**:
  1. **Beban Pengambilan Keputusan & Governance**: Tech Lead *FinCore* harus menyusun dan memelihara "meta-framework internal" sendiri (memilih & mengintegrasikan router + form library + validator + state store + HTTP interceptor + DI/Context testing mock) dan meng-upgrade masing-masing library itu secara terpisah selama 7–10 tahun!
  2. **Keseragaman 6 Squad**: Tanpa penegakan lint ketat, Squad A bisa memakai Zustand + Fetch wrapper sementara Squad B memakai RTK + Axios — sesuatu yang nyaris tidak terjadi di Angular karena `HttpClient`, `Router`, `ReactiveForms`, dan `inject()` seragam.
  3. **Stream Backpressure**: Untuk WebSocket fraud 300 pesan/detik, tim React sering tetap mengimpor `rxjs` atau menulis logic buffering manual yang di Angular sudah menjadi bagian inti platform.

---

## 3. Framework Selection Decision Tree & Weighted Scorecard

```mermaid
flowchart TD
    Q1{"Butuh Mobile Native Serumpun (React Native) atau RSC/Edge ISR Berat?"}
    Q1 -- "Ya" --> R_WIN["Kandidat Kuat: React 19 + Next.js / Vite"]
    Q1 -- "Tidak" --> Q2{"Portal Enterprise Besar, Form Kompleks Masif, Multi-Squad & Umur >5 Thn?"}
    Q2 -- "Ya" --> Q3{"Tim Nyaman dengan Opinionated Architecture, TS Ketat & DI/RxJS?"}
    Q3 -- "Ya" --> A_WIN["Kandidat Kuat: Angular v19+ + Nx"]
    Q3 -- "Tidak / Ekosistem Perusahaan Sudah React" --> R_ENT["React 19 + Nx + RTK/Zustand + RHF + TanStack"]
    Q2 -- "Tidak (Startup Cepat / Produk Eksperimental / Tim Kecil)" --> R_WIN
```

### Template Scorecard Pengambilan Keputusan Teknis (Bobot 1–5)

Saat melakukan evaluasi bersama VP Engineering / CTO, isi scorecard objektif ini untuk proyek spesifik kamu. Di bawah ini adalah **contoh perhitungan nyata untuk domain *FinCore Banking ERP* (Bab 20)** vs ***NusaMarket E-Commerce* (Bab 19)**:

| Kriteria Evaluasi | Bobot (%) | Skor React (FinCore) | Skor Angular (FinCore) | Skor React (NusaMarket) | Skor Angular (NusaMarket) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Kesiapan Talent & Konsistensi Lintas Squad** | 25% | 3.5 (butuh disiplin ekstra) | **4.5** (seragam CLI/DI) | **4.5** (mudah rekrut React/Next) | 3.0 |
| **Kebutuhan SEO / RSC / Edge ISR Caching** | 20% | 1.0 *(tidak relevan)* | 1.0 *(tidak relevan)* | **5.0** (RSC + Next ISR) | 3.5 (`@angular/ssr`) |
| **Kompleksitas Form Regulasi & Governance >5 Thn** | 20% | 3.5 (RHF + Zod) | **5.0** (Typed Reactive Forms + Nx) | 4.0 | 4.5 |
| **Ekosistem UI Kustom & Kecepatan Eksperimen** | 20% | 4.0 | 4.0 (Material M3 cukup) | **5.0** (shadcn/Tailwind) | 3.0 |
| **Stream Backpressure & Upgrade Terprediksi** | 15% | 3.5 | **5.0** (`ng update` + RxJS) | 4.0 | 4.0 |
| **Total Skor Terbobot (Maks 5.00)** | **100%** | **3.10** | **3.88 (Menang untuk FinCore)** | **4.53 (Menang untuk NusaMarket)** | **3.55** |

> **Catatan Metodologi Scorecard**: Untuk memudahkan perbandingan paralel, tabel di atas memakai bobot tetap yang sama bagi kedua kasus sehingga kriteria *SEO/ISR* tetap tercantum (`1.0` untuk kedua opsi pada *FinCore* karena sama-sama portal internal). Dalam ADR produksi nyata, tim boleh menetapkan bobot **0% untuk SEO** pada portal internal lalu mengalihkan bobot tersebut ke kriteria kepatuhan/auditabilitas (*Compliance & Auditability*).

### Template Dokumen ADR Resmi (`docs/adr/0001-frontend-stack.md`)

```markdown
# ADR-0001: Pemilihan Framework Frontend & Arsitektur Build
- **Status**: Accepted
- **Tanggal**: 2026-12-08
- **Konteks Bisnis**: Portal internal berumur 7+ tahun, 30+ engineer, form kepatuhan multi-step, tanpa kebutuhan SEO publik.
- **Keputusan**: Menggunakan Angular v19+ (Standalone, Signals, Zoneless) + Nx Monorepo + NgRx SignalStore + Typed Reactive Forms.
- **Opsi Ditolak**: React + Vite + RTK (ditolak karena menambah beban pemeliharaan multi-library governance lintas 6 squad).
- **Konsekuensi & Mitigasi**: Kurva belajar awal RxJS & DI bagi rekrutan baru dimitigasi dengan modul onboarding internal & lint rules Nx.
```

---

## 4. Playbook Migrasi Legacy & Koeksistensi (*Strangler Fig Pattern*)

Banyak perusahaan tidak memulai dari kanvas kosong; mereka mewarisi aplikasi **React 16/17 Class Components** atau **AngularJS / Angular v11 NgModules** yang tetap menghasilkan pendapatan tiap hari.

### 4.1 Aturan Emas Migrasi Modern

1. **Dilarang "Big Bang Rewrite"**: Menulis ulang aplikasi 300 halaman dari nol selama 12 bulan sementara fitur bisnis berhenti hampir selalu gagal (*Second-System Effect*).
2. **Gunakan Strangler Fig Pattern**:
   - Letakkan Reverse Proxy (Nginx / Cloudflare / Next.js Rewrites) atau Shell Host di depan.
   - Rute baru (`/v2/checkout`, `/v2/reports`) disajikan oleh aplikasi modern, sementara rute lama tetap dilayani oleh codebase lama hingga dimigrasikan satu per satu.

```nginx
# Contoh Reverse Proxy Strangler Fig di Nginx: migrasi bertahap per route prefix
server {
  listen 80;

  # Rute baru yang sudah dimigrasikan diarahkan ke aplikasi React 19 / Angular v19 baru
  location /v2/ {
    proxy_pass http://modern_frontend_upstream;
  }

  # Seluruh rute lama tetap dilayani aman oleh aplikasi legacy hingga tuntas dimigrasi
  location / {
    proxy_pass http://legacy_frontend_upstream;
  }
}
```

3. **Jalur Upgrade Bertahap di Dalam Framework yang Sama**:
   - **React 16/17/18 → React 19**:
     - Naik ke React 18 dulu untuk mengaktifkan `createRoot` dan memperbaiki error `<StrictMode>`.
     - Hapus *deprecated lifecycle* (`componentWillMount`/`WillReceiveProps`).
     - Jalankan codemod resmi React 19 (`npx codemod@latest react/19/migration-recipe`) untuk membersihkan `forwardRef`, `propTypes`, dan `ReactDOM.render`.
     - Aktifkan React Compiler secara bertahap per direktori.
   - **Angular v12–v16 → Angular v19+ (Standalone + Signals + Zoneless)**:
     - Upgrade bertahap **1–2 versi mayor per langkah** menggunakan `ng update` (jangan melompat dari v12 langsung ke v19 dalam satu commit!).
     - Jalankan schematic resmi: `ng g @angular/core:standalone` (konversi NgModules → Standalone) dan `ng g @angular/core:control-flow` (`*ngIf`/`*ngFor` → `@if`/`@for`) serta `ng g @angular/core:signal-input-migration`.
     - Migrasikan komponen ke `ChangeDetectionStrategy.OnPush` + Signals terlebih dahulu sebelum menguji pelepasan `Zone.js`.
4. **Koeksistensi React ↔ Angular**:
   - Jika dua tim dengan stack berbeda harus bersatu di satu produk, gunakan **Route-level Separation** di balik Reverse Proxy/BFF (paling murah dan stabil) atau bungkus widget kecil lintas framework dengan **Web Components (`@angular/elements`)** hanya bila keduanya benar-benar wajib tampil dalam satu layar yang sama:

```typescript
// 1. Komponen Angular asal (pastikan output memakai alias kebab-case untuk DOM CustomEvent!)
// approval-widget.component.ts
import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";

@Component({
  selector: "app-approval-widget",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" (click)="txApproved.emit({ txId: txId() })">
      Setujui Transaksi {{ txId() }}
    </button>
  `,
})
export class ApprovalWidgetComponent {
  // `@angular/elements` otomatis memetakan input `txId` menjadi atribut HTML `tx-id`
  readonly txId = input.required<string>();
  readonly txApproved = output<{ txId: string }>({ alias: "tx-approved" });
}
```

```typescript
// 2. Registrasi Web Component dengan Zoneless Change Detection agar berjalan mulus di host non-Angular!
// web-component.bootstrap.ts
import { provideExperimentalZonelessChangeDetection } from "@angular/core"; // v20+: provideZonelessChangeDetection()
import { createCustomElement } from "@angular/elements";
import { createApplication } from "@angular/platform-browser";
import { ApprovalWidgetComponent } from "./approval-widget.component";

(async () => {
  const app = await createApplication({
    providers: [provideExperimentalZonelessChangeDetection()],
  });
  const ApprovalElement = createCustomElement(ApprovalWidgetComponent, {
    injector: app.injector,
  });
  if (!customElements.get("fincore-approval-widget")) {
    customElements.define("fincore-approval-widget", ApprovalElement);
  }
})();
```

```tsx
// 3. Konsumsi aman di React 19 Host (deklarasi JSX di `react` module + listener stabil via ref)
import { useEffect, useRef, type DetailedHTMLProps, type HTMLAttributes } from "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "fincore-approval-widget": DetailedHTMLProps<
        HTMLAttributes<HTMLElement> & { "tx-id"?: string },
        HTMLElement
      >;
    }
  }
}

export function EmbeddedApprovalBridge({
  txId,
  onApproved,
}: {
  txId: string;
  onApproved: (approvedId: string) => void;
}) {
  const elRef = useRef<HTMLElement>(null);
  const onApprovedRef = useRef(onApproved);
  onApprovedRef.current = onApproved; // Hindari lepas-pasang listener jika parent mengirim inline callback

  useEffect(() => {
    const node = elRef.current;
    if (!node) return;
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ txId: string }>).detail;
      onApprovedRef.current(detail.txId);
    };
    node.addEventListener("tx-approved", handler);
    return () => node.removeEventListener("tx-approved", handler);
  }, []);

  return <fincore-approval-widget ref={elRef} tx-id={txId} />;
}
```

### 4.2 Checklist Kesiapan Sebelum & Sesudah Migrasi Legacy

Jangan pernah menilai keberhasilan migrasi dari jumlah file yang dipindah saja — ukur dampaknya pada bisnis dan keandalan teknik:

| Kategori Checklist | Metrik / Bukti yang Wajib Dikumpulkan | Target Minimal Sebelum Cutover Route |
| :--- | :--- | :--- |
| **Baseline Performa** | Ukur **LCP**, **INP**, **CLS**, dan *initial JS gzip size* dari halaman legacy via RUM & Lighthouse. | Aplikasi baru harus memiliki skor CWV **setara atau lebih baik** dari halaman legacy. |
| **Safety Net Test** | Tulis tes E2E Playwright untuk seluruh alur kritis pada rute legacy *sebelum* menyentuh kode lama. | 100% skenario bisnis kritis rute tersebut lulus otomatis di staging. |
| **Observability & Kill Switch** | Pasang **Feature Flag** / reverse proxy routing weight (5% → 25% → 100% canary) + Sentry release tag terpisah. | Mampu rollback traffic 100% kembali ke rute lama dalam **< 1 menit** tanpa deploy ulang. |
| **Budget & Security Parity** | Pastikan header **CSP**, proteksi CSRF/Auth cookie, dan sanitasi XSS tetap terjaga konsisten di rute baru. | Nol regresi audit keamanan & lulus check bundle budget CI. |

---

## 5. Anti-Pattern (Bad) vs Production Best Practice (Good)

- **BAD (*Resume-Driven Development*)**: Memilih Next.js + Micro-Frontends + GraphQL hanya karena sedang tren di media sosial untuk portal admin internal beranggotakan 4 engineer yang sebelumnya seluruhnya ahli Angular; atau memaksakan Angular untuk landing page editorial ringan yang membutuhkan custom WebGL & Next.js Edge ISR.
- **GOOD (*Context-Driven Architecture*)**: Menuliskan **1 halaman ADR resmi** di repository (`docs/adr/0001-frontend-stack.md`) berisi konteks bisnis, kriteria scorecard, opsi yang ditolak, risiko yang diterima, dan rencana mitigasi sebelum menulis kode fitur pertama.

---

## 6. Cek Pemahaman & Mini-Challenge

1. **Swap Analysis**: Seorang CTO ingin memakai Angular untuk membuat platform *AI Prompt & Editorial Marketplace* publik yang mengutamakan SEO, Edge streaming AI token, dan komponen animasi sangat unik; sebaliknya tim lain ingin memakai React tanpa standar router/form tetap untuk 40 developer bank membangun ERP 10 tahun. Identifikasi 2 risiko arsitektural utama pada masing-masing pilihan!
2. **Strangler Fig**: Mengapa migrasi dari React 16 atau Angular v11 menuju arsitektur modern sebaiknya dilakukan secara bertahap per rute/fitur menggunakan *Strangler Fig Pattern* dibanding menghentikan pengembangan bisnis selama 9 bulan untuk *full rewrite*?
3. **Mini-Challenge (Bridge ke [Lab 9 & Lab 10](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Isi **Weighted Scorecard** di atas untuk kasus hipotetis: *"Sistem Manajemen Rumah Sakit Regional dengan 18 developer, form rekam medis ratusan field, dukungan offline saat internet puskesmas putus, dan tanpa kebutuhan SEO publik."* Tulis kesimpulan ADR-mu dalam 3 paragraf!

---

[Daftar Isi](../README.md) | [← Bab 20: Studi Kasus Angular — Enterprise Banking & ERP Portal](./20-case-study-angular-enterprise-banking-erp-portal.md) | [Bab Berikutnya: Hands-On Labs & Tantangan Arsitektur →](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md)
