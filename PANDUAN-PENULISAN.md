# Panduan Penulisan Materi

Dokumen ini adalah aturan main untuk menulis setiap modul, contoh kode, dan dokumen di repository ini. Tujuannya agar ketiga track terasa ditulis oleh satu tangan, walaupun dikerjakan bertahap dan paralel.

Kalau ada aturan yang bertentangan dengan dokumen lain, panduan ini yang berlaku. Kalau ada situasi yang tidak tercakup, ikuti semangat bagian 1, lalu tambahkan aturannya ke sini.

---

## 1. Pembaca dan nada

**Pembaca** adalah orang yang belajar mandiri, diasumsikan pemula total di framework atau bahkan baru memulai web development dari bagian fondasi, tetapi ingin mencapai level yang siap production: paham konvensi, best practice, dan arsitektur. Setiap track dapat dipelajari setelah [00-fondasi](00-fondasi/README.md) tanpa harus membaca track lain.

**Nada** seperti senior engineer yang membimbing junior di tim: langsung, jelas, jujur soal trade-off, dan tidak menggurui.

- Sapa pembaca dengan **"Anda"**. Pakai **"kita"** untuk langkah yang dikerjakan bersama ("kita buat project baru"). Jangan memakai `kamu`.
- Selalu jelaskan **kenapa** sebelum **bagaimana**. Pembaca yang hanya tahu caranya akan bingung saat situasinya sedikit berbeda.
- Jangan berlebihan. Hindari "sangat mudah", "cukup sederhana", "tinggal", dan sejenisnya. Yang mudah bagi penulis belum tentu mudah bagi pembaca.
- Jujur soal kekurangan: kalau sebuah pendekatan atau library punya kelemahan, sebutkan.
- Satu paragraf membawa satu gagasan. Kalimat pendek lebih baik daripada kalimat panjang berlapis.

---

## 2. Bahasa dan istilah

Penjelasan ditulis dalam bahasa Indonesia yang baku tetapi luwes. Istilah teknis yang lazim diucapkan developer Indonesia dalam bahasa Inggris **tetap dalam bahasa Inggris**.

**Patokannya:** kalau developer Indonesia di daily standup mengucapkannya dalam bahasa Inggris, tulis dalam bahasa Inggris.

### 2.1 Tetap bahasa Inggris (contoh, bukan daftar lengkap)

framework, library, runtime, bundler, compiler, build, deploy, debug, bug, request, response, endpoint, route, router, middleware, proxy, server, client, component, props, state, hook, signal, template, rendering, hydration, streaming, layout, grid, flexbox, viewport, DOM, accessibility, focus trap, cache, caching, stale, query, mutation, prefetch, optimistic update, event loop, closure, callback, promise, generic, union, narrowing, interface, class, object, method, function, property, decorator, interceptor, guard, resolver, validation, schema, payload, cookie, token, header, bundle, tree-shaking, code splitting, lazy loading, pipeline, commit, branch, merge, pull request, test, unit test, mock, stub, refactor, design pattern, worker, container, image, observability, trace, metric.

### 2.2 Pakai bahasa Indonesia

Kata yang padanannya sudah alami dan umum dipakai: aplikasi, pengguna (tetapi `User` di kode dan "role user" di konteks otorisasi), peramban/browser (keduanya boleh; konsisten memakai "browser" di konteks teknis), perutean/routing (pakai "routing"), keamanan, transaksi, rekening, nasabah, pelanggan, jadwal, produk, pesanan, data, berkas/file (keduanya boleh), pengaturan (untuk setting UI; untuk konsep teknis pakai konfigurasi, mis. "file konfigurasi", "mengonfigurasi"), kinerja/performa (keduanya boleh), dan istilah domain bisnis Indonesia (faktur pajak, pembayaran QRIS, tutup buku, uang muka).

### 2.3 Hindari terjemahan paksa

