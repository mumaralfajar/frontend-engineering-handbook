# Modul 21 · Micro-frontends & migrasi legacy (Strangler Fig)

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 20 · Monorepo, shared design system & tooling](../20-monorepo-shared-design-system-dan-tooling/README.md), [Micro-Frontends](../../../05-lampiran/glosarium.md#micro-frontends), [Module Federation](../../../05-lampiran/glosarium.md#module-federation), [Strangler Fig pattern](../../../05-lampiran/glosarium.md#strangler-fig), [Web Components](../../../05-lampiran/glosarium.md#web-components), Node.js `>= 26`, dan pnpm `>= 10`

Micro-Frontends (MFE) bukan obat ajaib untuk mempercepat aplikasi kecil. Memecah satu SPA React menjadi lima aplikasi terpisah menambah kompleksitas deploy, versi React yang harus dijaga seragam, serta risiko kegagalan jaringan saat memuat modul remote. Namun ketika beberapa organisasi independen harus men-deploy fitur berbeda ke satu konsol **AntreRapi** (`PT Antre Rapi Nusantara`), atau ketika perusahaan sedang mengganti aplikasi legacy secara bertahap tanpa big bang rewrite, MFE dan pola **Strangler Fig** menjadi pilihan strategis.

Modul ini membahas trade-off kapan Micro-Frontends layak dipakai (Conway's Law vs kompleksitas operasional), arsitektur [Module Federation 2.0](../../../05-lampiran/glosarium.md#module-federation) di Vite/Rspack (shared React singleton & fallback error remote), jembatan **Web Components** lintas framework, strategi [Strangler Fig](../../../05-lampiran/glosarium.md#strangler-fig) di reverse proxy, serta migrasi dari `<iframe>` dan Webpack 5 MF v1 lama.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengevaluasi trade-off **Micro-Frontends** secara jujur: membedakan masalah organisasi (Conway's Law, jadwal rilis tim terpisah) vs masalah teknis yang sebenarnya cukup diselesaikan dengan FSD dan monorepo.
2. Menerapkan kontrak **Module Federation 2.0** (`validateSharedSingleton`, origin allowlist) serta membungkus remote widget dalam `ErrorBoundary` + `Suspense` agar kegagalan satu remote tidak menjatuhkan host shell.
3. Membangun jembatan standar browser **Web Components (`customElements`)** yang berkomunikasi via atribut dan `CustomEvent` dengan host legacy.
4. Merancang perutean **Strangler Fig** (`resolveStranglerTarget`) berbasis prefix rute dan tenant canary (`BR-01`) untuk mengganti aplikasi legacy secara bertahap.

---

## Konsep

```mermaid
flowchart LR
    USER["Browser Operator"] --> PROXY["Reverse Proxy (Strangler Fig)"]
    PROXY -->|"/v2/bookings (Canary)"| HOST["React 19 Host Shell"]
    PROXY -->|"/legacy/reports"| LEGACY["Aplikasi Legacy"]
    HOST -->|"MF 2.0 Singleton React"| REMOTE["Remote Scheduler MFE"]
    LEGACY -->|"CustomEvent"| WC["Web Component Bridge"]
```

### Masalah yang diselesaikan

Pada perusahaan dengan aplikasi legacy berusia 7 tahun dan puluhan fitur baru yang terus diminta pelanggan, menulis ulang semuanya dari nol selama 12 bulan sangat berisiko gagal. Di sisi lain, memaksa empat divisi berbeda merilis dari satu deploy pipeline monolitik bila tim sudah terpisah sering memicu antrean rilis yang panjang.

### 1. Trade-Off MFE vs Monorepo Terstruktur

Jika seluruh tim frontend masih di bawah 10 engineer dengan jadwal rilis bersama, **FSD (Modul 18) + Monorepo (Modul 20)** jauh lebih sederhana dan cepat. Micro-Frontends baru masuk akal ketika batas organisasi memaksa deployment independen per domain.

### 2. Module Federation 2.0, Singleton React & Remote Fallback

- **Shared Singleton (`react` / `react-dom`):** Host dan remote wajib berbagi satu versi major React yang sama (divalidasi oleh `validateSharedSingleton` beserta allowlist origin `remoteEntry`).
- **Fallback Error Remote:** Setiap komponen remote yang dimuat secara asinkron wajib dibungkus `ErrorBoundary` + `Suspense` (`RemoteWidgetLoader`) agar saat server remote mati, host shell tetap menampilkan menu utama dan tombol retry.

### 3. Web Components Bridge & Strangler Fig

- **Web Components (`customElements`):** Membungkus widget ke tag HTML kustom (misalnya `<antrerapi-checkin-widget>`) yang menerima data lewat atribut HTML dan mengirim aksi lewat `CustomEvent` sehingga dapat ditempel ke halaman PHP, JSP, atau Angular lama.
- **Strangler Fig:** Reverse proxy (Nginx / `proxy.ts`) mengarahkan rute baru (`/v2/bookings`) ke SPA React modern untuk tenant canary (`BR-01`) sambil mempertahankan rute lama (`/legacy/reports`) sampai seluruh halaman selesai bermigrasi.

### Legacy Bridge Note

Integrasi micro-frontend lama (2015–2021) sering memakai **`<iframe>`** atau **Webpack 5 Module Federation v1** tanpa tipe TypeScript dan tanpa fallback boundary:

```html
<!-- Pseudo-code, tidak untuk dijalankan -->
<iframe src="https://legacy.antrerapi.test/reports" title="Laporan Lama"></iframe>
```

Kelemahan `<iframe>` adalah isolasi scroll, aksesibilitas fokus keyboard yang terputus, dan URL browser tidak ikut berubah. Strategi **Strangler Fig** di reverse proxy + **Module Federation 2.0** atau **Web Components** memberikan pengalaman satu halaman yang mulus.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m21-mfe-strangler`) mengimplementasikan validator singleton MF 2.0, `RemoteWidgetLoader` tahan outage, Web Component bridge, dan `resolveStranglerTarget`.

### Langkah 1 · Validasi Singleton React MF 2.0 (`federation-contract.ts`)

```typescript
// File: src/mfe/federation-contract.ts
// ...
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
```

### Langkah 2 · Remote Loader Tahan Kegagalan (`remote-widget-loader.tsx`)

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

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-4-arsitektur-skala-besar/21-micro-frontends-dan-migrasi-legacy-strangler-fig/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 21 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu batasi origin `remoteEntry` memakai allowlist domain tepercaya dan bungkus setiap remote dalam `ErrorBoundary` + timeout agar satu tim yang gagal deploy tidak melumpuhkan seluruh aplikasi AntreRapi.

- **Mulai dari arsitektur paling sederhana:** Gunakan MFE hanya bila kemandirian deploy antar-tim benar-benar dibutuhkan organisasi.
- **Jaga `react` dan `react-dom` sebagai singleton ketat:** Hindari memuat dua versi React di halaman yang sama.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Membagi setiap komponen kecil (misalnya tombol atau header) menjadi micro-frontend terpisah menciptakan distributed monolith yang lambat dimuat dan menyulitkan perubahan desain sederhana.

### 1. Memuat remote tanpa `ErrorBoundary`

```tsx
// Pseudo-code, tidak untuk dijalankan
<Suspense fallback={<p>Loading...</p>}>
  <RemoteScheduler /> {/* Jika CDN remote 502, seluruh host shell ikut crash! */}
</Suspense>
```

**Akibatnya:** Gangguan pada satu sub-tim langsung menjatuhkan aplikasi utama. **Perbaikannya:** Selalu bungkus remote di dalam `ErrorBoundary` dengan UI fallback dan tombol retry.

### 2. Lupa memeriksa `customElements.get(tagName)` sebelum `define`

```typescript
// Pseudo-code, tidak untuk dijalankan
customElements.define('antrerapi-checkin-widget', MyElement); // Error jika modul di-mount ulang!
```

**Akibatnya:** Browser melempar `NotSupportedError` saat HMR atau re-test. **Perbaikannya:** Selalu periksa `if (!customElements.get(tagName))` sebelum mendaftarkan elemen kustom.

---

## Di dunia nyata

Pendekatan **Strangler Fig** menyelamatkan ratusan tim produk yang ingin memodernisasi portal lama ke React 19 tanpa menghentikan layanan pelanggan: rute baru dirilis bertahap ke tenant canary terlebih dahulu sambil memantau metrik RUM dan error telemetry.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Buat `checkSharedSingletonVersion` untuk memvalidasi kesesuaian major version React MF 2.0 ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* `19.3.1` vs `19.2.0` mengembalikan `true`, sedangkan `19.3.1` vs `18.3.0` mengembalikan `false`.
2. **[Menengah]** Implementasikan `resolveStranglerRoute` berdasarkan prefix `/v2/` dan tenant canary `BR-01` ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* Hanya kombinasi tenant canary dan prefix `/v2/` yang mengembalikan `'modern'`.
3. **[Menengah]** Bangun `RemoteFallbackShell` dengan `ErrorBoundary` + `Suspense` dan uji pemulihan saat retry ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* Fallback muncul saat loader gagal lalu menampilkan remote ketika tombol retry diklik.
4. **[Tantangan]** Daftarkan Custom Element `registerAntreRapiBadgeElement` dan verifikasi `CustomEvent` di `jsdom` ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* Klik pada elemen memancarkan event `badge:select` dengan payload kode booking.

---

## Ringkasan

- **Micro-Frontends** menyelesaikan masalah kemandirian deploy lintas tim besar, bukan sekadar pemisahan kode teknis.
- **Module Federation 2.0** membutuhkan kontrak singleton React yang ketat, origin allowlist, dan `ErrorBoundary` fallback di sekitar remote.
- **Web Components (`customElements`)** menjembatani widget lintas framework, sementara **Strangler Fig** memungkinkan migrasi legacy rute demi rute dengan risiko rendah.

---

## Referensi resmi

- [Module Federation 2.0 Official Documentation](https://module-federation.io/)
- [MDN Web Docs · Using Custom Elements (Web Components)](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements)
- [Martin Fowler · Strangler Fig Application](https://martinfowler.com/bliki/StranglerFigApplication.html)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M4):

- [ ] Pahami opsi integrasi modul eksternal via Module Federation 2.0 atau Web Component bridge serta strategi rollout canary.

---

← [20 · Monorepo, shared design system & tooling](../20-monorepo-shared-design-system-dan-tooling/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [22 · Containerization, multi-stage Docker & runtime config](../../bagian-5-devops-dan-operasi/22-containerization-multistage-docker-dan-runtime-config/README.md) →
