# Bab 02: JavaScript Modern Mendalam

> **Bagian:** 01 — Fondasi Web, Bahasa & Tooling | **Level:** Pemula → Architect | **Prasyarat:** [Bab 01](./01-web-platform-dan-browser-internals.md) | **Estimasi Baca:** 40 menit

[Daftar Isi](../README.md) | [← Bab 01: Web Platform & Browser Internals](./01-web-platform-dan-browser-internals.md) | [Bab Berikutnya: TypeScript untuk Arsitektur Frontend →](./03-typescript-untuk-arsitektur-frontend.md)

---

## Mengapa Menguasai JavaScript Internals Menentukan Kualitas Kode React & Angular?

Framework datang dan berganti, tetapi 80% bug paling sulit di aplikasi React dan Angular berakar pada tiga konsep JavaScript murni: **Closure** (menimbulkan *stale closure* di `useEffect`), **Referential Equality** (membuat UI tidak ter-update atau justru re-render terus-menerus), dan **Event Loop / Async Cancellation** (menimbulkan *race condition* dan *memory leak*). Bab ini membedah fondasi tersebut agar kamu tidak sekadar menebak-nebak perilaku kode.

---

## 0. Ringkasan Cepat Sintaks ES6+ Modern

Sebelum masuk ke mekanisme mesin JavaScript, pastikan empat idiom modern ini dikuasai karena mendominasi JSX dan TypeScript sehari-hari:
- **`let` / `const` & TDZ**: Utamakan `const` secara default; `let` dan `const` bersifat *block-scoped* dan berada dalam *Temporal Dead Zone (TDZ)* sebelum deklarasi dieksekusi (tidak bisa diakses dini seperti `var`).
- **Destructuring & Rest/Spread**: `const { id, ...rest } = user;` mengekstrak field dan menyalin sisa properti tanpa mutasi.
- **Optional Chaining (`?.`) & Nullish Coalescing (`??`)**: Gunakan `count ?? 10` (hanya fallback saat `null`/`undefined`), **bukan** `count || 10` yang keliru menimpa nilai valid `0` atau `""`!

---

## 1. Execution Context, Lexical Scope & Closures

Setiap kali fungsi dijalankan, JavaScript Engine (seperti V8) menciptakan **Execution Context** baru berisi memori lokal variabel dan referensi ke lingkungan leksikal luarnya (**Outer Lexical Environment**).

**Closure** terjadi ketika sebuah fungsi tetap mengingat dan dapat mengakses variabel dari *lexical scope* tempat ia **didefinisikan**, meskipun fungsi luarnya sudah selesai dieksekusi dan keluar dari *Call Stack*.

```javascript
function createRateLimiter(maxCalls) {
  let count = 0; // Disimpan dalam closure, tidak terekspos langsung ke luar

  return function attemptAction(actionName) {
    if (count >= maxCalls) {
      return `Ditolak: ${actionName} melewati batas ${maxCalls}x`;
    }
    count += 1;
    return `Berhasil (${count}/${maxCalls}): ${actionName}`;
  };
}

const limitOtp = createRateLimiter(3);
console.log(limitOtp("Kirim OTP")); // Berhasil (1/3): Kirim OTP
console.log(limitOtp("Kirim OTP")); // Berhasil (2/3): Kirim OTP
```

### Bahaya Tersembunyi di Framework: *Stale Closure*

Di **React**, setiap kali komponen me-render ulang, seluruh fungsi komponen berjalan kembali dan menciptakan *snapshot* variabel baru. Jika sebuah callback (misal di dalam `setInterval` atau `useEffect` dengan dependency array `[]`) hanya dibuat saat render pertama, callback tersebut mengunci nilai state render pertama selamanya — itulah **stale closure**.

Di **Angular**, *Signals* (`count()`) bekerja berbeda karena `count` adalah referensi objek *getter function* yang stabil; memanggil `count()` di dalam timer atau closure selalu membaca nilai terbaru, bukan nilai primitif yang sudah membeku saat fungsi didefinisikan.

---

## 2. `this` Binding Rules & Prototype Chain

