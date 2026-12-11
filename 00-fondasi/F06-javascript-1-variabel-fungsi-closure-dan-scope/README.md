# F06 · JavaScript 1: variabel, fungsi, closure & scope

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [F05 · Terminal, Git & GitHub workflow](../F05-terminal-git-dan-github-workflow/README.md)

Di balik setiap hook `useEffect`/`useCallback` React, Server atau Client Component Next.js, maupun class service Angular berjalan aturan dasar eksekusi JavaScript: bagaimana variabel diikat di dalam memori, kapan sebuah [closure](../../05-lampiran/glosarium.md#closure) menangkap snapshot nilai lama hingga memicu [stale closure](../../05-lampiran/glosarium.md#stale-closure), bagaimana `this` bisa mendadak bernilai `undefined` saat method objek dioper ke event handler, serta bagaimana batas impor [ES Modules (ESM)](../../05-lampiran/glosarium.md#esm) memengaruhi ukuran bundle. Modul ini membedah mekanisme inti mesin JavaScript tersebut dengan contoh kode terisolasi dan terukur.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Memilih `const` dan `let` dengan tepat, menjelaskan mekanisme hoisting serta [Temporal Dead Zone (TDZ)](../../05-lampiran/glosarium.md#tdz), dan membedakan salinan nilai primitif terhadap referensi objek.
2. Membedakan perilaku hoisting dan penangkapan `this` antara function declaration, function expression, dan arrow function, serta mencegah bug konteks `this` terlepas.
3. Menjelaskan hubungan antara [execution context](../../05-lampiran/glosarium.md#execution-context), [lexical scope](../../05-lampiran/glosarium.md#lexical-scope), dan [closure](../../05-lampiran/glosarium.md#closure) untuk pola enkapsulasi privat (`createRateLimiter`, `createMemoizer`) sekaligus menuntaskan bug [stale closure](../../05-lampiran/glosarium.md#stale-closure).
4. Menyusun modul ESM yang bersih (`named export` vs `default export`), menghindari jebakan [barrel file](../../05-lampiran/glosarium.md#barrel-file) berlebih yang merusak [tree-shaking](../../05-lampiran/glosarium.md#tree-shaking), serta mendeteksi [circular dependency](../../05-lampiran/glosarium.md#circular-dependency).

## Konsep

### Masalah yang diselesaikan

Kesalahan pemahaman mengenai scope dan fungsi JavaScript hampir selalu mewujud sebagai bug UI yang sulit direproduksi secara kasat mata:

- **Nilai counter tertinggal setelah tiga klik atau interval timer:** Seorang engineer menulis handler `setTimeout(() => setCount(count + 1), 1000)` atau membaca state di dalam listener yang hanya didaftarkan sekali saat komponen mount. Seberapa pun sering pengguna mengklik tombol, nilai akhir tetap tertahan di `1` alih-alih `3` karena closure terus mengacu pada snapshot angka lama.
- **`Cannot read properties of undefined` saat mengoper method sebagai callback:** Developer menulis `onSave={orderService.submitOrder}` atau memindahkan method kelas ke callback `Array.prototype.map`, lalu saat dipanggil di mode strict ESM konteks `this` berubah menjadi `undefined` dan aplikasi langsung crash di runtime.
- **Variabel `var` bocor keluar loop atau blok `if`:** Kode lama memakai `var` di dalam `for (var i = 0; i < 5; i++)` bersama callback asinkron; saat callback dijalankan belakangan, seluruh lima callback membaca angka akhir `5` yang sama karena `var` hanya punya scope fungsi, bukan scope blok.
- **Symbol `undefined` saat runtime akibat circular import:** Modul `auth.mjs` mengimpor `session.mjs`, sementara `session.mjs` kembali mengimpor `auth.mjs` langsung lewat barrel file `index.mjs`, menyebabkan fungsi atau konstanta `export const` terakses sebelum selesai di-evaluasi (TDZ runtime crash).

Memahami model memori dan eksekusi mesin JS membuat penyebab keempat kasus di atas terlihat gamblang dalam hitungan menit.

### `const` vs `let`, Temporal Dead Zone (TDZ), dan primitive vs reference

Di JavaScript modern (ES Modules selalu berjalan dalam **strict mode** secara otomatis), aturan deklarasi variabel tegas:
1. **Selalu jadikan `const` sebagai pilihan utama (`default`),** dan hanya turunkan ke **`let`** bila binding variabel tersebut memang harus di-reassign (seperti akumulator perulangan `for` atau pointer state lokal). **Jangan pernah memakai `var`**, karena `var` di-hoist ke scope fungsi terdekat dan otomatis menjadi `undefined` di atas baris deklarasi, sehingga kesalahan logika sulit ditangkap linter.
2. Ingat batas makna `const`: kata kunci `const` **mengunci ikatan (binding) variabel ke lokasi memori atau nilai tertentu, bukan membekukan isi properti objek di dalamnya.** Mengubah `user = {}` pada variabel `const user` akan ditolak oleh `TypeError`, tetapi menulis `user.name = 'Budi'` masih diizinkan oleh JavaScript — alasan mengapa modul berikutnya (F07) membahas pola immutability yang disiplin.
3. **[Temporal Dead Zone (TDZ)](../../05-lampiran/glosarium.md#tdz):** Baik `let` maupun `const` sebenarnya ikut di-hoist ke scope blok saat fase kreasi, namun keduanya berada dalam zona terlarang bernama TDZ sampai eksekusi benar-benar melewati baris deklarasi. Membaca variabel `let`/`const` sebelum baris deklarasinya — termasuk memanggil closure yang merujuk variabel tersebut lebih awal — melempar `ReferenceError` tegas alih-alih diam-diam bernilai `undefined`.

Perbedaan fundamental lainnya ada pada penyimpanan **nilai primitif vs referensi**:
- Tipe primitif (`number`, `string`, `boolean`, `null`, `undefined`, `symbol`, `bigint`) bersifat tidak dapat diubah dan **disalin berdasarkan nilai**. Mengubah variabel salinan `b = a; b += 1` sama sekali tidak memengaruhi `a`.
- Tipe objek (`object`, `array`, `function`, `Map`, `Set`) **disalin berdasarkan referensi pointer**. Jika `alias = profil`, keduanya menunjuk objek tunggal di heap sehingga mutasi `alias.poin = 25` langsung mengubah `profil.poin`.

Potongan di `kode/src/scope-and-this.mjs` membuktikan kedua perilaku TDZ dan aliasing secara langsung:

```javascript
// File: src/scope-and-this.mjs
export function demonstrateTdz() {
  try {
    const readInTdz = () => lateToken;
    const val = readInTdz();
    // Baris di atas melempar ReferenceError karena `lateToken` belum melewati deklarasi `let`.
    let lateToken = 'aktif';
    return { caughtReferenceError: false, val, lateToken };
  } catch (err) {
    return { caughtReferenceError: err instanceof ReferenceError, errorName: err.name };
  }
}

export function demonstratePrimitiveVsReference() {
  const saldoPrimitive = 50000;
  let salinanPrimitive = saldoPrimitive;
  salinanPrimitive += 10000;

  const profil = { nama: 'Sari', poin: 10 };
  const aliasReferensi = profil;
  aliasReferensi.poin = 25;

  return {
    saldoPrimitive,
    salinanPrimitive,
    profilPoinBerubah: profil.poin,
  };
}
```

### Function declaration, expression, arrow function, dan perilaku `this`

JavaScript memiliki tiga bentuk deklarasi fungsi yang memengaruhi kapan fungsi dapat dipanggil serta bagaimana kata kunci `this` ditentukan:

- **Function declaration (`function hitung() {}`):** Di-hoist penuh bersama seluruh isi tubuh fungsinya ke awal scope, sehingga bisa dipanggil di baris sebelum deklarasi tertulis. Memiliki pengikatan `this` **dinamis** yang bergantung sepenuhnya pada **bagaimana fungsi tersebut dipanggil** (call-site).
- **Function expression (`const hitung = function () {};`):** Mengikuti aturan TDZ variabel `const` (tidak dapat dipanggil sebelum baris inisialisasi). Tetap memiliki `this` dinamis bergantung call-site.
- **Arrow function (`const hitung = (x) => x * 2;`):** Tidak memiliki `this`, `arguments`, maupun `super` sendiri. Ketika Anda merujuk `this` di dalam arrow function, engine JS mencarinya naik satu tingkat ke **[lexical scope](../../05-lampiran/glosarium.md#lexical-scope)** pembungkus tempat fungsi itu **didefinisikan**, bukan tempat ia dipanggil!

Inilah mengapa arrow function (atau `.bind(instance)`) menjadi penyelamat saat mengoper method kelas sebagai event listener atau callback asinkron:

```javascript
// File: src/scope-and-this.mjs
export function demonstrateLexicalThis() {
  const formatter = {
    prefix: 'ORD',
    format(id) {
      if (!this || typeof this.prefix !== 'string') {
        throw new TypeError('Konteks `this` hilang karena method dipanggil lepas dari objek.');
      }
      return `${this.prefix}-${id}`;
    },
  };

  const detached = formatter.format;
  const bound = formatter.format.bind(formatter);
  const arrowWrapped = (id) => formatter.format(id);

  let detachedError = null;
  try {
    detached(101);
  } catch (err) {
    detachedError = err.message;
  }

  return {
    detachedError,
    boundResult: bound(101),
    arrowResult: arrowWrapped(101),
  };
}
```

Perhatian khusus pada objek literal: menulis method utama objek sebagai arrow function langsung di level objek literal (`const obj = { prefix: 'ORD', bad: () => this.prefix }`) justru berbahaya karena scope terluar objek literal bukanlah objek `obj` itu sendiri, melainkan scope modul (`undefined`)! Gunakan arrow function di dalam method objek reguler atau class field modern (`class Service { handle = () => this.prefix; }`).

### Lexical scope, execution context, closure, dan akar bug stale closure

Setiap kali program atau sebuah fungsi mulai dijalankan, JavaScript menciptakan **[execution context](../../05-lampiran/glosarium.md#execution-context)** yang melewati dua tahap internal sebelum baris pertama selesai:

1. **Creation Phase:** Engine memindai deklarasi di dalam scope fungsi atau blok — menempatkan deklarasi `function` lengkap di memori agar bisa dipanggil lebih awal, mendaftarkan `let`/`const` dalam kondisi belum terinisialisasi (TDZ), serta menautkan referensi ke **outer environment** tempat fungsi tersebut secara fisik ditulis di source code ([lexical scope](../../05-lampiran/glosarium.md#lexical-scope)).
2. **Execution Phase:** Engine mengeksekusi baris demi baris, mengisi nilai ke setiap variabel sehingga binding keluar dari TDZ, dan mendorong child call baru ke atas Call Stack.

**[Closure](../../05-lampiran/glosarium.md#closure)** tercipta otomatis ketika fungsi dalam tetap memegang tautan internal (`[[Environment]]`) terhadap lexical scope fungsi luarnya **bahkan setelah fungsi luar selesai mengeksekusi (`return`) dan stack frame miliknya dicabut dari Call Stack**. Alih-alih menghancurkan memori variabel lokal tersebut, engine menyimpannya di heap selama fungsi anak masih bisa dijangkau oleh event listener, timer, atau pemanggil luar.

Tambahan catatan praktis mengenai istilah hoisting: tidak semua simbol di-hoist dengan cara yang sama. `var` di-hoist dan langsung diberi nilai default `undefined`, `function` declaration di-hoist penuh bersama implementasinya, sedangkan `let`, `const`, serta `class` di-hoist ke scope tetapi **dibiarkan tanpa inisialisasi di dalam TDZ** sehingga setiap upaya membaca sebelum baris deklarasi langsung berhenti dengan `ReferenceError`. Memahami perbedaan Creation Phase ini langsung menjelaskan mengapa kode modern selalu menyusun inisialisasi state dan fungsi helper dengan urutan yang eksplisit di awal scope.

```mermaid
flowchart LR
    OUT["Pemanggilan createCounterFactory(10) selesai & keluar Call Stack"] -->|variabel current = 10 tetap hidup| ENV["Lexical Environment Privat (current)"]
    ENV --> INC["counter.increment(5) -> 15"]
    ENV --> DEC["counter.decrement(2) -> 13"]
```

Di sistem frontend nyata, closure sangat berguna untuk dua hal besar — sekaligus menjadi sumber satu jebakan terkenal:

1. **Kegunaan positif (`encapsulation`, `rate limiter`, `memoization`, `once`):** Variabel sensitif seperti histori cap waktu request pada `createRateLimiter` atau objek `cache` privat tersembunyi bersih dari modifikasi luar tanpa perlu keyword `class`.
2. **Akar masalah [stale closure](../../05-lampiran/glosarium.md#stale-closure):** Apabila fungsi dalam menangkap salinan **nilai primitif statis** pada waktu T0 (misalnya `const capturedCount = count;` pada render komponen pertama), sementara nilai `count` sebenarnya terus bertambah ke `1`, `2`, `3` pada siklus render atau timer berikutnya, closure lama tersebut tetap menghitung `capturedCount + 1` (= `1`) terus-menerus! Cara membasmi stale closure ada tiga: (a) memakai updater fungsional berbasis nilai terkini (`prev => prev + 1`), (b) menyimpan nilai lintas render ke dalam kotak referensi objek mutable (`ref.current`), atau (c) membersihkan dan mendaftarkan ulang listener/timer ketika dependensi berubah (`useEffect` cleanup).

Simulasi `createStaleVsFreshHandler` pada `kode/src/scope-and-this.mjs` dan `createRateLimiter` pada `kode/src/closure-patterns.mjs` memperagakan mekanisme closure di kedua sisi tersebut:

```javascript
// File: src/closure-patterns.mjs
export function createRateLimiter({ maxCalls, windowMs, nowFn = Date.now }) {
  if (!Number.isInteger(maxCalls) || maxCalls <= 0) {
    throw new RangeError('maxCalls harus bilangan bulat positif.');
  }
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new RangeError('windowMs harus angka positif.');
  }

  const timestamps = [];

  return function allowCall() {
    const now = nowFn();
    while (timestamps.length > 0 && now - timestamps[0] >= windowMs) {
      timestamps.shift();
    }
    if (timestamps.length >= maxCalls) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: windowMs - (now - timestamps[0]),
      };
    }
    timestamps.push(now);
    return {
      allowed: true,
      remaining: maxCalls - timestamps.length,
      retryAfterMs: 0,
    };
  };
}
```

### ES Modules (`import`/`export`), barrel file, dan circular dependency

Format standar resmi modul JavaScript di browser modern, Node.js, Vite, Next.js, maupun Angular adalah **[ES Modules (ESM)](../../05-lampiran/glosarium.md#esm)**. Setiap berkas `.mjs` (atau `.js` dalam paket `"type": "module"`) memiliki scope modul privat sendiri — variabel puncak file tidak pernah bocor mencemari objek global `window` maupun `globalThis`. Keunggulan terbesar ESM dibanding format CommonJS lama (`require()`) adalah strukturnya bersifat **statis pada waktu kompilasi**: seluruh daftar `import` dan `export` sudah bisa dipetakan sebelum kode dieksekusi sama sekali, memungkinkan bundler modern (Vite/Rollup/Rolldown, Turbopack, esbuild) membangun grafik dependensi lengkap dan membuang cabang kode mati secara presisi.

Empat disiplin arsitektur ESM menentukan keterawatan proyek skala besar:
- **Prioritaskan named export (`export function formatIdr(...)`) dibanding `default export`:** Named export memaksa konsistensi penamaan di seluruh aplikasi, mempermudah auto-import IDE, menyederhanakan refactoring simbol otomatis, dan mendukung static analysis lebih optimal. Saat melakukan rename simbol di ratusan file, IDE dapat memperbarui setiap pemanggil secara deterministik, berbeda dengan `default export` yang mengizinkan setiap file pemanggil memilih nama lokal berbeda sesuka hati. `default export` hanya dipakai bila konvensi framework memang mewajibkannya (misalnya `page.tsx` dan `layout.tsx` di Next.js App Router).
- **Waspadai [barrel file](../../05-lampiran/glosarium.md#barrel-file) (`index.ts` re-export massal):** Satu berkas `components/index.ts` yang melakukan `export * from './HeavyChart'; export * from './Button';` kerap menggagalkan [tree-shaking](../../05-lampiran/glosarium.md#tree-shaking) saat bundler tidak dapat membuktikan seluruh komponen lain bebas side effect, sehingga halaman login kecil ikut menyeret library grafik ratusan kilobyte ke bundle produksi. Impor komponen langsung dari berkas sumbernya atau batasi ekspor ulang secara ketat.
- **Basmi [circular dependency](../../05-lampiran/glosarium.md#circular-dependency):** Bila modul `A` mengimpor `B` dan `B` mengimpor `A`, salah satu modul masih berada di TDZ saat modul pasangannya mulai dieksekusi — sering memicu error misterius `Cannot access '...' before initialization` atau `undefined is not a function` ketika urutan impor berubah. Solusinya ialah mengekstrak tipe atau helper bersama ke modul ketiga `C` sehingga grafik impor kembali berbentuk asiklik (DAG).

Detektor siklus berbasis Depth-First Search (`detectCircularDependencies`) pada `kode/src/esm-graph.mjs` membantu menyingkap siklus impor tersebut secara otomatis:

```javascript
// File: src/esm-graph.mjs
export function detectCircularDependencies(graph) {
  const state = new Map();
  const stack = [];
  const cycles = [];

  function dfs(node) {
    state.set(node, 'visiting');
    stack.push(node);

    const deps = graph[node] ?? [];
    for (const dep of deps) {
      const depState = state.get(dep);
      if (depState === 'visiting') {
        const startIdx = stack.indexOf(dep);
        cycles.push([...stack.slice(startIdx), dep]);
      } else if (!depState) {
        dfs(dep);
      }
    }

    stack.pop();
    state.set(node, 'visited');
  }

  for (const modName of Object.keys(graph)) {
    if (!state.get(modName)) {
      dfs(modName);
    }
  }

  return {
    hasCycle: cycles.length > 0,
    cycles,
  };
}
```

## Praktik

Direktori `kode/` modul F06 menyediakan empat modul ESM murni yang mendemonstrasikan TDZ, lexical `this`, stale vs fresh closure, pola produksi closure, dan pendeteksi siklus impor.

### Langkah 1 · Telusuri reproduksi stale closure pada `src/scope-and-this.mjs`

Amati fungsi `createStaleVsFreshHandler` pada `kode/src/scope-and-this.mjs`:

```javascript
// File: src/scope-and-this.mjs
export function createStaleVsFreshHandler(initialCount = 0) {
  const store = { count: initialCount };

  const staleSnapshot = store.count;
  const clickStale = () => {
    store.count = staleSnapshot + 1;
    return store.count;
  };

  const clickFresh = () => {
    store.count = store.count + 1;
    return store.count;
  };

  return {
    clickStale,
    clickFresh,
    getCount: () => store.count,
  };
}
```

Perhatikan perbedaannya: `clickStale` terus menambah `1` ke atas angka mati `staleSnapshot` yang hanya dibaca sekali pada saat inisialisasi fungsi, sedangkan `clickFresh` selalu merujuk properti `store.count` terbaru setiap kali fungsi dijalankan.

### Langkah 2 · Jalankan demo CLI untuk mengamati seluruh skenario F06

```powershell
Set-Location .\00-fondasi\F06-javascript-1-variabel-fungsi-closure-dan-scope\kode
npm start
```

Output terminal menunjukkan tangkapan `ReferenceError` dari TDZ, pesan gagal method terlepas vs `ORD-101` dengan `.bind()` & arrow function, angka macet `1` pada `clickStale` melawan `2` pada `clickFresh`, pembatasan 2 panggilan per detik dari `createRateLimiter`, cache hit pada `createMemoizer`, serta deteksi siklus `['auth.mjs', 'session.mjs', 'auth.mjs']`.

### Langkah 3 · Jalankan automated test dan pemeriksaan lengkap modul F06

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: seluruh `10` test pada `kode/` dan seluruh suite pada `solusi/latihan-1..4` lulus sempurna hingga mencetak:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F06).
```

## Konvensi & best practice production

- **Wajibkan `const` default dan aktifkan aturan linter `prefer-const` serta `no-var`:** Menghilangkan `var` sejak hari pertama meniadakan jebakan hoisting blok dan kebocoran variabel loop selamanya.
- **Hindari membuat closure besar yang menahan objek DOM atau buffer berkapasitas megabyte tanpa pembersihan:** Selama closure listener masih menempel di event target global (`window`, `document`), mesin garbage collector tidak dapat membebaskan variabel yang tertangkap di lexical scope-nya (penyebab klasik memory leak di SPA).
- **Selalu batasi ukuran cache closure (`maxEntries`) seperti pada `createMemoizer`:** Cache tanpa batas di closure modul terus membesar sampai proses Node.js atau tab browser kehabisan memori.
- **Gunakan named export secara konsisten dan hindari barrel file berantai di paket besar:** Membantu Vite, Turbopack Next.js, serta esbuild Angular melakukan tree-shaking cepat dan menekan risiko circular dependency.

> [!IMPORTANT]
> **Di production:** bug stale closure hampir selalu menjadi penyumbang bug subtil pada fitur polling status pembayaran, timer OTP hitung mundur, dan filter tabel kompleks di aplikasi React. Mengaktifkan aturan ESLint `react-hooks/exhaustive-deps` membantu menangkap dependensi tertinggal di waktu edit kode, sementara arsitektur Signals di Angular (`signal`, `computed`) membungkus nilai ke dalam referensi reaktif agar pembacaan fungsi selalu memperoleh nilai terkini tanpa rentan snapshot lama.

## Kesalahan umum (anti-pattern)

### 1. Mengoper method kelas secara terlepas & memakai arrow function di level objek literal

Memindahkan method objek ke callback sering menghilangkan penerima `this` sehingga kode melempar error di strict mode:

```javascript
// File: src/scope-and-this.mjs (salah)
// Pseudo-code, tidak untuk dijalankan
const formatter = {
  prefix: 'ORD',
  format: () => `${this.prefix}-101`, // `this` mengarah ke lexical scope modul (undefined)!
};

setTimeout(orderService.submitOrder, 100); // `this` di dalam submitOrder menjadi undefined!
```

Akibatnya: di dalam arrow function pada objek literal, `this.prefix` gagal karena `this` modul ESM adalah `undefined`; sedangkan mengoper `orderService.submitOrder` langsung ke `setTimeout` melepaskan objek `orderService` sebagai pemanggil.

```javascript
// File: src/scope-and-this.mjs (benar)
export function demonstrateLexicalThis() {
  const formatter = {
    prefix: 'ORD',
    format(id) {
      if (!this || typeof this.prefix !== 'string') {
        throw new TypeError('Konteks `this` hilang karena method dipanggil lepas dari objek.');
      }
      return `${this.prefix}-${id}`;
    },
  };

  const detached = formatter.format;
  const bound = formatter.format.bind(formatter);
  const arrowWrapped = (id) => formatter.format(id);

  let detachedError = null;
  try {
    detached(101);
  } catch (err) {
    detachedError = err.message;
  }

  return {
    detachedError,
    boundResult: bound(101),
    arrowResult: arrowWrapped(101),
  };
}
```

> [!WARNING]
> **Jebakan:** menyambung baris fungsi arrow pada event listener DOM atau `EventEmitter` dengan menulis `.bind(this)` **di dalam pemanggilan `addEventListener` / `removeEventListener`** (misalnya `el.removeEventListener('click', this.handle.bind(this))`) akan selalu menghasilkan **referensi fungsi baru** yang berbeda dari fungsi yang didaftarkan! Akibatnya `removeEventListener` gagal mencabut listener lama dan menimbulkan memory leak. Simpan hasil `.bind(this)` atau class field arrow satu kali di konstruktor terlebih dahulu.

### 2. Mengandalkan nilai primitif tertangkap di closure untuk pembaruan berulang

```javascript
// File: src/scope-and-this.mjs (salah)
// Pseudo-code, tidak untuk dijalankan
function scheduleThreeUpdates(initialCount) {
  let count = initialCount;
  const snapshot = count;
  setTimeout(() => { count = snapshot + 1; }, 10);
  setTimeout(() => { count = snapshot + 1; }, 10); // Menimpa nilai ke 1, bukan 2!
}
```

Akibatnya: seluruh callback yang dibuat sebelum pembaruan pertama hanya melihat `snapshot === 0` dan tidak pernah menyentuh hasil update callback sebelumnya. Gunakan kotak referensi mutable atau updater fungsional (`prev => prev + 1`) supaya setiap langkah membaca keadaan terkini secara berurutan.

## Di dunia nyata

- **Pembatasan klik ganda tombol bayar & rate limiter lokal (FinCore):** Menggunakan factory closure `createOnce()` dan `createRateLimiter()` pada tombol submit transfer mencegah pengguna mengirim dua request transaksi identik dalam rentang milidetik ketika koneksi melambat.
- **Memoization kalkulasi ongkir & filter berat di browser (NusaMarket):** Membungkus kalkulator ongkos kirim dan pemfilteran katalog ke fungsi closure `createMemoizer({ maxEntries: 50 })` mempercepat respons filter UI tanpa menumbuhkan memori tanpa batas selama sesi belanja panjang.
- **Pencegahan circular dependency pada monorepo UI (AntreRapi):** Menjalankan detektor siklus pada grafik ESM di pipeline CI memutus lingkaran impor antara `auth/session` dan `api/http-client` lebih dini dengan menarik helper header bersama ke modul tersendiri `core/headers`.

## Latihan

Coba kerjakan setiap tugas berikut mandiri sebelum memeriksa implementasi rujukan dan unit test di `solusi/latihan-1` sampai `solusi/latihan-4`.

1. **[Dasar] Enkapsulasi Brankas Privat Berbasis Closure (`solusi/latihan-1`)**: bangun fungsi `createBankVault(initialBalance)` yang menjaga saldo `balance` dan array `history` tetap privat di dalam closure serta mengembalikan salinan aman saat `getHistory()` dipanggil.
   - *Kriteria selesai:* test pada `solusi/latihan-1` membuktikan `vault.balance === undefined`, penarikan melebihi saldo ditolak, dan mutasi array hasil `getHistory()` oleh pemanggil luar tidak mengubah riwayat internal.
2. **[Menengah] Reproduksi & Perbaikan Stale Closure (`solusi/latihan-2`)**: implementasikan `createBatchableCounter()` dengan dua metode: `renderBrokenActions()` (snapshot lama macet di `1`) dan `renderFixedActions()` (`setState(prev => prev + 1)` mencapai `3` saat dipanggil tiga kali berturut-turut).
   - *Kriteria selesai:* seluruh assertion pada `solusi/latihan-2` lulus membandingkan angka `1` vs `3`.
3. **[Menengah] Penyelamatan `this` pada Service Callback (`solusi/latihan-3`)**: bangun class `NotificationService` dengan tiga versi method (`notifyRegular`, `notifyViaBind`, dan class field arrow `notifyArrow`) lalu uji ketiganya ketika dilepas ke `invokeCallback(fn, payload)`.
   - *Kriteria selesai:* `notifyRegular` melempar `TypeError` saat dilepas, sedangkan `notifyViaBind` dan `notifyArrow` lulus dengan output `[WARN] Timeout` pada `solusi/latihan-3`.
4. **[Tantangan] Detektor Siklus Impor Grafik ES Modules (`solusi/latihan-4`)**: tulis fungsi `findImportCycles(adjacencyMap)` memakai DFS tiga warna (`unvisited`, `visiting`, `visited`) yang melaporkan seluruh jalur siklus impor berurutan beserta status `hasCycles`.
   - *Kriteria selesai:* DAG asiklik lolos dengan `hasCycles: false`, sedangkan grafik berantai `a -> b -> c -> a` mengembalikan `['a.mjs', 'b.mjs', 'c.mjs', 'a.mjs']` di test `solusi/latihan-4`.

## Ringkasan

- Gunakan `const` secara default, `let` bila memang berubah ikatannya, dan hindari `var`; ingat bahwa pembacaan `let`/`const` sebelum baris deklarasinya melempar `ReferenceError` karena Temporal Dead Zone.
- Nilai primitif disalin berdasarkan nilai, sedangkan objek disalin berdasarkan referensi pointer.
- Arrow function mewarisi `this` dari lexical scope pembungkusnya; simpan `.bind(this)` atau class field arrow ketika mengoper method sebagai callback atau melepas event listener.
- Closure mengikat variabel lexical lingkungan luar tetap hidup — manfaatkan untuk state privat (`rate limiter`, `memoizer`, `once`), dan cegah stale closure dengan functional updater (`prev => ...`) atau referensi objek terkini.
- Prioritaskan named export di ES Modules, waspadai barrel file massal demi keutuhan tree-shaking, dan jaga grafik impor tetap bebas circular dependency.

## Referensi resmi

- [MDN · Closures & Lexical Scoping](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures)
- [MDN · `this` Operator & Binding](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this)
- [MDN · `let` & Temporal Dead Zone (TDZ)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let#temporal_dead_zone_tdz)
- [MDN · JavaScript Modules (ES Modules)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)

---

← [F05 · Terminal, Git & GitHub workflow](../F05-terminal-git-dan-github-workflow/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F07 · JavaScript 2: object, array, immutability & prototipe](../F07-javascript-2-object-array-immutability-dan-prototipe/README.md) →