| Jangan tulis | Tulis |
|---|---|
| antarmuka (untuk UI/API/type) | UI atau interface (atau halaman/tampilan sesuai konteks) |
| pustaka | library |
| kerangka kerja | framework |
| peladen | server |
| kueri | query |
| pengecualian | exception |
| utas | thread |
| tembolok | cache |
| basis data | database |
| perangkat tengah | middleware |
| injeksi ketergantungan | dependency injection |

Istilah Indonesia yang sudah baku di dunia pendidikan, seperti "pemrograman berorientasi objek", boleh dipakai bersama singkatan Inggrisnya saat pertama kali dikenalkan: "pemrograman berorientasi objek (OOP)". Setelah itu cukup tulis OOP.

### 2.4 Tata tulis istilah Inggris

- **Imbuhan Indonesia + kata Inggris dipisah tanda hubung:** di-render, me-render, ter-render, di-hydrate, men-deploy, di-deploy, di-build, di-cache, ter-cache, di-fetch, men-fetch, di-commit, meng-commit, di-inject, di-mock, di-refactor, me-revalidate, ber-pagination.
- **Tidak ada jamak Inggris** di dalam kalimat Indonesia: "beberapa component", bukan "beberapa components"; "banyak route", bukan "banyak routes". Jamak dibentuk dengan kata bantu (beberapa, semua, para, banyak). Hindari pengulangan istilah Inggris seperti "route-route".
- **Istilah asing tidak dicetak miring.** Di dokumen teknis, huruf miring di setiap istilah justru mengganggu. Gunakan huruf miring hanya untuk penekanan kata Indonesia biasa atau label baku di latihan (`*Kriteria selesai:*`).
- **Kode, identifier, nama file, perintah, dan nilai konfigurasi** ditulis dengan `backtick`: `useState`, `useActionState`, `proxy.ts`, `input.required()`, `pnpm test`.
- **Nama produk tidak memakai backtick:** React, Next.js, Angular, Vite, TypeScript, JavaScript, Node.js, pnpm, Tailwind CSS, TanStack Query, React Router, Zustand, Vitest, Playwright, MSW, Storybook, Nx, Turborepo, Docker, Keycloak, OpenTelemetry, Sentry.
- Penulisan nama produk mengikuti penulisan resminya: React, Next.js, Angular, Vite, TypeScript, JavaScript, Node.js, pnpm, Tailwind CSS, CSS3, HTML5, TanStack Query, TanStack Router, React Router, shadcn/ui, Radix UI, Angular Material, Angular CDK, NgRx SignalStore, RxJS, GitHub Actions, OpenTelemetry.

### 2.5 Istilah baru

Saat istilah penting pertama kali muncul di sebuah modul, beri definisi singkat dalam bahasa Indonesia, lalu pastikan istilah itu ada di [glosarium](05-lampiran/glosarium.md).

> Contoh: **Hydration** adalah proses ketika JavaScript di browser menempelkan event listener dan state reaktif ke HTML yang sebelumnya sudah di-render oleh server.

---

## 3. Struktur dan panjang modul

Setiap modul memakai [template modul](_template/README-modul.md) dan urutan bagiannya tidak diubah. Bagian yang memang tidak relevan (misalnya `Checkpoint capstone` pada `00-fondasi` dan `04-perbandingan`) dihapus, tetapi jangan menambah bagian baru di level `##`.

| Jenis modul | Target panjang materi (di luar kode) |
|---|---|
| Fondasi bersama (`00-fondasi`) | 2.500–4.500 kata |
| Bagian I–II (fondasi framework & state/data/UI) | 3.500–6.000 kata |
| Bagian III–VI (production, arsitektur, DevOps, khusus) | 3.500–6.000 kata (topik berat seperti MFE/monorepo/security boleh sampai 7.000 kata) |

Panjang bukan tujuan. Kalau topik selesai dijelaskan dengan baik dalam kata yang lebih sedikit, berhenti.

**Level** di baris metadata modul mengikuti bagiannya, sama di ketiga track: `00-fondasi` dan Bagian I = Pemula; Bagian II–III = Menengah; Bagian IV–VI dan Perbandingan = Lanjut.

