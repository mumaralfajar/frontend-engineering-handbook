# Modul 20 · Monorepo, shared design system & tooling

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md), [Monorepo](../../../05-lampiran/glosarium.md#monorepo), [Design tokens](../../../05-lampiran/glosarium.md#design-tokens), Node.js `>= 26`, dan pnpm `>= 10`

Saat **AntreRapi** (`PT Antre Rapi Nusantara`) berkembang dari satu aplikasi tunggal menjadi ekosistem multi-aplikasi—mencakup konsol admin outlet (`apps/console`), portal reservasi publik untuk pelanggan akhir, dan widget check-in kasir—menyalin komponen antarmuka maupun skema validasi antar-repository cepat memicu drift tampilan, duplikasi perbaikan bug, dan ketidakcocokan kontrak API di production.

Modul ini membedah arsitektur [monorepo](../../../05-lampiran/glosarium.md#monorepo) modern berbasis **pnpm workspaces** dan **Turborepo**, pemisahan paket bersama **`@antrerapi/contracts`** ([Zod](../../../05-lampiran/glosarium.md#zod) 4 + aturan Rupiah `BR-02`) dan **`@antrerapi/ui`** ([Tailwind CSS](../../../05-lampiran/glosarium.md#tailwind-css) + `cva` + `tailwind-merge` + [design tokens](../../../05-lampiran/glosarium.md#design-tokens)), dokumentasi hidup dengan **Storybook CSF 3** yang langsung diuji di [Vitest](../../../05-lampiran/glosarium.md#vitest) 5, tata kelola rilis **SemVer**, serta jalur migrasi terukur dari repository terpisah, folder `components/` datar raksasa, maupun Lerna klasik.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. **Merancang** struktur [monorepo](../../../05-lampiran/glosarium.md#monorepo) berbasis **pnpm workspaces** (`pnpm-workspace.yaml`) dan **Turborepo** (`turbo.json`) lengkap dengan urutan dependensi topologis `^build`, kontrak `outputs: ["dist/**"]`, serta pencegahan phantom dependency.
2. **Membangun** paket internal **`@antrerapi/contracts`** (skema Zod 4 murni dan utilitas `formatRupiah` untuk nominal integer IDR `BR-02`) yang terisolasi dari React sehingga aman dikonsumsi aplikasi web, worker, maupun service Node.js.
3. **Mengembangkan** paket shared design system **`@antrerapi/ui`** menggunakan [CSS Custom Properties](../../../05-lampiran/glosarium.md#css-custom-properties), `class-variance-authority` (`cva`), `clsx`, dan `tailwind-merge` yang diekspos rapi melalui field `"exports"` di `package.json` dan dikonsumsi via protokol `workspace:*`.
4. **Mengonfigurasi** dokumentasi komponen berformat **Storybook CSF 3** dan **menguji** argumen story secara langsung di Vitest 5 agar katalog desain tidak pernah usang terhadap implementasi komponen.
5. **Mengevaluasi** strategi kenaikan versi **SemVer** (`major`, `minor`, `patch`) dengan pola Changesets serta trade-off monorepo dibandingkan polyrepo pada organisasi multi-squad.
6. **Menyusun** rencana migrasi bertahap dari arsitektur legacy (Lerna v3/v4, `npm link` manual, folder `components/` datar raksasa, atau multi-app berbasis Webpack 4/iframe) menuju toolchain pnpm + Turborepo + [Vite](../../../05-lampiran/glosarium.md#vite) 8.

---

## Konsep

### Masalah yang diselesaikan

Pada fase awal sebuah produk SaaS seperti AntreRapi, memelihara satu repository aplikasi tunggal terasa cepat dan sederhana. Semua kode—komponen tombol, badge status antrean, formatter Rupiah, skema validasi jadwal staf—hidup berdampingan dan di-build dalam satu perintah. Masalah baru muncul begitu organisasi menumbuhkan produk kedua dan ketiga. Misalkan tim mulai memisahkan konsol admin outlet (`apps/console` untuk staf di domain `salon-melati.antrerapi.test` dan `klinik-sehat.antrerapi.test`), portal reservasi publik untuk pelanggan, dan widget check-in kasir di meja resepsionis.

Tanpa arsitektur monorepo yang disiplin, tim biasanya jatuh ke salah satu dari dua ekstrem yang sama-sama mahal. Ekstrem pertama adalah **copy-paste lintas repository**: tim menyalin `StatusBadge.tsx`, fungsi `formatRupiah`, dan skema Zod booking ke setiap repository baru. Dalam beberapa bulan, perubahan aturan bisnis—misalnya penambahan status antrean baru, penyesuaian kontras warna untuk aksesibilitas, atau pengetatan validasi nominal integer Rupiah—harus diaplikasikan manual di tiga tempat. Hampir pasti satu aplikasi tertinggal, menciptakan bug produksi yang hanya muncul di salah satu kanal operasional.

Ekstrem kedua adalah **polyrepo paket bersama yang prematur**: tim mengekstrak `antrerapi-ui` dan `antrerapi-contracts` ke repository Git terpisah lalu menerbitkannya ke registry npm privat. Alur kerjanya tiba-tiba menjadi sangat lambat untuk perubahan kecil. Sekadar menambahkan satu varian status pada `StatusBadge` dan langsung memakainya di `apps/console` menuntut lima langkah terkoordinasi: membuka pull request di repo UI, menunggu CI dan review, menerbitkan versi baru ke registry, menaikkan nomor versi di repo console, lalu menjalankan install ulang. Untuk fitur yang masih berkembang cepat, overhead koordinasi tersebut mendorong developer menggunakan jalur pintas seperti `npm link` manual atau menulis ulang komponen di repo aplikasi sendiri—kembali lagi ke masalah awal.

Monorepo modern dengan pnpm workspaces dan Turborepo memotong dilema itu. Semua paket dan aplikasi tinggal dalam satu repository Git sehingga perubahan lintas kontrak, UI, dan aplikasi konsumen dapat dikirim dalam satu atomic commit dan satu pull request. Perbedaannya dari monorepo lama yang lambat terletak pada dua pilar teknis: **resolusi dependensi ketat berbasis symlink** milik pnpm, serta **graf task topologis dan caching artefak** milik Turborepo.

```mermaid
flowchart BT
    CONTRACTS["@antrerapi/contracts (Zod 4 & Rupiah BR-02)"] --> UI["@antrerapi/ui (StatusBadge, cva & CSF 3)"]
    CONTRACTS --> CONSOLE["@antrerapi/console (Vite 8 + React 19.3)"]
    UI --> CONSOLE
    CONTRACTS --> PORTAL["apps/portal (Reservasi Publik)"]
    UI --> PORTAL
    CONTRACTS --> KIOSK["apps/kasir (Widget Check-in)"]
    UI --> KIOSK
```

Diagram di atas menunjukkan arah ketergantungan yang sehat: panah mengalir dari lapisan paling dasar (`@antrerapi/contracts`) ke lapisan presentasi bersama (`@antrerapi/ui`), lalu bermuara di aplikasi-aplikasi konsumen. Tidak ada panah balik dari `ui` ke `console`, dan tidak ada ketergantungan horizontal antar aplikasi. Selama graf ini tetap berbentuk Directed Acyclic Graph (DAG), setiap paket dapat di-build, di-typecheck, dan diuji secara terprediksi.

### 1. Anatomi monorepo modern: pnpm workspaces, symlink ketat, dan lockfile tunggal

Mengapa pnpm menjadi standar de facto untuk monorepo TypeScript modern dibandingkan npm workspaces atau Yarn klasik? Jawabannya berakar pada struktur `node_modules` yang dibangun pnpm.

Package manager dengan strategi **hoisting datar** (seperti npm klasik dan Yarn v1) menaikkan hampir seluruh dependensi transitif ke `node_modules/` paling atas di root. Akibatnya muncul penyakit **phantom dependency**: sebuah file di `apps/console` dapat mengimpor `lodash` atau `clsx` secara tidak sengaja hanya karena `clsx` kebetulan dipakai oleh `@antrerapi/ui`, padahal `apps/console/package.json` tidak pernah mendeklarasikannya. Di mesin lokal semua berjalan normal, tetapi begitu `@antrerapi/ui` mengganti atau menghapus dependensi internalnya, `apps/console` langsung pecah di CI.

Sebaliknya, pnpm menyimpan setiap versi paket persis satu kali di **content-addressable store** global pada disk, melakukan hard-link ke `node_modules/.pnpm/` di root monorepo, lalu membuat symlink di dalam `node_modules/` masing-masing paket **hanya untuk dependensi yang benar-benar tertulis di `package.json` paket tersebut**. Pendekatan ini memberi tiga manfaat langsung bagi tim skala besar:

1. **Isolasi dependensi ketat:** Jika `apps/console` lupa mendaftarkan `zod` di `package.json`, resolusi modul langsung gagal saat pengembangan—bukan menunggu kerusakan mendadak berbulan-bulan kemudian.
2. **Hemat ruang disk dan waktu instalasi:** Tiga aplikasi yang sama-sama memakai React 19.3 dan TypeScript 7.0 tidak menggandakan ratusan megabyte file di disk.
3. **Satu `pnpm-lock.yaml` sebagai sumber kebenaran:** Seluruh anggota tim dan runner CI menginstal pohon dependensi yang identik lewat `pnpm install --frozen-lockfile`.

Hubungan antar-paket lokal dideklarasikan menggunakan protokol `workspace:*`. Ketika pnpm melihat `"@antrerapi/ui": "workspace:*"` di `apps/console/package.json`, ia menautkan paket itu langsung ke folder lokal `packages/ui` tanpa menyentuh registry internet. Saat kelak sebuah paket benar-benar perlu di-publish ke registry eksternal, pnpm secara otomatis menerjemahkan `workspace:*` menjadi nomor SemVer aktual yang tertulis di `packages/ui/package.json`.

### 2. Orkestrasi task dengan Turborepo: graf dependensi topologis (`^build`), input/output, dan build cache

Memiliki banyak paket dalam satu repository bukan berarti setiap perubahan harus membangun ulang seluruh dunia. Tanpa orkestrator task, waktu CI akan membengkak secara linear seiring bertambahnya paket. Menambah satu kalimat dokumentasi atau memperbaiki typo di `apps/kasir` seharusnya tidak memaksa CI membangun ulang `@antrerapi/contracts`, `@antrerapi/ui`, dan `apps/console`.

**Turborepo** membaca graf dependensi dari `package.json` seluruh workspace serta aturan pipeline di `turbo.json`. Konsep terpenting di dalam `turbo.json` adalah tanda topi (`^`) pada `dependsOn: ["^build"]`. Perbedaan antara `"build"` dan `"^build"` sering membingungkan pemula:

- `"dependsOn": ["build"]` (tanpa topi) berarti: sebelum task ini berjalan, jalankan task `build` di **paket yang sama**.
- `"dependsOn": ["^build"]` (dengan topi) berarti: sebelum task ini berjalan, jalankan task `build` di **seluruh paket hulu yang menjadi dependensi paket ini**.

Pada monorepo AntreRapi, `apps/console` bergantung pada `@antrerapi/ui` dan `@antrerapi/contracts`, sementara `@antrerapi/ui` bergantung pada `@antrerapi/contracts`. Saat perintah `build` dijalankan, Turborepo menyusun urutan eksekusi topologis secara otomatis: `@antrerapi/contracts:build` berjalan pertama karena tidak memiliki dependensi workspace. Begitu selesai dan menghasilkan `packages/contracts/dist/`, `@antrerapi/ui:build` baru dimulai. Terakhir, `apps/console:build` berjalan setelah kedua paket hulunya siap. Sementara itu, bila suatu saat terdapat `apps/portal` dan `apps/kasir`, ketiganya dapat di-build secara paralel karena tidak saling bergantung.

```mermaid
flowchart LR
    C_BUILD["contracts:build (outputs: dist/**)"] --> U_BUILD["ui:build (outputs: dist/**)"]
    C_BUILD --> C_TEST["contracts:test & typecheck"]
    U_BUILD --> U_TEST["ui:test & typecheck"]
    U_BUILD --> A_BUILD["console:build (vite build)"]
    C_BUILD --> A_BUILD
    A_BUILD --> CACHE["Cache Lokal / Remote (.turbo)"]
```

Kecepatan Turborepo yang sesungguhnya muncul dari **content-based hashing dan caching artefak**. Untuk setiap kombinasi `(paket, task)`, Turborepo menghitung hash dari semua file sumber input, nilai `package.json`, versi lockfile, konfigurasi `turbo.json`, dan variabel environment relevan. Bila hash tersebut sudah pernah dihitung sebelumnya—entah di cache lokal `.turbo/` maupun di **Remote Cache** milik tim di CI—Turborepo melewati eksekusi compiler, memulihkan seluruh file yang terdaftar pada `"outputs": ["dist/**"]` dalam hitungan milidetik, dan langsung memutar ulang log stdout/stderr-nya.

Perhatikan juga mengapa pada `turbo.json` tugas `typecheck` dan `test` ikut memasang `"dependsOn": ["^build"]`. Di paket konsumen seperti `@antrerapi/console`, `import { StatusBadge } from '@antrerapi/ui'` mengarah ke `./dist/index.d.ts` dan `./dist/index.js` sesuai field `"exports"` di `@antrerapi/ui/package.json`. Jika `typecheck` atau `test` dijalankan tanpa terlebih dahulu memastikan paket hulu selesai di-build, TypeScript dan Vitest akan membaca file deklarasi tipe yang basi atau bahkan tidak menemukan `dist/index.d.ts` sama sekali pada checkout CI yang bersih.

### 3. Strategi paket internal: memisahkan `@antrerapi/contracts` dari `@antrerapi/ui` serta field `"exports"`

Kesalahan desain paling sering di monorepo adalah membuat satu paket raksasa bernama `@antrerapi/shared` yang berisi segalanya: skema Zod, komponen tombol React, formatter tanggal, helper HTTP, hingga konstanta CSS. Pendekatan "kantong sampah bersama" itu merusak isolasi teknis. Begitu sebuah service backend Node.js, worker antrean, atau script migrasi hanya ingin mengimpor `BookingContractSchema` dan `formatRupiah`, ia ikut terbebani dependensi `react`, `react-dom`, `clsx`, dan `tailwind-merge`. Ukuran install membengkak dan perubahan warna tombol pun memicu invalidasi cache di service backend yang bahkan tidak punya antarmuka grafis.

Memisahkan **`@antrerapi/contracts`** dari **`@antrerapi/ui`** memberi batas arsitektur yang jernih:

| Aspek | `@antrerapi/contracts` | `@antrerapi/ui` | `@antrerapi/console` |
|---|---|---|---|
| Tanggung jawab | Skema Zod 4, tipe domain, `formatRupiah` (`BR-02`) | Komponen UI reusable, `cva` variants, design tokens, story CSF 3 | Orkestrasi halaman, routing, state aplikasi, integrasi API |
| Dependensi React | **Tidak ada** (murni TypeScript + Zod) | `react` (dan `react-dom` di dev/peer) | `react` + `react-dom` |
| Konsumen potensial | Console, portal, widget kasir, worker, backend Node.js | Console, portal, widget kasir, Storybook | Pengguna akhir (browser) |
| Strategi build | `tsc` dengan `declaration: true` | `tsc` dengan `declaration: true` | `vite build` (bundle SPA) |

Selain pemisahan paket, disiplin batas antar-paket ditegakkan oleh field `"exports"` pada `package.json` serta compiler flags TypeScript 7 yang ketat. Di `packages/contracts/package.json` dan `packages/ui/package.json`, kita mendefinisikan:

```json
{
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    }
  }
}
```

Field `"exports"` berfungsi sebagai gerbang kontrak publik yang ditegakkan secara native oleh Node.js, Vite, Vitest, dan TypeScript (`moduleResolution: "bundler"`). Apa pun yang tidak terdaftar di `"exports"` otomatis berstatus privat. Aplikasi konsumen tidak bisa menyelundup masuk ke file internal paket seperti `@antrerapi/ui/src/internal/helper` hanya karena kebetulan file tersebut ada di disk. Dengan cara ini, maintainer design system bebas merefaktor struktur file internal di dalam `packages/ui/src/` kapan saja tanpa takut mematahkan aplikasi konsumen, selama tanda tangan simbol yang diekspor dari `src/index.ts` tetap kompatibel.

Di sisi TypeScript, seluruh paket mengaktifkan `strict: true`, `noUncheckedIndexedAccess: true`, dan `exactOptionalPropertyTypes: true`. Kombinasi ini amat bernilai di batas paket bersama: properti opsional seperti `className?: string` tidak boleh disamakan secara ceroboh dengan `className: string | undefined` ketika diaktifkan `exactOptionalPropertyTypes`, dan akses indeks array atau record selalu memaksa pengecekan `undefined`. Semakin ketat tipe yang dikeluarkan `declaration: true` dari paket hulu, semakin sedikit kelas bug yang bisa lolos ke aplikasi konsumen.

### 4. Arsitektur shared design system: design tokens, `cva`, `clsx`, dan `tailwind-merge`

Sebuah shared design system bukan sekadar kumpulan komponen React. Fondasi yang membuatnya tahan perubahan lintas tema, lintas ukuran layar, dan lintas produk adalah **arsitektur [design tokens](../../../05-lampiran/glosarium.md#design-tokens)** tiga tingkat yang terwujud sebagai [CSS Custom Properties](../../../05-lampiran/glosarium.md#css-custom-properties).

```mermaid
flowchart LR
    PRIM["Token Primitif (Nilai Warna & Skala)"] --> SEM["Token Semantik (--surface-bg, --accent-fg)"]
    SEM --> COMP["Varian Komponen (cva + tailwind-merge)"]
    COMP --> APP["Aplikasi AntreRapi (Console, Portal, Kasir)"]
```

- **Token primitif** menamai nilai mentah tanpa konteks bisnis, misalnya skala warna slate, amber, emerald, serta ukuran radius dan spasi.
- **Token semantik** memetakan tujuan UI ke token primitif, seperti `--surface-bg: #ffffff` atau `--accent-fg: #0f172a`. Saat tenant tertentu di AntreRapi membutuhkan tema kontras tinggi atau mode gelap, kita hanya mengganti nilai token semantik di `:root` atau atribut `[data-theme="dark"]` tanpa menyentuh satu baris pun kode JSX.
- **Varian komponen** menggabungkan kelas utilitas Tailwind secara deklaratif dan aman terhadap tipe menggunakan `class-variance-authority` (`cva`).

Mengapa kita membutuhkan tiga paket kecil sekaligus—`cva`, `clsx`, dan `tailwind-merge`—di dalam `@antrerapi/ui`? Masing-masing memecahkan satu masalah spesifik yang tidak saling tumpang tindih:

1. **`cva`** memetakan prop varian domain (misalnya `status: 'MENUNGGU' | 'CHECKIN'` atau `intent: 'primary' | 'secondary'`) menjadi string kelas Tailwind yang konsisten sekaligus menyediakan `defaultVariants` dan inferensi tipe otomatis.
2. **`clsx`** menggabungkan string kelas bersyarat secara rapi dan membuang nilai falsy seperti `undefined`, `false`, atau string kosong.
3. **`tailwind-merge` (`twMerge`)** menyelesaikan konflik utilitas Tailwind berdasarkan urutan spesifisitas CSS yang sebenarnya, bukan urutan penulisan string di atribut `className`.

Contoh nyatanya sangat mudah dibayangkan. `badgeVariants({ status: 'MENUNGGU' })` menghasilkan `'inline-block rounded px-2 py-0.5 text-xs font-semibold bg-amber-100 text-amber-900'`. Jika suatu halaman di konsol ingin menimpa padding horizontal menjadi lebih lebar lewat `<StatusBadge status="MENUNGGU" className="px-4" />`, penggabungan string biasa menghasilkan `'... px-2 ... px-4'`. Siapa yang menang? Bukan yang terakhir ditulis di atribut HTML, melainkan kelas mana yang kebetulan muncul paling bawah di file CSS hasil kompilasi Tailwind! `twMerge` memahami hierarki utilitas Tailwind, menghapus `px-2`, dan menyisakan `px-4` sehingga perilaku override konsumen selalu deterministik.

### 5. Dokumentasi hidup & pengujian komponen dengan Storybook CSF 3

Dokumentasi komponen yang ditulis di halaman wiki terpisah hampir selalu mengalami pembusukan: tiga sprint setelah dirilis, nama prop berubah, varian baru ditambahkan, tetapi halaman dokumentasi tetap menampilkan screenshot lama. **Component Story Format (CSF 3)** di Storybook memecahkan masalah ini dengan menempatkan katalog komponen di samping kode komponennya sebagai modul TypeScript standar.

Pada CSF 3, setiap komponen memiliki objek metadata (`title`, `component`) dan sekumpulan objek story deklaratif yang membawa properti `args`. Keuntungan terbesar dari objek deklaratif CSF 3 adalah **portabilitas penuh**: file `status-badge.stories.ts` bukan format proprietary yang hanya bisa dibaca server Storybook. Ia adalah modul JavaScript/TypeScript biasa sehingga dapat di-import langsung ke file pengujian Vitest (`status-badge.test.tsx`).

Saat pengujian unit me-render `<StatusBadge status={WaitingStory.args.status} />`, kita memperoleh jaminan ganda dalam satu kali jalan test runner:

- Komponen `StatusBadge` benar-benar berhasil di-render dan menampilkan teks yang tepat untuk varian tersebut.
- Kontrak `WaitingStory.args` di katalog Storybook selalu valid dan sinkron dengan tipe `StatusBadgeProps` yang aktif. Begitu developer mengubah tipe `status` atau mengganti nilai enum di `@antrerapi/contracts`, bukan hanya aplikasi konsumen yang diperingatkan compiler, tetapi story CSF 3 dan test-nya langsung ikut gagal sebelum kode di-merge.

### 6. Tata kelola rilis paket: SemVer, Changesets, dan versi internal `workspace:*` vs publikasi registry

Selama seluruh aplikasi hidup di dalam satu monorepo, konsumsi via `workspace:*` membuat tim tidak perlu sibuk menerbitkan paket ke npm hanya untuk menyelesaikan satu fitur harian. Namun, begitu sebuah tim mulai mengelola banyak konsumen—terutama jika `@antrerapi/ui` atau `@antrerapi/contracts` juga dipublikasikan ke registry privat untuk dipakai aplikasi luar monorepo—disiplin **Semantic Versioning (SemVer)** dan pencatatan perubahan otomatis menjadi sangat vital.

Aturan SemVer mengatur makna tiga digit `MAJOR.MINOR.PATCH`:

- **`patch` (mis. `1.0.0` → `1.0.1`):** Perbaikan bug atau penyesuaian internal yang kompatibel penuh dengan seluruh konsumen lama. Tidak ada perubahan API publik.
- **`minor` (mis. `1.0.1` → `1.1.0`):** Penambahan kemampuan baru yang tetap backward-compatible, misalnya menambah varian opsional `size` pada `StatusBadge` dengan nilai default yang mempertahankan tampilan lama, atau menambah fungsi helper baru di `@antrerapi/contracts`.
- **`major` (mis. `1.1.0` → `2.0.0`):** Perubahan yang mematahkan kompatibilitas (breaking change), misalnya menghapus atau mengganti nama prop wajib, mempersempit nilai enum `TenantSlugSchema`, atau mengubah bentuk output `formatRupiah`.

Di dalam sebuah siklus rilis, satu pull request atau satu rilis sering merangkum banyak perubahan sekaligus: lima perbaikan `patch`, dua penambahan `minor`, dan satu perubahan `major`. Prinsip emas kalkulator bump seperti **Changesets** (dan latihan 4 pada modul ini) adalah **prioritas tertinggi selalu menang (`major > minor > patch`)**. Bila terdapat satu saja perubahan `major` di antara sepuluh perbaikan kecil, rilis berikutnya wajib naik ke `major` agar tidak menipu aplikasi konsumen yang memakai rentang versi seperti `^1.0.0`. Pendekatan ini selaras dengan praktik [Conventional Commits](../../../05-lampiran/glosarium.md#conventional-commits) yang mempermudah otomatisasi `CHANGELOG.md` di pipeline CI.

### 7. Trade-off arsitektur: monorepo vs polyrepo dan kapan tidak perlu Turborepo

Engineering yang matang selalu menimbang biaya di samping manfaat. Monorepo pnpm + Turborepo bukan obat mujarab untuk semua ukuran tim atau semua jenis organisasi.

| Dimensi | Monorepo (`pnpm` + Turborepo) | Polyrepo (banyak repo + registry) |
|---|---|---|
| Perubahan lintas paket (`contracts` + `ui` + `app`) | Satu PR atomik, langsung terverifikasi bersama | Multi-PR terkoordinasi, berisiko version drift |
| Konsistensi versi toolchain (React, TS, Vite) | Sangat mudah diseragamkan | Rentan pecah (satu repo React 18, satu React 19) |
| Batas akses keamanan per tim | Perlu aturan `CODEOWNERS` dan branch protection ketat | Terisolasi secara native di level akses Git |
| Kompleksitas CI & caching | Perlu konfigurasi remote cache dan pipeline affected | Pipeline per repo sederhana, tetapi orkestrasi rilis rumit |

Bila tim Anda hanya berisi dua orang yang membangun satu aplikasi tunggal dan tidak ada rencana memiliki aplikasi kedua dalam 12 bulan ke depan, **jangan buru-buru membuat monorepo dengan Turborepo**. Cukup pakai satu proyek Vite 8 rapi dengan pembagian folder terstruktur (misalnya pendekatan [FSD](../../../05-lampiran/glosarium.md#fsd) dari Modul 19). Biaya tambahan mengelola `turbo.json`, build deklarasi `.d.ts` per paket, dan `exports` map baru terbayar lunas begitu ada minimal dua aplikasi yang berbagi kontrak atau design system, atau ketika tim ingin memisahkan domain murni tanpa React (`@antrerapi/contracts`) dari UI (`@antrerapi/ui`) secara tegas.

### Legacy Bridge Note

Banyak tim di Indonesia tidak memulai dari kanvas kosong. Sebelum pindah ke monorepo pnpm + Turborepo + Vite 8, proyek lama umumnya membawa salah satu (atau gabungan) beban warisan berikut:

- **Folder `components/` datar raksasa** yang menampung ratusan komponen campuran (tombol generik, form khusus domain, wrapper modal) di dalam satu aplikasi.
- **Higher-Order Component (HOC) berlapis** untuk menyuntikkan tema, izin tenant, dan formatter mata uang ke komponen UI, sehingga sulit menelusuri asal prop dan sangat mahal ketika dimigrasikan ke React 19.
- **Yarn/Lerna klasik (v3/v4)** dengan perintah `lerna bootstrap` yang lambat, hoisting liar, dan ketergantungan pada symlink manual (`npm link` / `yarn link`) yang kerap memicu dua salinan React di bundle akhir.
- **Multi-app berbasis iframe atau Webpack 4** dengan konfigurasi terpisah di masing-masing repo dan environment variable `REACT_APP_*` yang di-bake permanen saat build time.

Strategi migrasi yang aman bukanlah "stop pengembangan fitur selama sebulan lalu tulis ulang semua". Terapkan migrasi bertahap berbasis batas paket:

1. **Satukan toolchain terlebih dahulu tanpa mengubah fitur bisnis.** Tambahkan `pnpm-workspace.yaml` dan `pnpm-lock.yaml` di root, hapus ketergantungan pada `lerna bootstrap`, dan pindahkan aplikasi utama ke `apps/console` sementara aplikasi pendukung atau modul lama masih hidup berdampingan.
2. **Ekstrak `@antrerapi/contracts` paling awal.** Ini paket termurah dan paling berdampak karena bebas React. Pindahkan skema validasi payload dan formatter integer Rupiah `BR-02` ke satu paket murni, lalu arahkan kode lama untuk mengimpornya lewat `@antrerapi/contracts` (bukan path relatif).
3. **Ekstrak primitif visual ke `@antrerapi/ui` seiring tiket harian.** Jangan memindahkan 80 komponen sekaligus. Mulailah dari primitif yang paling sering dipakai lintas aplikasi—seperti `StatusBadge` dan tombol aksi—ganti HOC tema berlapis dengan token `:root` CSS Custom Properties dan `cva`, lalu sertakan story CSF 3 agar dapat diverifikasi berdampingan dengan UI lama.
4. **Aktifkan `turbo.json` dan CI cache begitu minimal dua paket memiliki skrip `build`, `typecheck`, dan `test` yang seragam.** Ganti `REACT_APP_*` build-time baking secara bertahap dengan runtime configuration atau `VITE_*` hanya untuk nilai publik yang memang aman di browser. Langkah ini menyiapkan fondasi yang mulus menuju arsitektur micro-frontends dan pola Strangler Fig pada Modul 21.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m20-monorepo`) merupakan monorepo fungsional penuh yang mempraktikkan seluruh konsep di atas. Strukturnya terdiri dari root workspace pnpm + Turborepo serta tiga paket: `@antrerapi/contracts`, `@antrerapi/ui`, dan `@antrerapi/console`.

### Langkah 1 · Konfigurasi root monorepo (`pnpm-workspace.yaml`, `package.json`, dan `turbo.json`)

Langkah pertama adalah mendeklarasikan folder mana saja yang menjadi anggota workspace melalui `pnpm-workspace.yaml`. Dengan pola glob `packages/*` dan `apps/*`, setiap subfolder yang memiliki `package.json` di dalamnya otomatis dikenali pnpm sebagai bagian dari monorepo.

```yaml
# File: pnpm-workspace.yaml
packages:
  - 'packages/*'
  - 'apps/*'
```

Selanjutnya, perhatikan `package.json` di root. Paket root selalu diberi `"private": true` agar tidak pernah ter-publish secara tidak sengaja ke registry. Paket `turbo` (`2.11.15`) terpasang sebagai `devDependency` root sehingga seluruh tugas orkestrasi tersedia konsisten di setiap mesin developer dan CI.

```jsonc
// File: package.json
{
  "name": "antrerapi-m20-monorepo",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "pnpm --filter @antrerapi/console dev",
    "typecheck": "pnpm --filter @antrerapi/contracts --filter @antrerapi/ui run build && pnpm -r run typecheck",
    "build": "pnpm -r run build",
    "test": "pnpm -r run test"
  },
  "devDependencies": {
    "turbo": "2.11.15"
  }
}
```

Perhatikan detail menarik pada skrip root di proyek pendamping ini: `build` dan `test` menggunakan `pnpm -r run ...` yang secara native sudah menjalankan paket secara topologis berdasarkan relasi `workspace:*`. Skrip `typecheck` secara eksplisit mem-build `@antrerapi/contracts` dan `@antrerapi/ui` lebih dulu agar file `.d.ts` di folder `dist/` tersedia sebelum `pnpm -r run typecheck` memeriksa `@antrerapi/console`. Di sisi lain, file `turbo.json` telah dikonfigurasi penuh sehingga kapan pun Anda ingin memanfaatkan task hashing dan cache Turborepo (termasuk Remote Cache di CI), Anda dapat menjalankan `pnpm exec turbo run build typecheck test`.

```jsonc
// File: turbo.json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "typecheck": {
      "dependsOn": ["^build"]
    },
    "test": {
      "dependsOn": ["^build"]
    }
  }
}
```

Ketiga task tersebut menuntut `^build` sebagai prasyarat agar paket hulu selalu selesai dikompilasi ke `dist/**` sebelum paket hilir memprosesnya. Hanya `build` yang mencantumkan `"outputs": ["dist/**"]` karena `typecheck` (`tsc --noEmit`) dan `test` (`vitest run`) tidak memproduksi artefak build di disk—cache keduanya cukup memulihkan status lulus dan log outputnya.

### Langkah 2 · Paket kontrak murni (`@antrerapi/contracts`)

Kita mulai membangun graf dari simpul paling dasar. Di `packages/contracts/package.json`, satu-satunya dependency runtime adalah `zod@4.6.7`. Tidak ada React, tidak ada CSS, tidak ada bundler browser. Field `"exports"` membuka titik masuk tunggal `.` yang mengarah ke `./dist/index.d.ts` (untuk tipe TypeScript) dan `./dist/index.js` (untuk ESM runtime).

```jsonc
// File: packages/contracts/package.json
{
  "name": "@antrerapi/contracts",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    }
  },
  "scripts": {
    "build": "tsc",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "zod": "4.6.7"
  },
  "devDependencies": {
    "typescript": "7.0.2",
    "vite": "8.4.2",
    "vitest": "5.1.2"
  }
}
```

Konfigurasi TypeScript 7 pada paket ini mengaktifkan mode ketat penuh dan `"declaration": true` agar file `.d.ts` terbit ke `dist/` setiap kali `pnpm run build` berjalan.

```jsonc
// File: packages/contracts/tsconfig.json
{
  "compilerOptions": {
    "target": "ES2024",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "declaration": true,
    "outDir": "dist",
    "rootDir": "src",
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

Isi `src/index.ts` mendefinisikan tiga blok utama yang digunakan bersama di seluruh ekosistem AntreRapi: daftar tenant valid (`TenantSlugSchema`), skema booking dengan validasi integer Rupiah non-negatif (`BR-02`), serta helper `formatRupiah` berbasis `Intl.NumberFormat('id-ID', ...)`.

```typescript
// File: packages/contracts/src/index.ts
import { z } from 'zod';

export const TenantSlugSchema = z.enum([
  'salon-melati.antrerapi.test',
  'klinik-sehat.antrerapi.test',
]);

export const BookingContractSchema = z.object({
  id: z.string().min(3),
  tenantSlug: TenantSlugSchema,
  customerName: z.string().min(2),
  totalRupiah: z.number().int().nonnegative(),
  status: z.enum(['MENUNGGU', 'CHECKIN']),
});

export type BookingContract = z.infer<typeof BookingContractSchema>;

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}
```

Pengujian unit memastikan skema menerima data valid untuk tenant fiktif `salon-melati.antrerapi.test` sekaligus memformat `155000` dengan pemisah ribuan lokal (`155.000`).

```typescript
// File: packages/contracts/test/contracts.test.ts
import { describe, expect, it } from 'vitest';
import { BookingContractSchema, formatRupiah } from '../src/index.ts';

describe('@antrerapi/contracts', () => {
  it('memvalidasi kontrak booking dan memformat integer IDR', () => {
    const parsed = BookingContractSchema.parse({
      id: 'AR-101',
      tenantSlug: 'salon-melati.antrerapi.test',
      customerName: 'Ayu Lestari',
      totalRupiah: 155000,
      status: 'MENUNGGU',
    });
    expect(parsed.status).toBe('MENUNGGU');
    expect(formatRupiah(155000)).toContain('155.000');
  });
});
```

### Langkah 3 · Paket shared design system (`@antrerapi/ui`)

Paket kedua berada di atas `@antrerapi/contracts`. Perhatikan baris `"@antrerapi/contracts": "workspace:*"` di `packages/ui/package.json`. Tanda ini memberitahu pnpm dan Turborepo bahwa `@antrerapi/ui` bergantung secara topologis pada `@antrerapi/contracts`.

```jsonc
// File: packages/ui/package.json
{
  "name": "@antrerapi/ui",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    }
  },
  "scripts": {
    "build": "tsc",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "@antrerapi/contracts": "workspace:*",
    "class-variance-authority": "0.7.1",
    "clsx": "2.1.1",
    "react": "19.3.1",
    "tailwind-merge": "3.7.3"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
    "@types/react": "19.3.4",
    "@vitejs/plugin-react": "6.3.1",
    "jsdom": "31.3.0",
    "react-dom": "19.3.1",
    "typescript": "7.0.2",
    "vite": "8.4.2",
    "vitest": "5.1.2"
  }
}
```

Konfigurasi TypeScript dan Vite untuk pengujian komponen `jsdom` disiapkan ramping dan fokus:

```jsonc
// File: packages/ui/tsconfig.json
{
  "compilerOptions": {
    "target": "ES2024",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "declaration": true,
    "outDir": "dist",
    "rootDir": "src",
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

```typescript
// File: packages/ui/vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom' },
});
```

Komponen `StatusBadge` mengimpor **tipe** `BookingContract` secara type-only (`import type`) dari `@antrerapi/contracts` sehingga nilai status di UI tidak pernah lepas dari skema backend. Varian warna dikelola `cva`, digabung oleh `clsx`, dan konflik utilitas Tailwind dibereskan `twMerge`.

```tsx
// File: packages/ui/src/status-badge.tsx
import type { BookingContract } from '@antrerapi/contracts';
import { cva } from 'class-variance-authority';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

const badgeVariants = cva('inline-block rounded px-2 py-0.5 text-xs font-semibold', {
  variants: {
    status: {
      MENUNGGU: 'bg-amber-100 text-amber-900',
      CHECKIN: 'bg-emerald-100 text-emerald-900',
    },
  },
  defaultVariants: {
    status: 'MENUNGGU',
  },
});

export interface StatusBadgeProps {
  status: BookingContract['status'];
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return <span className={twMerge(clsx(badgeVariants({ status }), className))}>{status}</span>;
}
```

Di sebelah komponen, file `status-badge.stories.ts` menyimpan spesifikasi Storybook CSF 3, lalu `src/index.ts` memaparkan API publik paket secara eksplisit dan terkendali.

```typescript
// File: packages/ui/src/status-badge.stories.ts
import { StatusBadge } from './status-badge';

/**
 * Spesifikasi Storybook CSF 3 untuk katalog komponen @antrerapi/ui.
 */
export const StatusBadgeMeta = {
  title: 'AntreRapi UI/StatusBadge',
  component: StatusBadge,
};

export const WaitingStory = {
  args: {
    status: 'MENUNGGU' as const,
  },
};
```

```typescript
// File: packages/ui/src/index.ts
export { StatusBadge, type StatusBadgeProps } from './status-badge';
export { StatusBadgeMeta, WaitingStory } from './status-badge.stories';
```

Terakhir, test unit di `packages/ui/test/status-badge.test.tsx` mengonsumsi `WaitingStory.args.status` secara langsung. Bila kelak seseorang mengubah nilai status di `@antrerapi/contracts`, story maupun test ini langsung ikut menangkap ketidakcocokan tersebut.

```tsx
// File: packages/ui/test/status-badge.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StatusBadge } from '../src/status-badge.tsx';
import { WaitingStory } from '../src/status-badge.stories.ts';

afterEach(() => cleanup());

describe('@antrerapi/ui · StatusBadge', () => {
  it('me-render varian status dan argumen story CSF 3', () => {
    render(<StatusBadge status={WaitingStory.args.status} />);
    expect(screen.getByText('MENUNGGU')).toBeTruthy();
  });
});
```

### Langkah 4 · Aplikasi konsumen (`@antrerapi/console`)

Aplikasi `@antrerapi/console` menjadi puncak DAG. Perhatikan `apps/console/package.json`: kedua paket bersama dikonsumsi melalui nama paket workspace dan protokol `workspace:*`, sementara versi `react` (`19.3.1`) selaras persis dengan `@antrerapi/ui`.

```jsonc
// File: apps/console/package.json
{
  "name": "@antrerapi/console",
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
    "@antrerapi/contracts": "workspace:*",
    "@antrerapi/ui": "workspace:*",
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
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

Konfigurasi TypeScript dan Vite aplikasi memakai `noEmit: true` karena kompilasi bundle produksi ditangani oleh Vite 8, bukan `tsc`.

```jsonc
// File: apps/console/tsconfig.json
{
  "compilerOptions": {
    "target": "ES2024",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "types": ["vite/client"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "skipLibCheck": true
  },
  "include": ["src", "test", "vite.config.ts"]
}
```

```typescript
// File: apps/console/vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom' },
});
```

File HTML, entry point, dan komponen utama `App` menunjukkan betapa bersihnya kode aplikasi konsumen ketika validasi kontrak dan komponen presentasi sudah dikemas rapi sebagai paket internal:

```html
<!-- File: apps/console/index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AntreRapi Console · Modul 20 Monorepo</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

```tsx
// File: apps/console/src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Elemen #root tidak ditemukan.');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

```tsx
// File: apps/console/src/app.tsx
import { BookingContractSchema, formatRupiah } from '@antrerapi/contracts';
import { StatusBadge } from '@antrerapi/ui';

const SAMPLE = BookingContractSchema.parse({
  id: 'AR-101',
  tenantSlug: 'salon-melati.antrerapi.test',
  customerName: 'Ayu Lestari',
  totalRupiah: 155000,
  status: 'MENUNGGU',
});

export function App() {
  return (
    <main>
      <h1>AntreRapi Console · Modul 20 Monorepo</h1>
      <p>
        <strong>{SAMPLE.id}</strong> — {SAMPLE.customerName} · {formatRupiah(SAMPLE.totalRupiah)} ·{' '}
        <StatusBadge status={SAMPLE.status} />
      </p>
    </main>
  );
}
```

Pengujian integrasi aplikasi di `apps/console/test/console.test.tsx` memastikan seluruh rantai—`contracts` → `ui` → `console`—terakit tanpa kesalahan saat di-render di `jsdom`:

```tsx
// File: apps/console/test/console.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';

afterEach(() => cleanup());

describe('@antrerapi/console · Integrasi Workspace Monorepo', () => {
  it('merakit kontrak Zod @antrerapi/contracts dan komponen @antrerapi/ui', () => {
    render(<App />);
    expect(screen.getByText(/Ayu Lestari/)).toBeTruthy();
    expect(screen.getByText('MENUNGGU')).toBeTruthy();
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut di PowerShell dari direktori `kode/` untuk menginstal dependensi, membangun paket secara berurutan, menjalankan typecheck, serta memverifikasi seluruh test suite (termasuk skrip pemeriksaan menyeluruh `uji.ps1` yang juga mengecek `solusi/latihan-1..4`):

```powershell
cd 01-react/bagian-4-arsitektur-skala-besar/20-monorepo-shared-design-system-dan-tooling/kode
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Bila Anda ingin melihat perilaku cache Turborepo secara langsung, jalankan perintah ini dua kali berturut-turut dari folder `kode/`:

```powershell
pnpm exec turbo run build typecheck test
pnpm exec turbo run build typecheck test
```

Pada eksekusi kedua tanpa perubahan file, Turborepo akan menampilkan `FULL TURBO` dan memulihkan artefak `dist/**` langsung dari cache lokal `.turbo/`.

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 20 React · Monorepo, Shared Design System & Tooling ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ monorepo (pnpm -r build, typecheck & test)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur monorepo workspace, turbo.json, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build monorepo, @antrerapi/ui, @antrerapi/contracts & @antrerapi/console terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 20 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Gunakan protokol `workspace:*` untuk seluruh konsumsi internal di monorepo, kunci instalasi CI dengan `pnpm install --frozen-lockfile`, dan otomatiskan kenaikan versi **SemVer** memakai Changesets agar setiap perubahan breaking pada `@antrerapi/ui` maupun `@antrerapi/contracts` tercatat jelas di `CHANGELOG.md` dan ditinjau eksplisit oleh pemilik produk.

Selain aturan inti tersebut, praktik berikut membedakan monorepo yang sehat selama bertahun-tahun dari monorepo yang berubah menjadi kemacetan build:

- **Jaga `@antrerapi/contracts` murni tanpa React dan DOM:** Pastikan tidak ada impor `react`, `window`, atau `document` di dalam paket kontrak. Terapkan pengecekan di CI agar paket ini tetap aman di-import oleh worker Node.js, script seed, maupun aplikasi frontend.
- **Selalu deklarasikan `outputs` yang presisi di `turbo.json`:** Jika sebuah paket mengeluarkan hasil build ke `dist/**`, pastikan glob itu tertulis persis. Sebaliknya, jangan memasukkan folder sementara atau log yang berubah setiap saat ke `outputs` agar tidak meracuni cache.
- **Gunakan `peerDependencies` saat menerbitkan paket UI ke registry eksternal:** Untuk paket privat internal di satu lockfile, menjaga versi `react` seragam di seluruh `package.json` sudah memadai. Namun, begitu `@antrerapi/ui` di-publish untuk dikonsumsi repo lain, pindahkan `react` dan `react-dom` ke `peerDependencies` (dan tetap simpan di `devDependencies` untuk pengujian lokal) agar konsumen tidak pernah mem-bundle dua salinan React.
- **Batasi luas permukaan [barrel file](../../../05-lampiran/glosarium.md#barrel-file) dan perhatikan [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking):** Mengekspor komponen spesifik dari `src/index.ts` sangat rapi untuk paket kecil seperti `@antrerapi/ui`. Saat jumlah komponen menembus 40+, pertimbangkan sub-path exports (misalnya `@antrerapi/ui/status-badge` dan `@antrerapi/ui/button`) serta `"sideEffects": false` di `package.json` agar Vite dapat membuang komponen yang tidak terpakai oleh widget kasir ringan.
- **Pisahkan kepemilikan folder dengan `CODEOWNERS`:** Di organisasi multi-squad, satu file `CODEOWNERS` memetakan `/packages/ui/` ke Design System Guild, `/packages/contracts/` ke Core Platform & Backend, dan `/apps/console/` ke squad Operasional. Pull request yang menyentuh batas lintas tim otomatis meminta review dari pihak yang berwenang.
- **Amankan Remote Cache di CI:** Jangan mengaktifkan akses tulis remote cache untuk pull request dari fork publik yang tidak tepercaya. Hanya branch utama atau runner terautentikasi yang boleh mengisi cache bersama, sementara branch PR cukup membaca cache untuk mempercepat umpan balik.
- **Gunakan jendela depresiasi untuk design system:** Sebelum menghapus prop atau varian lama pada `@antrerapi/ui` (kenaikan `major`), tandai terlebih dahulu dengan JSDoc `@deprecated`, arahkan semua aplikasi internal ke API pengganti dalam satu atau dua sprint, baru hapus pada rilis `major` berikutnya.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengimpor file lintas paket menggunakan path relatif (`../../../packages/ui/src/status-badge`) melewati kontrak `"exports"` dan graf dependensi pnpm/Turborepo. Masalah ini sering tampak "bekerja di mesin lokal", tetapi langsung mematahkan cache Turborepo dan gagal saat paket di-build terpisah di CI.

### 1. Import lintas paket memakai path relatif

Kesalahan ini paling sering terjadi karena fitur auto-import editor yang memilih jalur terdekat di disk alih-alih nama paket workspace.

```typescript
// Kode salah: menembus batas paket workspace via path relatif
import { StatusBadge } from '../../../packages/ui/src/status-badge';
```

**Akibatnya:** Isolasi package boundary runtuh, Turborepo tidak dapat melacak bahwa `console` bergantung pada hasil build `ui`, dan perubahan file internal `packages/ui/src/` berpotensi mengacaukan kompilasi TypeScript lintas `rootDir`.

```typescript
// Kode benar: selalu impor melalui nama paket workspace dan field exports
import { StatusBadge } from '@antrerapi/ui';
```

### 2. Versi `react` tidak seragam atau terpasang ganda di workspace

Saat menambahkan paket UI baru atau mengadopsi template lama, developer sering lupa menyamakan versi React dengan aplikasi konsumen.

```json
{
  "name": "@antrerapi/ui",
  "dependencies": {
    "react": "^18.3.1"
  }
}
```

**Akibatnya:** Pada `apps/console` yang memakai `react@19.3.1`, bundle akhir dapat membawa dua instance React berbeda. Hook seperti `useState` atau `useContext` yang dieksekusi di dalam komponen `@antrerapi/ui` tidak melihat dispatcher milik `apps/console`, memicu crash runtime Invalid Hook Call.

```json
{
  "name": "@antrerapi/ui",
  "dependencies": {
    "react": "19.3.1"
  }
}
```

### 3. Konfigurasi `turbo.json` tanpa `^build` atau tanpa `outputs`

Menulis pipeline build yang terlalu polos mengalahkan alasan utama memasang Turborepo sejak awal.

```json
{
  "tasks": {
    "build": {
      "dependsOn": []
    }
  }
}
```

**Akibatnya:** Turborepo dapat menjalankan `console:build` sebelum `contracts:build` dan `ui:build` selesai pada mesin CI yang bersih sehingga impor `@antrerapi/ui` gagal menemukan `dist/index.d.ts`. Kalaupun kebetulan lulus, tidak adanya `"outputs": ["dist/**"]` membuat cache hit berikutnya memulihkan direktori kosong tanpa file hasil kompilasi.

```json
{
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    }
  }
}
```

### 4. Mencampur komponen React ke dalam paket `@antrerapi/contracts`

Menaruh semua kode bersama di satu paket utilitas terkesan praktis pada bulan pertama, tetapi cepat menjadi hambatan arsitektur.

```typescript
// Kode salah: skema Zod dan komponen UI bercampur di paket kontrak
import { z } from 'zod';
import React from 'react';

export const BookingContractSchema = z.object({ id: z.string() });
export const BookingLabel = ({ id }: { id: string }) => React.createElement('span', null, id);
```

**Akibatnya:** Setiap konsumen non-UI (seperti worker Node.js, validator webhook, atau skrip pengujian kontrak) dipaksa menarik dependensi `react`, memperbesar ukuran bundle maupun waktu install, dan perubahan kecil pada markup UI memaksa seluruh pipeline backend ikut diuji ulang.

```typescript
// Kode benar: pisahkan murni di @antrerapi/contracts, presentasi di @antrerapi/ui
// packages/contracts/src/index.ts -> hanya Zod dan formatter Rupiah (BR-02)
// packages/ui/src/status-badge.tsx -> import type dari '@antrerapi/contracts'
```

---

## Di dunia nyata

Bayangkan fase pertumbuhan **AntreRapi** (`PT Antre Rapi Nusantara`) ketika platform SaaS booking multi-tenant ini melayani ratusan tenant—mulai dari `salon-melati.antrerapi.test`, `klinik-sehat.antrerapi.test`, hingga `barber-nusantara.antrerapi.test`. Organisasi kini terbagi ke dalam tiga squad yang bergerak paralel:

- **Squad Platform & Design System** memelihara `@antrerapi/contracts`, `@antrerapi/ui`, token warna, aksesibilitas, dan pipeline Turborepo.
- **Squad Operasional & Penjadwalan** mengelola `apps/console` untuk admin outlet mengatur jadwal staf, slot layanan, dan antrean harian.
- **Squad Pertumbuhan & Kasir** mengelola portal reservasi publik (`apps/portal`) dan widget check-in resepsionis (`apps/kasir`).

Suatu pekan, tim produk meminta penambahan status baru `DILAYANI` pada alur antrean di seluruh tenant sekaligus perubahan aturan pembulatan diskon yang wajib tetap mematuhi **integer Rupiah (`BR-02`)**. Mari kita bandingkan bagaimana perubahan tersebut dieksekusi:

Pada arsitektur lama multi-repo, perubahan kecil ini menuntut setidaknya empat pull request berurutan di repository berbeda dengan risiko besar portal publik sempat menampilkan status yang tidak dikenali atau widget kasir menampilkan angka desimal seperti `Rp155.000,5`. Pada arsitektur monorepo pnpm + Turborepo, engineer dari Squad Operasional membuka **satu pull request tunggal**:

1. Memperbarui enum status di `packages/contracts/src/index.ts` menjadi `['MENUNGGU', 'CHECKIN', 'DILAYANI']` dan memperbarui pengujian unit Rupiah.
2. Begitu `pnpm run typecheck` dijalankan, TypeScript 7 langsung menandai `badgeVariants` di `@antrerapi/ui` karena varian `DILAYANI` belum memiliki definisi warna.
3. Engineer menambahkan varian warna `DILAYANI` di `packages/ui/src/status-badge.tsx` beserta story baru di `status-badge.stories.ts`, lalu memverifikasinya di Vitest.
4. `apps/console`, `apps/portal`, dan `apps/kasir` otomatis diuji terhadap kontrak dan komponen terbaru dalam satu kali CI run. Bila sebuah perubahan lain hanya menyentuh tampilan halaman login `apps/console`, Turborepo cukup memulihkan cache `dist/**` milik `@antrerapi/contracts`, `@antrerapi/ui`, `apps/portal`, dan `apps/kasir` sehingga pipeline CI selesai jauh lebih cepat tanpa membuang menit komputasi untuk membangun ulang paket yang tidak berubah.

Model kerja ini membuat rilis lintas tenant jauh lebih tenang: staf di meja resepsionis `klinik-sehat.antrerapi.test` dan pelanggan di portal `salon-melati.antrerapi.test` selalu melihat semantik status dan format harga Rupiah yang seragam.

---

## Latihan

Seluruh latihan mandiri beserta pengujian otomatisnya tersedia di subfolder `solusi/latihan-1` sampai `solusi/latihan-4`. Bacalah README masing-masing latihan dan jalankan `pnpm install --frozen-lockfile && pnpm run typecheck && pnpm test` di folder terkait untuk memverifikasi hasil Anda.

1. **[Dasar] Validasi pipeline `turbo.json` (`validateTurboPipeline`)** — [`solusi/latihan-1/`](solusi/latihan-1/README.md)
   Implementasikan fungsi `validateTurboPipeline` pada `src/turbo-validator.ts` yang menerima konfigurasi objek `tasks` (`Record<string, TurboTaskConfig>`) dan memastikan task `build` memiliki dependensi topologis `^build` serta daftar `outputs` yang mencakup artefak `dist`. Latihan ini melatih kemampuan Anda menulis guardrail konfigurasi monorepo yang bisa dijadikan pemeriksaan otomatis di CI.
   - *Kriteria selesai:* Pipeline `{ build: { dependsOn: ['^build'], outputs: ['dist/**'] } }` mengembalikan `true`, sedangkan task `build` yang kosong, tanpa `^build`, atau tanpa `outputs` berisi `dist` mengembalikan `false`, serta `pnpm run typecheck && pnpm test` di `solusi/latihan-1/` lulus.

2. **[Menengah] Kontrak Zod 4 multi-tenant & integer Rupiah (`parseBookingContract`)** — [`solusi/latihan-2/`](solusi/latihan-2/README.md)
   Bangun fungsi `parseBookingContract` pada `src/booking-contract.ts` berbasis Zod 4 untuk memvalidasi `id` (minimal 3 karakter), `tenantSlug` yang wajib berakhiran `.antrerapi.test`, dan `totalRupiah` sebagai bilangan bulat non-negatif sesuai aturan bisnis `BR-02`.
   - *Kriteria selesai:* Input valid dengan `tenantSlug: 'salon-melati.antrerapi.test'` dan `totalRupiah: 150000` mengembalikan objek bertipe aman dengan nilai `totalRupiah === 150000`, sedangkan nominal desimal seperti `150.5` atau domain di luar `.antrerapi.test` memicu exception (`toThrow()`), serta `pnpm run typecheck && pnpm test` di `solusi/latihan-2/` lulus.

3. **[Menengah] Generator CSS Custom Properties & varian tombol `cva` (`createDesignTokenCss`, `buttonVariants`)** — [`solusi/latihan-3/`](solusi/latihan-3/README.md)
   Implementasikan `createDesignTokenCss` di `src/design-tokens.ts` untuk mengubah record token semantik (`Record<string, string>`) menjadi blok `:root { ... }` berisi CSS Custom Properties, lalu definisikan `buttonVariants` dengan `cva` untuk varian `intent` (`primary` dan `secondary`, default `primary`).
   - *Kriteria selesai:* `createDesignTokenCss({ 'surface-bg': '#ffffff', 'accent-fg': '#0f172a' })` menghasilkan deklarasi `:root` berisi `--surface-bg: #ffffff;` dan `--accent-fg: #0f172a;`, panggilan `buttonVariants({ intent: 'secondary' })` memuat kelas `bg-slate-200`, serta `pnpm run typecheck && pnpm test` di `solusi/latihan-3/` lulus.

4. **[Tantangan] Kalkulator prioritas rilis SemVer (`evaluateSemverBump`)** — [`solusi/latihan-4/`](solusi/latihan-4/README.md)
   Implementasikan `evaluateSemverBump` pada `src/semver-bump.ts` untuk menentukan level kenaikan versi SemVer tertinggi (`major > minor > patch`) dari daftar `ChangeKind[]` layaknya mekanisme internal Changesets sebelum merilis `@antrerapi/ui` atau `@antrerapi/contracts`.
   - *Kriteria selesai:* Daftar `['patch', 'minor', 'major']` menghasilkan `'major'`, `['patch', 'minor']` menghasilkan `'minor'`, `['patch']` menghasilkan `'patch'`, serta `pnpm run typecheck && pnpm test` di `solusi/latihan-4/` lulus.

---

## Ringkasan

- **pnpm workspaces** menghilangkan phantom dependency lewat struktur `node_modules` berbasis symlink ketat, menghemat ruang disk dengan content-addressable store, dan menjaga satu `pnpm-lock.yaml` tunggal untuk seluruh paket `workspace:*`.
- **Turborepo** mengorkestrasi graf task secara topologis melalui `"dependsOn": ["^build"]` dan mempercepat CI secara signifikan lewat content-based caching untuk artefak `"outputs": ["dist/**"]`.
- **Pemisahan `@antrerapi/contracts` dan `@antrerapi/ui`** memastikan skema Zod 4 serta utilitas `formatRupiah` (`BR-02`) bebas React sehingga dapat dipakai ulang di web, worker, maupun backend Node.js.
- **Field `"exports"` di `package.json`** dan mode ketat TypeScript 7 (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) menegakkan batas paket publik dan mencegah impor path relatif yang rapuh.
- **Design tokens + `cva` + `clsx` + `tailwind-merge`** memungkinkan perubahan tema lintas aplikasi secara konsisten melalui `:root` CSS Custom Properties tanpa konflik kelas Tailwind.
- **Storybook CSF 3** mengubah spesifikasi komponen menjadi modul TypeScript deklaratif yang dapat diuji langsung di Vitest 5 (`WaitingStory.args`).
- **Tata kelola SemVer (`major > minor > patch`)** dan migrasi bertahap dari Lerna klasik, folder `components/` datar, atau HOC berlapis menjaga stabilitas pengembangan multi-squad.

---

## Referensi resmi

- [Turborepo Documentation · Configuring `turbo.json`](https://turborepo.dev/docs/reference/configuration)
- [pnpm Documentation · Workspaces](https://pnpm.io/workspaces)
- [Storybook Documentation · Component Story Format (CSF 3)](https://storybook.js.org/docs/api/csf)
- [Node.js Documentation · Package entry points (`exports`)](https://nodejs.org/api/packages.html#package-entry-points)
- [Changesets Documentation · Intro & Versioning](https://github.com/changesets/changesets)
- [Zod Documentation](https://zod.dev)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M4):

- [ ] Paket UI bersama `@antrerapi/ui` terstruktur dalam workspace Turborepo dengan `build` dan `test` ter-cache.
- [ ] Paket `@antrerapi/contracts` murni (bebas React) memvalidasi `tenantSlug` (`*.antrerapi.test`) dan nominal integer Rupiah (`BR-02`) lintas aplikasi konsumen.
- [ ] Komponen inti `@antrerapi/ui` memiliki varian `cva` dengan `tailwind-merge`, field `"exports"` eksplisit, serta spesifikasi Storybook CSF 3 yang diuji di Vitest 5.
- [ ] Seluruh aplikasi mengimpor paket internal melalui protokol `workspace:*` tanpa path relatif lintas paket dan tanpa duplikasi versi React.

---

← [19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [21 · Micro-frontends & migrasi legacy (Strangler Fig)](../21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) →
