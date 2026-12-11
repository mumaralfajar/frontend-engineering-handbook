# F05 · Terminal, Git & GitHub workflow

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±3 jam
>
> **Prasyarat:** [F04 · CSS arsitektur: Custom Properties, `@layer` & Container Query](../F04-css-arsitektur-custom-properties-layer-dan-container-query/README.md)

Sebelum menulis kode React, Next.js, atau Angular bersama tim, setiap engineer wajib menguasai jalur kerja terminal dan version control yang bersih. Sebagian besar insiden hari Jumat sore di tim frontend bukan berasal dari bug CSS atau state management, melainkan berkas rahasia `.env` yang telanjur di-commit ke GitHub, diff palsu ribuan baris akibat selisih akhir baris Windows (CRLF) vs Linux (LF), atau riwayat commit rekan setim yang rusak akibat `git push --force` setelah salah memakai rebase. Modul ini membekali Anda alur terminal lintas PowerShell dan Bash, mekanisme staging serta branching Git, etika Pull Request, standar [Conventional Commits](../../05-lampiran/glosarium.md#conventional-commits), dan konfigurasi [`.gitignore`](../../05-lampiran/glosarium.md#gitignore) maupun [`.gitattributes`](../../05-lampiran/glosarium.md#gitattributes).

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menjalankan navigasi direktori, membedakan path relatif terhadap absolut, serta menyetel environment variable dengan aman di PowerShell maupun Bash/WSL.
2. Menggunakan staging area Git secara selektif (`git add -p`, `git status`, `git diff --staged`), memilih antara merge dan [Git rebase](../../05-lampiran/glosarium.md#git-rebase) dengan aman, dan menyelesaikan merge conflict tanpa meninggalkan marker tertinggal.
3. Menulis pesan commit sesuai spesifikasi [Conventional Commits](../../05-lampiran/glosarium.md#conventional-commits) agar changelog dan kalkulasi versi SemVer dapat diotomatisasi di CI.
4. Menyusun konfigurasi [`.gitignore`](../../05-lampiran/glosarium.md#gitignore) dan [`.gitattributes`](../../05-lampiran/glosarium.md#gitattributes) khusus proyek frontend agar bebas berkas rahasia, build artifact, dan konflik akhir baris antara pengembang Windows, macOS, dan Linux.

## Konsep

### Masalah yang diselesaikan

Dalam tim pengembangan multi-sistem operasi (misalnya engineer backend memakai macOS/Linux sementara dua engineer frontend bekerja di Windows PowerShell), ketidaksinkronan kebiasaan terminal dan Git cepat menimbulkan gesekan produksi:

- **Kebocoran secret dan ratusan megabyte sampah ke repository:** Developer lupa mendaftarkan `.env.local` atau memaksakan wildcard `.env*` tanpa aturan negasi `!.env.example`, sehingga kredensial API terkirim ke repository jarak jauh atau contoh konfigurasi penting tidak ikut dibagikan.
- **Konflik CRLF vs LF yang menipu code reviewer:** Editor di Windows menyimpan akhir baris sebagai CRLF (`\r\n`), lalu Git mengunggahnya mentah-mentah. Ketika rekan di Linux membuka file yang sama dan menyimpan dua baris perubahan, `git diff` melaporkan seluruh 400 baris file berubah total, menyembunyikan perubahan logika asli dari tinjauan Pull Request.
- **Kekacauan riwayat akibat rebase sembarangan:** Seseorang menjalankan `git rebase` pada branch bersama yang sudah ditarik oleh tiga rekan kerja, mengganti seluruh SHA commit lama, lalu melakukan `git push --force` yang membuang pekerjaan teman setimnya.
- **Riwayat commit tidak bermakna (`fix lagi`, `wip`, `update`)**: Saat rilis mingguan atau insiden bug di production, manajer rilis dan skrip CI tidak dapat melacak fitur baru, perbaikan bug, maupun breaking change dari daftar commit.

Menetapkan kesepakatan konfigurasi repository dan disiplin workflow membuat masalah di atas tersingkir sebelum kode masuk ke branch `main`.

### Navigasi PowerShell dan Bash, path, serta environment variable

Dalam pekerjaan frontend sehari-hari di Windows, Anda akan bolak-balik antara terminal PowerShell (`pwsh` atau Windows PowerShell) untuk skrip lokal dan shell Bash/POSIX (di WSL, Git Bash, macOS, maupun runner CI GitHub Actions). Perbedaan paling penting terletak pada tiga hal berikut:

| Kebutuhan harian | PowerShell (`pwsh`) | Bash / sh (Linux & macOS) | Catatan praktis |
|---|---|---|---|
| **Cek lokasi aktif** | `Get-Location` / `pwd` | `pwd` | Gunakan untuk memastikan skrip `npm` dijalankan di folder `kode/`, bukan root repo. |
| **Set env var sementara** | `$env:PORT = '3105'` | `export PORT="3105"` | Hanya hidup selama sesi terminal aktif; di inline perintah Bash juga bisa `PORT=3105 npm start`. |
| **Jalankan npm lalu uji berurutan** | `npm test; if ($LASTEXITCODE -eq 0) { ... }` | `npm test && npm run build` | Di PowerShell 5.1 operator `&&` belum tersedia; `pwsh` 7 sudah mendukung `&&`. |
| **Pemisah path filesystem** | `\` atau `/` diterima API modern | `/` (POSIX standar) | Di kode JavaScript/Node.js selalu pakai `path.join()` / `path.resolve()`, hindari string `\` hardcode. |

Memahami **path relatif vs path absolut** sama pentingnya:
- **Path relatif** (`./src/app.mjs`, `../solusi/latihan-1`) selalu dihitung relatif terhadap **Working Directory (`cwd`)** tempat terminal Anda berdiri saat perintah dipanggil — bukan lokasi berkas skrip itu sendiri! Ketika Anda memanggil `node src/server.mjs` dari root repository alih-alih masuk ke folder `kode/`, Node.js akan gagal menemukan `kode/src/server.mjs`.
- **Path absolut** (`C:\Users\nama\projects\frontend-handbook\...` atau `/home/dev/app/...`) menunjuk satu lokasi pasti di filesystem dari akar drive atau root `/`. Di dalam kode ESM Node.js, gunakan `fileURLToPath(import.meta.url)` dan `path.resolve(...)` supaya skrip tetap berhasil dipanggil dari folder mana pun.

### Git staging, commit, branch, merge vs rebase, dan conflict marker

Git tidak bekerja seperti penyimpanan file biasa melainkan menyimpan serangkaian **snapshot terarah** melintasi tiga area: **Working Tree** (berkas yang sedang Anda edit di disk), **Staging Area / Index** (kumpulan perubahan pilihan yang disiapkan masuk ke snapshot berikutnya lewat `git add`), dan **Local Repository** (riwayat commit permanen yang tercipta oleh `git commit`).

Membiasakan `git add -p` (patch staging) sebelum commit memungkinkan Anda meninjau setiap blok perubahan, menyingkirkan sisa `console.log` sementara, serta memisahkan dua perubahan berbeda ke dua commit yang rapi alih-alih memborong seluruh folder dengan `git add .`.

```mermaid
flowchart LR
    WT["Working Tree (edit lokal)"] -->|git add -p| STG["Staging Area (siap commit)"]
    STG -->|git commit| LOC["Local Repository (main / feat/...)"]
    LOC -->|git push| REM["Remote Origin (GitHub Pull Request)"]
```

Ketika fitur Anda di branch `feat/keranjang` selesai dan selama Anda bekerja branch `main` di server sudah bertambah commit baru dari rekan tim, ada dua cara menyelaraskan kembali branch Anda:

- **`git merge main`:** Menciptakan satu **merge commit** baru di branch fitur Anda yang menggabungkan kedua jalur tanpa mengubah satu pun hash commit lama. Prosesnya aman total, tidak memerlukan force push, dan menjaga catatan kronologis kapan percabangan digabungkan. Wajib dipilih bila branch tersebut dipakai bersama lebih dari satu orang.
- **[`git rebase main`](../../05-lampiran/glosarium.md#git-rebase):** Memindahkan pangkal commit branch fitur pribadi Anda ke ujung paling baru `main`, menulis ulang hash commit milik Anda agar riwayat tampak lurus (linear). Gunakan rebase **hanya di branch lokal pribadi** yang belum dipakai orang lain; jika sebelumnya sudah sempat di-push ke PR pribadi, dorong ulang hanya memakai `git push --force-with-lease` (jangan pernah `--force` biasa) supaya Git menolak menimpa apabila ada commit tak terduga di remote.

Saat dua branch mengubah baris yang berdekatan, Git menghentikan proses merge atau rebase dan menuliskan **conflict marker** ke dalam berkas bermasalah:
- `<<<<<<< HEAD` menandai awal blok versi branch Anda saat ini (**ours**).
- `||||||| ...` (muncul bila mengaktifkan konfigurasi `git config merge.conflictStyle zdiff3` yang sangat direkomendasikan) menampilkan titik leluhur bersama sebelum keduanya bercabang.
- `=======` adalah pemisah antara blok milik Anda dan blok incoming.
- `>>>>>>> feat/nama-branch` menandai akhir blok perubahan incoming (**theirs**).

Penanganan manualnya tegas: diskusikan konteks perubahan, hapus seluruh baris penanda (`<<<<<<<`, `|||||||`, `=======`, `>>>>>>>`), gabungkan logika yang benar, jalankan unit test ulang untuk memastikan kode tidak rusak, baru lakukan `git add` dan `git commit` (atau `git rebase --continue`). Alat bantu pemeriksa pada `kode/src/git-hygiene.mjs` mendeteksi marker konflik tersebut sebelum kode sempat di-commit:

```javascript
// File: src/git-hygiene.mjs
export function inspectConflictMarkers(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const conflicts = [];
  let current = null;
  let strayMarkers = false;

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    if (line.startsWith('<<<<<<<')) {
      current = {
        startLine: lineNo,
        branchLabel: line.slice(7).trim(),
        baseMarkerLine: null,
        separatorLine: null,
        endLine: null,
      };
    } else if (line.startsWith('|||||||')) {
      if (current) current.baseMarkerLine = lineNo;
      else strayMarkers = true;
    } else if (line.startsWith('=======')) {
      if (current) current.separatorLine = lineNo;
      else strayMarkers = true;
    } else if (line.startsWith('>>>>>>>')) {
      if (current) {
        current.endLine = lineNo;
        current.theirsLabel = line.slice(7).trim();
        conflicts.push(current);
        current = null;
      } else {
        strayMarkers = true;
      }
    }
  });

  if (current) {
    conflicts.push(current);
  }

  return {
    hasConflicts: conflicts.length > 0 || strayMarkers,
    unclosedMarker: strayMarkers || conflicts.some((c) => c.endLine === null || c.separatorLine === null),
    conflicts,
  };
}
```

### Pull Request, Code Review, dan Conventional Commits

Di alur kerja GitHub tim produksi (**GitHub Flow**), branch `main` dilindungi (**branch protection**) agar kode masuk hanya melalui **Pull Request (PR)** setelah lolos CI dan disetujui minimal satu reviewer. Ukuran PR yang baik idealnya tetap terfokus pada satu perubahan jelas (sekitar 200–400 baris diff bila memungkinkan) agar reviewer benar-benar memeriksa logika, bukan sekadar menekan tombol approve karena kewalahan membaca ribuan baris.

Supaya judul PR maupun pesan commit di Git mudah dicerna manusia sekaligus mesin pengotomasi changelog, terapkan standar **[Conventional Commits](../../05-lampiran/glosarium.md#conventional-commits)** dengan format `type(scope?): deskripsi`:

- **`feat`:** Menambah fitur baru yang terlihat oleh pengguna (memicu kenaikan versi **minor**, contoh `feat(checkout): tambah opsi pembayaran QRIS`).
- **`fix`:** Memperbaiki bug di kode aplikasi (memicu kenaikan versi **patch**, contoh `fix(auth): cegah refresh loop saat token kedaluwarsa`).
- **`refactor`, `perf`, `docs`, `test`, `build`, `ci`, `chore`, `style`, `revert`:** Memperjelas maksud teknis perubahan (`perf` sering ikut dipetakan ke **patch**, sedangkan `docs`/`chore`/`test` tidak menaikkan versi rilis paket).
- **Breaking Change (`!` setelah tipe/scope atau footer `BREAKING CHANGE:`):** Menandai perubahan tidak kompatibel ke belakang yang mewajibkan kenaikan versi **major** (misalnya `feat(api)!: wajibkan header Idempotency-Key pada endpoint bayar`).

Implementasi parser pada `kode/src/conventional-commit.mjs` memvalidasi aturan panjang header maksimal 72 karakter dan menghitung dampak versi SemVer secara deterministik:

```javascript
// File: src/conventional-commit.mjs
export const ALLOWED_TYPES = new Set([
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
]);

const HEADER_RE = /^([a-z]+)(?:\(([a-z0-9._/-]+)\))?(!)?:\s(.+)$/;
const BREAKING_FOOTER_RE = /^BREAKING[ -]CHANGE:\s*\S/m;

export function parseConventionalCommit(rawMessage) {
  if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
    return { valid: false, errors: ['Pesan commit tidak boleh kosong.'], bump: 'none' };
  }

  const normalized = rawMessage.replace(/\r\n/g, '\n');
  const [headerLine, ...restLines] = normalized.split('\n');
  const match = headerLine.match(HEADER_RE);
  const errors = [];

  if (!match) {
    errors.push('Baris header harus mengikuti format "type(scope?): deskripsi singkat".');
    return { valid: false, errors, bump: 'none' };
  }

  const [, type, scope = null, bang = '', description] = match;
  if (!ALLOWED_TYPES.has(type)) {
    errors.push(`Tipe "${type}" tidak termasuk daftar Conventional Commits standar.`);
  }
  if (headerLine.length > 72) {
    errors.push(`Panjang baris header (${headerLine.length} karakter) melebihi batas 72 karakter.`);
  }
  if (!description.trim() || description.endsWith('.')) {
    errors.push('Deskripsi singkat commit harus terisi dan sebaiknya tanpa titik di akhir.');
  }

  const bodyAndFooter = restLines.join('\n').trim();
  const hasBreakingBang = bang === '!';
  const hasBreakingFooter = BREAKING_FOOTER_RE.test(bodyAndFooter);
  const breaking = hasBreakingBang || hasBreakingFooter;

  let bump = 'none';
  if (errors.length === 0) {
    if (breaking) bump = 'major';
    else if (type === 'feat') bump = 'minor';
    else if (type === 'fix' || type === 'perf') bump = 'patch';
  }

  return {
    valid: errors.length === 0,
    type,
    scope,
    breaking,
    description: description.trim(),
    bump,
    errors,
  };
}
```

### Konfigurasi `.gitignore` dan `.gitattributes` untuk proyek frontend di Windows

Dua berkas kecil di root repository sering menentukan apakah kolaborasi tim berjalan mulus atau penuh drama lingkungan pengembangan:

1. **[`.gitignore`](../../05-lampiran/glosarium.md#gitignore):** Memberi tahu Git folder turunan mesin yang boleh dibangun ulang atau tidak boleh dibagikan ke publik (`node_modules/`, `dist/`, `.next/`, `.env`, `.env.local`, `coverage/`). Berhati-hatilah saat menulis `.env*` karena tanpa aturan negasi `!.env.example`, berkas template dokumentasi variabel ikut terblokir dari repository!
2. **[`.gitattributes`](../../05-lampiran/glosarium.md#gitattributes):** Mengesampingkan konfigurasi lokal `core.autocrlf` yang berbeda-beda di tiap komputer tim. Menulis `* text=auto eol=lf` menstandarkan seluruh berkas teks (JavaScript, TypeScript, CSS, HTML, JSON, Markdown) menggunakan **LF** di repository maupun working directory Windows, karena seluruh tooling frontend modern (Node.js, Vite, ESLint, Prettier, Next.js) berjalan nyaman dengan LF. Namun khusus skrip **PowerShell** (`*.ps1`), tambahkan `*.ps1 text eol=crlf` karena Windows PowerShell 5.1 bawaan mesin Windows dapat gagal mengurai skrip non-ASCII atau penanda blok bila berkas `.ps1` hanya memakai LF!

## Praktik

Pada direktori `kode/` modul F05 tersedia auditor aturan repository (`src/git-hygiene.mjs`), validator commit (`src/conventional-commit.mjs`), serta simulasi sandbox Git asli (`src/git-sandbox.mjs`) yang menciptakan repository terisolasi sementara di folder temporary sistem lalu membersihkannya kembali tanpa menyentuh repositori belajar Anda.

### Langkah 1 · Pelajari auditor `.gitattributes` dan `.gitignore` di `src/git-hygiene.mjs`

Perhatikan bagaimana fungsi di `kode/src/git-hygiene.mjs` menegakkan aturan akhir baris campuran Windows/Linux dan mendeteksi pola `.env*` berbahaya pada `.gitignore`:

```javascript
// File: src/git-hygiene.mjs
export function auditGitAttributes(content) {
  const lines = content
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

  const autoLfLastIdx = lines.findLastIndex(
    (l) => /^\*\s+.*text=auto\b/.test(l) && /\beol=lf\b/.test(l),
  );
  const ps1CrlfLastIdx = lines.findLastIndex(
    (l) => /^\*\.ps1\s+.*text\b/.test(l) && /\beol=crlf\b/.test(l),
  );
  const hasAutoLf = autoLfLastIdx !== -1;
  const hasPs1Crlf = ps1CrlfLastIdx !== -1;
  const ps1OverriddenByLaterWildcard = hasAutoLf && hasPs1Crlf && autoLfLastIdx > ps1CrlfLastIdx;

  const issues = [];
  if (!hasAutoLf) {
    issues.push('Aturan default "* text=auto eol=lf" belum ditemukan di .gitattributes.');
  }
  if (!hasPs1Crlf) {
    issues.push('Aturan khusus Windows "*.ps1 text eol=crlf" belum ditemukan di .gitattributes.');
  } else if (ps1OverriddenByLaterWildcard) {
    issues.push('Aturan "*.ps1 text eol=crlf" harus muncul setelah "* text=auto eol=lf" karena aturan terakhir menang.');
  }

  return {
    ok: issues.length === 0,
    hasAutoLf,
    hasPs1Crlf,
    issues,
  };
}

export function auditGitIgnore(content) {
  const lines = content
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

  const requiredPatterns = [
    { label: 'node_modules', test: (l) => /^\/?node_modules\/?$/.test(l) },
    { label: '.env', test: (l) => /^\/?\.env$/.test(l) || /^\/?\.env\*$/.test(l) },
    { label: '.env.local / *.local', test: (l) => /\.env\.local|^\*\.local$|^\.env\.\*\.local$|^\/?\.env\*$|^\/?\.env\.\*$/.test(l) },
    { label: 'dist / build output', test: (l) => /^\/?(dist|build|out)\/?$/.test(l) },
    { label: '.next (Next.js)', test: (l) => /^\/?\.next\/?$/.test(l) },
  ];

  const missing = requiredPatterns
    .filter((rule) => !lines.some(rule.test))
    .map((rule) => rule.label);

  const envWildcardIdx = lines.findLastIndex((l) => /^\/?\.env\.?\*$/.test(l));
  const allowEnvExampleIdx = lines.findLastIndex((l) => /^!\.env\.example$/.test(l));
  const warnings = [];
  if (envWildcardIdx !== -1 && allowEnvExampleIdx < envWildcardIdx) {
    warnings.push('Pola ".env*" tanpa aturan negasi "!.env.example" sesudahnya akan ikut mengabaikan berkas contoh .env.example.');
  }

  return {
    ok: missing.length === 0 && warnings.length === 0,
    missing,
    warnings,
  };
}
```

### Langkah 2 · Jalankan simulasi Git sandbox aman

```powershell
Set-Location .\00-fondasi\F05-terminal-git-dan-github-workflow\kode
npm start
```

Amati output terminal: skrip memanggil CLI Git asli pada folder sementara di `os.tmpdir()`, membuat cabang `feat/konfig-env`, menyimulasikan perubahan berlawanan terhadap `main`, memicu merge conflict nyata agar Anda melihat struktur asli `<<<<<<< HEAD` hingga `>>>>>>> feat/konfig-env`, lalu langsung menghapus folder sandbox lewat blok `finally`.

### Langkah 3 · Jalankan automated test dan skrip verifikasi modul F05

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: seluruh `10` test pada `kode/` (termasuk simulasi integrasi Git di folder sementara) ditambah suite `solusi/latihan-1..4` lulus sempurna hingga tercetak:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F05).
```

## Konvensi & best practice production

- **Wajibkan `.gitattributes` eksplisit sejak commit inisialisasi:** Gunakan `* text=auto eol=lf` dipadukan dengan `*.ps1 text eol=crlf` serta `*.png binary` / `*.woff2 binary` supaya tim lintas OS bebas konflik line ending selamanya.
- **Aktifkan style konflik `zdiff3` secara global di mesin pengembang:** Jalankan sekali `git config --global merge.conflictStyle zdiff3`. Saat konflik muncul, Git menampilkan tidak hanya versi kita dan incoming, tetapi juga kode leluhur awal (`|||||||`) sehingga keputusan penggabungan jauh lebih akurat.
- **Gunakan `--force-with-lease`, jangan pernah `--force`, dan jangan rebase branch bersama:** Selalu lakukan `git merge` pada branch bersama; hanya gunakan `git rebase` pada branch fitur pribadi Anda yang belum dibagi ke rekan tim.
- **Tinjau ulang perubahan staged sebelum commit (`git diff --staged`):** Biasakan memeriksa kembali diff staged untuk menangkap sisa kunci API sementara, debug statement, atau file tidak terkait sebelum menjalankan `git commit`.
- **Pasang hook dan CI commitlint:** Pada repository tim, hubungkan pemeriksa Conventional Commits dan linter/formatter ke PR GitHub Actions agar aturan gaya serta riwayat commit konsisten tanpa bergantung ingatan manual.

> [!IMPORTANT]
> **Di production:** sekalipun file `.env` sudah Anda tambahkan ke `.gitignore` setelah telanjur ter-commit satu kali di masa lalu, **Git tetap melacak dan menyimpan secret tersebut di dalam seluruh riwayat commit sebelumnya!** Menghapus baris `.env` di commit terbaru tidak menghapus kredensial tersebut dari riwayat repository maupun clone rekan kerja. Apabila kunci API atau password database telanjur masuk ke GitHub, segera **cabut dan rotasi kunci tersebut terlebih dahulu di penyedia layanan**, lalu bersihkan histori Git memakai alat resmi seperti `git filter-repo` sebelum membuka akses repository.

## Kesalahan umum (anti-pattern)

### 1. Memakai `.env*` di `.gitignore` tanpa negasi `!.env.example` dan langsung mengabaikan `.gitattributes`

Banyak template awal menambahkan wildcard luas ke `.gitignore` serta mengandalkan tebak-tebakan setting CRLF mesin Windows masing-masing:

```text
# File: .gitignore (salah)
# Pseudo-code, tidak untuk dijalankan
node_modules
.env*
```

Akibatnya: developer baru yang men-clone repository tidak menemukan berkas `.env.example` sebagai panduan konfigurasi lokal, folder build `dist/` atau `.next/` ikut terbawa ke commit karena lupa di-ignore, dan file kode TS/CSS di Windows terus menghasilkan diff CRLF terhadap CI Linux.

```javascript
// File: src/git-hygiene.mjs (benar)
export function auditGitIgnore(content) {
  const lines = content
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

  const requiredPatterns = [
    { label: 'node_modules', test: (l) => /^\/?node_modules\/?$/.test(l) },
    { label: '.env', test: (l) => /^\/?\.env$/.test(l) || /^\/?\.env\*$/.test(l) },
    { label: '.env.local / *.local', test: (l) => /\.env\.local|^\*\.local$|^\.env\.\*\.local$|^\/?\.env\*$|^\/?\.env\.\*$/.test(l) },
    { label: 'dist / build output', test: (l) => /^\/?(dist|build|out)\/?$/.test(l) },
    { label: '.next (Next.js)', test: (l) => /^\/?\.next\/?$/.test(l) },
  ];

  const missing = requiredPatterns
    .filter((rule) => !lines.some(rule.test))
    .map((rule) => rule.label);

  const envWildcardIdx = lines.findLastIndex((l) => /^\/?\.env\.?\*$/.test(l));
  const allowEnvExampleIdx = lines.findLastIndex((l) => /^!\.env\.example$/.test(l));
  const warnings = [];
  if (envWildcardIdx !== -1 && allowEnvExampleIdx < envWildcardIdx) {
    warnings.push('Pola ".env*" tanpa aturan negasi "!.env.example" sesudahnya akan ikut mengabaikan berkas contoh .env.example.');
  }

  return {
    ok: missing.length === 0 && warnings.length === 0,
    missing,
    warnings,
  };
}
```

> [!WARNING]
> **Jebakan:** di Windows, jika Git dikonfigurasi dengan `core.autocrlf=true` sementara `.gitattributes` kosong, Git otomatis men-checkout berkas markdown, YAML, dan skrip shell Linux menjadi CRLF sehingga alat build berbasis Linux di Docker/WSL gagal membaca baris akhir `\r` (error klasik `/usr/bin/env: 'sh\r': No such file or directory`). Menetapkan `.gitattributes` langsung mengunci aturan akhir baris di level repository agar seluruh tim seragam.

### 2. Menimpa riwayat branch bersama memakai `git rebase` + `push --force` & langsung commit saat masih ada conflict marker

Salah membaca tutorial rebase dan terburu-buru mengedit hasil konflik membuat build CI merah:

```text
# Pseudo-code, tidak untuk dijalankan
git checkout main
git pull --rebase
git push --force origin shared-feature   # Menulis ulang history rekan tim yang sedang aktif!
```

Akibatnya: seluruh commit rekan kerja yang ditarik dari `shared-feature` sebelumnya mengalami divergensi SHA permanen dan terancam hilang saat mereka menarik ulang. Selalu gunakan `merge` pada branch kolaborasi bersama dan verifikasi berkas konflik bebas penanda `<<<<<<<` maupun `>>>>>>>` sebelum commit.

## Di dunia nyata

- **Otomasi rilis monorepo aplikasi finansial (FinCore):** Tim portal FinCore menghubungkan standar Conventional Commits ke pipeline GitHub Actions sehingga setiap penggabungan PR `feat(transfer): ...` otomatis memperbarui catatan rilis CHANGELOG internal auditor tanpa penyusunan laporan manual setiap sprint.
- **Kolaborasi lintas Windows dan macOS (NusaMarket):** Sebagian engineer memakai laptop Windows PowerShell dan sebagian lagi memakai MacBook. Penerapan `.gitattributes` seragam (`* text=auto eol=lf` + `*.ps1 text eol=crlf`) menghentikan total keluhan PR ratusan file terubah palsu hanya karena perbedaan editor.
- **Review cepat aplikasi klinik SaaS (AntreRapi):** Memecah pekerjaan fitur besar menjadi PR kecil terfokus dengan pesan commit `feat`, `fix`, dan `test` yang jelas memangkas waktu tunggu code review dari dua hari menjadi kurang dari tiga jam per fitur.

## Latihan

Setiap latihan di bawah dilengkapi implementasi referensi dan automated test pada direktori `solusi/latihan-1` hingga `solusi/latihan-4`. Cobalah selesaikan secara mandiri sebelum melihat jawaban.

1. **[Dasar] Linter Conventional Commits & Kalkulator Release Bump (`solusi/latihan-1`)**: tulis fungsi `lintCommitMessage()` dan `determineReleaseBump(messages)` yang memvalidasi daftar commit lalu menentukan tingkat kenaikan versi SemVer tertinggi (`major > minor > patch > none`).
   - *Kriteria selesai:* seluruh test pada `solusi/latihan-1` memastikan `feat` menghasilkan `minor`, `fix` menghasilkan `patch`, `!` atau `BREAKING CHANGE:` menghasilkan `major`, dan pesan tidak valid melempar error.
2. **[Menengah] Auditor Kebersihan `.gitignore` & `.gitattributes` (`solusi/latihan-2`)**: buat `auditRepoConfigs({ gitignore, gitattributes })` serta `generateRecommendedConfigs()` untuk memastikan berkas rahasia dan build artifact diabaikan tanpa menutup `.env.example`, serta akhir baris LF + CRLF `.ps1` ditegakkan.
   - *Kriteria selesai:* `generateRecommendedConfigs()` langsung lolos `auditRepoConfigs()`, dan konfigurasi yang lupa `*.ps1 text eol=crlf` atau memakai `.env*` telanjang ditolak pada test `solusi/latihan-2`.
3. **[Menengah] Parser & Resolver Conflict Marker Git (`solusi/latihan-3`)**: implementasikan `resolveConflicts(content, strategy)` yang menangani blok konflik standar maupun `diff3` (`|||||||`) untuk strategi `'ours'`, `'theirs'`, dan `'both'`, serta mendeteksi penanda konflik yang tidak tertutup.
   - *Kriteria selesai:* test `solusi/latihan-3` menghasilkan kode bersih tanpa marker tersisa pada ketiga strategi dan melempar `SyntaxError` untuk blok konflik tak lengkap.
4. **[Tantangan] Kebijakan Branch (`merge` vs `rebase`) & Konverter Env Shell (`solusi/latihan-4`)**: rancang fungsi `recommendIntegrationStrategy()` yang menolak `rebase` pada branch bersama/publik serta menyarankan `--force-with-lease` untuk branch pribadi, bersama `convertEnvAssignment(name, value, targetShell)` untuk sintaks PowerShell (`$env:...`) vs Bash (`export ...`).
   - *Kriteria selesai:* test pada `solusi/latihan-4` memastikan branch bersama selalu memakai `merge` dan output konversi variabel lingkungan PowerShell serta Bash melakukan escaping karakter khusus dengan benar.

## Ringkasan

- Pahami perbedaan path relatif (terhadap CWD) dan path absolut serta perbedaan penetapan env var sementara di PowerShell (`$env:VAR = '...'`) vs Bash (`export VAR="..."`).
- Gunakan `git add -p` dan `git diff --staged` untuk mengkurasi commit yang bersih sebelum di-push ke Pull Request GitHub.
- Pilih `git merge` pada branch bersama dan batasi `git rebase` (+ `git push --force-with-lease`) hanya untuk branch fitur pribadi sebelum PR digabung.
- Gunakan Conventional Commits (`type(scope?): deskripsi`) secara konsisten agar dampak versi SemVer (`major`, `minor`, `patch`) dan changelog terbaca otomatis.
- Lindungi repository lintas OS lewat `.gitignore` (termasuk `!.env.example`) dan `.gitattributes` (`* text=auto eol=lf` + `*.ps1 text eol=crlf`).

## Referensi resmi

- [Pro Git Book (Resmi Git SCM)](https://git-scm.com/book/en/v2)
- [Git Documentation · gitattributes & EOL](https://git-scm.com/docs/gitattributes)
- [Conventional Commits 1.0.0 Specification](https://www.conventionalcommits.org/en/v1.0.0/)
- [GitHub Docs · Creating a Pull Request & Branch Protection](https://docs.github.com/en/pull-requests)

---

← [F04 · CSS arsitektur: Custom Properties, @layer & Container Query](../F04-css-arsitektur-custom-properties-layer-dan-container-query/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F06 · JavaScript 1: variabel, fungsi, closure & scope](../F06-javascript-1-variabel-fungsi-closure-dan-scope/README.md) →