### 3.1 Aturan isi

1. **Mulai dari masalah.** Buka bagian Konsep dengan masalah nyata yang diselesaikan topik ini.
2. **Satu konsep, satu contoh.** Setiap konsep baru langsung diikuti contoh kode kecil.
3. **Bertahap.** Mulai dari versi paling sederhana yang benar, lalu tingkatkan ke versi production. Jangan langsung menampilkan versi akhir yang rumit.
4. **Konteks industri.** Mulai Bagian I di setiap track, contoh memakai domain capstone track masing-masing:
   - React (`01-react`): **AntreRapi Console** — konsol operasional & penjadwalan SaaS booking multi-tenant (jadwal staf, slot layanan, check-in, antrean).
   - Next.js (`02-nextjs`): **NusaMarket** — e-commerce & platform editorial consumer (katalog SEO-critical, artikel review, keranjang, checkout QRIS sandbox).
   - Angular (`03-angular`): **FinCore Portal** — portal operasional core banking & ERP internal (nasabah CIF, mutasi, persetujuan maker-checker, audit trail).
   - `00-fondasi`: contoh sederhana yang bisa dipahami lintas industri.
5. **Kesalahan umum harus nyata.** Tunjukkan kode yang salah, jelaskan akibatnya, lalu tunjukkan perbaikannya.
6. **Legacy Bridge Note.** Setiap modul framework (`01–30`) menyertakan catatan **Legacy Bridge** singkat untuk membantu pembaca memahami codebase lama (mis. `forwardRef` & Class Component, Pages Router & `middleware.ts`, `NgModule` & `Zone.js` & `*ngIf`/`*ngFor`).
7. **Versi disebutkan.** Fitur yang berstatus preview atau eksperimental diberi tanda jelas. Fitur dari versi yang lebih baru dari baseline dimasukkan ke callout `> [!NOTE]` berlabel **Yang baru di versi berikutnya:** (lihat bagian 4).
8. **Klaim faktual harus diverifikasi** ke dokumentasi resmi: versi, perilaku default, nama API, peer dependency, dan regulasi. Sumbernya dicantumkan di bagian Referensi resmi.
9. **Jangan menyalin dokumentasi resmi.** Parafrasekan dengan kata sendiri dan beri tautan.

### 3.2 Baseline versi

| Aspek | `00-fondasi` | `01-react` | `02-nextjs` | `03-angular` |
|---|---|---|---|---|
| Runtime & package manager | Node.js 26 LTS, pnpm 10 | Node.js 26 LTS, pnpm 10 | Node.js 26 LTS, pnpm 10 | Node.js 26 LTS, pnpm 10 |
| Bahasa | TypeScript 7.0 (`strict: true`) | TypeScript 7.0 (`strict: true`) | TypeScript 7.0 (`strict: true`) | TypeScript 6.0 (`>=6.0 <6.1`, sesuai peer dependency `@angular/compiler-cli` 22) |
| Framework / Build | Vite 8, HTML5, CSS3 | React 19.3 + Vite 8 | Next.js 16.5 (App Router) + React 19.3 | Angular 22 (Standalone, Signals, Zoneless, `OnPush` default) |
| Test runner | Vitest 5 | Vitest 5 + Testing Library + MSW 3 + Playwright | Vitest 5 + Testing Library + MSW 3 + Playwright | Vitest 5 (default CLI v22) + TestBed/Harness + Playwright |

Sebelum menulis sebuah fase, cek ulang versi patch terbaru dan perubahan penting sejak baseline ini.

---

## 4. Callout

Pakai sintaks alert GitHub. Jangan membuat gaya callout sendiri.

| Sintaks | Dipakai untuk | Label pembuka |
|---|---|---|
| `> [!NOTE]` | Informasi tambahan yang berguna tetapi tidak wajib | (tanpa label) |
| `> [!TIP]` | Cara kerja yang lebih efektif, shortcut | (tanpa label) |
| `> [!IMPORTANT]` | Praktik production | **Di production:** |
| `> [!WARNING]` | Jebakan yang sering terjadi | **Jebakan:** |
| `> [!CAUTION]` | Risiko keamanan atau kehilangan data | **Keamanan:** |
| `> [!NOTE]` | Fitur dari versi setelah baseline | **Yang baru di versi berikutnya:** |