Berbeda dengan lexical scope, nilai `this` pada fungsi reguler (`function() {}`) ditentukan secara **dinamis saat fungsi dipanggil** (*call-site*), bukan saat didefinisikan:

1. **Default Binding**: Di `strict mode` (default pada ES Modules), fungsi standalone memiliki `this === undefined`.
2. **Implicit Binding**: `orderService.submit()` → `this` merujuk ke `orderService`. **Jebakan klasik**: jika method dipisah menjadi `const fn = orderService.submit; fn()`, binding `this` hilang menjadi `undefined`!
3. **Explicit Binding**: `.call(ctx, arg)`, `.apply(ctx, [arg])`, atau `.bind(ctx)` mengikat `this` secara eksplisit.
4. **`new` Binding**: Memanggil constructor dengan `new` membuat objek kosong baru yang mewarisi prototype constructor dan mengikat `this` ke objek tersebut.
5. **Arrow Function (`=>`)**: **Tidak memiliki `this` sendiri**; ia mewarisi `this` secara leksikal dari scope pembungkusnya. Ini sebabnya class service Angular atau event callback lama mengandalkan arrow function agar tidak kehilangan konteks class.

**Prototype Chain**: Pewarisan di JS berbasis *delegation*, bukan salinan class statis. Jika sebuah properti tidak ditemukan di objek, engine menelusuri `[[Prototype]]` hingga `Object.prototype` lalu `null`. Sintaks `class` di ES6 adalah *syntactic sugar* yang lebih bersih di atas mekanisme prototype ini, yang digunakan ekstensif oleh Angular untuk `Component`, `Service`, dan `Directive`.

---

## 3. Immutability, Structural Sharing & Referential Equality

JavaScript membedakan tipe data **Primitive** (`string`, `number`, `boolean`, `null`, `undefined`, `symbol`, `bigint` — dibandingkan berdasarkan **nilai**) dan **Reference** (`object`, `array`, `function`, `Map`, `Set` — dibandingkan berdasarkan **alamat memori**).

```javascript
const userA = { id: 1, profile: { role: "admin" } };
const userB = userA; // Menyalin referensi memori yang SAMA
userB.profile.role = "guest";
console.log(userA.profile.role); // "guest" -> Mutasi tidak sengaja!
console.log(Object.is(userA, userB)); // true
```

### Mengapa React & Angular Sangat Peduli Immutability?

Baik React (`Object.is` comparison pada `useState`, `memo`, dependency array) maupun Angular (`OnPush` dan `Signal` equality check) menghindari pengecekan *deep equality* secara rekursif karena terlalu mahal secara CPU pada objek besar. Keduanya mengandalkan **Referential Equality Check (`O(1)`)**: *"Apakah referensi objek berubah?"*

Jika kamu memutasi array langsung (`items.push(newItem)`) lalu memanggil `setItems(items)` atau `itemsSignal.set(items)`, alamat memori objek **masih sama**. React dan Angular Signal menganggap tidak ada perubahan dan **melewatkan update UI**!

### Structural Sharing vs Deep Clone

- **Spread (`{ ...obj, name: "Baru" }`) / Array non-mutatif (`.map`, `.filter`, `.toSorted()`)**: Melakukan *shallow copy* dengan **structural sharing**. Node yang tidak berubah tetap memakai referensi memori lama (hemat RAM dan membantu memoization sub-komponen yang tidak terdampak).
- **`structuredClone(obj)`**: API browser modern untuk *deep copy* sejati (mendukung nested object, `Date`, `Map`, `Set`, `RegExp`), tetapi menghasilkan referensi baru di seluruh tingkat sehingga memutus *structural sharing*, serta **melempar `DataCloneError`** jika objek mengandung fungsi, DOM node, atau `Symbol` dan menghapus prototype class custom.

---

## 4. Event Loop: Call Stack, Microtasks, Macrotasks & Render Frame

JavaScript di main thread browser bersifat **single-threaded**: hanya satu baris kode JS yang berjalan pada satu waktu. Asinkronisitas dicapai melalui kerja sama **Call Stack**, **Web APIs** (timer, `fetch`, DOM events), dan antrean tugas (**Task Queues**).

