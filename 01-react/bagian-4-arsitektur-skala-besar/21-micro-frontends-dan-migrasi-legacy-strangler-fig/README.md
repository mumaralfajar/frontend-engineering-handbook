# Modul 21 · Micro-frontends & migrasi legacy (Strangler Fig)

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 20 · Monorepo, shared design system & tooling](../20-monorepo-shared-design-system-dan-tooling/README.md), [Micro-Frontends](../../../05-lampiran/glosarium.md#micro-frontends), [Module Federation](../../../05-lampiran/glosarium.md#module-federation), [Strangler Fig pattern](../../../05-lampiran/glosarium.md#strangler-fig), [Web Components](../../../05-lampiran/glosarium.md#web-components), [Error boundary](../../../05-lampiran/glosarium.md#error-boundary), [XSS](../../../05-lampiran/glosarium.md#xss), Node.js `>= 26`, dan pnpm `>= 10`

Micro-Frontends (MFE) bukan obat ajaib untuk aplikasi kecil. Memecah satu SPA React menjadi lima aplikasi terpisah menambah kompleksitas CI/CD, risiko ketidakcocokan versi React, latensi unduhan chunk remote, serta beban observabilitas. Namun, ketika beberapa tim otonom harus men-deploy fitur berbeda ke **AntreRapi Console** (`PT Antre Rapi Nusantara`), atau saat perusahaan mengganti aplikasi legacy tanpa big-bang rewrite, MFE dan pola **Strangler Fig** menjadi pengaman strategis.

Modul ini membahas evaluasi kapan [Micro-Frontends](../../../05-lampiran/glosarium.md#micro-frontends) layak dipakai dibanding FSD dan monorepo, kontrak [Module Federation 2.0](../../../05-lampiran/glosarium.md#module-federation) (singleton React & allowlist origin) dengan isolasi [Error boundary](../../../05-lampiran/glosarium.md#error-boundary) + `Suspense`, jembatan [Web Components](../../../05-lampiran/glosarium.md#web-components) (`customElements`) yang aman dari [DOM XSS](../../../05-lampiran/glosarium.md#xss) via `textContent` dan `replaceChildren`, serta perutean [Strangler Fig](../../../05-lampiran/glosarium.md#strangler-fig) berbasis tenant canary (`BR-01`).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. **Mengevaluasi** trade-off arsitektur Micro-Frontends terhadap FSD dan monorepo terstruktur berdasarkan batas organisasi (Conway's Law), frekuensi rilis lintas tim, serta biaya operasional jangka panjang.
2. **Menerapkan** kontrak validasi runtime Module Federation 2.0 (`validateSharedSingleton`) untuk menegakkan origin allowlist `remoteEntry.js` dan kesesuaian major version singleton `react` / `react-dom`.
3. **Merancang** pemuat modul remote tahan gangguan (`RemoteWidgetLoader`) menggunakan kombinasi `ErrorBoundary`, `Suspense`, dan invalidasi memo `React.lazy` agar kegagalan satu remote tidak menjatuhkan host shell.
4. **Membangun** jembatan Web Components (`registerAntreRapiCheckinElement`) yang berkomunikasi melalui atribut HTML dan `CustomEvent`, sekaligus menetralkan risiko DOM XSS dengan DOM API aman (`document.createElement`, `textContent`, `replaceChildren`).
5. **Mengonfigurasi** perutean Strangler Fig (`resolveStranglerTarget`) berbasis prefix rute dan tenant canary untuk memigrasikan aplikasi legacy secara bertahap dengan kemampuan rollback instan.
6. **Menguji** kontrak singleton, pemulihan retry remote, event Custom Element, ketahanan terhadap payload XSS, serta aturan routing canary secara otomatis di Vitest 5 dan `jsdom`.

---

## Konsep

### Masalah yang diselesaikan

Di **AntreRapi Console**—platform SaaS booking multi-tenant untuk salon, klinik, dan bengkel—dua masalah klasik muncul saat bisnis tumbuh ke fase multi-tim. Pertama, **kemacetan rilis antar-organisasi**: ketika tim Platform Shell, Scheduling, Check-in & Antrean, serta Billing/POS (integer Rupiah dengan `Intl.NumberFormat('id-ID', ...)`) dipaksa melakukan merge ke satu branch dan menunggu satu pipeline monolitik, bug kecil di modul laporan dapat menahan perbaikan kritis pada slot layanan. Kedua, **risiko big-bang rewrite**: membekukan fitur selama setahun untuk menulis ulang aplikasi legacy berusia enam tahun ke React 19 hampir selalu melampaui jadwal dan berisiko memicu gangguan check-in massal saat peluncuran serentak.

Meski demikian, bila hanya ada satu atau dua squad kecil yang merilis bersamaan, memecah aplikasi menjadi banyak remote runtime justru menambah biaya operasional tanpa manfaat nyata. Mental model arsitektur yang sehat selalu dimulai dari **kenapa** batas runtime dibutuhkan, bukan tren teknologi.

```mermaid
flowchart LR
    USER["Browser Operator (Outlet)"] --> PROXY["Reverse Proxy (Strangler Fig)"]
    PROXY -->|"/v2/bookings (Tenant Canary)"| HOST["React 19 Host Shell (MF 2.0)"]
    PROXY -->|"/legacy/reports (Non-Canary)"| LEGACY["Aplikasi Legacy (Portal Lama)"]
    HOST -->|"Kontrak Allowlist + Singleton React"| REMOTE["Remote Scheduler MFE"]
    HOST -->|"ErrorBoundary + Suspense"| FALLBACK["Fallback UI (Degraded Mode)"]
    LEGACY -->|"Atribut DOM + CustomEvent"| WC["Web Component Bridge (DOM API Aman)"]
```

Reverse proxy di lapisan terdepan mengarahkan request ke aplikasi React 19 modern atau legacy berdasarkan prefix URL dan tenant. Di dalam host shell modern, modul remote dimuat melalui kontrak Module Federation 2.0 yang tervalidasi dan terisolasi error-nya. Di dalam halaman legacy, widget modern seperti tombol check-in disematkan lewat Web Components tanpa memaksa seluruh halaman lama memuat React.

### 1. Conway's Law dan matriks keputusan: FSD + Monorepo vs Micro-Frontends

Conway's Law menyatakan struktur sistem cenderung meniru struktur komunikasi organisasi. Tiga tim otonom dengan SLA dan jadwal rilis terpisah membutuhkan isolasi deploy; sebaliknya, enam engineer dalam satu squad justru akan terbebani bila fitur sederhana harus melewati tiga PR remote dan negosiasi versi runtime.

| Kriteria | FSD + Monorepo (Modul 18 & 20) | Module Federation 2.0 (Runtime MFE) | Strangler Fig (Proxy) | Web Components Bridge |
|---|---|---|---|---|
| Jumlah tim | 1–3 tim (rilis bersama) | 4+ tim otonom (SLA terpisah) | Berapa pun saat migrasi | Widget lintas framework |
| Unit deploy | Satu aplikasi utama | Host & remote independen | Dua aplikasi di satu origin | Bundel skrip mandiri |
| Risiko runtime | Rendah (satu lockfile pnpm) | Tinggi jika singleton bocor | Terisolasi per halaman | Rendah bila widget ringan |
| Observabilitas | Satu source map & bundle | Per-remote & per-tim | Dua aplikasi + log proxy | Event lintas boundary DOM |
| Kapan dipilih | Default awal produk | Wajib deploy otonom | Migrasi legacy bertahap | Host PHP/JSP/AngularJS |

Perlu diingat bahwa **monorepo bukan lawan Micro-Frontends**. Anda dapat menyimpan host shell, remote scheduler, dan paket bersama (`@antrerapi/contracts`, `@antrerapi/ui`) dalam satu monorepo pnpm workspaces + Turborepo (Modul 20) sambil tetap men-deploy masing-masing secara independen. Hindari **distributed monolith**: memecah lima remote tetapi tetap harus men-deploy kelimanya bersamaan setiap kali satu kontrak state global berubah.

### 2. Module Federation 2.0: kontrak runtime, singleton React, dan origin allowlist

Module Federation memuat modul JavaScript dari origin berbeda saat runtime (melalui `remoteEntry.js` atau manifest MF 2.0 di Vite/Rspack). Kekuatan dinamis ini menuntut dua pagar kontrak sebelum remote dieksekusi:

1. **Origin allowlist (`new URL(remote.entryUrl).origin`).** Memuat `remoteEntry.js` dari URL tidak tervalidasi membuka celah supply-chain XSS di origin `*.antrerapi.test`. Pencocokan wajib memakai `origin` penuh (skema + host + port) hasil parser URL standar, bukan `startsWith` atau `includes` yang mudah ditembus subdomain palsu seperti `https://scheduler.antrerapi.test.penyerang.test`.
2. **Shared singleton (`react` & `react-dom`).** React menyimpan state Hooks dan dispatcher render pada instance modul aktif. Jika host memakai React 19 sementara remote diam-diam membundel React 18, browser akan mengeksekusi dua instance berbeda dan melempar `Invalid Hook Call` atau context `undefined`.

```typescript
// Ilustrasi konseptual kontrak singleton antara host shell dan remote
const contractCheck = validateSharedSingleton({
  hostReactMajor: 19,
  allowedOrigins: ['https://scheduler.antrerapi.test'],
  remote: {
    name: 'scheduler',
    entryUrl: 'https://scheduler.antrerapi.test/remoteEntry.js',
    sharedReactMajor: 19,
  },
});
```

Membandingkan major version (`19.2.0` vs `19.3.1` lolos; `18.3.0` ditolak) mencegah benturan antar-generasi Hooks sambil memberi ruang patch minor yang tetap kompatibel menurut SemVer. Trade-off jangka panjangnya adalah **upgrade major terkoordinasi**: saat host naik ke React 20, seluruh remote wajib dijadwalkan ikut naik atau diisolasi sementara sebagai Web Component terpisah.

### 3. Isolasi kegagalan remote: `ErrorBoundary`, `Suspense`, dan jebakan cache `React.lazy`

Di sistem terdistribusi dalam browser, anggap setiap remote berpotensi gagal: CDN tim Scheduling bisa mengembalikan HTTP 502 atau timeout saat koneksi gerai tidak stabil. Prinsip utamanya adalah **kegagalan parsial tidak boleh menjatuhkan host shell**. Resepsionis di `salon-melati.antrerapi.test` harus tetap melihat sidebar navigasi, menu check-in, dan peringatan lokal dengan tombol retry.

Kombinasi tiga lapis React 19 menanganinya secara deklaratif:
- `React.lazy(loadComponent)` membungkus dynamic import asinkron.
- `<Suspense fallback={...}>` menampilkan indikator `role="status"` selama chunk diunduh.
- `<ErrorBoundary fallbackRender={...}>` (`react-error-boundary`) menangkap error reject import maupun error render remote.

Jebakan klasiknya adalah **`React.lazy` men-cache Promise yang sudah reject secara internal**. Memanggil `resetErrorBoundary()` saja tidak akan memicu import ulang karena objek lazy lama masih menyimpan status gagal. Pola `useMemo(() => lazy(loadComponent), [loadComponent, attempt])` bersama state `attempt` memaksa React membuat wrapper `lazy` baru saat operator menekan retry. Perlu diingat, `ErrorBoundary` tidak menangkap error di event handler (`onClick`) atau timer asinkron; tim remote tetap wajib menanganinya secara lokal.

### 4. Web Components bridge dan keamanan DOM XSS pada `customElements`

Untuk menyematkan widget modern (seperti tombol check-in) ke halaman legacy PHP, JSP, atau AngularJS tanpa memuat host React penuh, **Web Components** (`customElements`) menyediakan kontrak netral browser: atribut HTML untuk data masuk (`this.getAttribute('booking-id')`), `CustomEvent` dengan `bubbles: true` untuk aksi keluar, serta guard idempoten `if (typeof customElements === 'undefined' || customElements.get(tagName)) return;` agar aman saat HMR maupun re-test.

#### Bahaya DOM XSS saat memakai `innerHTML` di Custom Element

Karena atribut `booking-id` bisa berasal dari input pengguna, URL, atau API legacy yang tidak tepercaya, menulis markup lewat template literal ke `this.innerHTML` membuka celah DOM XSS langsung:

```typescript
// JANGAN DITIRU: rentan DOM XSS jika booking-id berasal dari sumber tidak tepercaya
connectedCallback() {
  const bookingId = this.getAttribute('booking-id') ?? 'AR-101';
  this.innerHTML = `<button type="button">Check-in Bridge ${bookingId}</button>`;
}
```

`innerHTML` memicu parser HTML browser sehingga nilai atribut `<img src=x onerror="window.__xss=true">AR-999` berubah menjadi elemen `<img>` sungguhan dan mengeksekusi handler `onerror` di origin `*.antrerapi.test`—berpotensi mencuri data operasional atau memicu request atas nama sesi staf.

Pada perbaikan **Fase 1**, `kode/src/mfe/web-component-bridge.ts` **sudah diperbaiki** dari `this.innerHTML` mentah menjadi DOM API aman (**secure by construction**):
- Membuat elemen melalui `document.createElement('button')` dan menetapkan `btn.type = 'button'`.
- Mengisi label menggunakan **`btn.textContent = \`Check-in Bridge ${bookingId}\``** sehingga karakter `<`, `>`, dan `"` selalu dianggap teks literal.
- Memasang listener klik langsung pada `btn` dan memasangnya ke host secara atomik dengan **`this.replaceChildren(btn)`** agar tidak ada duplikasi tombol saat `connectedCallback()` terpanggil ulang.

Sebagai pertahanan berlapis, aktifkan header [CSP](../../../05-lampiran/glosarium.md#csp) ketat dan [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types). Untuk styling, **Light DOM** (dipakai di `kode/`) memudahkan pewarisan token CSS dan query `jsdom`, sedangkan **Shadow DOM** mengisolasi gaya dari CSS legacy namun menuntut `composed: true` pada `CustomEvent` agar event menembus batas shadow root.

### 5. Strangler Fig pattern dan strategi canary rollout per tenant

Pola **Strangler Fig** menaruh reverse proxy (Nginx, edge router, atau `proxy.ts`) di depan aplikasi legacy dan React 19 modern. Keputusan perutean di `kode/src/mfe/strangler-router.ts` memadukan dua syarat: prefix rute yang sudah termigrasi (`modernPrefixes`, misalnya `/v2/bookings` dan `/v2/scheduler`) dan daftar tenant canary (`canaryTenants`, aturan `BR-01` seperti `salon-melati.antrerapi.test`). Tenant non-canary (`klinik-sehat.antrerapi.test`) maupun rute lama (`/legacy/reports`) otomatis tetap diarahkan ke `'legacy-app'`.

Keunggulan terbesarnya adalah **rollback instan lewat konfigurasi** tanpa redeployment. Namun, siapkan **exit criteria** dan jadwal pemensiunan rute legacy agar tim tidak terjebak menanggung dual-running cost (cookie sesi `*.antrerapi.test`, format uang integer Rupiah, dan zona waktu ganda) selamanya.

### Legacy Bridge Note

Aplikasi legacy 2015–2022 umumnya mewarisi empat pola yang menghambat migrasi:
1. **Multi-app `<iframe>`:** memicu double scrollbar, URL browser tidak sinkron, fokus keyboard terputus, serta modal terpotong batas frame:

```html
<!-- Pseudo-code legacy bridge, tidak untuk digunakan pada fitur baru -->
<iframe src="https://legacy.antrerapi.test/reports" title="Laporan Lama"></iframe>
```

2. **Folder `components/` datar raksasa & HOC berlapis** (`withAuth(withTenant(withTracking(BookingPage)))`) yang menyembunyikan dependensi props.
3. **Webpack 4/5 MF v1 & Yarn/Lerna klasik** tanpa tipe TypeScript lintas remote, tanpa allowlist origin runtime, dan dengan `lerna bootstrap` yang lambat.
4. **Build-time baking `REACT_APP_*`** yang membekukan endpoint remote ke bundle sehingga setiap pemindahan URL memaksa build ulang.

Strategi modern menggabungkan **Strangler Fig** di reverse proxy, **Web Components** aman untuk widget lintas framework, dan **Module Federation 2.0** di monorepo pnpm + Turborepo (Modul 20). Runtime config container tanpa build ulang `REACT_APP_*` dibahas tuntas di Modul 22.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m21-mfe-strangler`) adalah aplikasi React 19.3 + Vite 8 + TypeScript 7.0 strict yang mempraktikkan keempat pilar Modul 21: validator kontrak singleton MF 2.0, `RemoteWidgetLoader` tahan outage, jembatan Web Component aman dari DOM XSS, dan perutean Strangler Fig berbasis tenant canary.

Sebelum masuk ke kode aplikasi, periksa terlebih dahulu dependensi dan konfigurasi TypeScript/Vitest pada `kode/package.json`, `kode/tsconfig.json`, dan `kode/vite.config.ts`. Proyek ini menjaga dependency tetap ramping: `react` (`19.3.1`), `react-dom` (`19.3.1`), dan `react-error-boundary` (`6.1.7`), sedangkan pengujian menggunakan `vitest` (`5.1.2`), `jsdom` (`31.3.0`), `@testing-library/react` (`16.3.3`), dan `@testing-library/user-event` (`14.6.15`). Di `kode/tsconfig.json`, opsi ketat seperti `"strict": true`, `"noUncheckedIndexedAccess": true`, dan `"exactOptionalPropertyTypes": true` aktif penuh—perhatikan bagaimana `exactOptionalPropertyTypes` memengaruhi properti opsional `reason?: string` dan `onReset?: () => void`.

```typescript
// File: vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
```

Konfigurasi Vitest menggunakan `environment: 'jsdom'` sehingga pengujian Web Components (`customElements.define`, `CustomEvent`, dan inspeksi node DOM untuk payload XSS) berjalan langsung di test runner tanpa memerlukan browser terpisah.

### Langkah 1 · Validasi kontrak singleton & origin allowlist (`federation-contract.ts`)

Langkah pertama adalah melindungi host shell dari dua kesalahan paling fatal di Module Federation: memuat `remoteEntry.js` dari origin asing atau memuat remote dengan major version React yang berbeda.

```typescript
// File: src/mfe/federation-contract.ts
export interface RemoteManifest {
  name: string;
  entryUrl: string;
  sharedReactMajor: number;
}

export function validateSharedSingleton({
  hostReactMajor,
  remote,
  allowedOrigins,
}: {
  hostReactMajor: number;
  remote: RemoteManifest;
  allowedOrigins: readonly string[];
}): { valid: boolean; reason?: string } {
  let origin: string;
  try {
    origin = new URL(remote.entryUrl).origin;
  } catch {
    return { valid: false, reason: 'URL remoteEntry tidak valid.' };
  }

  if (!allowedOrigins.includes(origin)) {
    return { valid: false, reason: `Origin remote '${origin}' tidak ada di allowlist.` };
  }

  if (remote.sharedReactMajor !== hostReactMajor) {
    return {
      valid: false,
      reason: `Versi singleton React tidak cocok (host v${hostReactMajor} vs remote v${remote.sharedReactMajor}).`,
    };
  }

  return { valid: true };
}
```

Perhatikan urutan validasi fail-fast di atas:

1. Validasi sintaks URL dengan `new URL(remote.entryUrl)` dibungkus blok `try/catch` agar input malformed tidak memicu exception tak tertangani.
2. Pemeriksaan allowlist dilakukan tepat terhadap `origin` hasil normalisasi parser URL standar (bukan substring `startsWith`).
3. Kesesuaian major version `sharedReactMajor` dibandingkan terhadap `hostReactMajor`. Bila seluruh pengecekan lolos, fungsi mengembalikan `{ valid: true }` tanpa menyertakan `reason: undefined` agar selaras dengan aturan `exactOptionalPropertyTypes: true` di TypeScript 7.

### Langkah 2 · Remote loader tahan kegagalan (`remote-widget-loader.tsx`)

Langkah kedua membungkus dynamic import remote dalam batas `ErrorBoundary` dan `Suspense` sekaligus menangani jebakan caching Promise gagal pada `React.lazy`.

```tsx
// File: src/mfe/remote-widget-loader.tsx
import { type ComponentType, lazy, Suspense, useMemo, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';

export function RemoteWidgetLoader({
  remoteName,
  loadComponent,
  onReset,
}: {
  remoteName: string;
  loadComponent: () => Promise<{ default: ComponentType }>;
  onReset?: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  // React.lazy men-cache Promise yang pernah reject; increment attempt agar retry memicu import ulang.
  const LazyRemote = useMemo(() => lazy(loadComponent), [loadComponent, attempt]);

  return (
    <ErrorBoundary
      fallbackRender={({ resetErrorBoundary }) => (
        <div role="alert" className="error-banner">
          <p>Remote module {remoteName} sedang tidak tersedia. Shell utama tetap berjalan.</p>
          <button type="button" onClick={resetErrorBoundary}>
            Coba muat ulang remote
          </button>
        </div>
      )}
      onReset={() => {
        onReset?.();
        setAttempt((a) => a + 1);
      }}
    >
      <Suspense fallback={<p role="status">Memuat remote {remoteName}...</p>}>
        <LazyRemote />
      </Suspense>
    </ErrorBoundary>
  );
}
```

Beberapa detail penting yang membuat komponen ini siap menjadi fondasi produksi:

- `role="status"` pada fallback `Suspense` dan `role="alert"` pada UI fallback error memastikan operator yang menggunakan teknologi bantu (screen reader) langsung mendapat pemberitahuan status pemuatan maupun kegagalan.
- Dependency array `[loadComponent, attempt]` pada `useMemo` menjamin objek `lazy` hanya dibuat ulang ketika referensi loader berubah atau pengguna secara eksplisit menekan tombol retry—bukan pada setiap render ulang rutin milik host shell.
- Urutan pemanggilan `onReset?.()` sebelum `setAttempt((a) => a + 1)` memberi kesempatan bagi komponen induk untuk mereset status error/outage terlebih dahulu sebelum percobaan import ulang dimulai.

### Langkah 3 · Perutean Strangler Fig & tenant canary (`strangler-router.ts`)

Langkah ketiga memodelkan fungsi murni yang menentukan apakah sebuah request rute harus diarahkan ke SPA React 19 modern atau aplikasi legacy. Karena berbentuk pure function tanpa ketergantungan framework, logika serupa dapat dibagikan ke edge middleware, konfigurasi proxy, maupun unit test.

```typescript
// File: src/mfe/strangler-router.ts
export interface StranglerConfig {
  modernPrefixes: readonly string[];
  canaryTenants: readonly string[];
}

export function resolveStranglerTarget({
  pathname,
  tenantSlug,
  config,
}: {
  pathname: string;
  tenantSlug: string;
  config: StranglerConfig;
}): 'modern-react' | 'legacy-app' {
  const isCanaryTenant = config.canaryTenants.includes(tenantSlug);
  const isMigratedRoute = config.modernPrefixes.some((prefix) => pathname.startsWith(prefix));
  return isCanaryTenant && isMigratedRoute ? 'modern-react' : 'legacy-app';
}
```

Logika `isCanaryTenant && isMigratedRoute` bersifat **default-safe**: apabila tenant baru belum masuk daftar canary, atau rute belum termasuk prefix yang sudah selesai dimigrasi, trafik otomatis jatuh kembali ke `'legacy-app'`. Dalam implementasi reverse proxy skala produksi, perhatikan pula edge case prefix seperti `/v2/bookings` yang juga cocok dengan `/v2/bookings-legacy` bila Anda hanya menggunakan `startsWith`; Anda bisa memperketatnya dengan pencocokan batas segmen path (`pathname === prefix || pathname.startsWith(\`${prefix}/\`)`).

### Langkah 4 · Jembatan Web Components aman dari DOM XSS (`web-component-bridge.ts`)

Langkah keempat adalah titik perbaikan keamanan penting dari **Fase 1**. Sebelumnya, implementasi Custom Element sempat menggunakan `this.innerHTML` mentah untuk menyisipkan atribut `booking-id` ke markup tombol. Di versi terbaru pada repository, kode **sudah diperbaiki** menggunakan DOM API yang aman dari XSS:

```typescript
// File: src/mfe/web-component-bridge.ts
export function registerAntreRapiCheckinElement(tagName = 'antrerapi-checkin-widget'): void {
  if (typeof customElements === 'undefined' || customElements.get(tagName)) {
    return;
  }

  class AntreRapiCheckinElement extends HTMLElement {
    connectedCallback() {
      const bookingId = this.getAttribute('booking-id') ?? 'AR-101';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `Check-in Bridge ${bookingId}`;
      btn.addEventListener('click', () => {
        this.dispatchEvent(
          new CustomEvent('antrerapi:checkin', {
            detail: { bookingId },
            bubbles: true,
          }),
        );
      });
      this.replaceChildren(btn);
    }
  }

  customElements.define(tagName, AntreRapiCheckinElement);
}
```

Mari kita cermati empat keputusan rekayasa di dalam 26 baris tersebut:

1. **Idempotent guard (`typeof customElements === 'undefined' || customElements.get(tagName)`)** mencegah error saat dijalankan di environment non-DOM atau ketika definisi elemen di-load ulang pada HMR/testing.
2. **Pembuatan node terprogram (`document.createElement('button')`) + `btn.textContent`** menjamin nilai `bookingId` dari atribut HTML selalu di-render sebagai plain text. Bahkan bila host atau penyerang menempelkan `<img src=x onerror="window.__xss=true">AR-999` ke atribut `booking-id`, tidak ada tag `<img>` yang pernah tercipta.
3. **Pengikatan event langsung pada referensi `btn`** menjaga listener tetap terpasang tepat pada tombol yang baru dibuat, lalu payload dikirim naik ke halaman host melalui `CustomEvent('antrerapi:checkin', { detail: { bookingId }, bubbles: true })`.
4. **Pemasangan atomik (`this.replaceChildren(btn)`)** memastikan apabila elemen dipindahkan di pohon DOM sehingga `connectedCallback()` terpanggil kembali, tidak terjadi penumpukan tombol duplikat di dalam `<antrerapi-checkin-widget>`.

### Langkah 5 · Merangkai host shell (`src/app.tsx`)

Keempat utilitas tersebut kemudian dirangkai di dalam `kode/src/app.tsx` agar Anda dapat mencoba skenario simulasi outage remote dan pemulihan tombol retry secara langsung di browser melalui `pnpm dev`.

```tsx
// File: src/app.tsx
import { useState } from 'react';
import { RemoteWidgetLoader } from './mfe/remote-widget-loader.tsx';
import { resolveStranglerTarget } from './mfe/strangler-router.ts';

function HealthyRemotePanel() {
  return <p>Remote Scheduler MFE aktif (React 19 singleton).</p>;
}

const STRANGLER_CONFIG = {
  modernPrefixes: ['/v2/bookings', '/v2/scheduler'],
  canaryTenants: ['salon-melati.antrerapi.test'],
};

export function App() {
  const [simulateOutage, setSimulateOutage] = useState(false);
  const routeTarget = resolveStranglerTarget({
    pathname: '/v2/bookings',
    tenantSlug: 'salon-melati.antrerapi.test',
    config: STRANGLER_CONFIG,
  });

  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Host Shell · Modul 21 MFE &amp; Strangler Fig</h1>
      </header>
      <main className="app-shell">
        <section className="panel" aria-labelledby="mfe-remote-heading">
          <h2 id="mfe-remote-heading">1. Module Federation 2.0 Host-Remote</h2>
          <p>Target Strangler Fig `/v2/bookings`: <strong>{routeTarget}</strong></p>
          <button type="button" onClick={() => setSimulateOutage(true)}>
            Simulasikan Remote Mati
          </button>
          <div style={{ marginTop: '0.75rem' }}>
            <RemoteWidgetLoader
              remoteName="scheduler"
              loadComponent={async () => {
                if (simulateOutage) {
                  throw new Error('remoteEntry.js timeout');
                }
                return { default: HealthyRemotePanel };
              }}
              onReset={() => setSimulateOutage(false)}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
```

Perhatikan bagaimana klik tombol `Simulasikan Remote Mati` hanya mengubah state `simulateOutage` menjadi `true`, menyebabkan arrow function `loadComponent` berubah identitasnya pada render berikutnya sehingga `useMemo` di dalam `RemoteWidgetLoader` membuat wrapper `lazy` baru yang melempar error `remoteEntry.js timeout`. Judul halaman, panel utama, dan kontrol host tetap utuh, sementara tombol `Coba muat ulang remote` mengembalikan `simulateOutage` ke `false` lalu memulihkan `HealthyRemotePanel`. Sementara itu, `src/main.tsx` me-render `<App />` di dalam `<StrictMode>`, `src/styles.css` menyediakan styling fokus aksesibel (`:focus-visible`) dan `.error-banner`, serta `index.html` memuat entrypoint ES module `/src/main.tsx`.

### Langkah 6 · Verifikasi otomatis termasuk uji regresi XSS (`test/mfe-strangler.test.tsx`)

Suite pengujian di `kode/test/mfe-strangler.test.tsx` berisi **5 skenario test** yang mencakup seluruh kontrak modul ini, termasuk pengujian keamanan khusus yang memverifikasi bahwa payload `<img src=x onerror="window.__xss=true">AR-999` benar-benar dinetralkan menjadi teks biasa:

```tsx
// File: test/mfe-strangler.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { validateSharedSingleton } from '../src/mfe/federation-contract.ts';
import { RemoteWidgetLoader } from '../src/mfe/remote-widget-loader.tsx';
import { resolveStranglerTarget } from '../src/mfe/strangler-router.ts';
import { registerAntreRapiCheckinElement } from '../src/mfe/web-component-bridge.ts';

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('Modul 21 · Micro-Frontends (MF 2.0), Web Components & Strangler Fig', () => {
  it('memvalidasi kontrak shared React singleton & origin allowlist MF 2.0', () => {
    expect(
      validateSharedSingleton({
        hostReactMajor: 19,
        allowedOrigins: ['https://scheduler.antrerapi.test'],
        remote: {
          name: 'scheduler',
          entryUrl: 'https://scheduler.antrerapi.test/remoteEntry.js',
          sharedReactMajor: 19,
        },
      }).valid,
    ).toBe(true);

    const mismatch = validateSharedSingleton({
      hostReactMajor: 19,
      allowedOrigins: ['https://scheduler.antrerapi.test'],
      remote: {
        name: 'scheduler',
        entryUrl: 'https://scheduler.antrerapi.test/remoteEntry.js',
        sharedReactMajor: 18,
      },
    });
    expect(mismatch.valid).toBe(false);
    expect(mismatch.reason).toContain('singleton React');
  });

  it('mengisolasi remote module yang gagal via ErrorBoundary tanpa merobohkan host shell', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    let fail = true;

    await act(async () => {
      render(
        <RemoteWidgetLoader
          remoteName="scheduler"
          loadComponent={async () => {
            if (fail) throw new Error('remoteEntry.js timeout');
            return { default: () => <p>Remote Scheduler Aktif</p> };
          }}
          onReset={() => {
            fail = false;
          }}
        />,
      );
    });

    expect((await screen.findByRole('alert')).textContent).toContain('tidak tersedia');
    await user.click(screen.getByRole('button', { name: 'Coba muat ulang remote' }));
    expect(await screen.findByText('Remote Scheduler Aktif')).toBeTruthy();
  });

  it('menjembatani widget via Custom Element (Web Components) dan memancarkan CustomEvent', () => {
    registerAntreRapiCheckinElement();
    const el = document.createElement('antrerapi-checkin-widget');
    el.setAttribute('booking-id', 'AR-301');
    document.body.appendChild(el);

    let receivedId = '';
    el.addEventListener('antrerapi:checkin', (evt) => {
      receivedId = (evt as CustomEvent<{ bookingId: string }>).detail.bookingId;
    });

    el.querySelector('button')?.click();
    expect(receivedId).toBe('AR-301');
    el.remove();
  });

  it('menetralkan payload XSS pada atribut booking-id menggunakan DOM API aman (textContent)', () => {
    registerAntreRapiCheckinElement();
    const xssPayload = '<img src=x onerror="window.__xss=true">AR-999';
    const el = document.createElement('antrerapi-checkin-widget');
    el.setAttribute('booking-id', xssPayload);
    document.body.appendChild(el);

    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('button')?.textContent).toBe(`Check-in Bridge ${xssPayload}`);
    el.remove();
  });

  it('mengarahkan rute migrasi Strangler Fig ke modern-react hanya untuk prefix & tenant canary', () => {
    const config = {
      modernPrefixes: ['/v2/bookings', '/v2/scheduler'],
      canaryTenants: ['salon-melati.antrerapi.test'],
    };
    expect(
      resolveStranglerTarget({
        pathname: '/v2/bookings',
        tenantSlug: 'salon-melati.antrerapi.test',
        config,
      }),
    ).toBe('modern-react');
    expect(
      resolveStranglerTarget({
        pathname: '/legacy/reports',
        tenantSlug: 'salon-melati.antrerapi.test',
        config,
      }),
    ).toBe('legacy-app');
  });
});
```

Perhatikan satu catatan ketidaksinkronan kecil di file pendukung: `kode/README.md` masih menyebut `4/4 test`, sedangkan setelah penambahan uji regresi XSS di atas, `test/mfe-strangler.test.tsx` sebenarnya menjalankan **5 test**. Pastikan Anda juga terbiasa memverifikasi hasil langsung dari keluaran Vitest saat mengaudit repository.

### Menjalankan dan menguji

Jalankan perintah berikut dari direktori `kode/` menggunakan PowerShell untuk memasang dependensi sesuai lockfile, menjalankan unit test, serta mengeksekusi seluruh rangkaian verifikasi modul melalui `uji.ps1` (yang memeriksa versi Node.js `>= 26` dan pnpm `>= 10`, `tsc --noEmit`, `vite build`, `vitest run` di `kode/` dan `solusi/latihan-1..4`, header `File:`, encoding bebas BOM/NUL, serta kelengkapan struktur berkas):

```powershell
cd 01-react/bagian-4-arsitektur-skala-besar/21-micro-frontends-dan-migrasi-legacy-strangler-fig/kode
pnpm install --frozen-lockfile
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 21 React · Micro-Frontends & Migrasi Strangler Fig ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production, kontrak MF 2.0, Web Components & Strangler Fig terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 21 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu batasi origin `remoteEntry` menggunakan allowlist domain tepercaya yang dipadukan dengan header CSP (`script-src` dan `connect-src`), validasi major version singleton `react`/`react-dom`, bungkus setiap remote dalam `ErrorBoundary` + timeout jaringan, serta pastikan setiap sink DOM pada jembatan Web Components memakai `textContent` / `replaceChildren` agar satu tim yang gagal deploy atau menerima input kotor tidak melumpuhkan maupun mengeksploitasi seluruh AntreRapi Console.

Berikut standar operasional yang wajib ditegakkan ketika arsitektur MFE dan Strangler Fig masuk ke lingkungan produksi:

1. **Mulai dari batas paling sederhana, pisahkan hanya saat terbukti perlu.** Dokumentasikan alasan organisasi dalam Architecture Decision Record (ADR) sebelum membuat remote MFE baru. Apabila batas rilis masih bisa diselesaikan lewat domain slice FSD dan Turborepo cache, pertahankan deployment tunggal.
2. **Kontrak antar-remote wajib tipis, eksplisit, dan berversi.** Hindari membagikan store global mutable (seperti satu instance Zustand/Redux raksasa) lintas MFE karena menyembunyikan coupling implisit. Bagikan hanya identitas primitif yang stabil (`tenantSlug`, `bookingId`, `locale`, callback atau `CustomEvent` terstandar) serta DTO yang divalidasi skema seperti `@antrerapi/contracts`.
3. **Kemas konsistensi domain bisnis lintas aplikasi.** Dalam domain AntreRapi Console, pastikan setiap aplikasi (legacy maupun remote modern) memperlakukan nominal harga dan tagihan sebagai integer Rupiah yang diformat dengan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' })`, dan jangan pernah melempar string terformat seperti `"Rp 150.000"` antar-MFE sebagai nilai perhitungan.
4. **Sertakan version pinning & rollback pada manifest runtime.** Alih-alih selalu mengarahkan host ke `https://scheduler.antrerapi.test/remoteEntry.js` yang langsung tertimpa setiap deploy, terbitkan remote ke path immutable berversi (misalnya `/v2.4.1/remoteEntry.js`) lalu arahkan host melalui manifest konfigurasi yang dapat di-cache pendek dan di-rollback dalam hitungan detik.
5. **Lindungi sesi dan boundary autentikasi lintas origin/subpath.** Saat Strangler Fig melayani `/legacy/*` dan `/v2/*` di balik domain utama `*.antrerapi.test`, gunakan cookie sesi `HttpOnly`, `Secure`, dan `SameSite=Lax` di domain terukur sehingga operator tidak diminta login ulang saat berpindah halaman. Hindari menyimpan token autentikasi di `localStorage` karena satu celah XSS di widget mana pun dapat mencurinya.
6. **Observabilitas wajib menyertakan tag `remoteName` dan `remoteVersion`.** Kirim error yang tertangkap `ErrorBoundary` beserta waktu muat chunk remote (LCP/INP per rute migrasi) ke sistem telemetry dengan metadata tim pemilik dan tenant canary. Tanpa pemisahan tag ini, tim Platform Shell akan selalu menjadi titik pertama yang disalahkan saat remote milik tim lain mengalami outage.
7. **Terapkan linting statis untuk DOM sink berbahaya.** Selain code review, aktifkan aturan ESLint/Biome yang melarang penggunaan `innerHTML`, `outerHTML`, dan `document.write` kecuali melalui jalur sanitasi teraudit, serta jalankan uji keamanan otomatis seperti kasus XSS `booking-id` di `test/mfe-strangler.test.tsx` pada setiap PR.
8. **Rencanakan batas umur setiap rute Strangler Fig sejak hari pertama.** Catat metrik traffic persentase tenant di rute legacy versus rute modern setiap minggu dan tetapkan tanggal target penonaktifan halaman lama agar organisasi tidak membayar biaya pemeliharaan ganda tanpa akhir.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Membagi setiap komponen kecil (seperti tombol aksi, badge status, atau header navigasi) menjadi micro-frontend terpisah menciptakan **distributed monolith** yang memperlambat waktu muat halaman, menyulitkan perubahan design token sederhana, dan memperbanyak titik kegagalan jaringan tanpa memberi otonomi rilis yang nyata.

### 1. Interpolasi atribut Custom Element langsung ke `innerHTML` (DOM XSS)

Kesalahan paling berbahaya pada jembatan Web Components adalah menyisipkan nilai atribut seperti `booking-id` langsung ke template string `innerHTML`.

```typescript
// SALAH: rentan DOM XSS jika atribut booking-id berisi markup berbahaya
class UnsafeCheckinElement extends HTMLElement {
  connectedCallback() {
    const bookingId = this.getAttribute('booking-id') ?? 'AR-101';
    this.innerHTML = `<button type="button">Check-in Bridge ${bookingId}</button>`;
  }
}
```

**Akibatnya:** Jika nilai `booking-id` berasal dari input pengguna atau sistem legacy yang tidak tersanitasi (misalnya `<img src=x onerror="window.__xss=true">AR-999`), browser mengeksekusi script berbahaya langsung di origin `*.antrerapi.test` dengan hak akses sesi operator yang sedang aktif.

```typescript
// BENAR: bangun node dengan DOM API aman (textContent + replaceChildren)
class SafeCheckinElement extends HTMLElement {
  connectedCallback() {
    const bookingId = this.getAttribute('booking-id') ?? 'AR-101';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = `Check-in Bridge ${bookingId}`;
    btn.addEventListener('click', () => {
      this.dispatchEvent(
        new CustomEvent('antrerapi:checkin', {
          detail: { bookingId },
          bubbles: true,
        }),
      );
    });
    this.replaceChildren(btn);
  }
}
```

**Catatan kejujuran repository:** Di `kode/src/mfe/web-component-bridge.ts`, contoh utama sudah diperbaiki menggunakan pola aman di atas dan dilindungi uji regresi XSS di `kode/test/mfe-strangler.test.tsx`. Sementara itu, berkas referensi singkat `solusi/latihan-4/src/badge-element.ts` masih memakai `this.innerHTML` untuk menyisipkan `code`; bila Anda mengadaptasi latihan tersebut ke aplikasi produksi, wajib perkuat menggunakan pola `document.createElement('button')` + `textContent` + `replaceChildren` seperti di `kode/`.

### 2. Memuat remote tanpa `ErrorBoundary` dan lupa mereset cache `React.lazy`

Kesalahan kedua adalah menganggap `Suspense` saja sudah cukup untuk membungkus komponen remote asinkron.

```tsx
// SALAH: tidak ada ErrorBoundary; saat CDN remote 502, seluruh host shell crash
<Suspense fallback={<p>Memuat scheduler...</p>}>
  <RemoteScheduler />
</Suspense>
```

**Akibatnya:** Gangguan singkat pada server milik tim Scheduling langsung meruntuhkan seluruh halaman konsol menjadi layar putih, sehingga kasir tidak dapat mengakses menu lain yang sebenarnya masih sehat. Bahkan ketika `ErrorBoundary` sudah dipasang, menyimpan `const LazyRemote = lazy(loadComponent)` tanpa mekanisme pembaruan referensi saat retry (seperti dependency `attempt` pada `useMemo`) membuat klik tombol retry langsung melempar kembali Promise lama yang sudah reject.

```tsx
// BENAR: kombinasikan ErrorBoundary + Suspense + pembaruan instance lazy saat reset
const [attempt, setAttempt] = useState(0);
const LazyRemote = useMemo(() => lazy(loadComponent), [loadComponent, attempt]);

<ErrorBoundary
  fallbackRender={({ resetErrorBoundary }) => (
    <div role="alert">
      <p>Remote sedang tidak tersedia.</p>
      <button type="button" onClick={resetErrorBoundary}>
        Coba muat ulang remote
      </button>
    </div>
  )}
  onReset={() => setAttempt((a) => a + 1)}
>
  <Suspense fallback={<p role="status">Memuat...</p>}>
    <LazyRemote />
  </Suspense>
</ErrorBoundary>
```

### 3. Lupa memeriksa `customElements.get(tagName)` sebelum memanggil `define`

Kesalahan ketiga sering muncul pada aplikasi modern yang memakai HMR atau pengujian otomatis berulang.

```typescript
// SALAH: mendaftarkan ulang tanpa guard
customElements.define('antrerapi-checkin-widget', AntreRapiCheckinElement);
```

**Akibatnya:** Browser maupun `jsdom` melempar `NotSupportedError` (`the name "antrerapi-checkin-widget" has already been used with this registry`) ketika modul di-mount ulang, file diubah saat sesi dev Vite, atau dua file test memanggil fungsi registrasi dalam satu worker.

```typescript
// BENAR: selalu lakukan pengecekan keberadaan environment dan registry terlebih dahulu
if (typeof customElements === 'undefined' || customElements.get(tagName)) {
  return;
}
customElements.define(tagName, AntreRapiCheckinElement);
```

### 4. Memvalidasi origin URL memakai substring string biasa

Kesalahan keempat terjadi saat tim mencoba membatasi `remoteEntry.js` hanya dari domain perusahaan menggunakan pengecekan string mentah.

```typescript
// SALAH: mudah dilewati dengan subdomain palsu
const isAllowed = remote.entryUrl.startsWith('https://scheduler.antrerapi.test');
```

**Akibatnya:** URL seperti `https://scheduler.antrerapi.test.penyerang.test/remoteEntry.js` lolos pengecekan `startsWith` karena diawali string yang sama! Akibat serupa terjadi bila `includes()` digunakan.

```typescript
// BENAR: parse dengan URL API standar lalu cocokkan nilai origin penuh secara eksak
const origin = new URL(remote.entryUrl).origin;
if (!allowedOrigins.includes(origin)) {
  return { valid: false, reason: `Origin remote '${origin}' tidak ada di allowlist.` };
}
```

---

## Di dunia nyata

Di **AntreRapi Console** (`PT Antre Rapi Nusantara`, domain `*.antrerapi.test`), aplikasi lama berusia enam tahun memiliki gejala klasik: folder `components/` datar berisi ratusan file, HOC berlapis (`withSession(withOutlet(withPlanGate(...)))`), modul laporan di dalam `<iframe>` Webpack 4 dengan variabel `REACT_APP_*` build-time, serta empat tim produk yang saling menunggu slot rilis mingguan.

Alih-alih menghentikan fitur setahun penuh untuk rewrite total, migrasi dijalankan dalam empat tahap:

- **Tahap 0 · Kontrak & observabilitas.** Menyeragamkan skema DTO di `@antrerapi/contracts` (nominal uang integer Rupiah via `Intl.NumberFormat('id-ID', ...)`), cookie sesi `HttpOnly` lintas `*.antrerapi.test`, dan log error/latensi di reverse proxy.
- **Tahap 1 · Web Components di layar kasir legacy.** Tim Check-in menyematkan `<antrerapi-checkin-widget>` ber-DOM API aman (`textContent` + `replaceChildren`) sehingga operator mendapatkan tombol check-in responsif lewat `CustomEvent('antrerapi:checkin')` tanpa menyentuh struktur halaman lama.
- **Tahap 2 · Strangler Fig canary `/v2/bookings`.** Hanya `salon-melati.antrerapi.test` yang diarahkan ke `'modern-react'`, sedangkan `klinik-sehat.antrerapi.test` dan seluruh rute `/legacy/reports` tetap dilayani `'legacy-app'`. Saat bug filter jadwal staf muncul di jam sibuk akhir pekan, tim on-call langsung mencabut flag canary selama 15 menit tanpa rollback kode besar-besaran.
- **Tahap 3 · Module Federation 2.0 & audit pemensiunan.** Ketika tim Scheduling benar-benar membutuhkan rilis harian terpisah, modul `scheduler` diekspos dengan `validateSharedSingleton` (allowlist `https://scheduler.antrerapi.test` & React 19) dan `RemoteWidgetLoader`. Setelah trafik `/legacy/*` turun di bawah 1%, aplikasi Webpack 4 dan `<iframe>` dimatikan. Enam bulan kemudian, arsitektur diaudit ulang—tim kecil yang ternyata selalu merilis bersama dikonsolidasikan kembali ke monorepo pnpm + Turborepo.

---

## Latihan

Seluruh latihan mandiri beserta solusinya berada di folder `solusi/latihan-1/` sampai `solusi/latihan-4/`. Kerjakan secara berurutan untuk menguatkan setiap blok penyusun arsitektur Modul 21:

1. **[Dasar]** Buat fungsi `checkSharedSingletonVersion(hostVersion, remoteVersion)` untuk memvalidasi kesesuaian major version singleton React MF 2.0 ([solusi/latihan-1/](solusi/latihan-1/README.md), implementasi di `src/singleton-guard.ts`, test di `test/singleton-guard.test.ts`).
   - *Kriteria selesai:* `checkSharedSingletonVersion('19.3.1', '19.2.0')` mengembalikan `true`, sedangkan `checkSharedSingletonVersion('19.3.1', '18.3.0')` mengembalikan `false`, dan `pnpm run typecheck` serta `pnpm test` di dalam `solusi/latihan-1/` lulus tanpa error.
2. **[Menengah]** Implementasikan `resolveStranglerRoute(pathname, tenantSlug, canaryTenants)` untuk merutekan trafik berdasarkan prefix `/v2/` dan daftar tenant canary `BR-01` ([solusi/latihan-2/](solusi/latihan-2/README.md), implementasi di `src/strangler-route.ts`, test di `test/strangler-route.test.ts`).
   - *Kriteria selesai:* `resolveStranglerRoute('/v2/bookings', 'salon-melati.antrerapi.test', ['salon-melati.antrerapi.test'])` mengembalikan `'modern'`, sementara tenant non-canary (`'klinik-sehat.antrerapi.test'`) maupun rute di luar prefix `/v2/` mengembalikan `'legacy'`, dan `pnpm test` di `solusi/latihan-2/` lulus.
3. **[Menengah]** Bangun komponen `RemoteFallbackShell` menggunakan `ErrorBoundary` (`react-error-boundary`) + `Suspense` + counter `attempt` agar pemuatan ulang `React.lazy` berhasil setelah kegagalan jaringan ([solusi/latihan-3/](solusi/latihan-3/README.md), implementasi di `src/remote-fallback-shell.tsx`, test di `test/remote-fallback-shell.test.tsx`).
   - *Kriteria selesai:* Pesan `role="alert"` (`Remote gagal dimuat.`) muncul saat loader melempar error, lalu setelah tombol `Muat ulang remote` diklik dan loader berhasil, teks `Remote OK` tampil di layar dan `pnpm test` di `solusi/latihan-3/` lulus.
4. **[Tantangan]** Daftarkan Custom Element `registerAntreRapiBadgeElement` dan verifikasi pengiriman `CustomEvent('badge:select')` di lingkungan `jsdom` ([solusi/latihan-4/](solusi/latihan-4/README.md), implementasi di `src/badge-element.ts`, test di `test/badge-element.test.ts`). Sebagai tantangan tambahan keamanan sesuai perbaikan Fase 1 di `kode/src/mfe/web-component-bridge.ts`, perhatikan bahwa berkas referensi `solusi/latihan-4/src/badge-element.ts` masih memakai `this.innerHTML`; refactor ke `document.createElement('button')` + `btn.textContent` + `this.replaceChildren(btn)` pada salinan kerja Anda sendiri dan tambahkan satu uji XSS serupa `kode/test/mfe-strangler.test.tsx`.
   - *Kriteria selesai:* Klik pada elemen `<antrerapi-badge code="AR-501">` memancarkan event `badge:select` dengan `detail.code === 'AR-501'`, `pnpm test` di `solusi/latihan-4/` lulus, dan (pada versi tantangan Anda) payload `<img src=x onerror="window.__xss=true">AR-999` pada atribut `code` tidak menghasilkan elemen `<img>` di dalam DOM.

---

## Ringkasan

- **Micro-Frontends menyelesaikan masalah batas organisasi**, bukan sekadar cara membagi file teknis. Jika tim masih kecil dengan jadwal rilis bersama, FSD (Modul 18) + Monorepo pnpm/Turborepo (Modul 20) lebih cepat, sederhana, dan minim risiko.
- **Module Federation 2.0 menuntut kontrak runtime tegas:** batasi `remoteEntry.js` memakai perbandingan `origin` penuh hasil `new URL(...)` terhadap allowlist domain tepercaya, dan pastikan major version singleton `react` / `react-dom` cocok agar tidak terjadi `Invalid Hook Call`.
- **Anggap setiap remote bisa gagal sewaktu-waktu:** bungkus pemuatan remote dengan `ErrorBoundary` + `Suspense`, dan perbarui referensi `React.lazy` (misalnya melalui state `attempt` di `useMemo`) agar tombol retry benar-benar memicu pemuatan ulang alih-alih me-render Promise reject yang di-cache.
- **Web Components (`customElements`) menjembatani halaman lintas framework**, dengan kontrak atribut HTML ke bawah, `CustomEvent` ke atas, dan guard idempoten `customElements.get(tagName)` sebelum memanggil `define`.
- **Cegah DOM XSS secara konstruktif:** jangan pernah menginterpolasi atribut tidak tepercaya (`booking-id`) ke `this.innerHTML`; gunakan `document.createElement('button')`, `btn.textContent`, dan `this.replaceChildren(btn)` seperti yang telah diperbaiki di `kode/src/mfe/web-component-bridge.ts` dan diverifikasi pada `test/mfe-strangler.test.tsx`.
- **Strangler Fig mengurangi risiko migrasi legacy** dengan mengarahkan prefix rute termigrasi (`/v2/bookings`) ke aplikasi modern hanya untuk tenant canary (`salon-melati.antrerapi.test`), sehingga rollback cukup dilakukan di konfigurasi proxy tanpa big-bang rewrite.
- **Jaga exit criteria dan batas keamanan bersama:** selama fase koeksistensi aplikasi lama dan baru, pastikan sesi autentikasi (`HttpOnly` cookie lintas `*.antrerapi.test`), observabilitas per `remoteName`, serta format uang integer Rupiah (`Intl.NumberFormat('id-ID', ...)`) tetap konsisten sampai rute legacy dipensiunkan.

---

## Referensi resmi

- [Module Federation 2.0 Official Documentation](https://module-federation.io/) — panduan arsitektur host-remote, manifest runtime, shared singleton, dan plugin Vite/Rspack.
- [MDN Web Docs · Using Custom Elements (Web Components)](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements) — spesifikasi standar `customElements.define()`, siklus hidup `connectedCallback()`, dan komunikasi DOM.
- [MDN Web Docs · `Element.replaceChildren()`](https://developer.mozilla.org/en-US/docs/Web/API/Element/replaceChildren) dan [`Node.textContent`](https://developer.mozilla.org/en-US/docs/Web/API/Node/textContent) — DOM API aman untuk memperbarui konten teks dan node anak tanpa memicu parser HTML.
- [Martin Fowler · Strangler Fig Application](https://martinfowler.com/bliki/StranglerFigApplication.html) — landasan pola migrasi bertahap aplikasi legacy tanpa menghentikan layanan.
- [React Docs · `lazy` & `Suspense`](https://react.dev/reference/react/lazy) — mekanisme code splitting dan perilaku caching Promise pada React 19.
- [web.dev · Trusted Types untuk pencegahan DOM XSS](https://web.dev/articles/trusted-types) — pertahanan berlapis di level browser untuk mengaudit dan memblokir sink HTML berbahaya seperti `innerHTML`.

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M4):

- [ ] Evaluasi batas domain mana yang cukup dikelola di dalam FSD + monorepo Turborepo dan mana (bila ada) yang benar-benar layak diekspos sebagai remote Module Federation 2.0 atau Web Component bridge.
- [ ] Terapkan kontrak validasi origin allowlist & major version singleton React serta bungkus seluruh modul remote dalam `ErrorBoundary` + `Suspense` dengan tombol retry yang teruji.
- [ ] Pastikan seluruh jembatan Custom Element lintas aplikasi memakai `document.createElement`, `textContent`, dan `replaceChildren` (bebas `innerHTML` mentah) serta disertai uji regresi payload XSS.
- [ ] Dokumentasikan peta rute Strangler Fig dan rencana rollout tenant canary (`salon-melati.antrerapi.test`) lengkap dengan prosedur rollback instan dan target penonaktifan rute legacy.

---

← [20 · Monorepo, shared design system & tooling](../20-monorepo-shared-design-system-dan-tooling/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [22 · Containerization, multi-stage Docker & runtime config](../../bagian-5-devops-dan-operasi/22-containerization-multistage-docker-dan-runtime-config/README.md) →
