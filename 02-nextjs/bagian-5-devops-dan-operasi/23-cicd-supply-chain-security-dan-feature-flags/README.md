# Modul 23 · CI/CD, Supply Chain Security & Feature Flags

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian V:** DevOps & operasi · **Level:** Lanjut · **Estimasi:** ±4 jam
> **Prasyarat:** Memahami alur build Next.js, `proxy.ts`, dan pemisahan konfigurasi server pada Modul 22.

Modul ini membahas cara membangun pipeline CI/CD Next.js 16 yang tidak sekadar memeriksa apakah kode lolos kompilasi, melainkan juga menjaga rantai pasok dependensi, mencegah kebocoran secret ke bundel browser, serta membatasi ukuran JavaScript per rute sebelum artifact layak naik ke production. Di atas fondasi rilis yang aman itu, kita memasang sistem feature flag berpola [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) yang di-evaluasi di sisi server melalui [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs) dan [Server Component](../../../05-lampiran/glosarium.md#server-component) agar tim dapat menerapkan trunk-based development tanpa [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch) maupun kedipan tampilan ([CLS](../../../05-lampiran/glosarium.md#cls)).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Merancang** pipeline CI/CD Next.js 16 berbasis trunk-based development yang menggabungkan `pnpm install --frozen-lockfile`, typecheck TypeScript 7, pengujian otomatis, `next build`, pemindaian secret di `.next/static`, dan penegakan [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) per rute.
2. **Menjelaskan** risiko supply chain security pada ekosistem npm modern serta mengonfigurasi dependensi ter-pin dan inventaris [SBOM](../../../05-lampiran/glosarium.md#sbom) berformat CycloneDX-minimal lengkap dengan pengenal `purl` untuk mempercepat audit kerentanan.
3. **Membedakan** evaluasi feature flag di sisi client (`useEffect`) dari evaluasi deterministik di sisi server (`proxy.ts` dan [SSR](../../../05-lampiran/glosarium.md#ssr)), lalu menerapkan algoritma hash FNV-1a agar pengguna selalu menerima varian yang konsisten tanpa flicker.
4. **Membuat** skrip pemindai kebocoran secret pasca-build (`scan-client-secrets.mjs`) dan penjaga anggaran ukuran rute yang mengembalikan exit code gagal saat pelanggaran terdeteksi di CI.
5. **Menguji** evaluator flag, pemindai secret, generator SBOM, dan pemeriksa route bundle budget menggunakan Vitest 5 serta skrip verifikasi otomatis `uji.ps1` terhadap kode lab dan seluruh solusi latihan.
6. **Men-debug** kegagalan pipeline CI akibat lockfile tidak sinkron, versi paket tidak ter-pin, kebocoran kredensial melalui batas [Client Component](../../../05-lampiran/glosarium.md#client-component), atau perbedaan hasil evaluasi flag antara server dan browser.

---

## Konsep

### Masalah yang diselesaikan

Pada tahap awal pengembangan aplikasi Next.js, tim sering menganggap proses rilis cukup sederhana: jalankan `next build`, pastikan tidak ada error TypeScript, lalu kirim artifact ke server. Pola itu bertahan saat jumlah engineer kecil dan fitur dirilis jarang. Namun begitu aplikasi tumbuh menjadi platform consumer e-commerce seperti NusaMarket—katalog SEO-critical, artikel review editorial, keranjang belanja, dan checkout QRIS sandbox—dua risiko besar mulai muncul bersamaan.

Pertama, **rapuhnya keamanan dan reproduksibilitas build**. Satu kesalahan mengimpor konfigurasi ke file berdirektif `'use client'` dapat membuat token pembayaran atau string koneksi database masuk ke chunk JavaScript publik di `.next/static/chunks/`. Bersamaan dengan itu, ratusan dependensi transitif membuka celah serangan rantai pasok: kenaikan versi minor diam-diam tanpa lockfile terkunci, skrip `postinstall` mencurigakan, atau ketiadaan daftar komponen saat CVE kritis diumumkan. Tanpa pemeriksaan otomatis dan [SBOM](../../../05-lampiran/glosarium.md#sbom), audit darurat berlangsung lambat.

Kedua, **risiko big bang release akibat branch berumur panjang**. Menunda integrasi fitur selama berminggu-minggu menumpuk konflik merge. Ketika tim beralih ke trunk-based development, fitur yang belum siap tetap harus bisa disembunyikan atau di-release bertahap. Pengecekan flag di `useEffect` browser memang menyembunyikan tombol baru sementara, tetapi memunculkan flicker, memperburuk [CLS](../../../05-lampiran/glosarium.md#cls), dan sering memicu [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch).

Modul ini menyatukan keduanya: pipeline CI/CD menjadi gerbang kualitas dan keamanan atas setiap perubahan kode, sedangkan feature flag sisi server menjadi katup kendali risiko setelah kode berjalan di production. Dengan memisahkan **deployment** dari **release**, tim dapat mengirim perubahan kecil setiap hari secara terukur dan melakukan rollback dalam hitungan detik.

### Mental model pipeline CI/CD modern untuk Next.js 16

Pipeline CI/CD yang sehat menerapkan prinsip **fail-fast bertingkat**: pemeriksaan cepat berjalan lebih dulu agar feedback tipe atau batas impor muncul dalam hitungan detik, bukan menunggu container image selesai di-build. Namun pada Next.js 16 App Router, `scan:secrets` dan `route bundle budget` wajib dijalankan **sesudah** `next build`. Pemindaian source code saja tidak cukup karena bundler bisa menarik konstanta dari barrel file atau package pihak ketiga yang tidak tampak di satu file sumber; kita harus memindai **artifact build aktual** di `.next/static/`.

```mermaid
flowchart LR
    A["Pull Request (Trunk-Based)"] --> B["Install Terkunci (--frozen-lockfile)"]
    B --> C["Typecheck, Lint Boundaries & Vitest"]
    C --> D["next build (Artifact Produksi)"]
    D --> E["Secret Scan .next/static & Bundle Budget"]
    E --> F["Generate SBOM (CycloneDX-minimal)"]
    F --> G["Preview Deploy & Smoke Test Playwright"]
    G --> H["Release Bertahap (OpenFeature Server Flag)"]
```

Setiap gerbang menjawab satu pertanyaan spesifik:

1. **Install terkunci (`--frozen-lockfile`):** Apakah seluruh paket identik dengan `pnpm-lock.yaml` yang sudah di-review?
2. **Typecheck, lint boundaries & unit test:** Apakah kontrak TypeScript 7 strict, batas `server/` vs `client/`, dan logika bisnis (harga integer Rupiah, evaluator flag) bebas regresi?
3. **`next build`:** Apakah App Router, Server Action, dan `proxy.ts` terkompilasi penuh untuk produksi?
4. **Secret scan & bundle budget:** Apakah `.next/static/` bebas kredensial dan masih di bawah anggaran KB per rute?
5. **Generate SBOM:** Apakah inventaris komponen dan `purl` tersimpan untuk audit CVE cepat?
6. **Preview deploy & Playwright:** Apakah respons `proxy.ts` dan checkout utama lulus melawan `next start`?
7. **Release bertahap:** Segmen pengguna mana yang mengaktifkan perilaku baru lewat OpenFeature?

Tambahan waktu CI beberapa puluh detik jauh lebih murah dibandingkan kebocoran kunci pembayaran, regresi bundle 300 KB, atau kegagalan rilis saat jam promo ramai. Contoh workflow GitHub Actions berikut menjadi referensi produksi (tidak ada sebagai file terpisah di `kode/`):

```yaml
# File: .github/workflows/ci.yml (contoh referensi produksi)
name: CI Next.js NusaMarket
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<COMMIT_SHA_TER_PIN>
      - uses: pnpm/action-setup@<COMMIT_SHA_TER_PIN>
        with:
          version: 10
      - uses: actions/setup-node@<COMMIT_SHA_TER_PIN>
        with:
          node-version: 26
          cache: pnpm
      - name: Install terkunci
        run: pnpm install --frozen-lockfile
      - name: Typecheck & unit test
        run: |
          pnpm run typecheck
          pnpm test
      - name: Build produksi
        run: pnpm run build
      - name: Pindai secret di bundel klien
        run: pnpm run scan:secrets
```

Blok `permissions: contents: read` menerapkan prinsip least privilege agar `GITHUB_TOKEN` tidak memiliki hak tulis bila ada skrip bermasalah; action eksternal juga wajib di-pin ke commit SHA penuh, bukan tag bergerak seperti `@v4`.

### Supply chain security: lockfile, pinning, dan SBOM

Mayoritas baris kode di aplikasi modern berasal dari ratusan paket pihak ketiga. Saat satu paket mengalami pengambilalihan akun, menyisipkan malware, atau memuat kerentanan kritis, seluruh aplikasi ikut terancam.

Lapisan pertama adalah **versi ter-pin dan `--frozen-lockfile`**. Rentang longgar seperti `"^16.5.0"`, `"latest"`, atau `"*"` memicu dependency drift saat resolusi ulang. Di lab Modul 23, seluruh paket di `kode/package.json` di-pin eksak (`"next": "16.5.1"`, `"react": "19.3.1"`, `"typescript": "7.0.2"`, `"vitest": "5.1.2"`) dan dikunci `pnpm-lock.yaml` (`lockfileVersion: '9.0'`). Flag `--frozen-lockfile` menghentikan CI jika manifest tidak sinkron dengan lockfile, sementara struktur `node_modules` pnpm mencegah phantom dependency.

Lapisan kedua adalah **pengendalian lifecycle script**. pnpm v10 memperketat izin eksekusi `postinstall` sehingga paket baru tidak bebas menjalankan skrip arbitrer tanpa persetujuan eksplisit. Padukan dengan pembaruan otomatis (Renovate/Dependabot) yang memberi jendela cooldown beberapa hari sebelum menaikkan versi baru.

Lapisan ketiga adalah **[SBOM](../../../05-lampiran/glosarium.md#sbom) (Software Bill of Materials)**. Layaknya label komposisi bahan, SBOM memungkinkan tim meng-query daftar paket berstandar CycloneDX atau SPDX lewat **Package URL (`purl`)**—misalnya `pkg:npm/next@16.5.1` atau `pkg:npm/%40types/react@19.3.4`—agar layanan terdampak CVE teridentifikasi dalam hitungan detik. Fungsi `buildMinimalSbom` di lab ini membuat inventaris langsung terurut dan menolak `latest`/`*`; di production, lengkapi dengan tool seperti Syft atau `cdxgen` untuk mencatat pohon dependensi **transitif**, lisensi SPDX, dan checksum lockfile sebagai artifact immutable.

### Pemindaian secret di bundel client dan route bundle budget

Akses `process.env.SECRET_KEY` langsung di [Server Component](../../../05-lampiran/glosarium.md#server-component) memang aman, tetapi nilai fallback hardcoded, pembacaan file config lokal yang dikirim sebagai prop ke [Client Component](../../../05-lampiran/glosarium.md#client-component), atau modul bersama tanpa `"server-only"` tetap dapat menyeret rahasia ke `.next/static/`. Begitu tersaji di CDN, bot pemindai dapat langsung mengekstrak pola seperti `sk_live_...`, URI PostgreSQL dengan password, atau blok `-----BEGIN PRIVATE KEY-----`.

Pemindaian regex pasca-build berfungsi sebagai **sabuk pengaman terakhir** dalam pertahanan berlapis—bukan pengganti pemisahan server/client atau rotasi kredensial:

- Lindungi modul sensitif dengan `import 'server-only';`.
- Jalankan secret scan pada diff PR (misalnya Gitleaks) sebelum masuk riwayat Git.
- Jalankan `scripts/scan-client-secrets.mjs` terhadap `.next/static/` sesudah `next build`.
- Rotasi segera setiap kredensial yang pernah terdeteksi.

Selain keamanan, `.next/static/` rentan terhadap **bundle bloat**. Satu library berat di `/checkout` dapat menambah ratusan kilobyte JavaScript di perangkat mobile. Menegakkan **[bundle budget](../../../05-lampiran/glosarium.md#bundle-budget)** (misalnya 180 KB per rute kritis) mengubah diskusi performa menjadi gerbang otomatis di CI: bila melewati batas, developer wajib memakai dynamic import, memindahkan logika ke Server Component, atau memilih library lebih ringan.

### Feature flags sisi server dengan pola OpenFeature

**[OpenFeature](../../../05-lampiran/glosarium.md#openfeature)** adalah spesifikasi terbuka vendor-agnostic yang memisahkan API evaluasi flag dari provider (aturan lokal, Flagd, Unleash, atau layanan komersial). Di Next.js 16, perbedaan evaluasi client vs server sangat menentukan UX:

| Aspek | Client (`useEffect`) | Server (`proxy.ts` + RSC) |
|---|---|---|
| HTML awal | Varian lama sesaat | Varian tepat sejak byte pertama |
| Flicker & CLS | Tinggi setelah SDK di-fetch | Nihil (zero flicker) |
| Hydration mismatch | Tinggi bila non-deterministik | Rendah |
| Metadata eksperimen | Berisiko bocor ke browser | Hanya hasil evaluasi publik |
| Beban JS client | Menambah ukuran SDK | Zero dependency di client |

Agar konsisten lintas replika server tanpa database sticky session, `deterministicBucket` memakai hash **FNV-1a 32-bit** (`2166136261` dan `16777619` via `Math.imul`) atas seed `${rule.key}:${context.targetingKey}`. Menyertakan `rule.key` penting agar bucket pengguna independen antar flag—seorang pengguna yang masuk bucket `12` di `checkout-v2` tidak otomatis menjadi subjek uji bagi semua eksperimen lain.

Alur evaluasi end-to-end antara browser, [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs), dan [Server Component](../../../05-lampiran/glosarium.md#server-component) dapat divisualisasikan pada diagram urutan berikut:

```mermaid
sequenceDiagram
    participant Browser as Browser Pengguna
    participant Proxy as Next.js proxy.ts
    participant Eval as Evaluator OpenFeature (FNV-1a)
    participant RSC as Server Component (page.tsx)

    Browser->>Proxy: Request GET / (cookie nm_uid / header tenant)
    Proxy->>Eval: evaluateBooleanFlag(CHECKOUT_V2_FLAG, context)
    Eval-->>Proxy: boolean deterministik (true / false)
    Proxy->>Proxy: Set header x-nusamarket-checkout-v2 ("on" / "off")
    Proxy->>RSC: Teruskan request dengan header tersanitasi
    RSC->>RSC: Baca header x-nusamarket-checkout-v2
    RSC-->>Browser: HTML SSR langsung sesuai varian (zero flicker)
```

Satu hal kritis dalam alur di atas adalah **urutan prioritas aturan**:

1. **Allowlist tenant (`allowTenants`)** diperiksa paling awal. Ini memungkinkan tim QA, partner merchant pilot (misalnya `tenant-beta`), atau tim internal menguji varian baru walaupun `rolloutPercentage` masih `0`.
2. **Batas bawah (`rolloutPercentage <= 0`)** segera mengembalikan nilai fallback (pada `CHECKOUT_V2_FLAG`, `defaultValue` bernilai `false`) sehingga flag berfungsi sebagai kill-switch instan.
3. **Batas atas (`rolloutPercentage >= 100`)** langsung mengembalikan `true` saat fitur selesai dirilis ke seluruh pengguna.
4. **Bucket rollout (1–99)** menghitung `deterministicBucket` dalam rentang `0..99`, lalu aktif bila nilai bucket lebih kecil dari `rolloutPercentage`.

### Trunk-based development, jenis flag, dan manajemen utang flag

Dengan trunk-based development, commit kecil di-merge setiap hari ke `main` di balik release flag default mati. Agar tidak menumpuk **flag debt** ($2^n$ kombinasi state untuk $n$ flag), bedakan tiga jenis flag:

- **Release flag (1–4 minggu):** menyembunyikan fitur dalam tahap rollout (`nusamarket.checkout-v2`); wajib memiliki jadwal penghapusan setelah stabil di `100%`.
- **Experiment flag (2–8 minggu):** A/B testing metrik konversi checkout QRIS atau artikel editorial.
- **Ops / kill-switch flag (jangka panjang):** mematikan sementara integrasi eksternal yang terganggu tanpa rebuild container.

Harga dan diskon NusaMarket tetap wajib dihitung ulang di server sebagai integer Rupiah (`BR-01`, `BR-02`), dan feature flag **tidak boleh** dipakai sebagai pengganti otorisasi peran (`GUEST`, `CUSTOMER`, `EDITOR`, `MERCHANT_ADMIN`) di Data Access Layer.

### Legacy Bridge Note

Aplikasi warisan biasanya masih berada di **Pages Router (`pages/`)**, mencampur komponen server/client di `components/`, memakai **monolith lama** atau **multi-zone tanpa batas jelas**, image **Dockerfile single-stage root**, dan **caching CDN tanpa invalidasi tag**, disertai branch panjang dan SDK flag di `_app.tsx`. Migrasi dapat dilakukan bertahap:

1. **Pasang CI gate lebih dulu:** aktifkan `--frozen-lockfile`, pinning versi, SBOM, dan `scan:secrets` pada `.next/static/` tanpa menunggu migrasi App Router selesai.
2. **Pindahkan evaluasi ke batas request:** di Pages Router gunakan `getServerSideProps` sementara, lalu alihkan ke `src/proxy.ts` dan Server Component seiring perpindahan rute ke `app/`.
3. **Pisahkan evaluator murni:** `src/lib/feature-flags.ts` bebas ketergantungan Next.js sehingga dapat dipakai lintas zona dalam monorepo.
4. **Batasi umur release flag:** terapkan trunk-based development untuk setiap fitur App Router baru dengan target pembersihan maksimal 30 hari pasca-rollout penuh.

---

## Praktik

Pada bagian ini kita menelusuri implementasi nyata di dalam folder [`kode/`](kode/README.md) langkah demi langkah. Setiap potongan kode berikut diambil langsung secara verbatim dari file lab yang sudah lolos `next build`, typecheck TypeScript 7, pemindaian secret, dan seluruh test suite Vitest 5.

### Langkah 1 · Memeriksa dependensi ter-pin dan skrip CI di `package.json`

Seluruh fondasi supply chain dimulai dari `package.json`. Perhatikan bahwa setiap dependensi langsung maupun `devDependencies` disematkan ke versi eksak (tanpa awalan `^` maupun `~`), serta skrip `scan:secrets` tersedia sebagai perintah NPM mandiri agar mudah dipanggil dari pipeline CI maupun `uji.ps1`.

```json
// File: package.json
{
  "name": "nusamarket-m23-cicd-supply-chain-flags",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "scan:secrets": "node scripts/scan-client-secrets.mjs"
  },
  "dependencies": {
    "next": "16.5.1",
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
    "@types/node": "22.15.3",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.3.1",
    "jsdom": "31.3.0",
    "typescript": "7.0.2",
    "vitest": "5.1.2"
  }
}
```

Bersama `kode/pnpm-lock.yaml` (`lockfileVersion: '9.0'`), konfigurasi di atas memastikan CI dapat menjalankan `pnpm install --frozen-lockfile` secara deterministik. Konfigurasi build di [`kode/next.config.ts`](kode/next.config.ts) disetel ringkas dengan `cacheComponents: false` agar perilaku header per request di lab ini dapat diamati secara langsung tanpa bercampur lapisan cache komponen, sedangkan [`kode/tsconfig.json`](kode/tsconfig.json) mengaktifkan `"strict": true` dan `"allowJs": false`.

### Langkah 2 · Membangun evaluator OpenFeature deterministik di `src/lib/feature-flags.ts`

File ini mengimplementasikan evaluator flag berpola [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) tanpa paket SDK eksternal (zero-dependency) agar logikanya transparan, sangat ringan, dan mudah diaudit keamanannya. Perhatikan bahwa `deterministicBucket` memakai konstanta standar FNV-1a 32-bit, serta operasi `>>> 0` memastikan hasil integer selalu non-negatif sebelum di-modulo `100`.

```ts
// File: src/lib/feature-flags.ts

export interface EvaluationContext {
  targetingKey: string;
  tenantId?: string;
}

export interface BooleanFlagRule {
  key: string;
  defaultValue: boolean;
  rolloutPercentage: number;
  allowTenants?: string[];
}

export function deterministicBucket(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100;
}

export function evaluateBooleanFlag(
  rule: BooleanFlagRule,
  context: EvaluationContext
): boolean {
  if (
    context.tenantId &&
    rule.allowTenants &&
    rule.allowTenants.includes(context.tenantId)
  ) {
    return true;
  }

  if (rule.rolloutPercentage <= 0) return rule.defaultValue;
  if (rule.rolloutPercentage >= 100) return true;

  const bucket = deterministicBucket(`${rule.key}:${context.targetingKey}`);
  return bucket < rule.rolloutPercentage;
}

export const CHECKOUT_V2_FLAG: BooleanFlagRule = {
  key: 'nusamarket.checkout-v2',
  defaultValue: false,
  rolloutPercentage: 25,
  allowTenants: ['tenant-beta'],
};
```

Ada dua detail desain yang layak dicermati di sini:

- `CHECKOUT_V2_FLAG` menetapkan `rolloutPercentage: 25` dan `allowTenants: ['tenant-beta']`. Artinya seluruh permintaan dari `tenant-beta` selalu menerima varian baru, sementara pengunjung lain dibagi deterministik sehingga sekitar 25% bucket (`0` sampai `24`) menerima `true`.
- Karena seed yang di-hash adalah `` `${rule.key}:${context.targetingKey}` ``, menambahkan flag baru di masa depan tidak akan mengorelasikan kelompok eksperimennya dengan `nusamarket.checkout-v2`.

### Langkah 3 · Mengevaluasi flag di `src/proxy.ts` dan meneruskannya lewat header request

Pada Next.js 16, [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs) menggantikan konvensi lama `middleware.ts` untuk mencegat request sebelum tahap routing dan rendering. Kode di bawah membaca identitas pengguna dari cookie `nm_uid` (atau fallback header `x-user-id`, lalu `'anonymous'`), mengevaluasi `CHECKOUT_V2_FLAG`, dan menulis hasilnya ke header `x-nusamarket-checkout-v2`.

```ts
// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';
import { CHECKOUT_V2_FLAG, evaluateBooleanFlag } from '@/lib/feature-flags';

export function proxy(request: NextRequest) {
  const targetingKey =
    request.cookies.get('nm_uid')?.value ??
    request.headers.get('x-user-id') ??
    'anonymous';
  const tenantId = request.headers.get('x-tenant-id') ?? undefined;

  const enabled = evaluateBooleanFlag(CHECKOUT_V2_FLAG, {
    targetingKey,
    tenantId,
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nusamarket-checkout-v2', enabled ? 'on' : 'off');

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

Perhatikan bahwa kita membuat instance baru `new Headers(request.headers)` lalu memanggil `.set(...)`—bukan memodifikasi header asli secara langsung—dan nilai header selalu ditimpa tanpa syarat sehingga header palsu `x-nusamarket-checkout-v2: on` kiriman client eksternal tidak dapat mem-bypass aturan rollout. Sementara itu, `matcher` mengecualikan aset statis (`_next/static`, `_next/image`, `favicon.ico`) agar CPU proxy tidak terbuang pada pengunduhan file gambar atau chunk JS.

### Langkah 4 · Mengonsumsi hasil evaluasi di Server Component `src/app/page.tsx`

Di sisi halaman, `HomePage` adalah async [Server Component](../../../05-lampiran/glosarium.md#server-component) yang membaca header `x-nusamarket-checkout-v2` hasil injeksi `proxy.ts`. Jika header tersebut kebetulan tidak tersedia (misalnya saat pengujian komponen langsung tanpa melewati proxy), ia tetap memiliki jalur fallback deterministik dengan memanggil `evaluateBooleanFlag` yang sama.

```tsx
// File: src/app/page.tsx
import { headers } from 'next/headers';
import { CHECKOUT_V2_FLAG, evaluateBooleanFlag } from '@/lib/feature-flags';

export default async function HomePage() {
  const h = await headers();
  const flagFromProxy = h.get('x-nusamarket-checkout-v2');
  const checkoutV2 =
    flagFromProxy !== null
      ? flagFromProxy === 'on'
      : evaluateBooleanFlag(CHECKOUT_V2_FLAG, {
          targetingKey: h.get('x-user-id') ?? 'anonymous',
          tenantId: h.get('x-tenant-id') ?? undefined,
        });

  return (
    <main>
      <h1>NusaMarket Feature Flags & Security</h1>
      <p>Varian Checkout V2 (Server SSR): {checkoutV2 ? 'Aktif' : 'Kontrol'}</p>
    </main>
  );
}
```

Hasil akhirnya: HTML yang dikirim ke browser sejak respons HTTP pertama sudah menampilkan `Aktif` atau `Kontrol` tanpa menunggu kode JavaScript client selesai di-hydrate dan tanpa mengirim daftar rule maupun allowlist internal `tenant-beta` ke browser.

### Langkah 5 · Menulis utilitas audit supply chain & route bundle budget

File `src/lib/supply-chain-audit.ts` menyatukan tiga fungsi murni yang mudah diuji secara unit: `scanBundleTextForSecrets`, `buildMinimalSbom`, dan `checkRouteBundleBudget`.

```ts
// File: src/lib/supply-chain-audit.ts

export interface SbomComponent {
  name: string;
  version: string;
  purl: string;
}

export interface MinimalSbom {
  bomFormat: 'CycloneDX-minimal';
  specVersion: '1.5';
  components: SbomComponent[];
}

const SECRET_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Stripe Live Secret', regex: /sk_live_[A-Za-z0-9]{10,}/ },
  { label: 'Postgres URI', regex: /postgres(?:ql)?:\/\/[^/\s]+:[^@\s]+@/ },
  { label: 'PEM Private Key', regex: /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/ },
];

export function scanBundleTextForSecrets(content: string): string[] {
  const findings: string[] = [];
  for (const { label, regex } of SECRET_PATTERNS) {
    if (regex.test(content)) {
      findings.push(label);
    }
  }
  return findings;
}

export function buildMinimalSbom(
  dependencies: Record<string, string>
): MinimalSbom {
  const components: SbomComponent[] = Object.entries(dependencies)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, version]) => {
      if (version === 'latest' || version === '*') {
        throw new Error(`Versi dependensi harus tersemat, ditemukan ${name}@${version}`);
      }
      return {
        name,
        version,
        purl: `pkg:npm/${name.replace('@', '%40')}@${version}`,
      };
    });

  return {
    bomFormat: 'CycloneDX-minimal',
    specVersion: '1.5',
    components,
  };
}

export function checkRouteBundleBudget(
  routes: Array<{ route: string; totalKb: number }>,
  maxKb: number
): string[] {
  return routes
    .filter((entry) => entry.totalKb > maxKb)
    .map((entry) => `${entry.route} (${entry.totalKb} KB > ${maxKb} KB)`);
}
```

Perhatikan bagaimana `buildMinimalSbom` mengurutkan entri dengan `a.localeCompare(b)` agar output JSON selalu konsisten (deterministik) dari satu build ke build berikutnya. Pada `checkRouteBundleBudget`, daftar pelanggaran dikembalikan dalam format pesan siap cetak sehingga runner CI bisa langsung menampilkan rute mana saja yang melewati batas tanpa perlu menggali ulang log build.

### Langkah 6 · Mengotomasi pemindaian `.next/static` di CI via `scripts/scan-client-secrets.mjs`

Setelah `next build` selesai, skrip ESM murni berikut menelusuri seluruh subfolder `.next/static` secara iteratif memakai stack (menghindari potensi batas rekursi pada struktur direktori dalam) dan memeriksa file `.js`, `.css`, serta `.json`. Jika satu pola kredensial terdeteksi, skrip langsung mencetak path file bermasalah dan keluar dengan `process.exit(1)` agar pipeline CI berhenti.

```js
// File: scripts/scan-client-secrets.mjs
import fs from 'node:fs';
import path from 'node:path';

const staticDir = path.resolve(process.cwd(), '.next', 'static');
if (!fs.existsSync(staticDir)) {
  console.log('Lewati scan: direktori .next/static belum ada.');
  process.exit(0);
}

const secretRegex = /(sk_live_[A-Za-z0-9]{10,}|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----)/;
const stack = [staticDir];
const violations = [];

while (stack.length > 0) {
  const dir = stack.pop();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      stack.push(full);
    } else if (/\.(js|css|json)$/.test(entry.name)) {
      const text = fs.readFileSync(full, 'utf8');
      if (secretRegex.test(text)) {
        violations.push(full);
      }
    }
  }
}

if (violations.length > 0) {
  console.error('Kebocoran secret terdeteksi di bundel klien:', violations);
  process.exit(1);
}

console.log('Aman: tidak ditemukan pola secret di .next/static.');
```

Perhatikan perbedaan penting antara `scripts/scan-client-secrets.mjs` dan `scanBundleTextForSecrets` di `src/lib/supply-chain-audit.ts`: di skrip CLI lab, regex mencakup Stripe Live Secret dan PEM Private Key (belum termasuk pola URI PostgreSQL), serta melewati scan bila `.next/static` belum ada agar tidak gagal saat dipanggil di luar urutan build. Di lingkungan production, pastikan tahap CI gagal tegas jika `.next/static` tidak ditemukan dan sinkronkan seluruh daftar pola sensitif ke satu sumber konfigurasi.

### Langkah 7 · Memverifikasi perilaku melalui unit test di `test/feature-flags-and-security.test.ts`

Seluruh jaminan perilaku modul dikunci oleh empat unit test Vitest 5 yang dijalankan dengan konfigurasi `jsdom` pada [`kode/vitest.config.ts`](kode/vitest.config.ts).

```ts
// File: test/feature-flags-and-security.test.ts
import { describe, expect, it } from 'vitest';
import {
  CHECKOUT_V2_FLAG,
  deterministicBucket,
  evaluateBooleanFlag,
} from '../src/lib/feature-flags';
import {
  buildMinimalSbom,
  checkRouteBundleBudget,
  scanBundleTextForSecrets,
} from '../src/lib/supply-chain-audit';

describe('Modul 23 — Feature Flags & Supply Chain Security', () => {
  it('mengevaluasi OpenFeature flag secara deterministik dan mendukung tenant allowlist', () => {
    const first = evaluateBooleanFlag(CHECKOUT_V2_FLAG, {
      targetingKey: 'user-882',
    });
    const second = evaluateBooleanFlag(CHECKOUT_V2_FLAG, {
      targetingKey: 'user-882',
    });
    expect(first).toBe(second);
    expect(deterministicBucket('nusamarket.checkout-v2:user-882')).toBeGreaterThanOrEqual(0);
    expect(deterministicBucket('nusamarket.checkout-v2:user-882')).toBeLessThan(100);

    expect(
      evaluateBooleanFlag(CHECKOUT_V2_FLAG, {
        targetingKey: 'user-biasa',
        tenantId: 'tenant-beta',
      })
    ).toBe(true);
  });

  it('mendeteksi kebocoran secret pada teks bundel klien', () => {
    expect(
      scanBundleTextForSecrets('console.log("nusamarket")')
    ).toEqual([]);
    expect(
      scanBundleTextForSecrets('const k = "sk_live_1234567890abcdef";')
    ).toEqual(['Stripe Live Secret']);
  });

  it('menghasilkan SBOM minimal dan menolak versi unpinned (latest/*)', () => {
    const sbom = buildMinimalSbom({
      next: '16.5.1',
      react: '19.3.1',
    });
    expect(sbom.bomFormat).toBe('CycloneDX-minimal');
    expect(sbom.components).toHaveLength(2);
    expect(sbom.components[0]?.purl).toBe('pkg:npm/next@16.5.1');

    expect(() => buildMinimalSbom({ evil: 'latest' })).toThrow(/tersemat/);
  });

  it('memvalidasi route bundle budget', () => {
    const violations = checkRouteBundleBudget(
      [
        { route: '/', totalKb: 120 },
        { route: '/checkout', totalKb: 215 },
      ],
      180
    );
    expect(violations).toEqual(['/checkout (215 KB > 180 KB)']);
  });
});
```

### Menjalankan dan menguji

Pastikan lingkungan lokal memenuhi syarat Node.js `>= 26` dan pnpm `>= 10`. Jalankan rangkaian perintah berikut dari direktori `kode/`:

```powershell
cd 02-nextjs/bagian-5-devops-dan-operasi/23-cicd-supply-chain-security-dan-feature-flags/kode
pnpm install --frozen-lockfile
pnpm run build
pnpm run scan:secrets
pnpm run typecheck
pnpm test
```

Untuk menjalankan verifikasi lengkap—termasuk seluruh solusi latihan (`solusi/latihan-1..4`), validasi header `File:`, pemeriksaan bebas UTF-8 BOM dan byte NUL, keberadaan `pnpm-lock.yaml`, serta verifikasi implementasi `proxy.ts` dan `feature-flags.ts`—jalankan skrip otomatis berikut:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari pemeriksaan `scan:secrets`, `vitest run`, dan `uji.ps1`:

```text
Aman: tidak ditemukan pola secret di .next/static.

 Test Files  1 passed (1)
      Tests  4 passed (4)

=== Menguji Modul 23 Next.js · CI/CD, Supply Chain Security & Feature Flags ===
LULUS  [1/7] Node.js v26.x dan pnpm 10.x
LULUS  [2/7] kode/ (next build, scan:secrets, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] OpenFeature proxy.ts, SBOM & secret leak scan terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 23 Next.js).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Wajibkan `--frozen-lockfile` di setiap langkah CI, sematkan versi dependensi inti tanpa rentang longgar (`^`/`~`) pada lockfile yang di-commit, dan jalankan pemindaian string rahasia terhadap hasil `.next/static/` sebelum artifact diizinkan naik ke registry. Jangan biarkan ketiadaan direktori `.next/static/` menghasilkan status sukses palsu (silent pass) pada tahap scan CI.

Selain tiga pilar utama di atas, terapkan konvensi operasional berikut pada repository production Next.js:

1. **Sanitasi header internal di `proxy.ts`:** Selalu tulis ulang (`requestHeaders.set(...)`) header hasil evaluasi seperti `x-nusamarket-checkout-v2` tanpa memercayai nilai yang mungkin dikirim langsung oleh client eksternal. Di production, `targetingKey` dan `tenantId` untuk pengguna login wajib diturunkan dari cookie sesi bertanda tangan (signed session) atau hasil verifikasi JWT/auth server—bukan langsung dari header mentah `x-user-id` atau `x-tenant-id` yang dapat dipalsukan pengguna.
2. **Pinning GitHub Actions dan izin minimal:** Pada workflow CI/CD, setel `permissions: contents: read` di level root workflow dan pin setiap action pihak ketiga ke commit SHA penuh. Hindari menyimpan secret production pada job CI yang berjalan untuk Pull Request dari fork eksternal.
3. **Arsipkan SBOM bersama container image:** Hasilkan SBOM penuh (mencakup dependensi langsung maupun transitif) memakai alat standar CycloneDX/SPDX di setiap rilis ke registry, lalu kaitkan dengan digest SHA-256 image Docker. Simpan juga bukti provenance build (misalnya standar SLSA) agar origin artifact dapat diverifikasi sebelum di-deploy.
4. **Sinkronkan daftar pola pemindai secret:** Jangan menduplikasi regex secret di dua tempat berbeda seperti yang disederhanakan pada lab. Ekstrak pola (payment live key, Postgres URI, PEM private key, JWT signing secret, token webhook) ke satu daftar aturan terpusat atau gunakan tool khusus seperti Gitleaks yang dipadukan dengan pengecekan entropi dan allowlist berbasis hash.
5. **Terapkan kontrak masa hidup (TTL) untuk setiap feature flag:** Wajibkan setiap definisi flag baru mencatat metadata `owner`, `type` (`release` | `experiment` | `ops`), dan `expiresAt`. Buat pemeriksaan terjadwal yang mengingatkan tim untuk menghapus percabangan kode lama dalam waktu maksimal 14–30 hari setelah `rolloutPercentage` mencapai `100`.
6. **Pisahkan bundle budget per jenis rute:** Rute akuisisi publik yang kritis SEO seperti `/` atau `/products/[slug]` biasanya membutuhkan batas JavaScript lebih ketat (misalnya 120–150 KB) dibandingkan halaman dashboard merchant internal (misalnya 220 KB). Catat tren ukuran per PR sehingga tim bisa melihat perubahan inkremental +5 KB sebelum terakumulasi menjadi +100 KB.
7. **Uji varian ON dan OFF secara paralel di CI:** Setiap release flag aktif harus memiliki minimal satu smoke test Playwright yang memverifikasi halaman dalam kondisi flag `false` (kontrol) dan satu skenario untuk flag `true` (kandidat). Cara ini mencegah jalur kontrol rusak diam-diam saat seluruh tim developer menyalakan flag di mesin lokal masing-masing.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Jangan mengevaluasi feature flag dengan `Math.random()` di dalam komponen yang di-render di server dan di client secara terpisah. Hal itu memicu hydration mismatch dan membuat varian pengguna berubah setiap kali halaman dimuat ulang. Gunakan hash deterministik berbasis `flagKey` dan `targetingKey` yang di-evaluasi sekali di server.

Berikut empat anti-pattern yang paling sering muncul pada pipeline CI/CD dan sistem feature flag Next.js:

### 1. Memakai `Math.random()` atau `useEffect` untuk menentukan varian flag

**Kode salah:**

```tsx
// Anti-pattern: evaluasi acak saat render & memicu flicker/hydration mismatch
'use client';
import { useEffect, useState } from 'react';

export function CheckoutBanner() {
  const [isV2, setIsV2] = useState(false);

  useEffect(() => {
    setIsV2(Math.random() < 0.25);
  }, []);

  return <div>{isV2 ? 'Checkout Kilat V2' : 'Checkout Standar'}</div>;
}
```

**Akibatnya:** Pengunjung melihat teks `Checkout Standar` sesaat sebelum melompat ke `Checkout Kilat V2` (flicker dan memperburuk [CLS](../../../05-lampiran/glosarium.md#cls)). Lebih parah lagi, saat pengunjung melakukan refresh halaman, 25% di antaranya akan berpindah varian secara acak sehingga metrik konversi eksperimen tidak valid dan kepercayaan pengguna terhadap UI menurun.

**Kode benar:** Evaluasi flag menggunakan fungsi deterministik (`deterministicBucket` berbasis FNV-1a) di `src/proxy.ts` dengan seed `${rule.key}:${context.targetingKey}`, teruskan lewat header `x-nusamarket-checkout-v2`, lalu baca di async [Server Component](../../../05-lampiran/glosarium.md#server-component) (`src/app/page.tsx`) sehingga HTML awal dari server langsung stabil tanpa `useEffect`.

### 2. Membiarkan `latest` atau `pnpm install` tanpa `--frozen-lockfile` di CI

**Kode salah:**

```yaml
# Anti-pattern: tidak mengunci lockfile & membiarkan dependency drift
- name: Install dependencies
  run: pnpm install
```

Dipasangkan dengan `package.json`:

```json
{
  "dependencies": {
    "some-payment-sdk": "latest",
    "next": "*"
  }
}
```

**Akibatnya:** Build CI yang kemarin lulus bisa tiba-tiba gagal hari ini tanpa ada satu baris kode pun yang berubah karena paket pihak ketiga menerbitkan versi baru yang memiliki breaking change—atau lebih buruk, menyisipkan malware supply chain. Selain itu, artifact yang tidak reproducible membuat rollback darurat tidak dapat dipercaya.

**Kode benar:** Sematkan versi eksak di `package.json`, validasi melalui `buildMinimalSbom` (atau audit lockfile CI) yang menolak `latest`/`*`, lalu selalu jalankan `pnpm install --frozen-lockfile` di setiap job CI dan tahap build Docker.

### 3. Menganggap secret aman tanpa memindai hasil `.next/static/`

**Kode salah:**

```ts
// Anti-pattern: modul config tanpa "server-only" ikut terbawa ke Client Component
export const PAYMENT_CONFIG = {
  gatewayUrl: 'https://sandbox.qris.nusamarket.test',
  secretKey: process.env.STRIPE_SECRET_KEY ?? 'sk_live_1234567890abcdef',
};
```

**Akibatnya:** Saat file ini diimpor oleh satu saja `'use client'` component (bahkan hanya untuk membaca `gatewayUrl`), bundler mengikutsertakan seluruh objek termasuk nilai fallback literal `sk_live_...` ke dalam chunk JavaScript publik di `.next/static/chunks/`. Karena hanya kode sumber yang terlihat "memakai `process.env`", reviewer PR sering melewatkan kebocoran nilai fallback tersebut.

**Kode benar:** Pisahkan konfigurasi publik dan rahasia menjadi dua file berbeda, tandai file rahasia dengan `import 'server-only';`, hapus seluruh fallback kredensial hardcoded, dan wajibkan tahap `pnpm run scan:secrets` terhadap `.next/static/` tepat sesudah `next build`—dengan exit code `1` bila satu pola pun ditemukan atau bila direktori `.next/static/` hilang di CI.

### 4. Membiarkan `rolloutPercentage` saja tanpa mem-hash `rule.key`

**Kode salah:**

```ts
// Anti-pattern: seluruh flag berbagi urutan bucket pengguna yang sama
const bucket = deterministicBucket(context.targetingKey);
return bucket < rule.rolloutPercentage;
```

**Akibatnya:** Ketika tim menjalankan tiga eksperimen 20% secara bersamaan (checkout baru, tampilan artikel editorial baru, dan voucher ongkir), kelompok 20% pengguna yang sama selalu terkena seluruh perubahan sekaligus sementara 80% pengguna lainnya tidak pernah terkena satu pun. Analitik A/B testing menjadi bias parah akibat efek interaksi antar eksperimen.

**Kode benar:** Selalu gabungkan kunci flag dan identitas pengguna sebagai seed: `deterministicBucket(\`${rule.key}:${context.targetingKey}\`)` sebagaimana diimplementasikan pada `kode/src/lib/feature-flags.ts` dan `solusi/latihan-2/src/flag-evaluator.ts`.

---

## Di dunia nyata

Bayangkan skenario operasional menjelang akhir pekan promo bulanan di **NusaMarket** (`nusamarket.test`), platform e-commerce produk lokal kurasi dan editorial ulasan yang menampilkan katalog SEO-critical, keranjang belanja, dan checkout QRIS sandbox/production dengan nominal integer Rupiah—misalnya pesanan kopi arabika lokal seharga `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(149000)` (`Rp149.000`).

Pada hari Rabu pagi, tim checkout berencana menggulirkan antarmuka baru di balik flag `nusamarket.checkout-v2` tanpa menghentikan deployment harian tim editorial yang sedang memperbarui tata letak artikel review. Alih-alih membuka branch terpisah berumur tiga minggu, mereka menerapkan alur kerja Modul 23 secara penuh:

1. **Verifikasi Pull Request sebelum merge:** Seorang engineer tanpa sengaja mengimpor konstanta gateway QRIS dari modul utilitas bersama ke komponen pulau client baru. Saat PR masuk CI, `tsc --noEmit` dan `vitest run` masih hijau, tetapi setelah `next build` selesai, tahap `pnpm run scan:secrets` langsung gagal karena mendeteksi pola token live di dalam `.next/static/chunks/`. Kebocoran tertahan di PR—tidak pernah sampai ke registry maupun browser pelanggan.
2. **Penjagaan performa rute `/checkout`:** Pada iterasi berikutnya, sebuah library format tambahan memperbesar chunk `/checkout` dari `164 KB` menjadi `215 KB`. Pemeriksaan route bundle budget dengan batas `180 KB` langsung memblokir merge dan melaporkan `/checkout (215 KB > 180 KB)`. Engineer memindahkan formatter berat ke Server Component dan mengandalkan `Intl.NumberFormat('id-ID', ...)` bawaan runtime, sehingga ukuran kembali turun ke `148 KB`.
3. **Rollout deterministik bertahap:** Setelah artifact terverifikasi (lengkap dengan file SBOM CycloneDX dan image digest), kode di-deploy ke production dengan `rolloutPercentage: 0` dan `allowTenants: ['tenant-beta']`. Tim operasional dan merchant pilot memverifikasi seluruh alur checkout QRIS (`Rp149.000` dengan idempotency key `BR-03`) tanpa mengganggu pembeli umum. Sore harinya, rollout dinaikkan ke `10%`, lalu `25%` pada Kamis pagi. Berkat evaluasi di `proxy.ts` dan Server Component, halaman checkout ter-render langsung sesuai varian tanpa flicker.
4. **Kill-switch dalam hitungan detik:** Pada Jumat sore, sistem observability mendeteksi lonjakan latensi pada salah satu langkah validasi QRIS varian V2. Karena deployment sudah terpisah dari release, tim on-call cukup menurunkan `rolloutPercentage` ke `0` di konfigurasi flag. Dalam hitungan detik, permintaan berikutnya otomatis menerima jalur kontrol yang stabil tanpa menunggu `next build` ulang maupun rollback container image.
5. **Triage advisory keamanan:** Di malam yang sama, tim keamanan menerima buletin CVE kritis pada salah satu versi library npm. Dengan membuka arsip SBOM per rilis (`purl: pkg:npm/...`), tim memastikan dalam waktu kurang dari dua menit apakah rilis NusaMarket yang sedang aktif memuat versi rentan tersebut, lalu langsung menjadwalkan PR pembaruan ter-pin jika memang terdampak.

Skenario ini menunjukkan mengapa ketiga komponen modul—CI/CD otomatis, keamanan rantai pasok, dan feature flag sisi server—saling menguatkan. Masing-masing mengurangi radius dampak (blast radius) saat kesalahan manusia maupun insiden eksternal tidak terhindarkan.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawaban terverifikasi tersedia di [`solusi/`](solusi/). Kerjakan secara berurutan dari level dasar hingga tantangan, lalu jalankan test Vitest di masing-masing subfolder untuk memastikan implementasi Anda memenuhi spesifikasi.

1. **`[Dasar]` Latihan 1 — Pemindai Kebocoran Secret di Bundel Klien ([`solusi/latihan-1/`](solusi/latihan-1/README.md)):**
   Buat fungsi `hasSecretLeak(bundleChunk: string): boolean` di `src/secret-scanner.ts` yang mendeteksi pola token sensitif seperti `sk_live_...` (minimal 10 karakter alfanumerik sesudah prefix), `DATABASE_URL=`, serta blok kunci privat PEM (`-----BEGIN (?:RSA |EC )?PRIVATE KEY-----`).
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-1/` lulus (`test/secret-scanner.test.ts` mengembalikan `false` untuk bundel aman `'export const app = "NusaMarket";'` dan `true` untuk chunk yang mengandung `'sk_live_9876543210abc'`), serta `pnpm run typecheck` bersih tanpa error.

2. **`[Menengah]` Latihan 2 — Evaluator OpenFeature Deterministik ([`solusi/latihan-2/`](solusi/latihan-2/README.md)):**
   Implementasikan `evaluateFlag(flagKey, context, rule)` di `src/flag-evaluator.ts` memakai FNV-1a 32-bit hash terhadap seed `` `${flagKey}:${context.targetingKey}` `` untuk menghitung bucket rollout `0..99`. Pastikan override `allowTenants` dievaluasi sebelum `rolloutPercentage`, `rolloutPercentage <= 0` selalu mengembalikan `false`, dan `rolloutPercentage >= 100` selalu mengembalikan `true`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-2/` lulus (`test/flag-evaluator.test.ts` membuktikan dua pemanggilan berurutan dengan `targetingKey` `'usr-101'` menghasilkan nilai identik dan `tenantId: 'vip-id'` tetap aktif walau `rolloutPercentage: 0`), serta `pnpm run typecheck` bersih tanpa error.

3. **`[Menengah]` Latihan 3 — Generator Ringkas SBOM & Audit Lockfile ([`solusi/latihan-3/`](solusi/latihan-3/README.md)):**
   Tulis utilitas `generateSbomInventory(deps: Record<string, string>)` di `src/sbom-generator.ts` yang mengurutkan daftar dependensi secara alfabetis (`localeCompare`) menjadi array `{ name, version }` dan langsung melempar `Error` berpesan `Unpinned dependency detected: <name>@<version>` bila menemukan versi tidak ter-pin (`latest` atau `*`).
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-3/` lulus (`test/sbom-generator.test.ts` memverifikasi `{ react: '19.3.1', next: '16.5.1' }` keluar terurut `[next, react]` dan `{ foo: 'latest' }` melempar exception cocok regex `/Unpinned/`), serta `pnpm run typecheck` bersih tanpa error.

4. **`[Tantangan]` Latihan 4 — Penjaga Anggaran Ukuran Rute ([`solusi/latihan-4/`](solusi/latihan-4/README.md)):**
   Implementasikan `findBudgetViolations(routes, limitKb)` di `src/bundle-budget.ts` yang membandingkan tiap entri `{ path, sizeKb }` terhadap ambang `limitKb` dan mengembalikan array string berformat `` `${r.path} exceeds ${limitKb}KB (${r.sizeKb}KB)` `` hanya untuk rute yang melewati batas.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-4/` lulus (`test/bundle-budget.test.ts` memastikan rute `'/'` 95 KB lolos dan `'/checkout'` 240 KB menghasilkan `'/checkout exceeds 180KB (240KB)'` pada batas `180`), serta `pnpm run typecheck` bersih tanpa error.

Sebagai latihan tambahan opsional setelah keempat solusi lulus, cobalah memperluas `scripts/scan-client-secrets.mjs` di proyek pribadi Anda agar ikut memindai pola `postgres(?:ql)?:\/\/[^/\s]+:[^@\s]+@` dan menolak dijalankan bila `.next/static` tidak ditemukan pada mode `--strict`.

---

## Ringkasan

- Pipeline CI/CD Next.js 16 menerapkan prinsip fail-fast bertingkat: mulai dari `pnpm install --frozen-lockfile`, typecheck TypeScript 7, dan Vitest 5, dilanjutkan `next build`, pemindaian secret di `.next/static/`, route bundle budget, pembuatan SBOM, hingga smoke test Playwright.
- Keamanan rantai pasok (supply chain security) menuntut penyematan versi eksak tanpa rentang longgar (`^`/`~`/`latest`/`*`), integritas `pnpm-lock.yaml` (`lockfileVersion: '9.0'`), izin CI least-privilege, serta arsip [SBOM](../../../05-lampiran/glosarium.md#sbom) ber-`purl` di setiap rilis untuk mempercepat audit CVE.
- Pemindaian pola secret terhadap hasil kompilasi `.next/static/` menjadi sabuk pengaman terakhir agar kredensial server yang tidak sengaja terbawa ke modul `'use client'` tertahan sebelum artifact naik ke registry.
- Penegakan [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) per rute menjaga performa halaman akuisisi dan checkout dari penurunan diam-diam akibat library besar yang tidak ter-tree-shake.
- Evaluasi feature flag berpola [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) di [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs) dan [Server Component](../../../05-lampiran/glosarium.md#server-component) menghilangkan UI flicker, menekan [CLS](../../../05-lampiran/glosarium.md#cls), mencegah [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch), serta tidak membocorkan daftar eksperimen internal ke browser.
- Hashing deterministik FNV-1a 32-bit wajib menyertakan `flagKey` dan `targetingKey` secara bersamaan agar distribusi bucket independen antar eksperimen, sedangkan `allowTenants` dievaluasi paling awal untuk pengujian QA dan merchant pilot.
- Memisahkan deployment dari release memungkinkan trunk-based development yang aman sekaligus menyediakan kill-switch instan tanpa rebuild container image, asalkan setiap release flag diberi jadwal penghapusan agar tidak berubah menjadi flag debt.

---

## Referensi resmi

- [OpenFeature Specification](https://openfeature.dev/specification/) — Standar terbuka vendor-agnostic untuk API evaluasi feature flag, evaluation context, dan provider abstraction.
- [Next.js Docs: `proxy.ts` File Convention](https://nextjs.org/docs/app/api-reference/file-conventions/proxy) — Referensi resmi konvensi proxy Next.js 16 untuk intersepsi request, matcher, dan injeksi header ke Server Component.
- [GitHub Docs: Security Hardening for GitHub Actions](https://docs.github.com/en/actions/reference/security/secure-use) — Panduan least-privilege `permissions`, pinning SHA commit action, dan pencegahan risiko supply chain di CI/CD.
- [CycloneDX Specification (SBOM Standard)](https://cyclonedx.org/specification/overview/) — Spesifikasi resmi format Software Bill of Materials untuk inventaris komponen, lisensi, dan `purl`.
- [pnpm Docs: `pnpm install --frozen-lockfile`](https://pnpm.io/cli/install#--frozen-lockfile) — Dokumentasi perilaku instalasi terkunci dan perlindungan reproduksibilitas lockfile di lingkungan CI.
- [SLSA Framework: Supply-chain Levels for Software Artifacts](https://slsa.dev/spec/v1.0/) — Framework standar industri untuk integritas build, provenance artifact, dan mitigasi ancaman rantai pasok.

---

## Checkpoint capstone

Checklist berikut menyelaraskan hasil Modul 23 dengan acceptance criteria [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md):

- [x] Pipeline CI/CD memverifikasi `lint:boundaries`, typecheck, `next build`, pengujian unit & Playwright tanpa kebocoran secret klien pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).
- [x] Dependensi ter-pin dengan `pnpm-lock.yaml`, audit versi unpinned (`latest`/`*`), dan format inventaris SBOM CycloneDX-minimal teruji otomatis di `kode/` dan `solusi/latihan-3/`.
- [x] Evaluasi feature flag deterministik di `proxy.ts` dan Server Component bebas hydration mismatch serta tidak mengekspos kredensial maupun rule internal ke bundel client.
- [ ] (Pengembangan lanjutan opsional) Integrasikan generator SBOM penuh (dependensi transitif) dan unggah artifact provenance ke workflow CI/CD repository utama NusaMarket sebelum rilis publik.

---

**Navigasi:** [← Modul 22: Containerization, Multi-Stage Docker & Runtime Config](../22-containerization-multistage-docker-dan-runtime-config/README.md) · [Modul 24: Hosting, CDN Caching & PWA Offline-First →](../24-hosting-cdn-caching-dan-pwa-offline-first/README.md) · [Silabus](../../../SILABUS.md)