```mermaid
flowchart TD
    CS["Call Stack (Eksekusi Sinkron)"]
    WA["Web APIs (fetch, setTimeout, DOM Events)"]
    MQ["Microtask Queue (Promise.then, await, queueMicrotask)"]
    TQ["Macrotask / Task Queue (setTimeout, UI Events, MessageChannel)"]
    RF{"Waktunya Render Frame? (VSync ~16.6ms)"}

    CS -- "Panggil Timer / Network / DOM API" --> WA
    CS -- "Promise.resolve().then / queueMicrotask" --> MQ
    WA -- "Callback Timer / I/O Selesai" --> TQ
    CS -- "Call Stack Kosong" --> MQ
    MQ -- "Kuras SEMUA Microtask sampai habis" --> RF
    RF -- "Ya -> Render (Style, Layout, Paint)" --> TQ
    RF -- "Belum -> Lanjut ke Antrean Task" --> TQ
    TQ -- "Ambil SATU Macrotask" --> CS
```

### Aturan Emas Urutan Eksekusi

1. Semua kode sinkron di **Call Stack** diselesaikan lebih dulu.
2. Begitu Call Stack kosong, Event Loop menguras **seluruh** antrean **Microtask Queue** (`Promise.then`, lanjutan setelah `await`, `queueMicrotask`) hingga benar-benar kosong — termasuk microtask baru yang ditambahkan di tengah pengurasan.
3. Jika sudah tiba *rendering opportunity* (VSync ~60Hz = 16.6ms) dan tidak terblokir, browser menjalankan **Render Frame** (`requestAnimationFrame` → Style → Layout → Paint).
4. Setelah itu, Event Loop mengambil **satu** tugas dari **Macrotask Queue** (`setTimeout`, `setInterval`, click event), menjalankannya di Call Stack, lalu kembali menguras seluruh Microtask Queue.

```javascript
console.log("1. Sinkron Awal");

setTimeout(() => console.log("4. Macrotask (setTimeout)"), 0);

Promise.resolve().then(() => {
  console.log("3. Microtask (Promise)");
});

console.log("2. Sinkron Akhir");
// Urutan pasti: 1 -> 2 -> 3 -> 4
```

> **Peringatan Arsitektur**: Jika sebuah fungsi rekursif terus menjadwalkan `Promise.resolve().then(...)` tanpa henti (*Microtask Starvation*), browser **tidak akan pernah mencapai fase Render Frame atau Macrotask**. Tab browser akan membeku total.

---

## 5. Async Modern: Promises, `async/await` & `AbortController`

`async/await` adalah sintaks yang lebih bersih di atas `Promise`, namun **tidak membuat kode menjadi sinkron**. Eksekusi di dalam fungsi `async` berhenti sementara pada keyword `await`, menyerahkan kendali ke Event Loop, dan melanjutkan sisanya sebagai *microtask* setelah Promise selesai.

### Pola Wajib: Pembatalan Request (`AbortController`)

Dalam UI modern, pengguna sering berpindah halaman atau mengetik filter baru sebelum request API sebelumnya selesai. Tanpa pembatalan, request lama bisa menimpa hasil terbaru (**race condition**) atau membuang bandwidth.

```javascript
async function fetchProductDetail(productId, signal) {
  const response = await fetch(`/api/products/${productId}`, { signal });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}

// Simulasi: user mengganti pilihan produk dengan cepat
const controller = new AbortController();
fetchProductDetail("sku-101", controller.signal).catch((err) => {
  if (controller.signal.aborted || err.name === "AbortError") {
    console.info("Request sku-101 dibatalkan secara bersih.");
    return;
  }
  console.error("Error asli:", err);
});

// User langsung pindah ke sku-102 -> batalkan request sebelumnya
controller.abort();
```

### Orkestrasi Promise Paralel

- **`Promise.all([p1, p2])`**: Menjalankan secara paralel dan *fail-fast* (langsung reject jika salah satu gagal). Cocok ketika semua data wajib ada.
- **`Promise.allSettled([p1, p2])`**: Menunggu semua selesai baik sukses (`fulfilled`) maupun gagal (`rejected`). Ideal untuk dashboard multi-widget di mana kegagalan satu widget tidak boleh meruntuhkan halaman.
- **`Promise.race([p1, p2])` vs `AbortSignal.timeout(ms)`**: `Promise.race` berguna untuk lomba Promise, tetapi untuk timeout HTTP gunakan **`AbortSignal.timeout(5000)`** (digabung dengan `AbortSignal.any(...)`) karena `Promise.race` *tidak membatalkan* koneksi `fetch()` di latar belakang!