Contoh:

```markdown
> [!IMPORTANT]
> **Di production:** jangan pernah menaruh API key rahasia di variabel `VITE_*` atau `NEXT_PUBLIC_*`, karena keduanya di-bundle ke JavaScript client dan dapat dibaca siapa pun lewat DevTools.
```

Satu callout membahas satu hal. Jangan memakai lebih dari dua callout berturut-turut.

---

## 5. Kode

### 5.1 Prinsip

- **Setiap potongan kode di materi berasal dari project nyata** di folder `kode/` atau `solusi/` modul tersebut, dan project itu harus lulus build, typecheck, dan test (serta `uji.ps1`). Pseudo-code hanya boleh dipakai bila diberi label jelas: `// Pseudo-code, tidak untuk dijalankan`.
- **Code block yang menampilkan isi berkas diawali path file** sebagai komentar di baris pertama (`// File: src/...`, `/* File: src/... */`, atau `<!-- File: src/... -->`). Untuk format tanpa komentar seperti JSON murni (`package.json`, `tsconfig.json`), tulis path-nya di kalimat tepat sebelum code block. Blok perintah terminal dan keluaran tidak memakai path.
- Setiap code block wajib memakai penanda bahasa yang sesuai isinya: `typescript`, `tsx`, `javascript`, `jsx`, `html`, `css`, `json`, `yaml`, `bash`, `powershell`, `dockerfile`, `http`, `sql`, `graphql`, `dotenv`, `mermaid`, `text`. Pohon folder dan keluaran terminal memakai `text`.
- Potongan panjang boleh dipersingkat dengan `// ...` asalkan versi lengkapnya ada di folder `kode/`.
- Perintah terminal ditulis untuk **PowerShell** (lingkungan utama pembaca adalah Windows). Kalau perintahnya berbeda di bash, tampilkan keduanya.

### 5.2 Penamaan

- **Identifier dalam bahasa Inggris:** `BookingSlot`, `ProductCard`, `AccountTransferForm`, `CustomerOrder`.
- **Istilah resmi Indonesia tetap dipakai apa adanya** sesuai aturan casing TypeScript: `nik`, `npwp`, `qrisCode`, `Nitku` / `QrisPayload` (camelCase untuk property/variabel, PascalCase untuk type/interface/component).
- **Komentar penjelasan dalam bahasa Indonesia.** Sebutkan juga di materi bahwa di banyak tim komentar ditulis dalam bahasa Inggris.
- **Nama package project:** memakai nama capstone atau topik modul dalam kebab-case bahasa Inggris:
  - Fondasi: `belajar-f01-...`
  - React: `antrerapi-console` (capstone), `belajar-react-<topik>` (contoh modul)
  - Next.js: `nusamarket-web` (capstone), `belajar-nextjs-<topik>` (contoh modul)
  - Angular: `fincore-portal` (capstone), `belajar-angular-<topik>` (contoh modul)
- **Nama folder dan file materi** memakai kebab-case bahasa Indonesia, sesuai yang dibuat generator.

### 5.3 Konvensi per bahasa dan template file

| Aspek | `00-fondasi` / `01-react` | `02-nextjs` | `03-angular` |
|---|---|---|---|
| Gaya penamaan file | kebab-case (`booking-card.tsx`, `use-slot-filter.ts`) | Konvensi App Router (`page.tsx`, `layout.tsx`, `proxy.ts`, `route.ts`) + kebab-case untuk komponen/modul lain | Konvensi Angular (`transfer-form.component.ts` / `transfer-form.ts`, `.service.ts`, `.guard.ts`, `.spec.ts`) |
| TypeScript | `strict: true`, tanpa `any` implisit/liar (jelaskan alasannya bila perlu `unknown` + narrowing) | Sama, plus pemisahan tegas tipe Server DTO vs Client props (serializable) | `strict: true`, `strictTemplates: true` di `angularCompilerOptions` |
| Formatter & Linter | Biome atau ESLint + Prettier (seragam per project) | ESLint Next config + Prettier/Biome | Angular ESLint (`angular-eslint`) + Prettier |

