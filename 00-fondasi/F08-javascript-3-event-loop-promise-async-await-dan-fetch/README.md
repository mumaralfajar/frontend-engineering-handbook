# F08 · JavaScript 3: Event Loop, Promise, `async`/`await` & `fetch`

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±5 jam
>
> **Prasyarat:** [F07 · JavaScript 2: object, array, immutability & prototipe](../F07-javascript-2-object-array-immutability-dan-prototipe/README.md)

Di dunia frontend, hampir tidak ada fitur menarik yang berjalan serba sinkron: memuat data profil dari backend, mengetik kotak pencarian autocomplete, mengirim pembayaran dengan retry aman, hingga membatalkan permintaan jaringan ketika pengguna berpindah halaman dalam milidetik. Tanpa pemahaman mendalam tentang [Event Loop](../../05-lampiran/glosarium.md#event-loop), [Promise combinator](../../05-lampiran/glosarium.md#promise-combinator), perilaku `fetch()` yang diam-diam meloloskan status HTTP error, serta pembatalan via [`AbortController`](../../05-lampiran/glosarium.md#abort-controller), aplikasi React, Next.js, maupun Angular cepat dilanda [race condition](../../05-lampiran/glosarium.md#race-condition) dan data kedaluwarsa di layar. Modul ini membedah model konkurensi single-threaded JavaScript serta pola komunikasi jaringan yang tangguh.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Memetakan aliran eksekusi JavaScript melintasi [Call Stack](../../05-lampiran/glosarium.md#call-stack), Web APIs, [Microtask Queue](../../05-lampiran/glosarium.md#microtask-queue), [Macrotask Queue](../../05-lampiran/glosarium.md#macrotask), dan siklus Render Frame browser.
2. Memilih kombinasi [Promise combinator](../../05-lampiran/glosarium.md#promise-combinator) tepat (`Promise.all`, `Promise.allSettled`, `Promise.race`, `Promise.any`) serta menghindari eksekusi `await` berurutan yang memperlambat aplikasi.
3. Membungkus `fetch()` produksi agar memeriksa `!res.ok`, menerapkan batas timeout, dan membatasi retry eksponensial khusus pada kesalahan transien (`429`, `5xx`, gangguan jaringan) tanpa pernah mengulang error klien `4xx`.
4. Menggunakan [`AbortController`](../../05-lampiran/glosarium.md#abort-controller) dan `AbortSignal.any()` untuk membatalkan request usang dan memberantas [race condition](../../05-lampiran/glosarium.md#race-condition) UI.

## Konsep

### Masalah yang diselesaikan

Empat kesalahan pemrograman asinkron berikut paling sering menyebabkan bug acak yang hanya muncul ketika jaringan pengguna lambat atau server sedang sibuk:

- **UI kosong atau stuck di layar error karena `fetch()` dianggap me-reject saat `404`/`500`:** Developer membungkus `await fetch('/api/orders')` di dalam `try/catch` lalu langsung memanggil `await res.json()`. Faktanya `fetch()` hanya me-reject saat jaringan terputus atau request dibatalkan — respons `404 Not Found` atau `500 Internal Server Error` tetap masuk ke cabang `try` dengan `res.ok === false`, membuat parser JSON crash pada halaman HTML error!
- **Hasil ketikan lama menimpa hasil ketikan terbaru (race condition autocomplete):** Pengguna mengetik `"ko"` (request lambat 400 ms) lalu cepat menambah huruf menjadi `"kopi"` (request cepat 80 ms). Hasil `"kopi"` datang lebih dulu dan me-render daftar produk kopi, tetapi 320 ms kemudian respons `"ko"` yang terlambat tiba menimpa layar pengguna dengan hasil salah.
- **`await` beruntun di tempat yang seharusnya paralel (network waterfall):** Menulis `const user = await fetchUser(); const cart = await fetchCart();` memaksa request kedua menunggu request pertama tuntas sepenuhnya padahal keduanya tidak saling bergantung, menggandakan waktu muat halaman dua kali lipat.
- **Satu widget gagal merobohkan satu halaman penuh:** Memanggil `Promise.all([loadSaldo(), loadPromo(), loadKurs()])` langsung me-reject keseluruhan dashboard ketika layanan promo tersendat 503, padahal informasi saldo utama berhasil dimuat sempurna.

Dengan memahami Event Loop, combinator yang tepat, wrapper HTTP ketat, serta `AbortController`, keempat problem di atas terselesaikan bersih di lapisan fondasi.

### Call Stack, Web APIs, Microtask Queue, Macrotask Queue, & Render Frame

Walaupun JavaScript mengeksekusi kode kita secara berurutan pada satu main thread, browser dan Node.js sanggup menunggu ribuan timer dan koneksi jaringan bersamaan karena **tugas tunggu asinkron didelegasikan ke lapisan Web APIs / libuv di luar Call Stack.**

Siklus [Event Loop](../../05-lampiran/glosarium.md#event-loop) mengikuti aturan prioritas sangat ketat:
1. Seluruh kode sinkron pada frame aktif dijalankan hingga **[Call Stack](../../05-lampiran/glosarium.md#call-stack)** benar-benar kosong.
2. Segera setelah Call Stack kosong, Event Loop **menguras seluruh [Microtask Queue](../../05-lampiran/glosarium.md#microtask-queue) (`Promise.then`, lanjutan setelah `await`, `queueMicrotask`) hingga antrean microtask kosong melompong** — termasuk microtask baru yang baru didaftarkan di dalam callback microtask yang sedang berjalan!
3. Bila tiba jadwal penyegaran layar (~16,6 ms pada monitor 60Hz), browser menjalankan **Render Frame** (`requestAnimationFrame`, Layout, Paint, Composite).
4. Event Loop mengambil **satu** tugas dari **[Macrotask Queue](../../05-lampiran/glosarium.md#macrotask)** (`setTimeout`, `setInterval`, event DOM atau I/O), menjalankannya di Call Stack, lalu kembali menguras Microtask Queue pada langkah 2.

```mermaid
flowchart TB
    CS["Call Stack (eksekusi kode sinkron)"] -->|selesai & kosong| MIC["Microtask Queue: Promise.then, await, queueMicrotask (dikuras sampai habis)"]
    MIC -->|bila jadwal frame tiba| REN["Render Frame: Layout, Paint, Composite"]
    REN --> MAC["Macrotask Queue: ambil 1 tugas setTimeout / UI event"]
    MAC --> CS
```

Konsekuensi langsungnya penting pada desain responsivitas UI: membanjiri `Promise.resolve().then(...)` dalam loop rekursif tanpa jeda (**microtask starvation**) menahan browser masuk ke tahap Render Frame maupun memproses klik tombol pengguna karena antrean microtask tidak pernah kosong! Begitu pula menjalankan fungsi sinkron berdurasi ratusan milidetik langsung di Call Stack (**long task** di atas 50 ms) menunda eksekusi callback animasi maupun input ketikan, merusak metrik Interaction to Next Paint (INP). Jika Anda perlu memecah pemrosesan ribuan baris data ringan tanpa Worker, selingi eksekusi dengan `await yieldToMacrotask()` (`setTimeout(resolve, 0)`) agar Event Loop sempat menutup putaran, menggambar frame UI, dan menyerap klik tombol batal pengguna; sedangkan untuk tugas komputasi berat terus-menerus gunakan Web Worker sebagaimana dibahas pada modul F09.

Perhatikan pula posisi khusus `requestAnimationFrame(cb)`: callback di dalamnya dijalankan browser **tepat sebelum tahap Render Frame** (berada di jalur visual yang disinkronkan dengan refresh rate layar 60Hz atau 120Hz), bukan di antrean `setTimeout`. Menggunakan `setTimeout(animate, 16)` untuk animasi manual berisiko bergeser tidak selaras terhadap penyegaran layar, sedangkan `requestAnimationFrame` selalu dieksekusi sekali tepat sebelum Layout dan Paint berjalan.

Implementasi di `kode/src/event-loop-order.mjs` memperlihatkan urutan eksekusi nyatanya:

```javascript
// File: src/event-loop-order.mjs
export function traceExecutionOrder() {
  return new Promise((resolve) => {
    const timeline = [];
    timeline.push('1:sync-start');

    setTimeout(() => {
      timeline.push('6:macrotask-setTimeout-0');
      resolve(timeline);
    }, 0);

    queueMicrotask(() => {
      timeline.push('3:queueMicrotask');
    });

    Promise.resolve().then(() => {
      timeline.push('4:promise-then-1');
      Promise.resolve().then(() => {
        timeline.push('5:promise-then-nested');
      });
    });

    timeline.push('2:sync-end');
  });
}
```

Perhatikan bahwa `5:promise-then-nested` — walaupun baru dibuat saat callback microtask `4` berjalan — tetap selesai lebih dahulu sebelum `6:macrotask-setTimeout-0`!

### Promise combinator (`all`, `allSettled`, `race`, `any`) & pola `async`/`await` bersih

Fungsi `async` selalu mengembalikan sebuah `Promise`, dan kata kunci `await` hanyalah gula sintaks untuk menjeda kelanjutan sisa fungsi tersebut ke dalam Microtask Queue sampai `Promise` target selesai (`fulfilled` atau `rejected`).

Jangan pernah menyusun beberapa request independen secara seri (`await a(); await b();`). Jalankan secara konkuren dan pilih [Promise combinator](../../05-lampiran/glosarium.md#promise-combinator) yang paling sesuai kontrak kegagalan fitur Anda:

| Combinator | Kapan resolve? | Kapan reject? | Kasus UI ideal |
|---|---|---|---|
| **`Promise.all(list)`** | Semua promise sukses. | **Langsung** begitu 1 promise gagal (fail-fast). | Memuat data wajib yang semuanya diperlukan sebelum form dapat dibuka. |
| **`Promise.allSettled(list)`** | Selalu resolve dengan array `{ status: 'fulfilled' \| 'rejected', ... }` setelah semuanya selesai. | Tidak pernah reject. | Mengisi dashboard multi-widget independen agar 1 widget error tetap menampilkan widget lain. |
| **`Promise.race(list)`** | Mengikuti promise pertama apa pun yang selesai terlebih dahulu (baik sukses **maupun** gagal). | Bila pemenang pertama me-reject lebih dulu. | Menerapkan pembatalan timeout (`Promise.race([task, timeoutReject])`). |
| **`Promise.any(list)`** | Segera resolve begitu ada **1** promise pertama yang **sukses**, mengabaikan error awal dari peserta lain. | Hanya jika **seluruh** promise gagal (`AggregateError`). | Mengambil hasil tercepat dari beberapa server CDN mirror cadangan. |

Agar perolehan latensi paralel terlihat konkret, bandingkan skenario memuat dua resource independen (`/api/profile` 400 ms dan `/api/cart` 300 ms):

- **Eksekusi serial waterfall (salah untuk data independen):** `const p = await fetchProfile(); const c = await fetchCart();` memakan total waktu `400 ms + 300 ms = 700 ms` karena request kedua baru dimulai setelah yang pertama pulang.
- **Eksekusi konkuren paralel:** `const [p, c] = await Promise.all([fetchProfile(), fetchCart()]);` mengirim kedua request di tick yang sama sehingga total waktu turun ke `max(400 ms, 300 ms) = 400 ms`.
- **Waspadai lupa `await` di dalam `try { return ... }`:** Menulis `try { return fetchJson(url); } catch (err) { ... }` langsung mengembalikan Promise mentah tanpa mencegat penolakan di `catch` lokal! Apabila fungsi wajib menangani atau memperkaya error sebelum mengembalikannya, tuliskan **`return await fetchJson(url);`** di dalam blok `try` dan letakkan pembersihan state loading (`isLoading = false`) di blok **`finally`** agar UI tidak pernah tersangkut pada spinner selamanya saat error terjadi.

Fungsi `loadDashboardWidgets` di `kode/src/promise-combinators.mjs` menunjukkan penerapan `Promise.allSettled` untuk ketahanan parsial:

```javascript
// File: src/promise-combinators.mjs
export async function loadDashboardWidgets(loaders) {
  const entries = Object.entries(loaders);
  const settled = await Promise.allSettled(entries.map(([, fn]) => fn()));

  const succeeded = {};
  const failed = {};

  entries.forEach(([name], idx) => {
    const outcome = settled[idx];
    if (outcome.status === 'fulfilled') {
      succeeded[name] = outcome.value;
    } else {
      failed[name] = outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
    }
  });

  return { succeeded, failed };
}
```

### Fetch API, error handling `4xx`/`5xx`, backoff retry, & `AbortController`

Sesuai standar Fetch WHATWG, sebuah panggilan `fetch(url)` **hanya me-reject Promise jika terjadi kegagalan jaringan level transpor (DNS gagal, koneksi terputus, diblokir CORS di browser) atau dibatalkan via `AbortSignal`**. Server yang membalas status `400`, `401`, `404`, `429`, atau `500` tetap dianggap respons HTTP valid sehingga `fetch()` me-resolve normal — Anda **wajib** memeriksa `!res.ok` secara eksplisit.

Selanjutnya dalam merancang ketahanan panggilan HTTP produksi, gabungkan tiga praktik wajib berikut:
1. **Periksa `!res.ok` dan lempar error terstruktur (`HttpError`):** Simpan properti `status`, `url`, dan `payload` ter-parse agar caller dapat membedakan `404` (tampilkan halaman kosong ramah) terhadap `401` (arahkan ulang ke login) maupun `503` (tawarkan coba lagi).
2. **Beri batas timeout & kombinasikan sinyal pembatalan memakai `AbortSignal.any([userSignal, AbortSignal.timeout(timeoutMs)])`:** Tanpa batas timeout, tab browser atau server SSR dapat menumpuk puluhan koneksi menggantung selama menit ketika backend melambat. Membedakan alasan pembatalan sangat penting di UI: apabila `userSignal.aborted` bernilai `true`, jangan nyalakan toast error karena pengguna sendiri yang membatalkan pencarian atau berpindah rute; sebaliknya bila pembatalan dipicu `AbortSignal.timeout()` (`err.name === 'TimeoutError'`), beritahu pengguna bahwa jaringan melambat dan tawarkan tombol coba lagi.
3. **Terapkan exponential backoff retry HANYA untuk kesalahan sementara dan HENTIKAN seketika saat di-abort:** Hanya status `429` (rate limit), `5xx` (server error sementara), serta kegagalan koneksi/timeout jaringan yang layak dicoba ulang dengan jeda mengganda (`20ms -> 40ms -> 80ms`), sering dilengkapi komponen acak kecil (**jitter**) di production agar ribuan klien yang gagal serentak tidak memukul kembali server pada milidetik yang sama persis. Mengulang request `400 Bad Request` atau `404 Not Found` tiga kali adalah pemborosan sia-sia, sedangkan mencoba ulang mutasi `POST` pembayaran hanya aman apabila endpoint dilengkapi header `Idempotency-Key`!
4. **Cegah [race condition](../../05-lampiran/glosarium.md#race-condition) menggunakan [`AbortController`](../../05-lampiran/glosarium.md#abort-controller):** Setiap kali komponen di-unmount atau input pencarian berubah, panggil `controller.abort()` pada request lama agar koneksi TCP lama langsung ditutup browser sekaligus mengabaikan payload lambat yang telanjur mendarat terlambat.

Implementasi `HttpError`, `fetchJson`, dan `createLatestSearchController` di `kode/src/http-client.mjs` mengimplementasikan seluruh kontrak di atas secara langsung:

```javascript
// File: src/http-client.mjs
export class HttpError extends Error {
  constructor(status, url, payload = null) {
    super(`HTTP ${status} saat mengakses ${url}`);
    this.name = 'HttpError';
    this.status = status;
    this.url = url;
    this.payload = payload;
  }
}

export async function fetchJson(
  url,
  { method = 'GET', headers = {}, body, timeoutMs = 5000, signal, fetchImpl = fetch } = {},
) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError('timeoutMs harus angka positif.');
  }

  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  const res = await fetchImpl(url, {
    method,
    headers: { Accept: 'application/json', ...headers },
    body,
    signal: combinedSignal,
  });

  const text = await res.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    throw new HttpError(res.status, url, parsed);
  }

  return parsed;
}
```

## Praktik

Pada direktori `kode/` modul F08 tersedia server mock HTTP terisolasi (`src/mock-api.mjs`), penjelajah urutan Event Loop (`src/event-loop-order.mjs`), kumpulan combinator (`src/promise-combinators.mjs`), serta klien HTTP tahan banting (`src/http-client.mjs`).

### Langkah 1 · Bedah pelindung race condition pada `src/http-client.mjs`

Amati fungsi `createLatestSearchController` di `kode/src/http-client.mjs`:

```javascript
// File: src/http-client.mjs
export function createLatestSearchController(requestFn = fetchJson) {
  let currentController = null;

  return {
    async search(url, options = {}) {
      if (currentController) {
        currentController.abort(new DOMException('Dibatalkan oleh pencarian terbaru', 'AbortError'));
      }
      const controller = new AbortController();
      currentController = controller;

      try {
        const data = await requestFn(url, { ...options, signal: controller.signal });
        return { aborted: false, data };
      } catch (err) {
        if (err?.name === 'AbortError' && controller.signal.aborted) {
          return { aborted: true, data: null };
        }
        throw err;
      } finally {
        if (currentController === controller) {
          currentController = null;
        }
      }
    },
    cancelPending() {
      if (currentController) {
        currentController.abort(new DOMException('Pencarian dibatalkan manual', 'AbortError'));
        currentController = null;
      }
    },
  };
}
```

Setiap panggilan `.search()` segera membatalkan controller sebelumnya apabila belum selesai, dan memeriksa `controller.signal.aborted` di blok `catch` agar pembatalan yang memang disengaja dikembalikan sebagai `{ aborted: true, data: null }` alih-alih menyalakan banner error palsu di layar pengguna.

### Langkah 2 · Jalankan mock server lokal & uji endpoint `flaky` serta `search`

Buka dua terminal pada folder `kode/` modul F08. Di terminal pertama nyalakan mock server:

```powershell
Set-Location .\00-fondasi\F08-javascript-3-event-loop-promise-async-await-dan-fetch\kode
npm start
```

Di terminal kedua, amati bagaimana `/api/flaky` membalas status `503` dua kali pertama sebelum pulih `200 OK` pada panggilan ketiga, serta bagaimana `/api/status/404` tetap mengembalikan JSON dengan status `404` dan memicu `HttpError` pada wrapper klien kita:

```powershell
# PowerShell (di Bash gunakan `curl` tanpa `.exe`)
curl.exe -i "http://127.0.0.1:3108/api/flaky?key=uji&failTimes=2"
curl.exe -i "http://127.0.0.1:3108/api/flaky?key=uji&failTimes=2"
curl.exe -i "http://127.0.0.1:3108/api/flaky?key=uji&failTimes=2"
curl.exe -i "http://127.0.0.1:3108/api/search?q=kopi&delay=300"
```

Saat bereksperimen dengan `/api/search?q=kopi&delay=300`, perhatikan pula bila Anda mengirim parameter `delay` di luar batas valid (misalnya `delay=abc` atau angka negatif), server langsung menolak cepat dengan status `400 Bad Request` — mensimulasikan kesalahan validasi klien yang tidak pernah boleh di-retry oleh UI Anda. Hentikan server dengan `Ctrl+C`.

### Langkah 3 · Jalankan seluruh automated test dan pemeriksaan modul F08

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: seluruh `11` test integrasi dan unit pada `kode/` ditambah `solusi/latihan-1..4` lulus sempurna dengan penutup:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F08).
```

## Konvensi & best practice production

- **Selalu pasangkan `AbortController` pada request di dalam lifecycle komponen (`useEffect`, `rxResource` / `takeUntilDestroyed`):** Jangan biarkan komponen yang sudah ditutup memperbarui state setelah response jaringan terlambat tiba; pastikan juga handler `catch` memeriksa `err.name === 'AbortError'` agar pembatalan navigasi normal pengguna tidak dilaporkan secara keliru sebagai insiden ke layanan telemetry error (Sentry/OpenTelemetry).
- **Waspadai unhandled Promise rejection di skrip latar dan event listener:** Setiap fungsi `async` yang dipasang ke listener klik UI atau timer wajib menutup alur error dengan blok `try/catch` atau `.catch(...)` tingkat akhir, sebab penolakan Promise yang lolos tanpa penangkap di Node.js langsung mematikan proses server SSR.
- **Berikan batas timeout eksplisit di setiap request klien dan SSR:** Gunakan `AbortSignal.timeout()` yang digabung dengan sinyal pembatalan pengguna melalui `AbortSignal.any()`.
- **Hindari `await` di dalam `for` atau `.forEach()`:** Loop `array.forEach(async ...)` tidak menunggu seluruh promise selesai dan membuang unhandled rejection diam-diam! Gunakan `Promise.all` atau `Promise.allSettled` (atau batasi konkurensi ke `3–5` paralel jika memanggil ratusan endpoint sekaligus supaya tidak menghabiskan port atau memicu rate limit backend).
- **Bersihkan timer pada `Promise.race`:** Selalu panggil `clearTimeout` pada blok `.finally()` (atau gunakan `AbortSignal.timeout`) supaya timer mengambang tidak menahan proses Node.js atau membocorkan memori browser.

> [!IMPORTANT]
> **Di production:** me-retry operasi mutasi (`POST /api/transfer`, `POST /api/checkout`) secara otomatis ketika respons timeout berisiko memotong saldo atau membuat dua pesanan ganda kecuali server mendukung dan menerima header **Idempotency-Key** unik yang sama antar-percobaan ulang. Di sisi klien, pisahkan kebijakan retry ketat hanya untuk request idempoten (`GET`, `HEAD`, `PUT`, atau `POST` yang membawa kunci idempotensi).

## Kesalahan umum (anti-pattern)

### 1. Mempercayai `fetch()` akan masuk `catch` pada `404`/`500` & membiarkan request waterfall

```javascript
// File: src/http-client.mjs (salah)
// Pseudo-code, tidak untuk dijalankan
async function loadBrokenProfile() {
  try {
    const res = await fetch('/api/profile');
    return await res.json(); // Jika server membalas HTML 502 Bad Gateway, errornya justru SyntaxError JSON!
  } catch (err) {
    console.error('Gagal jaringan atau parse JSON membingungkan:', err);
  }
}
```

Akibatnya: aplikasi salah mengira bug parsing sebagai error autentikasi, dan developer kesulitan membedakan apakah pengguna kehilangan internet atau server mengembalikan status `403` / `503`.

```javascript
// File: src/http-client.mjs (benar)
export class HttpError extends Error {
  constructor(status, url, payload = null) {
    super(`HTTP ${status} saat mengakses ${url}`);
    this.name = 'HttpError';
    this.status = status;
    this.url = url;
    this.payload = payload;
  }
}

export async function fetchJson(
  url,
  { method = 'GET', headers = {}, body, timeoutMs = 5000, signal, fetchImpl = fetch } = {},
) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError('timeoutMs harus angka positif.');
  }

  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  const res = await fetchImpl(url, {
    method,
    headers: { Accept: 'application/json', ...headers },
    body,
    signal: combinedSignal,
  });

  const text = await res.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    throw new HttpError(res.status, url, parsed);
  }

  return parsed;
}
```

> [!WARNING]
> **Jebakan:** menyusun retry membabi buta `for (let i = 0; i < 5; i++)` untuk **semua** status error termasuk `401 Unauthorized` atau `429 Too Many Requests` tanpa backoff eksponensial dan jitter malah menimbulkan **retry storm** yang memperparah tumbangnya server backend saat jam sibuk! Cek predikat status (`429` dan `5xx` saja), sertakan jeda membesar eksponensial, dan hormati header `Retry-After` bila server menyertakannya.

### 2. Menggunakan `await` di dalam `forEach()` dan lupa membatalkan request pencarian lama

```javascript
// File: src/promise-combinators.mjs (salah)
// Pseudo-code, tidak untuk dijalankan
async function loadAllMenusBroken(ids) {
  const result = [];
  ids.forEach(async (id) => {
    const data = await fetchJson(`/api/menu/${id}`); // forEach langsung kembali sebelum promise selesai!
    result.push(data);
  });
  return result; // Selalu mengembalikan [] kosong!
}
```

Akibatnya: `loadAllMenusBroken` langsung me-resolve `[]` kosong sementara puluhan panggilan jaringan berjalan lepas di latar belakang tanpa penanganan error. Selalu gunakan `await Promise.all(ids.map(...))` atau `Promise.allSettled(...)`.

## Di dunia nyata

- **Ketahanan widget saldo dan riwayat (FinCore):** Halaman beranda nasabah memanggil layanan saldo, kurs valas, dan notifikasi promo lewat `Promise.allSettled`. Saat layanan promo mengalami pemeliharaan 503, saldo dan riwayat transaksi tetap tampil penuh dalam kurang dari satu detik disertai kartu promo cadangan terisolasi.
- **Kolom pencarian instan ribuan SKU (NusaMarket):** Setiap ketikan karakter pengguna memicu `AbortController.abort()` terhadap permintaan pencarian sebelumnya sebelum menjalankan permintaan baru sehingga produk yang tampil selalu sinkron dengan kata kunci terakhir, bahkan di koneksi seluler kereta api yang terputus-putus.
- **Polling status verifikasi antrean (AntreRapi):** Klien mengirim permintaan polling dengan `AbortSignal.timeout(4000)` yang dibersihkan saat pasien keluar dari layar tiket sehingga tidak ada timer atau request tertinggal memboroskan baterai ponsel.

## Latihan

Seluruh latihan berikut dilengkapi implementasi referensi dan automated test pada `solusi/latihan-1` hingga `solusi/latihan-4`. Susun percobaan Anda lebih dulu sebelum membandingkan.

1. **[Dasar] Lab Urutan Eksekusi Event Loop (`solusi/latihan-1`)**: buat `runEventLoopLab()` yang menggabungkan kode sinkron, `Promise.resolve().then(...)` dengan `queueMicrotask` bersarang di dalamnya, serta `setTimeout(..., 0)` guna membuktikan seluruh microtask terkuras habis sebelum macrotask.
   - *Kriteria selesai:* test `solusi/latihan-1` memverifikasi urutan pasti `['sync:A', 'sync:B', 'micro:promise-1', 'micro:queueMicrotask-2', 'micro:nested-from-promise', 'macro:setTimeout-1']`.
2. **[Menengah] Agregator Widget & Mirror Tercepat (`solusi/latihan-2`)**: implementasikan `aggregateWidgets(tasks)` berbasis `Promise.allSettled` dan `pickFastestSuccess(promises)` berbasis `Promise.any`.
   - *Kriteria selesai:* 1 widget gagal tidak membatalkan widget sehat pada `aggregateWidgets`, sementara `pickFastestSuccess` mengembalikan mirror sukses tercepat dan melempar `AggregateError` saat semua gagal pada test `solusi/latihan-2`.
3. **[Menengah] Wrapper `fetch` Tangguh (`solusi/latihan-3`)**: bangun `resilientFetchJson()` yang melempar `ApiHttpError` ketika `!res.ok`, me-retry `503` dan `429` dengan jeda eksponensial, tetapi berhenti pada iterasi pertama untuk `404` atau `AbortError`.
   - *Kriteria selesai:* test `solusi/latihan-3` mengonfirmasi 3 percobaan untuk kasus pulih dari 2 kali `503` dan tepat 1 percobaan tanpa retry untuk status `404`.
4. **[Tantangan] Controller Penjaga Race Condition Pencarian (`solusi/latihan-4`)**: buat `createLatestRequestRunner(executorFn)` memakai `AbortController` yang membatalkan eksekusi query sebelumnya segera saat query baru dipanggil, mengembalikan `{ canceled: true, value: null }` untuk panggilan yang dibatalkan.
   - *Kriteria selesai:* memanggil query lambat 80 ms disusul query cepat 10 ms mengembalikan `{ canceled: true, value: null }` pada pemanggilan pertama dan hasil query kedua dengan bersih di `solusi/latihan-4`.

## Ringkasan

- Event Loop menjalankan kode sinkron hingga Call Stack kosong, menguras tuntas Microtask Queue (`Promise`, `await`, `queueMicrotask`) termasuk microtask bersarang, memberi kesempatan Render Frame bila waktunya tiba, baru mengeksekusi satu Macrotask berikutnya.
- Pilih `Promise.allSettled` untuk ketahanan parsial independen, `Promise.all` saat semua hasil wajib berhasil, `Promise.any` untuk mirror tercepat, dan `Promise.race` ber-cleanup timer untuk timeout.
- `fetch()` tidak me-reject pada status `4xx`/`5xx`; periksa `!res.ok`, pasang `AbortSignal.timeout()` / `AbortSignal.any()`, dan batasi backoff retry hanya untuk error sementara (`429`, `5xx`, gangguan jaringan).
- Gunakan `AbortController` untuk membatalkan request usang dan membersihkan timer/listener agar race condition maupun memory leak di UI musnah.

## Referensi resmi

- [MDN · The Event Loop & Microtasks](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model)
- [MDN · `Promise.allSettled()`, `Promise.any()`, & Async Concurrency](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled)
- [MDN · Using the Fetch API & Checking `Response.ok`](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch)
- [MDN · `AbortController` & `AbortSignal.any()`](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)

---

← [F07 · JavaScript 2: object, array, immutability & prototipe](../F07-javascript-2-object-array-immutability-dan-prototipe/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F09 · DOM API, Event Delegation, Storage & Web Workers](../F09-dom-api-event-delegation-storage-dan-web-workers/README.md) →