---

## 6. Functional Programming, ES Modules & Memory Management

### Functional Programming di Frontend

Framework modern sangat dipengaruhi paradigma fungsional:
- **Pure Function**: Dengan input sama selalu menghasilkan output sama tanpa *side effect* (tidak mengubah variabel global, DOM, atau API luar). Ini menjadi fondasi reducer (React `useReducer`/Redux), `computed` (Angular Signals), dan Pure Pipes.
- **Higher-Order Functions & Immutability**: Mengolah data menggunakan `.map()`, `.filter()`, `.reduce()`, `.some()`, `.every()`, dan metode non-mutatif ES2023+ seperti `.toSorted()`, `.toReversed()`, `.with()` alih-alih `.sort()` dan `.splice()` yang memutasi array asal.

### ES Modules (`import`/`export`), Tree-Shaking & Dynamic `import()`

ES Modules (ESM) bersifat **statis** (struktur `import`/`export` bisa dianalisis saat *build time* tanpa mengeksekusi kode), berbeda dengan CommonJS (`require()`) yang dinamis. Sifat statis inilah yang memungkinkan bundler seperti Vite dan Angular CLI melakukan **Tree-Shaking** — membuang fungsi yang di-export library namun tidak pernah di-import aplikasi kamu. Untuk memecah bundle (*Code Splitting*), JavaScript menyediakan **`import("./heavy-chart.js")`** (Dynamic Import) yang mengembalikan `Promise` dan dimuat *on-demand* di balik `React.lazy` maupun Angular `loadComponent`.

### Memory Leaks & Propagasi Error Asinkron

- **Akar Memory Leak di SPA**: Listener global (`window.addEventListener`), `setInterval`, `WebSocket`, atau referensi DOM terlepas (*detached DOM nodes*) yang masih dipegang oleh closure tidak pernah dikumpulkan oleh Garbage Collector saat komponen hilang. Gunakan `WeakMap` / `WeakSet` untuk metadata berumur objek, dan selalu kembalikan fungsi cleanup.
- **Error Asinkron**: Blok `try { setTimeout(() => { throw new Error("X"); }, 0); } catch {}` **tidak akan pernah menangkap error** karena callback timer berjalan pada Call Stack baru! Tangkap error asinkron di dalam fungsi `async` (`await`) atau `.catch()`, dan bungkus konteks error dengan `throw new Error("Gagal muat profil", { cause: err })`.

---

## 7. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Mutasi State & Stale Closure dalam Timer

```javascript
// BAD: Mutasi langsung + menangkap state lama dalam closure
function createCartManagerBad() {
  let cart = { items: [], total: 0 };

  function addItem(item) {
    cart.items.push(item); // Mutasi in-place! Referensi `cart` tetap sama.
    cart.total += item.price;
    return cart;
  }

  function scheduleLogger() {
    const snapshotTotal = cart.total; // Mengunci nilai primitif saat ini
    setTimeout(() => {
      // Meskipun cart bertambah sebelum 2 detik, output tetap snapshotTotal lama!
      console.log("Total (stale):", snapshotTotal);
    }, 2000);
  }

  return { addItem, scheduleLogger, getCart: () => cart };
}

// GOOD: Pembaruan immutable (structural sharing) + membaca sumber kebenaran terkini
function createCartManagerGood() {
  let cart = { items: [], total: 0 };

  function addItem(item) {
    cart = {
      items: [...cart.items, item],
      total: cart.total + item.price,
    };
    return cart;
  }

  function scheduleLogger() {
    const timerId = setTimeout(() => {
      console.log("Total terkini:", cart.total);
    }, 2000);
    return () => clearTimeout(timerId); // Kembalikan fungsi cleanup!
  }

  return { addItem, scheduleLogger, getCart: () => cart };
}
```