### 5.4 Uang, waktu, aksesibilitas, dan data

- **Uang tidak pernah memakai floating-point untuk kalkulasi nominal.** Simpan dan hitung dalam minor unit integer (`bigint` atau `number` integer rupiah, misalnya `150000` untuk `Rp 150.000`) dan format hanya di layer tampilan memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 })` atau helper teruji.
- **Waktu dipertukarkan dalam UTC (ISO-8601)** dan diformat ke zona waktu Indonesia (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`) memakai `Intl.DateTimeFormat('id-ID', ...)` hanya saat ditampilkan. Kode yang bergantung pada waktu saat ini menerima parameter clock/provider agar deterministik saat test (Vitest fake timers atau token DI `CLOCK`).
- **Aksesibilitas bukan hiasan akhir.** Semua komponen UI contoh memakai HTML semantik (`<button>`, bukan `<div onClick>`), label form yang terhubung, kontras warna memadai, dan dukungan navigasi keyboard.
- **Semua data contoh fiktif.** Nama orang memakai nama Indonesia generik. NIK (`3171000000000001`), NPWP, nomor rekening, dan kartu uji memakai pola yang jelas palsu. Domain memakai `*.test` (`antrerapi.test`, `nusamarket.test`, `fincore.test`, `example.com`). Jangan memakai nama perusahaan nyata sebagai entitas fiktif.
- **Tidak ada secret sungguhan** di repository. Pakai `.env.example` dan nilai placeholder seperti `isi-secret-lokal-anda`.

### 5.5 Dependency

- Versi dependency pada `kode/` dan `solusi/` di-pin atau memakai constraint teruji bersama `pnpm-lock.yaml` dan dicatat di `kode/README.md`.
- Hindari library UI atau state dengan lisensi komersial tertutup di jalur utama (seperti UI kit/data grid berbayar lisensi komersial). Jika dibahas, tandai sebagai catatan lisensi.

### 5.6 Struktur folder kode

```text
NN-nama-modul/
├── README.md        # materi
├── kode/            # project contoh, bisa di-install dan di-test langsung
│   ├── README.md    # prasyarat, cara run, cara test, versi dependency
│   └── uji.ps1      # verifikasi otomatis module (typecheck, lint, test, build, anti-BOM)
└── solusi/          # solusi latihan, satu subfolder per latihan
    └── latihan-1/
```

README di folder `kode/` minimal berisi: prasyarat (termasuk service opsional `infra/` bila perlu), perintah run, perintah test, dan hasil yang diharapkan.

---

## 6. Diagram

- Pakai **Mermaid** agar di-render di GitHub dan VS Code. Jangan memakai gambar untuk diagram yang bisa dibuat dengan Mermaid.
- **Jangan menulis tag HTML `<br>` atau `<br/>` di dalam blok Mermaid** (ditolak oleh script CI `.github/scripts/verify-markdown.mjs`). Jika label berisi tanda kurung atau tanda baca khusus, bungkus label dalam tanda kutip ganda, misalnya `A["Server Component (RSC)"]`.
- Jangan meninggalkan penanda catatan sementara (`to-do` / placeholder pekerjaan yang belum selesai) di luar code block; gunakan penanda `<!-- status:draft -->` sesuai aturan CI.
- Jenis yang dianjurkan: `flowchart` untuk alur rendering/request, `sequenceDiagram` untuk interaksi client-BFF-auth, `stateDiagram-v2` untuk state machine UI. Satu diagram fokus pada satu gagasan dan idealnya tidak lebih dari 12 node.

---

## 7. Latihan dan solusi

