# Modul 23 · CI/CD, Supply Chain Security & Feature Flags

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian V:** DevOps & operasi · **Level:** Lanjut · **Estimasi:** ±4 jam
>
> **Prasyarat:** [Modul 22 · Containerization, Multi-Stage Docker & Runtime Config](../22-containerization-multistage-docker-dan-runtime-config/README.md) dan pemahaman dasar pengujian unit serta integrasi dengan Vitest.

Pada modul ini, Anda akan membangun fondasi rilis produksi untuk aplikasi React multi-tenant AntreRapi melalui tiga pilar: pipeline CI/CD GitHub Actions yang deterministik, gerbang keamanan rantai pasok (supply chain security) beserta snapshot SBOM, serta kontrol rilis runtime berbasis standar OpenFeature. Ketiganya memastikan kode yang sampai ke browser pengguna lolos verifikasi, dapat di-audit asal-usulnya, dan dapat dimatikan dalam hitungan detik tanpa build ulang container.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menyusun pipeline CI/CD GitHub Actions produksi dengan prinsip least privilege (`permissions: contents: read`), concurrency cancellation, pnpm cache, pemeriksaan tipe TypeScript 7.0 (`tsc --noEmit`), cakupan pengujian Vitest 5, serta pembuatan artefak build deterministik.
2. Menganalisis risiko rantai pasok ekosistem npm dan menerapkan gerbang keamanan melalui `--frozen-lockfile`, `pnpm audit --audit-level=high`, pemeriksaan kepatuhan lisensi, serta ekspor [SBOM](../../../05-lampiran/glosarium.md#sbom) sebagai jejak audit rilis.
3. Mengimplementasikan mekanisme feature flag vendor-netral sesuai spesifikasi [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) yang mencakup targeting berbasis konteks tenant, gradual rollout deterministik dengan hash FNV-1a, dan kill switch instan.
4. Merancang strategi fallback aman (`safeDefault`) untuk melindungi jalur antarmuka kritis saat layanan penyedia flag mengalami gangguan jaringan atau timeout.
5. Memigrasikan alur deploy manual dan kondisi environment hardcoded (`process.env.NODE_ENV`, `REACT_APP_*`) dari codebase legacy ke pipeline terotomasi serta adapter feature flag bertahap tanpa menghentikan operasional.

## Konsep

### Masalah yang diselesaikan

Bayangkan pagi hari pukul 08.00 WIB di konsol operasional AntreRapi. Puluhan tenant seperti `klinik-sehat.antrerapi.test` (paket `enterprise`), `rs-sentosa.antrerapi.test` (paket `pro`), dan `apotek-jaya.antrerapi.test` (paket `free`) sedang menangani puncak check-in pasien dan pembagian jadwal staf. Pada malam sebelumnya, tim engineering merilis pembaruan besar pada tampilan papan antrean (Queue Board v2) sekaligus menaikkan beberapa dependency UI melalui `pnpm update` langsung dari laptop salah satu developer, lalu men-deploy folder `dist/` tanpa verifikasi ulang.

Tiga krisis operasional dapat meledak secara bersamaan. Pertama, build lokal tersebut memakai versi dependency transitif yang berbeda dari yang lolos pengujian di CI karena tidak ada penguncian lockfile ketat, sehingga memicu bug halus di produksi yang tidak bisa direproduksi. Kedua, sebuah paket parser transitif yang ikut terpasang tanpa disadari membawa kerentanan kritis (CVE) sehingga tim keamanan tidak mampu menjawab tenant mana saja atau rilis commit mana saja yang terdampak karena tidak ada inventaris dependensi. Ketiga, ketika papan antrean v2 mengalami lonjakan error pada tenant tertentu, tim terpaksa menghentikan lalu lintas, meng-revert commit, membangun ulang image Docker multi-stage, dan mendorong rilis baru—proses yang memakan waktu belasan menit saat antrean pasien di lobi terus menumpuk dan pendapatan slot booking terancam tertahan.

Tiga masalah tersebut menjelaskan *mengapa* tim frontend produksi tidak pernah cukup hanya mengandalkan `vite build` sebelum rilis. Pertama, kita membutuhkan **pipeline CI/CD deterministik** yang menghasilkan artefak identik dari commit bersih di lingkungan terisolasi. Kedua, kita membutuhkan **pengamanan rantai pasok (supply chain security)** agar setiap paket yang masuk ke bundle dapat diverifikasi integritasnya, bebas kerentanan tingkat tinggi, dan tercatat dalam [SBOM](../../../05-lampiran/glosarium.md#sbom). Ketiga, kita membutuhkan **feature flags** berbasis [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) untuk memisahkan *deployment* (mengunggah kode ke server) dari *release* (mengaktifkan perilaku baru untuk tenant tertentu).

### Arsitektur pipeline CI/CD deterministik dan prinsip least privilege

Kesalahan paling umum dalam otomasi frontend adalah menganggap CI sebagai sekadar skrip pembungkus perintah build. Padahal, pipeline produksi adalah rantai bukti (*chain of evidence*) yang memastikan setiap artefak rilis benar-benar berasal dari kode sumber yang teruji, memenuhi kontrak tipe, serta aman dari perubahan diam-diam.

Pada AntreRapi, setiap pull request dan push ke branch `main` melewati gerbang berurutan sebelum menghasilkan bundle yang dapat di-deploy oleh container Docker dari Modul 22:

```mermaid
flowchart LR
    A["Checkout kode sumber & pnpm cache"] --> B["pnpm install --frozen-lockfile"]
    B --> C["typecheck TS 7 & Vitest coverage"]
    C --> D["pnpm audit --audit-level=high"]
    D --> E["vite build & ekspor SBOM JSON"]
    E --> F["Upload artefak dist/ dan SBOM"]
```

Setiap tahapan dalam diagram tersebut memiliki alasan arsitektural yang spesifik dan tidak boleh ditukar sembarangan:

- **Pembatasan hak akses (`permissions: contents: read`):** Secara default di beberapa konfigurasi lama, `GITHUB_TOKEN` memiliki izin tulis luas. Jika action pihak ketiga atau skrip `postinstall` di `node_modules` disusupi, token berhak tulis dapat mendorong commit berbahaya atau mengubah release tag. Dengan menetapkan `permissions: contents: read`, job hanya boleh membaca repositori dan mengunggah artefak (prinsip *least privilege*).
- **Pembatalan run usang (`concurrency.cancel-in-progress: true`):** Ketika developer melakukan push perbaikan tiga kali dalam lima menit di PR yang sama, runner tidak perlu menyelesaikan run lama yang sudah tidak relevan. Mengelompokkan concurrency berdasarkan `github.workflow` dan `github.ref` menjaga antrean tetap efisien.
- **Reproduksibilitas cache dan lockfile beku:** Integrasi cache `pnpm` di `actions/setup-node` mempercepat instalasi, sementara `--frozen-lockfile` memaksa pnpm membaca `pnpm-lock.yaml` persis sebagaimana tercatat di Git. Perbedaan satu baris pun antara `package.json` dan `pnpm-lock.yaml` langsung menggagalkan pipeline.
- **Gerbang gagal cepat (fail-fast):** Menjalankan `tsc --noEmit` dan `vitest run --coverage` sebelum `vite build` menghemat waktu ketika terjadi regresi tipe atau logika. Setelah kode valid, barulah audit keamanan, bundling Vite, dan ekspor SBOM berjalan agar inventaris selalu selaras satu-ke-satu dengan artefak `dist/`.
- **Build sekali, deploy berkali-kali (*build once, promote many*):** Artefak `dist/` bersifat immutable. Lingkungan `staging` dan `production` memakai bundle yang sama sambil menyuntikkan konfigurasi runtime sesuai Modul 22, sehingga mencegah bug "lulus di staging tetapi patah di production".

### Supply chain security: lockfile, advisory, dan SBOM

Aplikasi React modern umumnya hanya mencantumkan belasan paket di `dependencies`, tetapi di balik layar grafik dependensi transitifnya dapat membengkak menjadi ratusan hingga ribuan paket npm. Dalam model ancaman modern, penyerang tidak selalu mencoba menembus firewall server aplikasi; mereka sering kali menyasar rantai pasok melalui akun maintainer yang diambil alih, paket typosquatting (nama paket yang mirip paket populer), serangan *dependency confusion* antara registry privat dan publik, atau menyisipkan kode berbahaya di skrip `postinstall`.

Untuk menghadapi risiko tersebut, kita menerapkan strategi pertahanan berlapis (*defense in depth*) pada tiga titik kunci:

1. **Integritas grafik dependensi melalui lockfile:** `pnpm-lock.yaml` mencatat versi eksak dan checksum kriptografi (SHA-512) tiap tarball paket. Flag `--frozen-lockfile` menolak build bila isi registry berubah atau `package.json` diedit tanpa memperbarui lockfile. Struktur `node_modules` non-flat bawaan pnpm juga mencegah impor *phantom dependency* yang tidak dideklarasikan.
2. **Pemindaian advisory kerentanan (`pnpm audit`):** Menjalankan `pnpm audit --audit-level=high` memblokir rilis saat ditemukan kerentanan `high` atau `critical`. Karena sebagian advisory berasal dari `devDependencies`, pipeline matang biasanya membedakan pemeriksaan paket runtime (`--prod`) yang memblokir seketika dan paket pengembangan yang ditangani lewat SLA patch berkala serta Dependabot atau Renovate.
3. **Inventaris terstruktur melalui [SBOM](../../../05-lampiran/glosarium.md#sbom) dan kepatuhan lisensi:** Saat terjadi insiden *zero-day*, SBOM memungkinkan tim langsung memastikan paket dan versi mana yang ikut ter-bundle pada rilis produksi lewat *Package URL* (`purl`) seperti `pkg:npm/react@19.3.1`. Keluaran JSON dari `pnpm licenses list --json` cukup efektif sebagai baseline audit lisensi, sedangkan CycloneDX (`@cyclonedx/cyclonedx-npm`) atau SPDX menyediakan pohon dependensi lengkap untuk audit kepatuhan ketat.

Selain keamanan, SBOM menekan risiko hukum lisensi. SaaS komersial seperti AntreRapi aman memakai lisensi permisif (`MIT`, `ISC`, `BSD-3-Clause`, `Apache-2.0`), tetapi paket kecil berlisensi copyleft ketat (`GPL-3.0`, `AGPL-3.0`) dapat melanggar kebijakan legal. Policy gate otomatis menggeser pemeriksaan lisensi menjadi *shift-left* di setiap pull request.

### Feature flags dengan standar OpenFeature

Banyak tim menganggap feature flag sekadar struktur `if/else` atau objek JSON di file konfigurasi. Masalah muncul ketika kode aplikasi mulai memanggil SDK milik vendor tertentu secara langsung di ratusan komponen React. Saat tim ingin berpindah dari file konfigurasi lokal ke layanan self-hosted (seperti Unleash atau Flagd) atau platform SaaS komersial, mereka harus membongkar seluruh codebase.

[OpenFeature](../../../05-lampiran/glosarium.md#openfeature) menyelesaikan masalah penguncian vendor (*vendor lock-in*) ini dengan mendefinisikan spesifikasi dan kontrak API standar yang memisahkan tiga lapisan:

- **Evaluation API (dipanggil oleh kode UI dan modul fitur):** Komponen hanya meminta nilai flag bertipe ketat (`boolean`, `string`, `number`, atau `object`) beserta `defaultValue` dan `EvaluationContext`.
- **Provider (lapisan adaptor belakang layar):** Provider bertanggung jawab menentukan nilai flag, baik dengan membaca objek konfigurasi lokal saat pengujian unit, file JSON runtime dari server, maupun layanan streaming evaluasi jarak jauh.
- **EvaluationContext dan FlagEvaluationDetails:** Konteks memuat atribut subjek evaluasi—di AntreRapi contohnya `targetingKey` (slug tenant seperti `klinik-sehat`), `tenantPlan` (`free`, `pro`, atau `enterprise`), dan `appEnv` (`development`, `staging`, atau `production`). Keluaran evaluasinya bukan cuma `true` atau `false`, melainkan struktur `FlagEvaluationDetails` yang menyertakan `variant` dan `reason` (`TARGETING_MATCH`, `SPLIT`, `KILL_SWITCH`, atau `DEFAULT`). Informasi `reason` ini sangat krusial untuk telemetri dan proses debugging insiden karena engineer dapat langsung mengetahui *mengapa* tenant tertentu melihat tampilan lama atau baru.

Berikut adalah diagram alur keputusan evaluasi flag pada `OpenFeatureEvaluator` yang memprioritaskan keselamatan operasional sebelum aturan rollout:

```mermaid
flowchart TD
    A["Request evaluasi + EvaluationContext"] --> B{"Kill switch aktif?"}
    B -- "Ya" --> C["Kembalikan false (reason: KILL_SWITCH)"]
    B -- "Tidak" --> D{"Aturan targeting cocok?"}
    D -- "Ya (mis. enterprise)" --> E["Kembalikan true (reason: TARGETING_MATCH)"]
    D -- "Tidak" --> F{"Rollout persentase?"}
    F -- "Ya" --> G["Hash FNV-1a (targetingKey:flagKey) % 100"]
    G --> H{"bucket < rolloutPct?"}
    H -- "Ya" --> I["Aktifkan varian baru (reason: SPLIT)"]
    H -- "Tidak" --> J["Pertahankan varian lama (reason: SPLIT)"]
    F -- "Tidak" --> K["Kembalikan defaultValue (reason: DEFAULT)"]
```

Perhatikan bagaimana pemisahan antara *deployment* dan *release* mengubah budaya kerja tim. Dengan feature flag yang terstruktur, fitur besar seperti desain ulang jadwal staf tidak perlu hidup berminggu-minggu di dalam *feature branch* raksasa yang sulit di-merge (*merge hell*). Tim dapat menjalankan *trunk-based development*: potongan kecil yang masih setengah jadi di-merge ke `main` setiap hari di belakang flag yang mati di produksi, sementara pengujian otomatis dan tinjauan internal tetap berjalan di `staging` atau untuk tenant sandbox internal.

### Gradual rollout deterministik, targeting tenant, dan kill switch instan

Ketika sebuah fitur baru siap menyapa pengguna produksi, menyalakannya untuk 100% tenant sekaligus merupakan langkah yang terlalu berisiko. Strategi yang jauh lebih sehat adalah rilis bertahap (*progressive delivery*): mulai dari tenant internal atau sandbox, lanjutkan ke kelompok tenant beta (`TARGETING_MATCH` berdasarkan paket `enterprise` atau daftar slug terpilih), lalu naikkan persentase rollout dari 5%, 25%, 50%, hingga 100%.

Untuk menerapkan persentase rollout di sisi frontend atau evaluasi tanpa database state per pengguna, kita membutuhkan **fungsi hash deterministik**. Di kode referensi Modul 23, fungsi `hashToBucket` menggunakan algoritma FNV-1a 32-bit yang ringkas dan cepat:

```typescript
// Contoh konseptual: hashing FNV-1a 32-bit tanpa dependency eksternal
function bucketDeterministik(tenantSlug: string, flagKey: string): number {
  const input = `${tenantSlug}:${flagKey}`;
  let hash = 2166136261; // offset basis FNV-1a 32-bit
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619); // bilangan prima FNV 32-bit
  }
  return (hash >>> 0) % 100; // konversi unsigned 32-bit lalu rentang 0..99
}
```

Ada tiga detail matematis penting pada lima baris kode tersebut:

1. **Menggabungkan `tenantSlug` dan `flagKey`:** Jika hanya meng-hash `tenantSlug`, tenant ber-bucket rendah selalu menjadi kelinci percobaan untuk semua fitur baru. Menambahkan `:flagKey` membuat distribusi bucket independen antar-eksperimen.
2. **Memakai `Math.imul` dan `>>> 0`:** Perkalian `*` biasa dapat kehilangan presisi pada bilangan bulat besar (IEEE 754). `Math.imul` menjaga perkalian 32-bit tetap akurat sesuai spesifikasi FNV-1a, sedangkan `>>> 0` mencegah nilai negatif sebelum modulo `% 100`.
3. **Sifat monotonik:** Tenant dengan bucket `38` melihat versi lama pada rollout `10%`–`25%`, lalu berpindah ke versi baru ketika rollout mencapai `50%`–`100%`. Menaikkan persentase tidak pernah mematikan fitur bagi tenant yang sudah menerimanya.

Di puncak hierarki evaluasi selalu duduk **kill switch**. Saat `checkoutMaintenanceKillSwitch` aktif, evaluator mengabaikan aturan rollout maupun targeting dan langsung mengembalikan `false` dengan alasan `KILL_SWITCH` dalam hitungan detik—tanpa rollback image Docker. Untuk ketahanan jaringan, evaluasi asinkron wajib dibungkus `try/catch` yang mengembalikan `safeDefault` konservatif ketika server penyedia flag timeout atau error agar meja resepsionis tetap beroperasi normal.

### Trade-off dan strategi orkestrasi rilis multi-tenant

Dalam arsitektur SaaS operasional, tim engineering sering bertanya kapan harus memakai canary deployment di level infrastruktur versus feature flag di level aplikasi. Keduanya bukan saling menggantikan, melainkan melengkapi dengan profil trade-off yang berbeda:

| Aspek | Canary Deployment (Infrastruktur) | Feature Flag OpenFeature (Aplikasi) |
| --- | --- | --- |
| Unit kontrol | Persentase traffic HTTP / pod / versi image Docker | Konteks tenant (`targetingKey`, `tenantPlan`, role) |
| Kecepatan rollback | Puluhan detik hingga beberapa menit (shift traffic / rollback image) | Detik (perubahan konfigurasi provider runtime) |
| Cocok untuk | Upgrade runtime (Nginx, Node, React major, bundling Vite) | Perubahan alur bisnis, UI papan antrean, SLA enterprise |
| Beban kode | Hampir nol di kode React | Ada percabangan kode yang wajib dibersihkan setelah rilis stabil |
| Risiko konsistensi sesi | Tab browser lama bisa mendapat chunk JS berbeda jika tidak dijaga | Satu bundle kode yang sama, perubahan perilaku terkontrol |

Perhatikan baris mengenai risiko konsistensi sesi dan biaya finansial. Di meja resepsionis klinik, tab browser AntreRapi sering dibiarkan terbuka selama 8–10 jam kerja penuh. Perubahan runtime flag yang memengaruhi komponen pembayaran atau pemesanan slot layanan—misalnya menampilkan rincian tarif sebesar `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(150000)` menjadi `Rp 150.000`—harus tetap selaras dengan validasi di sisi backend API. Feature flag di frontend *tidak pernah* boleh menjadi satu-satunya lapisan otorisasi atau penegakan harga/SLA; ia hanya mengendalikan pengalaman pengguna dan mengarahkan alur, sementara backend tetap memverifikasi hak akses paket `enterprise` dan kebenaran nominal transaksi integer Rupiah.

Trade-off jangka panjang terbesar dari feature flag adalah **utang teknis (*flag debt*)**. Setiap flag yang tidak segera dibersihkan setelah mencapai rollout 100% meninggalkan cabang kode mati, memperbesar matriks kombinasi pengujian, dan menyulitkan developer baru memahami perilaku aktual aplikasi. Karena itu, praktik terbaik selalu membedakan dua kategori flag: *release flag* yang bersifat sementara (wajib punya pemilik dan tanggal kedaluwarsa untuk dihapus dari kode dalam 1–2 sprint setelah 100% stabil) dan *operational kill switch* atau *entitlement flag* yang memang berumur panjang.

### Legacy Bridge Note

Di banyak proyek React enterprise yang telah beroperasi beberapa tahun, Anda tidak akan langsung menemukan workflow GitHub Actions bersih atau antarmuka OpenFeature yang rapi. Pemandangan yang lebih umum meliputi:

- Repositori dengan folder `components/` datar raksasa berisi ratusan file, Higher-Order Component (HOC) berlapis untuk mengecek izin atau flag, serta manajemen monorepo berbasis Yarn/Lerna klasik dengan skrip build tidak seragam.
- Aplikasi multi-app berbasis iframe atau Webpack 4 yang menanamkan toggle fitur langsung saat waktu kompilasi menggunakan variabel `REACT_APP_*` atau kondisi `if (process.env.NODE_ENV !== 'production')` yang tersebar di puluhan komponen.
- Alur rilis manual berupa engineer mengompilasi folder `dist/` di komputer lokal lalu mengunggahnya lewat FTP, SCP, atau menyalin file ke server web produksi.

Melakukan *big-bang rewrite* untuk memperbaiki semua hal di atas dalam satu sprint hampir selalu berakhir dengan regresi produksi dan kelelahan tim. Strategi jembatan legacy (*legacy bridge*) yang aman dilakukan secara inkremental dalam empat langkah:

1. **Hentikan build dari laptop:** Pindahkan skrip build dan test yang ada ke workflow GitHub Actions berizin `contents: read` dengan `--frozen-lockfile`. Target awalnya adalah reproduksibilitas artefak dari commit bersih.
2. **Bungkus `REACT_APP_*` dan `NODE_ENV` dengan adapter:** Buat fungsi jembatan seperti `resolveLegacyToggle` (Latihan 4) yang mengutamakan `openFeatureOverrides` sebelum jatuh kembali ke `appEnv !== 'production'`.
3. **Lepaskan HOC berlapis bertahap:** Saat memindahkan fitur dari struktur datar lama ke modul fitur baru, ganti pembungkus HOC flag dengan evaluator OpenFeature bertipe ketat.
4. **Hapus build-time baking pada toggle kritis:** Prioritaskan toggle yang sering diubah saat insiden (checkout dan check-in antrean) agar pindah ke konfigurasi runtime terlebih dahulu.

## Praktik

Pada bagian ini kita menelusuri proyek referensi nyata di `./kode/` yang memodelkan control plane rilis AntreRapi menggunakan React 19.3, Vite 8, TypeScript 7.0 strict, dan Vitest 5. Seluruh berkas di bawah ini disalin verbatim dari folder `kode/` agar Anda dapat mencocokkan penjelasan arsitektur dengan implementasi sebenarnya.

### Langkah 1 · Menyiapkan manifest dan memeriksa konfigurasi proyek

Pastikan lingkungan Anda memenuhi syarat minimum yang diperiksa oleh skrip verifikasi `kode/uji.ps1`, yaitu Node.js versi 26 ke atas dan pnpm versi 10 ke atas. Perhatikan manifest `kode/package.json` yang menjaga skrip inti tetap ramping dan eksplisit untuk CI:

```json
// File: package.json
{
  "name": "antrerapi-m23-cicd-supply-chain-flags",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview --host 127.0.0.1 --port 4173 --strictPort",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.15",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.3.1",
    "jsdom": "31.3.0",
    "typescript": "7.0.2",
    "vite": "8.4.2",
    "vitest": "5.1.2"
  }
}
```

Perhatikan bagaimana setiap versi paket dikunci tepat (tanpa rentang `^` atau `~`) dan skrip `typecheck` terpisah dari `build`. Dalam ekosistem Vite, bundler hanya melakukan transpilasi TypeScript demi kecepatan sehingga kesalahan tipe tidak otomatis menggagalkan `vite build`. Oleh karena itu, menjalankan `tsc --noEmit` secara terpisah di CI merupakan keharusan. Di proyek ini, `tsconfig.json` juga mengaktifkan `strict: true`, `noUncheckedIndexedAccess: true`, dan `exactOptionalPropertyTypes: true` agar evaluasi konteks tenant maupun laporan keamanan bebas dari akses indeks `undefined` yang tidak tertangani.

### Langkah 2 · Menyusun workflow GitHub Actions produksi

Berkas `kode/workflows/ci-production-sample.yml` menampilkan rancangan pipeline produksi siap adaptasi untuk folder `.github/workflows/ci.yml` di repositori aplikasi Anda. Perhatikan urutan gerbang, pembatasan token, dan ekspor snapshot SBOM:

```yaml
# File: workflows/ci-production-sample.yml
name: Production Frontend Pipeline

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ci-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  quality-and-supply-chain:
    name: Quality Gate, SBOM & Build
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v7

      - name: Setup pnpm
        uses: pnpm/action-setup@v6
        with:
          version: '10.15.0'

      - name: Setup Node.js
        uses: actions/setup-node@v7
        with:
          node-version: '26'
          cache: 'pnpm'

      - name: Install dependencies (frozen lockfile)
        run: pnpm install --frozen-lockfile

      - name: Typecheck & Unit Tests
        run: |
          pnpm run typecheck
          pnpm test -- --coverage

      - name: Supply Chain Audit
        run: pnpm audit --audit-level=high

      - name: Build Production Bundle
        run: pnpm run build

      - name: Export SBOM Licenses Snapshot
        run: pnpm licenses list --json > sbom-licenses.json

      - name: Upload SBOM & Dist Artifact
        uses: actions/upload-artifact@v5
        with:
          name: antrerapi-release-bundle
          path: |
            dist/
            sbom-licenses.json
```

Dua hal krusial perlu dicermati pada workflow di atas. Pertama, `pnpm/action-setup@v6` dijalankan *sebelum* `actions/setup-node@v7` dengan opsi `cache: 'pnpm'`, sebab `setup-node` membutuhkan biner `pnpm` yang sudah tersedia untuk menemukan lokasi store cache. Kedua, keluaran `dist/` dan `sbom-licenses.json` diunggah bersama ke dalam satu artefak bernama `antrerapi-release-bundle`. Pengikatan ini menjamin bahwa kapan pun Anda mengunduh artefak dari run historis tertentu, file SBOM di dalamnya tepat menggambarkan dependency yang menghasilkan bundle tersebut.

### Langkah 3 · Membangun gerbang kebijakan supply chain

Di sisi logika aplikasi dan utilitas skrip CI, `kode/src/security/supply-chain.ts` memodelkan evaluasi gerbang keamanan rantai pasok sebagai fungsi murni (*pure function*) yang mudah diuji tanpa ketergantungan jaringan:

```typescript
// File: src/security/supply-chain.ts
export type Severity = 'low' | 'moderate' | 'high' | 'critical';

export interface AdvisoryItem {
  readonly id: string;
  readonly pkg: string;
  readonly severity: Severity;
  readonly fixedIn: string | null;
}

export interface SbomComponent {
  readonly name: string;
  readonly version: string;
  readonly license: string;
  readonly purl: string;
}

export interface SupplyChainReport {
  readonly passed: boolean;
  readonly blockers: readonly string[];
  readonly totalComponents: number;
}

export function evaluateSupplyChainGate(params: {
  frozenLockfileUsed: boolean;
  advisories: readonly AdvisoryItem[];
  sbom: readonly SbomComponent[];
}): SupplyChainReport {
  const blockers: string[] = [];

  if (!params.frozenLockfileUsed) {
    blockers.push('CI wajib memakai pnpm install --frozen-lockfile agar graph dependency deterministik.');
  }

  for (const adv of params.advisories) {
    if (adv.severity === 'high' || adv.severity === 'critical') {
      blockers.push(`Kerentanan ${adv.severity.toUpperCase()} pada ${adv.pkg} (${adv.id}).`);
    }
  }

  if (params.sbom.length === 0) {
    blockers.push('Snapshot SBOM kosong; pipeline wajib mengekspor daftar lisensi dan versi.');
  }

  return {
    passed: blockers.length === 0,
    blockers,
    totalComponents: params.sbom.length,
  };
}
```

Desain mengembalikan array `blockers` lengkap alih-alih melempar exception pada pelanggaran pertama sangat membantu di CI. Ketika seorang engineer membuka pull request dan kebetulan melanggar dua kebijakan sekaligus—misalnya lupa menjalankan lockfile update dan ada satu advisory `high`—mereka mendapatkan seluruh daftar perbaikan dalam satu kali eksekusi pipeline, bukan bolak-balik memperbaiki satu per satu. Perhatikan juga penggunaan properti `readonly` pada seluruh interface input dan output untuk mencegah mutasi tidak sengaja.

### Langkah 4 · Mengimplementasikan evaluator OpenFeature dan hash deterministik

Selanjutnya, `kode/src/flags/openfeature-client.ts` menyediakan kontrak tipe evaluasi bergaya OpenFeature (`EvaluationContext`, `FlagEvaluationDetails`), fungsi `hashToBucket` berbasis FNV-1a, serta kelas `OpenFeatureEvaluator` yang mengoordinasikan kill switch, targeting paket tenant, dan rollout persentase:

```typescript
// File: src/flags/openfeature-client.ts
export type TenantPlan = 'free' | 'pro' | 'enterprise';

export interface EvaluationContext {
  readonly targetingKey: string;
  readonly tenantPlan: TenantPlan;
  readonly appEnv: 'development' | 'staging' | 'production';
}

export interface FlagEvaluationDetails<T> {
  readonly flagKey: string;
  readonly value: T;
  readonly variant: string;
  readonly reason: 'TARGETING_MATCH' | 'SPLIT' | 'DEFAULT' | 'KILL_SWITCH';
}

export interface FeatureFlagConfig {
  readonly checkoutMaintenanceKillSwitch: boolean;
  readonly queueBoardRolloutPct: number;
  readonly enablePrioritySlaForEnterprise: boolean;
}

export function hashToBucket(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100;
}

export class OpenFeatureEvaluator {
  private config: FeatureFlagConfig;

  constructor(initialConfig: FeatureFlagConfig) {
    this.config = { ...initialConfig };
  }

  updateConfig(patch: Partial<FeatureFlagConfig>): void {
    this.config = { ...this.config, ...patch };
  }

  evaluateBoolean(
    flagKey: keyof FeatureFlagConfig,
    defaultValue: boolean,
    context: EvaluationContext,
  ): FlagEvaluationDetails<boolean> {
    if (flagKey === 'checkoutMaintenanceKillSwitch') {
      return {
        flagKey,
        value: this.config.checkoutMaintenanceKillSwitch,
        variant: this.config.checkoutMaintenanceKillSwitch ? 'maintenance-on' : 'normal',
        reason: this.config.checkoutMaintenanceKillSwitch ? 'KILL_SWITCH' : 'DEFAULT',
      };
    }

    if (flagKey === 'enablePrioritySlaForEnterprise') {
      if (context.tenantPlan === 'enterprise' && this.config.enablePrioritySlaForEnterprise) {
        return {
          flagKey,
          value: true,
          variant: 'enterprise-sla',
          reason: 'TARGETING_MATCH',
        };
      }
      return {
        flagKey,
        value: defaultValue,
        variant: 'standard',
        reason: 'DEFAULT',
      };
    }

    return {
      flagKey,
      value: defaultValue,
      variant: 'default',
      reason: 'DEFAULT',
    };
  }

  evaluateQueueBoardRollout(context: EvaluationContext): FlagEvaluationDetails<boolean> {
    if (this.config.checkoutMaintenanceKillSwitch) {
      return {
        flagKey: 'queueBoardRolloutPct',
        value: false,
        variant: 'kill-switch-off',
        reason: 'KILL_SWITCH',
      };
    }

    const bucket = hashToBucket(`${context.targetingKey}:queueBoardRolloutPct`);
    const enabled = bucket < this.config.queueBoardRolloutPct;
    return {
      flagKey: 'queueBoardRolloutPct',
      value: enabled,
      variant: enabled ? 'new-board-v2' : 'legacy-board-v1',
      reason: 'SPLIT',
    };
  }
}
```

Perhatikan bagaimana `evaluateQueueBoardRollout` mengecek `checkoutMaintenanceKillSwitch` paling awal: bahkan saat `queueBoardRolloutPct` bernilai `100`, kill switch tetap mengembalikan `false` dengan alasan `KILL_SWITCH`. Salinan `{ ...initialConfig }` pada constructor dan `updateConfig` juga mencegah mutasi objek eksternal merusak state evaluator.

### Langkah 5 · Menghubungkan simulator control plane di antarmuka React

Berkas `kode/src/app.tsx` menyatukan kedua modul tersebut ke dalam panel simulasi interaktif bagi tim operasional AntreRapi. Anda dapat mengganti tenant aktif (`klinik-sehat`, `rs-sentosa`, atau `apotek-jaya`), menyalakan kill switch, mengubah persentase rollout antara 50% dan 100%, serta menyimulasikan kemunculan advisory `critical`:

```tsx
// File: src/app.tsx
import { useMemo, useState } from 'react';
import {
  OpenFeatureEvaluator,
  type EvaluationContext,
  type TenantPlan,
} from './flags/openfeature-client.ts';
import { evaluateSupplyChainGate, type AdvisoryItem, type SbomComponent } from './security/supply-chain.ts';

const TENANT_PROFILES: Record<string, TenantPlan> = {
  'klinik-sehat': 'enterprise',
  'rs-sentosa': 'pro',
  'apotek-jaya': 'free',
};

const BASE_SBOM: readonly SbomComponent[] = [
  { name: 'react', version: '19.3.1', license: 'MIT', purl: 'pkg:npm/react@19.3.1' },
  { name: 'react-dom', version: '19.3.1', license: 'MIT', purl: 'pkg:npm/react-dom@19.3.1' },
  { name: 'vite', version: '8.4.2', license: 'MIT', purl: 'pkg:npm/vite@8.4.2' },
];

export function App() {
  const [tenantSlug, setTenantSlug] = useState<string>('klinik-sehat');
  const [killSwitch, setKillSwitch] = useState<boolean>(false);
  const [rolloutPct, setRolloutPct] = useState<number>(50);
  const [simulateCriticalCve, setSimulateCriticalCve] = useState<boolean>(false);

  const context: EvaluationContext = {
    targetingKey: tenantSlug,
    tenantPlan: TENANT_PROFILES[tenantSlug] ?? 'free',
    appEnv: 'production',
  };

  const evaluator = useMemo(
    () =>
      new OpenFeatureEvaluator({
        checkoutMaintenanceKillSwitch: killSwitch,
        queueBoardRolloutPct: rolloutPct,
        enablePrioritySlaForEnterprise: true,
      }),
    [killSwitch, rolloutPct],
  );

  const rolloutEval = evaluator.evaluateQueueBoardRollout(context);
  const slaEval = evaluator.evaluateBoolean('enablePrioritySlaForEnterprise', false, context);

  const advisories: readonly AdvisoryItem[] = simulateCriticalCve
    ? [{ id: 'GHSA-demo-9999', pkg: 'legacy-parser', severity: 'critical', fixedIn: '2.0.1' }]
    : [];

  const gate = evaluateSupplyChainGate({
    frozenLockfileUsed: true,
    advisories,
    sbom: BASE_SBOM,
  });

  return (
    <main className="shell">
      <section className="panel">
        <span className="badge">AntreRapi · OpenFeature &amp; Supply Chain</span>
        <h1>CI/CD, Supply Chain Security &amp; Feature Flags</h1>

        <div className="row">
          <label htmlFor="tenant-select">Tenant Aktif:</label>
          <select
            id="tenant-select"
            value={tenantSlug}
            onChange={(e) => setTenantSlug(e.target.value)}
          >
            <option value="klinik-sehat">klinik-sehat (enterprise)</option>
            <option value="rs-sentosa">rs-sentosa (pro)</option>
            <option value="apotek-jaya">apotek-jaya (free)</option>
          </select>

          <button
            type="button"
            className={killSwitch ? 'danger' : ''}
            onClick={() => setKillSwitch((prev) => !prev)}
          >
            {killSwitch ? 'Matikan Kill Switch' : 'Aktifkan Kill Switch'}
          </button>

          <button
            type="button"
            onClick={() => setRolloutPct((prev) => (prev === 50 ? 100 : 50))}
          >
            Rollout Board v2: {rolloutPct}%
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>Evaluasi OpenFeature</h2>
        <div className="grid">
          <article className="card">
            <strong>Queue Board v2 Rollout</strong>
            <p data-testid="rollout-status">
              {rolloutEval.value ? 'AKTIF' : 'NONAKTIF'} ({rolloutEval.variant} · {rolloutEval.reason})
            </p>
          </article>
          <article className="card">
            <strong>Priority SLA Enterprise</strong>
            <p data-testid="sla-status">
              {slaEval.value ? 'AKTIF' : 'NONAKTIF'} ({slaEval.reason})
            </p>
          </article>
        </div>
      </section>

      <section className="panel">
        <div className="row">
          <h2>Supply Chain &amp; SBOM Gate</h2>
          <button type="button" onClick={() => setSimulateCriticalCve((v) => !v)}>
            {simulateCriticalCve ? 'Hapus Simulasi CVE' : 'Simulasikan Critical CVE'}
          </button>
        </div>
        <p data-testid="gate-status">
          Status Gate: {gate.passed ? 'LOLOS' : 'DIBLOKIR'} · Komponen SBOM: {gate.totalComponents}
        </p>
        {!gate.passed && (
          <ul role="alert">
            {gate.blockers.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
```

Komponen UI ini menampilkan alasan evaluasi (`reason`) dan varian secara transparan, serta menggunakan `role="alert"` pada daftar blocker keamanan agar pembaca layar langsung mengumumkan perubahan status gate ketika simulasi CVE kritis diaktifkan.

### Langkah 6 · Menulis pengujian unit dan integrasi Vitest

Berkas `kode/test/cicd-flags.test.tsx` memverifikasi tiga perilaku inti sekaligus: determinisme bucket hash beserta prioritas kill switch, pemblokiran gate keamanan saat tiga syarat dilanggar serentak, serta interaksi UI nyata menggunakan `@testing-library/user-event`:

```tsx
// File: test/cicd-flags.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { OpenFeatureEvaluator, hashToBucket } from '../src/flags/openfeature-client.ts';
import { evaluateSupplyChainGate } from '../src/security/supply-chain.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 23 — CI/CD, Supply Chain & Feature Flags', () => {
  it('menghitung bucket rollout deterministik dan memprioritaskan kill switch', () => {
    const bucketA = hashToBucket('klinik-sehat:queueBoardRolloutPct');
    const bucketB = hashToBucket('klinik-sehat:queueBoardRolloutPct');
    expect(bucketA).toBe(bucketB);

    const evaluator = new OpenFeatureEvaluator({
      checkoutMaintenanceKillSwitch: true,
      queueBoardRolloutPct: 100,
      enablePrioritySlaForEnterprise: true,
    });

    const rollout = evaluator.evaluateQueueBoardRollout({
      targetingKey: 'klinik-sehat',
      tenantPlan: 'enterprise',
      appEnv: 'production',
    });
    expect(rollout.value).toBe(false);
    expect(rollout.reason).toBe('KILL_SWITCH');
  });

  it('memblokir release gate jika lockfile tidak frozen atau ada CVE critical', () => {
    const gate = evaluateSupplyChainGate({
      frozenLockfileUsed: false,
      advisories: [{ id: 'GHSA-1', pkg: 'demo', severity: 'critical', fixedIn: '1.2.3' }],
      sbom: [],
    });

    expect(gate.passed).toBe(false);
    expect(gate.blockers.length).toBe(3);
  });

  it('memperbarui evaluasi flag dan gate CVE pada komponen UI', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByTestId('sla-status').textContent).toContain('TARGETING_MATCH');
    await user.click(screen.getByRole('button', { name: /aktifkan kill switch/i }));
    expect(screen.getByTestId('rollout-status').textContent).toContain('KILL_SWITCH');

    await user.click(screen.getByRole('button', { name: /simulasikan critical cve/i }));
    expect(screen.getByTestId('gate-status').textContent).toContain('DIBLOKIR');
    expect(screen.getByRole('alert').textContent).toContain('GHSA-demo-9999');
  });
});
```

### Menjalankan dan menguji

Buka PowerShell di dalam folder `kode/` lalu jalankan rangkaian perintah berikut untuk memasang dependency sesuai lockfile, menjalankan pengujian Vitest, dan memvalidasi seluruh tujuh gerbang modul melalui `uji.ps1`:

```powershell
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
> antrerapi-m23-cicd-supply-chain-flags@1.0.0 test
> vitest run

 ✓ test/cicd-flags.test.tsx (3 tests) 208ms

 Test Files  1 passed (1)
      Tests  3 passed (3)

=== Menguji Modul 23 React · CI/CD, Supply Chain Security & Feature Flags ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, workflows/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Workflow CI/CD, supply chain gate & OpenFeature terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 23 React).
```

## Konvensi & best practice production

Ketika pipeline dan feature flag masuk ke repositori produksi yang dikerjakan banyak engineer sekaligus, kedisiplinan operasional menentukan apakah keduanya mempercepat rilis atau justru menjadi beban baru. Berikut konvensi yang umum diterapkan tim engineering matang:

- **Pin GitHub Actions ke commit SHA penuh:** Tag bergerak seperti `@v7` memang nyaman untuk contoh ajar, tetapi secara teori tag tersebut dapat dipindahkan apabila repositori action pihak ketiga diretas. Di produksi berkeamanan tinggi, pin setiap action pihak ketiga ke commit SHA 40 karakter penuh (dengan komentar versi di sampingnya) dan perbarui otomatis melalui Dependabot atau Renovate.
- **Pisahkan credential deployment dengan OIDC:** Hindari menyimpan access key cloud berumur panjang di GitHub Secrets. Gunakan *OpenID Connect (OIDC)* agar runner CI memperoleh token sementara berdurasi singkat khusus untuk satu job deployment yang telah diotorisasi pada branch `main` atau environment terlindungi (*protected environment*).
- **Pasang SLA remediation untuk advisory keamanan:** Tidak setiap CVE transitif langsung memiliki versi patch. Catat waiver risiko sementara dengan tanggal kedaluwarsa tertulis, pemilik tiket, dan justifikasi keterpaparan runtime—jangan pernah mematikan perintah `pnpm audit` secara global hanya agar badge CI berubah hijau.
- **Uji kedua jalur flag kritis di CI:** Jika sebuah fitur baru berada di balik flag `queueBoardRolloutPct`, suite pengujian Anda wajib menguji kondisi `false` (jalur legacy) sekaligus `true` (jalur baru) supaya rollback kill switch tidak pernah mengaktifkan jalur kode lama yang sudah diam-diam rusak akibat refactor.
- **Tambahkan kepemilikan dan masa kedaluwarsa pada setiap release flag:** Di registri flag atau dokumen definisi, cantumkan `owner` (tim penanggung jawab), `type` (`release`, `kill-switch`, atau `entitlement`), dan `sunsetDate`. Lakukan *flag cleanup sprint* rutin sehingga kode cabang lama segera dihapus begitu fitur stabil di 100% tenant.
- **Lampirkan konteks varian ke observability dan error tracking:** Saat error boundary menangkap kegagalan di React, kirimkan daftar flag aktif beserta `reason` evaluasinya sebagai tag ke sistem telemetry. Tim on-call dapat langsung melihat apakah lonjakan error berkorelasi 100% dengan varian `new-board-v2` dan menekan kill switch tanpa tebak-tebakan.

> [!IMPORTANT]
> **Di production:** Jalankan `pnpm install --frozen-lockfile` dan `pnpm audit --audit-level=high` sebagai gerbang wajib sebelum build container produksi, batasi token CI dengan `permissions: contents: read`, serta simpan snapshot SBOM bersama setiap artefak rilis bertag. Dengan cara ini, dependency transitif yang berubah diam-diam tidak pernah lolos ke produksi dan tim memiliki jejak audit instan saat muncul insiden *zero-day*.

## Kesalahan umum (anti-pattern)

Berikut empat kesalahan yang paling sering muncul ketika tim mulai menerapkan CI/CD, supply chain security, dan feature flags pada aplikasi React produksi.

### 1. Menggunakan `Math.random()` untuk rollout persentase

```typescript
// File: src/flags/rollout.ts (salah)
// Pseudo-code, tidak untuk dijalankan
export function isQueueBoardV2Enabled(rolloutPct: number): boolean {
  return Math.random() * 100 < rolloutPct;
}
```

Akibatnya: setiap kali halaman di-refresh atau komponen me-render ulang tanpa memoization ketat, hasil evaluasi dapat berubah-ubah secara acak. Resepsionis di `klinik-sehat.antrerapi.test` melihat papan antrean v2 pada pukul 09.00, lalu kembali ke papan v1 lima menit kemudian setelah menekan F5. Selain merusak pengalaman pengguna dan membanjiri tim support dengan laporan "UI berubah sendiri", data analitik konversi dan error rate menjadi tidak valid karena tenant yang sama berpindah kelompok secara acak.

```typescript
// File: src/flags/rollout.ts (benar)
import { hashToBucket } from './openfeature-client.ts';

export function isQueueBoardV2Enabled(tenantSlug: string, rolloutPct: number): boolean {
  if (rolloutPct <= 0) return false;
  if (rolloutPct >= 100) return true;
  return hashToBucket(`${tenantSlug}:queueBoardRolloutPct`) < rolloutPct;
}
```

> [!WARNING]
> **Jebakan:** Menggunakan `Math.random()` untuk rollout persentase feature flag membuat UI seorang tenant berubah-ubah di setiap refresh halaman dan merusak konsistensi eksperimen. Selalu gunakan fungsi hash deterministik berbasis pasangan `targetingKey:flagKey`.

### 2. Menjalankan `pnpm install` biasa dan memberi izin luas pada CI

```yaml
# File: .github/workflows/ci.yml (salah)
# Pseudo-code, tidak untuk dijalankan
permissions: write-all
steps:
  - run: pnpm install
  - run: pnpm run build
```

Akibatnya: runner CI dapat menginstal versi dependency transitif yang berbeda dari `pnpm-lock.yaml` apabila `package.json` diubah tanpa memperbarui lockfile. Lebih berbahaya lagi, `permissions: write-all` memberikan akses tulis ke kode sumber, issue, package registry, dan deployment kepada skrip pihak ketiga apa pun yang ikut dieksekusi selama instalasi atau build. Selain itu, melewati `typecheck`, pengujian unit, dan `pnpm audit` membuat bug tipe serta CVE kritis lolos mulus ke artefak produksi.

```yaml
# File: .github/workflows/ci.yml (benar)
permissions:
  contents: read
steps:
  - run: pnpm install --frozen-lockfile
  - run: pnpm run typecheck
  - run: pnpm test -- --coverage
  - run: pnpm audit --audit-level=high
  - run: pnpm run build
```

### 3. Mengabaikan prioritas kill switch dan membiarkan error provider menembus UI

```typescript
// File: src/flags/eval.ts (salah)
// Pseudo-code, tidak untuk dijalankan
export async function shouldRenderNewBooking(provider: { getBoolean(key: string): Promise<boolean> }) {
  const isNewEnabled = await provider.getBoolean('booking_v2');
  if (isNewEnabled) {
    return true;
  }
  const killed = await provider.getBoolean('booking_kill_switch');
  return !killed;
}
```

Akibatnya: ketika `booking_v2` bernilai `true`, fungsi langsung mengembalikan `true` dan kill switch sama sekali tidak pernah dibaca! Lebih buruk lagi, tidak ada blok `try/catch`, sehingga saat jaringan ke server flag terputus atau timeout, Promise rejection menjalar ke atas dan dapat meruntuhkan seluruh halaman check-in pasien di AntreRapi.

```typescript
// File: src/flags/eval.ts (benar)
export async function shouldRenderNewBooking(
  provider: { getBoolean(key: string): Promise<boolean> },
  safeDefault = false,
): Promise<boolean> {
  try {
    const killed = await provider.getBoolean('booking_kill_switch');
    if (killed) return false;
    return await provider.getBoolean('booking_v2');
  } catch {
    return safeDefault;
  }
}
```

### 4. Menyebarkan kondisi `NODE_ENV` atau `REACT_APP_*` langsung di komponen UI

```tsx
// File: src/features/checkin-banner.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
export function CheckInBanner() {
  if (process.env.NODE_ENV !== 'production') {
    return <section>Banner Check-In Cepat v2</section>;
  }
  return <section>Banner Check-In v1</section>;
}
```

Akibatnya: perilaku fitur terikat mati pada variabel waktu build. Jika tim produk ingin menguji Banner Check-In Cepat v2 khusus untuk tenant pilot `klinik-sehat.antrerapi.test` di produksi, Anda terpaksa memodifikasi kode komponen, menjalankan ulang pipeline build, dan men-deploy ulang seluruh aplikasi—yang sekaligus membuka fitur itu untuk semua tenant lain karena tidak ada targeting konteks.

```tsx
// File: src/features/checkin-banner.tsx (benar)
import { type OpenFeatureEvaluator, type EvaluationContext } from '../flags/openfeature-client.ts';

export function CheckInBanner(props: { evaluator: OpenFeatureEvaluator; context: EvaluationContext }) {
  const details = props.evaluator.evaluateQueueBoardRollout(props.context);
  return details.value ? (
    <section>Banner Check-In Cepat v2</section>
  ) : (
    <section>Banner Check-In v1</section>
  );
}
```

## Di dunia nyata

Pada platform SaaS operasional penjadwalan dan antrean multi-tenant seperti AntreRapi, pola rilis yang paling aman dibangun di sekitar irama kerja pelanggan yang nyata. Klinik, apotek, dan poliklinik membuka meja pendaftaran mulai pagi hari dengan ribuan transaksi check-in serta pembayaran slot layanan yang bernilai mulai dari biaya konsultasi Rp 75.000 hingga paket tindakan Rp 1.500.000 (diformat konsisten dengan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`). Karena sistem ini menyentuh antrean fisik manusia, gangguan sepuluh menit di jam sibuk jauh lebih mahal dampaknya dibanding keterlambatan merilis fitur baru selama satu hari.

Dalam skenario peluncuran papan antrean baru (`new-board-v2`), tim engineering mengikuti ritme *progressive delivery* yang terukur sepanjang dua minggu:

1. **Minggu pertama di CI dan staging:** Kode di-merge ke `main` setiap hari di belakang flag `queueBoardRolloutPct: 0`. Setiap pull request melewati gerbang `tsc --noEmit`, pengujian Vitest untuk varian `new-board-v2` maupun `legacy-board-v1`, `--frozen-lockfile`, dan `pnpm audit --audit-level=high`. Artefak rilis `dist/` bersama `sbom-licenses.json` diarsipkan pada release tag tertentu.
2. **Aktivasi pilot enterprise:** Setelah build di-deploy ke produksi menggunakan image container yang sama dengan staging, tim mengaktifkan fitur khusus untuk tenant pilot `klinik-sehat.antrerapi.test` yang sudah sepakat memberikan umpan balik dini. Tenant lain seperti `rs-sentosa.antrerapi.test` dan `apotek-jaya.antrerapi.test` tetap beroperasi pada antarmuka lama tanpa gangguan.
3. **Gradual rollout dan respons insiden cepat:** Persentase dinaikkan bertahap dari 10% → 25% → 50%. Di angka 50%, sistem telemetry mencatat lonjakan error runtime pada kombinasi filter jadwal tertentu di layar tablet resepsionis. Tim on-call tidak panik menjalankan rollback image Docker; mereka membalik `checkoutMaintenanceKillSwitch` menjadi `true`, sehingga seluruh tenant dalam hitungan detik kembali melihat papan antrean stabil dengan `reason: 'KILL_SWITCH'`. Perbaikan kemudian dikirim lewat PR kecil normal, lolos gerbang CI, dan rollout dilanjutkan dengan tenang.
4. **Simulasi audit zero-day rantai pasok:** Dua hari berselang, sebuah advisory keamanan kritis diumumkan untuk paket parsing tanggal transitif yang populer di ekosistem JavaScript. Alih-alih menghentikan pengembangan berjam-jam untuk mengecek seluruh repositori, tim keamanan langsung memindai arsip `sbom-licenses.json` (atau output CycloneDX `purl`) dari tiga rilis produksi terakhir. Dalam hitungan menit, tim memastikan apakah paket dan rentang versi rentan tersebut benar-benar terpaket di artefak `antrerapi-release-bundle` produksi atau hanya hidup di `devDependencies` pengujian lokal.

Skenario ini menunjukkan bahwa CI/CD deterministik, keamanan rantai pasok, dan feature flags bukan sekadar checklist formalitas dari tim DevOps, melainkan instrumen operasional langsung yang melindungi waktu istirahat engineer, menjaga keandalan layanan pelanggan, dan menurunkan biaya setiap rilis frontend.

## Latihan

Kerjakan keempat latihan berjenjang di bawah ini untuk mengasah implementasi setiap konsep secara mandiri. Setiap latihan memiliki proyek Vitest dan TypeScript terpisah di subfolder `solusi/` sehingga Anda dapat memverifikasi jawaban langsung dengan `pnpm test`.

1. **[Dasar] Rollout Bertahap Deterministik (Percentage Rollout)** — Implementasikan fungsi `computeTenantBucket(tenantSlug, flagKey)` berbasis hash FNV-1a 32-bit yang memetakan kombinasi tenant dan flag ke rentang bucket integer `0..99`, serta fungsi `isRolloutEnabled(tenantSlug, flagKey, percentage)` yang menangani batas ekstrem `percentage <= 0` dan `percentage >= 100`. Rujukan implementasi dan alasan desain: [solusi/latihan-1/](solusi/latihan-1/README.md).
   - *Kriteria selesai:* `computeTenantBucket` selalu mengembalikan nilai identik `0..99` untuk pasangan `tenantSlug` dan `flagKey` yang sama, `isRolloutEnabled` selalu `false` pada `0%` dan `true` pada `100%`, serta `pnpm run typecheck` dan `pnpm test` lulus di `solusi/latihan-1/`.
2. **[Menengah] Kill Switch & Safe Default Fallback** — Buat evaluator asinkron `evaluateWithKillSwitch` yang menerima `provider` (`FlagProvider`), `killSwitchKey`, `featureKey`, dan `safeDefault`. Evaluator wajib memeriksa kill switch terlebih dahulu, mengembalikan `{ enabled: false, reason: 'KILL_SWITCH' }` bila aktif, dan menangkap error atau timeout dari provider dengan mengembalikan `{ enabled: safeDefault, reason: 'FALLBACK_ERROR' }`. Rujukan implementasi: [solusi/latihan-2/](solusi/latihan-2/README.md).
   - *Kriteria selesai:* Unit test memverifikasi tiga jalur keluaran (`KILL_SWITCH`, `PROVIDER`, dan `FALLBACK_ERROR` saat provider melempar error), dan semua pengujian di `solusi/latihan-2/` lulus.
3. **[Menengah] Supply Chain Policy Gate & Audit Lisensi SBOM** — Implementasikan fungsi `auditSupplyChainPolicy` yang memeriksa tiga syarat rilis sekaligus: pemakaian `--frozen-lockfile`, jumlah CVE tingkat `high`/`critical` harus nol, dan daftar paket SBOM tidak boleh memuat lisensi copyleft ketat (`GPL-3.0`, `AGPL-3.0`). Kembalikan objek `{ ok, reasons }` berisi seluruh alasan penolakan yang ditemukan. Rujukan implementasi: [solusi/latihan-3/](solusi/latihan-3/README.md).
   - *Kriteria selesai:* Fungsi mengembalikan `ok: true` ketika seluruh syarat terpenuhi, mengembalikan `ok: false` dengan daftar lengkap tiga alasan ketika ketiga pelanggaran terjadi bersamaan, serta lulus `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3/`.
4. **[Tantangan] Migrasi Toggle Hardcoded ke OpenFeature** — Rancang fungsi adapter transisi `resolveLegacyToggle` yang memungkinkan tim memigrasikan kondisi `appEnv !== 'production'` dari codebase legacy secara bertahap. Bila `openFeatureOverrides` memiliki entri eksplisit untuk `flagKey` (baik `true` maupun `false`), nilai override tersebut wajib menang; jika tidak ada override, barulah fungsi mengembalikan perilaku legacy `context.appEnv !== 'production'`. Rujukan implementasi: [solusi/latihan-4/](solusi/latihan-4/README.md).
   - *Kriteria selesai:* Lingkungan `production` dapat menyalakan atau mematikan fitur lewat `openFeatureOverrides` tanpa mengubah kode atau deploy ulang, lingkungan `staging` tetap mempertahankan perilaku legacy saat override belum diset, serta `pnpm run typecheck` dan `pnpm test` lulus di `solusi/latihan-4/`.

## Ringkasan

- Pipeline CI/CD frontend produksi bukan sekadar `vite build`, melainkan rantai gerbang deterministik berurutan (`--frozen-lockfile`, `tsc --noEmit`, Vitest coverage, `pnpm audit`, build, dan ekspor SBOM) dengan token berizin minimal `permissions: contents: read` serta `concurrency.cancel-in-progress: true`.
- Pengamanan rantai pasok (supply chain security) melindungi aplikasi dari dependency transitif berisiko melalui checksum integritas `pnpm-lock.yaml`, pemindaian advisory `high`/`critical`, kebijakan lisensi, serta arsip [SBOM](../../../05-lampiran/glosarium.md#sbom) (format JSON lisensi atau CycloneDX lengkap dengan `purl`).
- Standar [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) memisahkan API evaluasi flag dari provider vendor tertentu, membawa `EvaluationContext` (`targetingKey`, `tenantPlan`, `appEnv`), dan mengembalikan `reason` evaluasi (`TARGETING_MATCH`, `SPLIT`, `KILL_SWITCH`, `DEFAULT`) yang krusial untuk debugging dan telemetry.
- Rollout persentase di sisi client wajib memakai fungsi hash deterministik (seperti FNV-1a 32-bit pada `targetingKey:flagKey` dengan `Math.imul` dan `>>> 0`) agar pengalaman setiap tenant stabil di seluruh refresh halaman dan bersifat monotonik saat persentase dinaikkan.
- Kill switch selalu berada di prioritas tertinggi untuk menghentikan jalur fitur bermasalah dalam hitungan detik tanpa rollback image Docker, sementara `try/catch` ke `safeDefault` menjaga antarmuka tetap berjalan saat provider flag gangguan.
- Migrasi dari aplikasi legacy berbasis FTP manual, `REACT_APP_*` build-time baking, atau `NODE_ENV` hardcoded paling aman dilakukan bertahap lewat pipeline CI reproduksibel dan adapter transisi seperti `resolveLegacyToggle`.
- Kendalikan utang teknis (*flag debt*) dengan menguji kedua jalur flag di CI dan menetapkan tanggal kedaluwarsa penghapusan kode cabang lama bagi setiap *release flag* yang sudah mencapai 100%.

## Referensi resmi

- [OpenFeature Specification & SDK Documentation](https://openfeature.dev/)
- [GitHub Actions · Security Hardening for GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions)
- [GitHub Actions · Using Concurrency](https://docs.github.com/en/actions/using-jobs/using-concurrency)
- [pnpm CLI · Install `--frozen-lockfile`](https://pnpm.io/cli/install#--frozen-lockfile)
- [pnpm CLI · Audit & Licenses](https://pnpm.io/cli/audit)
- [CycloneDX Software Bill of Materials (SBOM) Specification](https://cyclonedx.org/specification/overview/)
- [SLSA · Supply-chain Levels for Software Artifacts](https://slsa.dev/)

## Checkpoint capstone

Terapkan konsep modul ini ke [Capstone AntreRapi](../../capstone-saas-booking-console/README.md):

- [x] Pipeline CI/CD GitHub Actions menjalankan `lint:boundaries`, `typecheck`, `build`, bundle budget gate, dan unit/integrasi test pada [Capstone AntreRapi](../../capstone-saas-booking-console/README.md).
- [ ] Pastikan workflow CI capstone menggunakan `permissions: contents: read`, `concurrency.cancel-in-progress: true`, `pnpm install --frozen-lockfile`, dan `pnpm audit --audit-level=high`.
- [ ] Ekspor snapshot SBOM (`sbom-licenses.json` atau CycloneDX JSON) dan unggah bersama artefak `dist/` pada setiap build rilis `main`.
- [ ] Bungkus minimal satu fitur operasional (misalnya papan antrean atau banner check-in) di balik evaluator OpenFeature dengan kill switch dan unit test untuk kedua jalur varian.

---

← [Modul 22 · Containerization, Multi-Stage Docker & Runtime Config](../22-containerization-multistage-docker-dan-runtime-config/README.md) · [Modul 24 · Hosting, CDN Caching & PWA Offline-First](../24-hosting-cdn-caching-dan-pwa-offline-first/README.md) →