### Kasus 2: Sequential Waterfall vs Parallel `Promise.allSettled`

```javascript
// BAD: Sequential waterfall — total waktu tunggu = waktu(A) + waktu(B) + waktu(C)
async function loadDashboardBad(userId) {
  const profile = await fetch(`/api/users/${userId}`).then((r) => r.json());
  const orders = await fetch(`/api/users/${userId}/orders`).then((r) => r.json());
  const promos = await fetch(`/api/promos`).then((r) => r.json());
  return { profile, orders, promos };
}

// GOOD: Paralel + validasi response.ok + resilien terhadap kegagalan sebagian + AbortSignal
async function fetchJson(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} untuk ${url}`);
  }
  return res.json();
}

async function loadDashboardGood(userId, signal) {
  const [profileRes, ordersRes, promosRes] = await Promise.allSettled([
    fetchJson(`/api/users/${userId}`, signal),
    fetchJson(`/api/users/${userId}/orders`, signal),
    fetchJson(`/api/promos`, signal),
  ]);

  if (profileRes.status === "rejected") {
    throw profileRes.reason; // Data profil kritikal; gagalkan halaman
  }

  return {
    profile: profileRes.value,
    orders: ordersRes.status === "fulfilled" ? ordersRes.value : [],
    promos: promosRes.status === "fulfilled" ? promosRes.value : [],
  };
}
```

---

## 8. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Strategi Cloning Data, Async Orchestration & Module Export

| Keputusan Teknis | Opsi A | Opsi B | Rekomendasi & Konsekuensi |
| :--- | :--- | :--- | :--- |
| **Menyalin State Objek** | Spread / Non-mutating methods (`{...a}`, `.toSorted()`) | `structuredClone(a)` | **Default pilih Spread / Structural Sharing** untuk state UI karena cepat dan menjaga referensi node anak yang tidak berubah. Gunakan `structuredClone` hanya untuk *snapshot* form draft atau payload worker terisolasi. |
| **Async Paralel UI** | `Promise.all` | `Promise.allSettled` | Pilih **`Promise.all`** bila seluruh data wajib tersedia bersama (misal validasi checkout). Pilih **`Promise.allSettled`** untuk dashboard multi-kartu agar kegagalan 1 endpoint non-kritis tidak memblokir seluruh halaman. |
| **Struktur Export Modul** | *Named Exports* (`export function formatIDR`) | *Barrel Re-export All* (`export * from './utils'`) | **Utamakan Named Exports langsung**. Hindari barrel file terlalu dalam yang mengumpulkan ratusan modul karena sering menghambat *tree-shaking* dan memicu *circular dependency*. |

---

## 9. Cek Pemahaman & Mini-Challenge

1. **Prediksi Event Loop**: Jika ada 100 `Promise.resolve().then(...)` berantai, 1 `setTimeout(fn, 0)`, dan 1 `requestAnimationFrame(paintFn)`, jelaskan mengapa seluruh 100 microtask pasti selesai *pertama*, tetapi urutan akhir antara `setTimeout(fn, 0)` dan `requestAnimationFrame` bersifat non-deterministik tergantung jadwal VSync browser! Apa pula risiko *Microtask Starvation*?
2. **Immutability & Referential Equality Debug**: Mengapa memanggil `Array.prototype.sort()` langsung pada array state menyebabkan UI React tidak me-render ulang urutan baru? Bandingkan dengan `.toSorted()`, lalu jelaskan terpisah bagaimana *Stale Closure* terjadi jika `setInterval` di React menangkap state lama.
3. **Mini-Challenge (Bridge ke [Lab 1](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Buatlah fungsi `fetchWithTimeoutAndCancel(url, timeoutMs, externalSignal)` yang menggabungkan dua `AbortSignal` (atau `AbortSignal.any`) agar request otomatis batal baik ketika timeout habis maupun ketika komponen/pengguna membatalkannya lebih dulu.

---

[Daftar Isi](../README.md) | [← Bab 01: Web Platform & Browser Internals](./01-web-platform-dan-browser-internals.md) | [Bab Berikutnya: TypeScript untuk Arsitektur Frontend →](./03-typescript-untuk-arsitektur-frontend.md)