- Setiap modul berisi 3–6 latihan, berjenjang: **Dasar**, **Menengah**, **Tantangan**.
- Setiap latihan punya **kriteria selesai** yang bisa dicek sendiri ("test unit/komponen di `solusi/latihan-2` lulus", "test Playwright membuktikan focus kembali ke tombol pemicu saat modal ditutup").
- Solusi ada di `solusi/latihan-N/`, berupa project yang lulus build dan test, dengan README singkat yang menjelaskan *kenapa* solusinya begitu, bukan hanya *apa*.

---

## 8. Referensi

- Utamakan dokumentasi resmi: [MDN Web Docs](https://developer.mozilla.org/), [react.dev](https://react.dev/), [nextjs.org/docs](https://nextjs.org/docs), [angular.dev](https://angular.dev/), [typescriptlang.org](https://www.typescriptlang.org/docs/), [vite.dev](https://vite.dev/), [tanstack.com](https://tanstack.com/), [vitest.dev](https://vitest.dev/), [playwright.dev](https://playwright.dev/), W3C WCAG/WAI-ARIA, serta dokumen regulator/standar (RFC 9457, OWASP, UU PDP, BI SNAP/QRIS untuk simulasi integrasi).
- Artikel atau blog hanya sebagai bacaan lanjutan, bukan sumber klaim faktual.
- Tulis referensi sebagai daftar tautan dengan judul yang jelas.

---

## 9. Alur kerja dan status

1. Saat mulai menulis modul, salin dulu daftar "Cakupan yang direncanakan" dari kerangka sebagai acuan Tujuan pembelajaran. Setelah itu **hapus baris `<!-- kerangka:stub -->`** di baris pertama README modul, lalu tambahkan `<!-- status:draft -->`.
2. Tulis materi, project `kode/`, dan `solusi/` (beserta `kode/uji.ps1`).
3. Jalankan build, typecheck, lint, test, dan `uji.ps1` semua project di modul tersebut.
4. Periksa daftar di bagian 10.
5. Hapus `<!-- status:draft -->` bila modul sudah selesai direview.
6. Jalankan `node scripts/generate-kerangka.mjs` untuk memperbarui status di `SILABUS.md` dan README bagian, lalu jalankan `node .github/scripts/verify-markdown.mjs`.

Generator tidak pernah menimpa file yang penanda stub-nya sudah dihapus.

---

## 10. Daftar periksa sebelum modul dianggap selesai

- [ ] Semua bagian template terisi (atau dihapus dengan alasan yang jelas).
- [ ] Tujuan pembelajaran bisa diukur dan semuanya terjawab di isi modul.
- [ ] Semua butir cakupan modul di `scripts/silabus-data.mjs` terbahas (atau `silabus-data.mjs` diperbarui lalu generator dijalankan), dan **Estimasi** sama dengan nilai `jam` di `silabus-data.mjs`.
- [ ] Setiap istilah baru didefinisikan dan ada di [glosarium](05-lampiran/glosarium.md).
- [ ] Istilah mengikuti bagian 2 (tanpa `kamu`, tanpa terjemahan paksa, tanpa italic istilah teknis, imbuhan memakai tanda hubung).
- [ ] Semua project di `kode/` dan `solusi/` lulus typecheck, build, test, dan `uji.ps1`, dan perintahnya ada di README.
- [ ] Potongan kode di materi sama dengan isi file di `kode/`.
- [ ] Ada minimal satu callout **Di production** dan satu **Jebakan** yang relevan (plus **Legacy Bridge Note** untuk modul 01–30).
- [ ] Versi, nama API, dan klaim faktual sudah dicek ke dokumentasi resmi, dan referensinya dicantumkan.
- [ ] Tidak ada data pribadi sungguhan, secret, atau nama perusahaan nyata sebagai entitas fiktif.
- [ ] Tautan navigasi (sebelumnya/berikutnya) dan seluruh tautan Markdown masih berfungsi.
- [ ] `node scripts/generate-kerangka.mjs --check` dan `node .github/scripts/verify-markdown.mjs` lulus tanpa error.
