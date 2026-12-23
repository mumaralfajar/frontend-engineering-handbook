# Modul 24 · Hosting, CDN Caching & PWA Offline-First

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian V:** DevOps & operasi · **Level:** Lanjut · **Estimasi:** ±5 jam  
> **Prasyarat:** Menguasai containerization & header Nginx pada Modul 22 serta pipeline CI/CD pada Modul 23.

Modul ini membedah cara menyajikan aplikasi SPA React produksi secara cepat, aman saat rilis bergulir, dan tetap operasional ketika koneksi jaringan meja depan putus-nyambung. Anda akan merancang matriks header HTTP CDN, pemulihan `ChunkLoadError` tanpa loop, arsitektur PWA berbasis Workbox, serta antrean check-in IndexedDB yang idempoten untuk AntreRapi Console.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Merancang matriks kebijakan [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) di CDN dan Nginx yang memisahkan titik masuk aplikasi (`/index.html`, `/sw.js`), konfigurasi runtime (`/env.js`), dan aset ber-hash (`/assets/*`) dengan dukungan [ETag](../../../05-lampiran/glosarium.md#etag) dan [Vary header](../../../05-lampiran/glosarium.md#vary-header).
2. Membedakan penyebab `ChunkLoadError` akibat version skew pada rilis bergulir dari gangguan jaringan offline, lalu mengimplementasikan single-reload guard berbasis `sessionStorage`.
3. Mengonfigurasi arsitektur [PWA](../../../05-lampiran/glosarium.md#pwa) Offline-First menggunakan Web App Manifest dan aturan routing [Workbox](../../../05-lampiran/glosarium.md#workbox) (`NetworkOnly`, `NetworkFirst`, `StaleWhileRevalidate`, `CacheFirst`) beserta Background Sync untuk mutasi kritis.
4. Membuat antrean check-in lokal berbasis [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) yang membawa [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) unik dan mengklasifikasikan respons HTTP saat replay agar aman terhadap duplikasi data.
5. Men-debug dan memigrasikan [Service Worker](../../../05-lampiran/glosarium.md#service-worker) legacy yang membekukan `index.html` secara permanen tanpa menghapus cache aset modern yang masih dibutuhkan.
6. Menguji seluruh lapisan caching, pemulihan chunk, dan sinkronisasi offline secara terotomasi menggunakan Vitest 5, Testing Library, dan [MSW](../../../05-lampiran/glosarium.md#msw) 3.

## Konsep

### Masalah yang diselesaikan

Membangun container Nginx non-root (Modul 22) dan pipeline CI/CD deterministik (Modul 23) memastikan artefak aplikasi Anda selesai di-build dengan benar. Namun begitu artefak tersebut berada di belakang CDN dan dioperasikan oleh ratusan resepsionis di jaringan lapangan yang tidak ideal, dua kelas kegagalan baru segera muncul: kegagalan konsistensi rilis akibat salah aturan cache, dan kegagalan operasional meja depan ketika koneksi internet terputus tepat di tengah proses check-in pasien atau pelanggan.

Pada aplikasi SPA hasil build Vite 8, berkas JavaScript dan CSS statis memiliki content-hash di nama filenya (misalnya `/assets/index-DTEnmLLH.js`). Sebaliknya, dokumen pintu masuk selalu memiliki URL yang sama (`/index.html`), begitu pula konfigurasi runtime (`/env.js`) dan skrip kontroler offline (`/sw.js`). Jika Anda memperlakukan seluruh berkas dengan satu aturan cache seragam, Anda hanya punya dua pilihan buruk: menonaktifkan cache sepenuhnya sehingga [TTFB](../../../05-lampiran/glosarium.md#ttfb) dan biaya bandwidth membengkak, atau meng-cache terlalu agresif sehingga pengguna terjebak di versi bulan lalu serta mengalami layar putih karena `index.html` lama meminta hash JavaScript yang sudah dihapus dari server origin.

Di sisi lain, AntreRapi Console beroperasi di salon, barbershop, studio, dan klinik kecantikan (`*.antrerapi.test`) yang sering bergantung pada Wi-Fi komersial atau tethering seluler. Dalam skenario tersebut, aplikasi tidak boleh sekadar menampilkan halaman error browser ketika jaringan padam lima menit. Aset shell aplikasi tetap harus terbuka cepat dari cache lokal, katalog publik tetap bisa dibaca, dan pencatatan check-in sementara wajib disimpan secara tahan banting di perangkat lokal sebelum di-replay secara aman ke server begitu konektivitas pulih — tanpa menciptakan check-in ganda atau membocorkan data antar-tenant.

### Aturan emas Cache-Control di CDN dan browser

Model mental paling penting dalam hosting SPA modern adalah membedakan artefak yang **immutable** (kontennya terikat selamanya pada URL) dari artefak yang **mutable** (URL-nya tetap sama sementara isinya berubah setiap rilis). Dari pemisahan mendasar tersebut lahir aturan emas [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) yang memetakan setiap kelas berkas pada umur simpan dan perilaku revalidasi yang tepat.

```mermaid
flowchart LR
    U["Browser / Tablet Meja Depan"] --> R1["GET /env.js"]
    U --> R2["GET /sw.js atau /workbox-*.js"]
    U --> R3["GET / atau /index.html"]
    U --> R4["GET /assets/index-hash.js"]
    R1 -->|"no-store, no-cache, must-revalidate, max-age=0"| O["Origin Nginx / Runtime"]
    R2 -->|"no-cache, max-age=0, must-revalidate"| E["Edge CDN Revalidasi"]
    R3 -->|"no-cache, must-revalidate + ETag"| E
    E -->|"304 Not Modified atau 200 baru"| O
    R4 -->|"public, max-age=31536000, immutable"| C["Cache Lokal / Edge CDN (HIT)"]
```

Setiap direktif HTTP dalam diagram tersebut membawa konsekuensi operasional yang spesifik. Banyak engineer keliru mengira `no-cache` berarti "dilarang menyimpan di cache". Padahal menurut spesifikasi HTTP, larangan menyimpan salinan di memori maupun disk adalah `no-store`. Direktif `no-cache` tetap mengizinkan browser dan CDN menyimpan salinan respons, tetapi mewajibkan keduanya melakukan validasi ulang ke server menggunakan [ETag](../../../05-lampiran/glosarium.md#etag) (`If-None-Match`) sebelum memakai salinan tersebut. Bila konten belum berubah, origin cukup membalas `304 Not Modified` tanpa payload body sehingga hemat bandwidth tetapi tetap akurat.

| Pola Path | Header `Cache-Control` | Perilaku di Browser & CDN | Alasan Arsitektural |
| --- | --- | --- | --- |
| `/env.js` | `no-store, no-cache, must-revalidate, max-age=0` | Tidak pernah disimpan di disk browser atau edge CDN | Berisi konfigurasi runtime container (URL API, flag awal, realm auth) yang harus selalu segar saat image dipromosikan lintas environment |
| `/sw.js`, `/workbox-*.js` | `no-cache, max-age=0, must-revalidate` | Selalu divalidasi ulang per byte ke origin/CDN | Browser membandingkan byte skrip untuk mendeteksi pembaruan PWA; bila ter-cache lama, seluruh perbaikan bug offline tidak akan aktif |
| `/`, `/index.html`, rute SPA tanpa ekstensi | `no-cache, must-revalidate` | Boleh disimpan sementara, wajib validasi `ETag` sebelum dipakai | Dokumen HTML memuat referensi hash JS/CSS terbaru; menahannya berarti mengunci pengguna pada rilis lama |
| `/assets/*` (JS, CSS, font ber-hash) | `public, max-age=31536000, immutable` | Di-cache penuh selama 1 tahun tanpa validasi ulang | Setiap perubahan konten otomatis menghasilkan hash baru di Vite sehingga URL lama aman dianggap abadi |
| Aset non-hashed lain (ikon, `manifest.webmanifest`) | `public, max-age=3600, must-revalidate` | Di-cache 1 jam lalu divalidasi ulang | Memberi kompromi antara kecepatan muat ulang dan kecepatan propagasi perubahan branding atau metadata PWA |

Selain `Cache-Control`, dua mekanisme pendukung di lapisan HTTP sangat memengaruhi efisiensi distribusi aset. Pertama, kompresi [Brotli](../../../05-lampiran/glosarium.md#brotli) umumnya memangkas ukuran bundle JavaScript dan CSS jauh lebih kecil daripada Gzip pada edge CDN. Kedua, setiap respons yang bervariasi berdasarkan kompresi atau origin CORS wajib menyertakan [Vary header](../../../05-lampiran/glosarium.md#vary-header) seperti `Vary: Accept-Encoding` agar CDN tidak secara keliru mengirim payload Brotli ke klien lama yang hanya mendukung Gzip atau respons CORS antar-subdomain tenant (`salon-melati.antrerapi.test` vs `klinik-sehat.antrerapi.test`).

Untuk CDN yang membedakan umur simpan edge dan browser, Anda juga bisa memadukan `s-maxage` dan `max-age` secara terukur. Contohnya, aset ikon non-hashed dapat memakai `public, max-age=3600, s-maxage=86400, must-revalidate` selama pipeline deploy mengeksekusi invalidasi cache CDN untuk jalur tersebut. Namun prinsip dasarnya tetap tidak berubah: jangan pernah memasang `max-age` panjang atau `immutable` pada `/index.html`, `/sw.js`, atau `/env.js`.

### Rilis bergulir, skew versi, dan pemulihan ChunkLoadError

Sekalipun header `Cache-Control` Anda sudah sempurna, ada satu fenomena terdistribusi yang tidak bisa dicegah oleh header HTTP semata: **version skew** (ketidaksesuaian versi) antara tab browser yang sudah terbuka sejak pagi dan artefak CDN hasil deploy siang hari.

Bayangkan resepsionis di `klinik-sehat.antrerapi.test` membuka AntreRapi Console pukul 08.00 WIB. Saat itu, `index.html` di memori tabnya memuat daftar rute lazy-loaded hasil [code splitting](../../../05-lampiran/glosarium.md#code-splitting) untuk rilis v1, misalnya rute kalender `/assets/Calendar-a1b2.js`. Pada pukul 10.15 WIB, tim Anda men-deploy rilis v2 yang menghasilkan `/assets/Calendar-x9y8.js` dan mengganti isi direktori CDN secara tidak atomik atau tanpa masa retensi aset lama. Ketika resepsionis baru mengklik tab Kalender pukul 10.20 WIB, browser mengeksekusi `import('/assets/Calendar-a1b2.js')`. CDN membalas `404 Not Found` (atau lebih buruk, SPA fallback mengembalikan `index.html` dengan MIME type `text/html`), lalu runtime browser melempar `ChunkLoadError`, `Failed to fetch dynamically imported module`, atau `Importing a module script failed` (pesan khas Safari/WebKit).

```mermaid
sequenceDiagram
    participant Tab as Tab Aktif (Rilis v1)
    participant SS as sessionStorage Guard
    participant CDN as Edge CDN (Rilis v2)
    participant EB as Error Boundary UI
    Tab->>CDN: import("/assets/Calendar-a1b2.js")
    CDN-->>Tab: 404 Not Found (sudah terganti v2)
    Tab->>SS: Cek key "antrerapi:chunk-reload-attempted"
    alt Belum pernah di-reload di sesi tab ini
        SS-->>Tab: null
        Tab->>SS: setItem(key, "1")
        Tab->>CDN: window.location.reload() (ambil index.html v2)
        CDN-->>Tab: index.html v2 + Calendar-x9y8.js
    else Sudah pernah di-reload di sesi tab ini
        SS-->>Tab: "1"
        Tab->>EB: Return "already-attempted" (hentikan loop)
        EB-->>Tab: Tampilkan tombol Muat Ulang Manual & status jaringan
    end
```

Alasan kita menyimpan penanda di `sessionStorage` — bukan `localStorage` dan bukan variabel memori JavaScript — bersifat arsitektural. Variabel memori akan terhapus setiap kali halaman di-reload, sehingga tidak mampu menghentikan infinite reload loop. Sebaliknya, `localStorage` bertahan lintas tab dan lintas hari; bila satu tab pernah mengalami gangguan jaringan saat offline, semua tab baru akan kehilangan kesempatan pemulihan otomatis di kemudian hari. `sessionStorage` berada tepat di titik tengah: bertahan melewati reload halaman dalam satu tab yang sama, tetapi otomatis terisolasi dari tab lain dan terhapus saat tab ditutup.

Satu detail halus yang sering terlewat adalah membersihkan penanda tersebut setelah aplikasi berhasil boot secara sehat (`clearChunkRecoveryFlag`). Jika Anda tidak pernah menghapus flag `antrerapi:chunk-reload-attempted` ketika rilis baru sudah stabil, maka pengguna yang membiarkan tab konsol terbuka sepanjang hari kerja tidak akan memperoleh pemulihan otomatis pada rilis hotfix kedua di sore hari. Dengan demikian, alur pemulihan lengkapnya mencakup tiga cabang: mengabaikan error biasa (`ignored`), melakukan reload tunggal untuk kegagalan chunk pertama (`reloaded`), dan menyerah dengan anggun ke Error Boundary apabila reload tunggal masih gagal (`already-attempted`).

### Arsitektur PWA, Web App Manifest, dan siklus hidup Service Worker

[PWA](../../../05-lampiran/glosarium.md#pwa) bukan sekadar membuat situs bisa dipasang di layar utama tablet. Bagi konsol operasional seperti AntreRapi, manfaat utama PWA terdiri atas dua pilar: **pengalaman standalone** tanpa gangguan chrome browser melalui Web App Manifest, dan **ketahanan jaringan** melalui [Service Worker](../../../05-lampiran/glosarium.md#service-worker) yang berjalan di thread terpisah dari UI React.

Web App Manifest (`public/manifest.webmanifest`) memberi tahu sistem operasi cara memperlakukan aplikasi saat di-install: nama aplikasi (`AntreRapi Console`), nama pendek di ikon layar (`AntreRapi`), URL awal (`/`), mode tampilan (`display: "standalone"`), warna latar dan tema (`#f8fafc` dan `#0284c7`), serta daftar ikon resolusi `192x192` dan `512x512`. Mode `standalone` menghilangkan address bar dan tombol back browser bawaan, sehingga petugas meja depan melihat ruang kerja penuh yang tidak terasa seperti tab web yang mudah tertutup tidak sengaja.

Sementara itu, Service Worker berperan sebagai programmable network proxy di dalam browser. Siklus hidupnya memiliki tiga fase krusial yang wajib Anda pahami sebelum menulis strategi caching apa pun:

1. **Install:** Saat browser mengunduh `/sw.js` baru (atau mendeteksi perbedaan minimal satu byte dibanding salinan terdaftar), worker baru masuk fase `install` untuk melakukan precache aset shell inti yang diperlukan saat boot awal.
2. **Waiting:** Bila masih ada tab lama yang dikendalikan oleh Service Worker versi sebelumnya, worker baru tidak langsung mengambil alih demi mencegah campuran bundle v1 dan v2 pada satu tab aktif. Di fase inilah Anda bisa memunculkan banner halus "Pembaruan AntreRapi tersedia — Muat ulang untuk menerapkan" alih-alih memaksa `skipWaiting()` tanpa koordinasi.
3. **Activate:** Setelah seluruh tab lama ditutup (atau pengguna menyetujui pembaruan dan worker memanggil `skipWaiting()` diikuti `clients.claim()`), worker baru aktif dan membersihkan cache versi lama yang sudah tidak dipakai.

Karena browser memeriksa pembaruan dengan membandingkan byte `/sw.js` terhadap salinan lokal, seluruh kecanggihan Workbox akan lumpuh bila Nginx atau CDN menyajikan `/sw.js` dengan `max-age` panjang. Header `no-cache, max-age=0, must-revalidate` memastikan setiap navigasi atau pemeriksaan periodik benar-benar mencapai origin untuk mengetahui keberadaan rilis PWA baru.

### Strategi routing Workbox dan Background Sync

Menulis logic intercept `fetch` event Service Worker secara manual dari nol mudah memicu bug halus pada opaque response, error kuota penyimpanan, atau pembatalan cache kedaluwarsa. [Workbox](../../../05-lampiran/glosarium.md#workbox) menyelesaikan persoalan tersebut dengan menyediakan strategi caching deklaratif yang sudah teruji di production.

Pemilihan strategi harus selalu mengikuti sifat **kesegaran** (freshness) dan **efek samping** (mutasi) dari setiap endpoint:

- **`NetworkOnly`:** Permintaan selalu dikirim ke jaringan tanpa membaca atau menulis Cache Storage. Strategi ini wajib untuk `/env.js` (agar konfigurasi runtime tidak pernah basi) dan seluruh mutasi HTTP seperti `POST /api/v1/tenants/*/bookings/*/check-in`. Pada mutasi check-in, `NetworkOnly` dapat dipadukan dengan Background Sync queue (`antrerapi-checkin-sync-v1`) agar permintaan yang gagal karena jaringan terputus dicatat lalu dicoba ulang otomatis begitu browser mendeteksi sinyal pulih.
- **`NetworkFirst`:** Mencoba mengambil respons terbaru dari jaringan terlebih dahulu; hanya jatuh ke salinan cache (`antrerapi-pages-v1`) bila jaringan gagal atau melewati batas waktu timeout. Ini adalah strategi ideal untuk navigasi HTML (`request.mode === "navigate"`) karena pengguna yang sedang online selalu menerima `index.html` terbaru, sedangkan tablet yang sedang offline tetap mampu membuka shell aplikasi.
- **`StaleWhileRevalidate`:** Segera mengembalikan data dari cache (`antrerapi-api-public-v1`) agar UI terasa instan, lalu di latar belakang mengirim permintaan jaringan untuk memperbarui salinan cache bagi kunjungan berikutnya. Cocok untuk data referensi publik yang tidak sensitif terhadap keterlambatan beberapa detik, seperti `GET /api/v1/public/clinics`.
- **`CacheFirst`:** Memeriksa cache (`antrerapi-assets-v1`) lebih dulu dan hanya menyentuh jaringan bila belum pernah tersimpan. Ini adalah pasangan paling serasi bagi aset statis ber-hash (`/assets/*`) yang tidak mungkin berubah isinya tanpa berubah URL-nya.

Di produksi dengan `workbox-routing` dan `workbox-strategies`, pola deklaratif tersebut dapat diekspresikan sangat ringkas seperti contoh ilustrasi berikut:

```ts
// Ilustrasi integrasi Workbox runtime routing (bukan berkas di kode/)
import { registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst, NetworkOnly, StaleWhileRevalidate } from 'workbox-strategies';
import { BackgroundSyncPlugin } from 'workbox-background-sync';

registerRoute(({ url }) => url.pathname === '/env.js', new NetworkOnly());
registerRoute(
  ({ request }) => request.mode === 'navigate',
  new NetworkFirst({ cacheName: 'antrerapi-pages-v1', networkTimeoutSeconds: 4 }),
);
registerRoute(
  ({ url }) => url.pathname.startsWith('/assets/'),
  new CacheFirst({ cacheName: 'antrerapi-assets-v1' }),
);
registerRoute(
  ({ url }) => url.pathname === '/api/v1/public/clinics',
  new StaleWhileRevalidate({ cacheName: 'antrerapi-api-public-v1' }),
);
registerRoute(
  ({ url, request }) =>
    request.method === 'POST' && /^\/api\/v1\/tenants\/[^/]+\/bookings\/[^/]+\/check-in$/.test(url.pathname),
  new NetworkOnly({
    plugins: [new BackgroundSyncPlugin('antrerapi-checkin-sync-v1', { maxRetentionTime: 24 * 60 })],
  }),
);
```

Perhatikan `networkTimeoutSeconds: 4` pada `NetworkFirst`. Di koneksi seluler yang disebut "lie-fi" (ikon sinyal penuh tetapi paket data macet total), request bisa menggantung 30–60 detik sebelum gagal. Timeout yang tegas memastikan shell aplikasi tetap terbuka dalam beberapa detik dari cache alih-alih membuat resepsionis menatap layar kosong.

### Antrean check-in offline IndexedDB yang idempoten

Meskipun Background Sync plugin Workbox berguna, tidak semua browser mendukung Background Sync API secara penuh (misalnya Safari/iOS WebKit), dan tim produk AntreRapi juga membutuhkan visibilitas UI yang jelas mengenai berapa banyak check-in yang masih tertunda, mana yang berhasil tersinkronisasi, dan mana yang ditolak server karena konflik jadwal. Untuk itulah kita merancang antrean eksplisit berbasis [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) di lapisan aplikasi.

Kenapa IndexedDB dan bukan `localStorage`? Ada tiga alasan teknis utama:

1. **Asinkron dan non-blocking:** `localStorage` bersifat sinkron dan memblokir main thread React setiap kali melakukan baca/tulis JSON besar, yang langsung memperburuk metrik INP (`INP <= 200ms`). IndexedDB bekerja secara asinkron di luar jalur render.
2. **Transaksional dan terindeks:** Setiap operasi `put` atau pembaruan status dijalankan dalam transaksi atomik (`readonly` atau `readwrite`), sehingga risiko korupsi state akibat crash tab jauh lebih kecil.
3. **Kapasitas dan tipe data terstruktur:** IndexedDB mampu menyimpan objek terstruktur secara langsung tanpa serialisasi manual berulang dan memiliki kuota penyimpanan jauh lebih besar daripada batas sekitar 5 MB milik `localStorage`.

Namun, kunci keandalan sebenarnya bukanlah tempat penyimpanan melainkan **semantik idempotensi**. Ketika tablet mengirim ulang `POST /api/v1/tenants/klinik-sehat/bookings/BKG-101/check-in` setelah koneksi sempat putus tepat di tengah respons server, ada kemungkinan server sebenarnya sudah memproses request pertama tetapi ACK HTTP tidak pernah sampai ke tablet. Tanpa [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) unik (`Idempotency-Key` header, sesuai aturan bisnis `BR-04`), replay kedua dapat menimbulkan catatan kedatangan ganda atau memotong kuota paket layanan dua kali.

Sama pentingnya adalah membedakan klasifikasi kegagalan saat proses `flushPending`:

- **Status `2xx` (sukses):** Tandai entri sebagai `synced` (atau hapus dari antrean setelah audit lokal selesai) dan tambahkan `syncedCount`.
- **Status `4xx` (kesalahan klien/bisnis, misalnya `409 Conflict` atau `422 Unprocessable Entity`):** Jangan di-retry otomatis terus-menerus karena payload yang sama akan selalu ditolak. Tandai sebagai `failed` agar resepsionis dapat meninjaunya secara manual (misalnya karena booking sudah dibatalkan cabang lain atau slot berubah).
- **Status `5xx` atau kegagalan jaringan (`catch`):** Biarkan status tetap `pending` agar dicoba ulang otomatis pada siklus sinkronisasi berikutnya ketika server atau jaringan sudah pulih.

Selain itu, karena AntreRapi adalah platform multi-tenant (`BR-01`), setiap item antrean wajib menyimpan `tenantSlug` secara eksplisit dan tidak boleh mencampurkan eksekusi replay menggunakan kredensial tenant lain. Bila resepsionis berganti akun tenant di perangkat yang sama, UI harus mencegah eksekusi antrean tenant sebelumnya dengan token yang salah.

### Legacy Bridge Note

Banyak tim React yang bermigrasi dari aplikasi Create React App (Webpack 4) atau konfigurasi Workbox v5 manual masih membawa warisan berbahaya di browser pengguna: skrip Service Worker lawas yang menggunakan `cache.match(event.request)` untuk `index.html` tanpa revalidasi jaringan, sekaligus meng-bake variabel lingkungan `REACT_APP_*` langsung ke dalam bundle statis.

Kombinasi keduanya menciptakan jebakan yang sangat sulit dilacak. Walaupun tim DevOps sudah memperbaiki header Nginx menjadi `no-cache` dan men-deploy image container baru berbasis `env.js`, perangkat klien yang pernah mengunjungi versi legacy tidak pernah menyentuh CDN untuk meminta `index.html` baru — Service Worker lama langsung mengembalikan HTML basi dari Cache Storage lokal, lengkap dengan alamat API `REACT_APP_API_URL` lama yang bahkan mungkin sudah dipensiunkan.

Strategi migrasi aman tidak dilakukan dengan meminta ribuan pelanggan menekan "Clear Site Data" secara manual di pengaturan browser. Lakukan pemulihan bertahap dari sisi server dan klien:

1. **Perbaiki header distribusi `/sw.js` terlebih dahulu:** Sajikan skrip `/sw.js` pengganti dengan `Cache-Control: no-cache, max-age=0, must-revalidate` agar browser segera mengunduh worker pembersih (atau worker Workbox baru).
2. **Sediakan skrip pembersihan terarah:** Jalankan proses `unregister()` terhadap registrasi Service Worker legacy dan hapus hanya bucket cache yang berawalan `legacy-` atau mengandung penanda `html-forever`. Jangan memanggil `caches.keys().then(keys => keys.forEach(caches.delete))` secara membabi buta bila cache modern seperti `antrerapi-assets-v1` sudah dipakai oleh aplikasi baru.
3. **Lepaskan konfigurasi dari bundle:** Pastikan nilai URL API dan feature toggle ditarik dari `/env.js` dengan strategi `NetworkOnly` serta header `no-store`, menggantikan pola `REACT_APP_*` build-time baking.
4. **Hapus worker pembersih setelah masa transisi:** Pantau metrik telemetri versi worker yang aktif. Begitu porsi klien legacy turun di bawah ambang aman, aktifkan kembali strategi Workbox v7+/modern dengan precache terbatas dan navigasi `NetworkFirst`.

## Praktik

Pada bagian ini kita menelusuri proyek referensi nyata di `./kode/` beserta berkas pengujiannya. Proyek ini menggunakan React 19.3.1, Vite 8.4.2, TypeScript 7.0.2 strict (`noUncheckedIndexedAccess` dan `exactOptionalPropertyTypes`), Vitest 5.1.2, serta MSW 3.0.11. Perhatikan bahwa proyek ini juga memiliki fallback in-memory di `OfflineCheckinQueue` agar tetap dapat dijalankan dan diuji di lingkungan headless/jsdom tanpa IndexedDB native.

### Langkah 1 · Memahami fondasi manifest, index.html, dan toolchain

Mulailah dengan memeriksa metadata PWA di `kode/public/manifest.webmanifest` dan cara dokumen `kode/index.html` menautkannya. Berkas manifest inilah yang dibaca browser saat menawarkan tombol install ke layar utama tablet meja depan.

Salinan `public/manifest.webmanifest` berikut mendefinisikan mode tampilan `standalone`, `start_url`, dan dua ukuran ikon standar PWA (berkas JSON tidak mendukung komentar header):

```json
{
  "name": "AntreRapi Console",
  "short_name": "AntreRapi",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#f8fafc",
  "theme_color": "#0284c7",
  "description": "Konsol antrean dan check-in pasien AntreRapi dengan dukungan offline-first.",
  "icons": [
    {
      "src": "/icons/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icons/icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

Selanjutnya, periksa `kode/index.html` yang menautkan manifest dan `theme-color` agar warna status bar di perangkat seluler atau tablet serasi dengan tema AntreRapi:

```html
<!-- File: index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#0284c7" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <title>AntreRapi — Hosting, CDN Caching & PWA Offline-First</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Perlu Anda catat bahwa konfigurasi `kode/vite.config.ts` mengaktifkan `@vitejs/plugin-react` dan menyetel lingkungan uji Vitest ke `jsdom`, sementara `kode/tsconfig.json` mengaktifkan pemeriksaan ketat `strict: true`, `noUncheckedIndexedAccess: true`, dan `exactOptionalPropertyTypes: true`. Ketiganya membantu mencegah kesalahan akses array indeks atau properti opsional yang sering memicu bug tersembunyi pada antrean offline dan konfigurasi Workbox.

### Langkah 2 · Memetakan kebijakan Cache-Control dan diagnosis legacy

Buka `kode/src/cdn/cache-headers.ts`. Fungsi `getCachePolicyForAsset` memetakan setiap pathname ke kebijakan `Cache-Control` beserta alasan operasionalnya, sedangkan `diagnoseLegacyCacheHeader` menjadi pemeriksa otomatis (guardrail) untuk mendeteksi header berbahaya di staging atau CI.

```ts
// File: src/cdn/cache-headers.ts
export interface CachePolicy {
  readonly pathPattern: string;
  readonly cacheControl: string;
  readonly rationale: string;
}

export function getCachePolicyForAsset(pathname: string): CachePolicy {
  if (pathname === '/env.js') {
    return {
      pathPattern: '/env.js',
      cacheControl: 'no-store, no-cache, must-revalidate, max-age=0',
      rationale: 'Konfigurasi runtime container harus selalu diambil segar tanpa pernah disimpan di cache.',
    };
  }

  if (pathname === '/sw.js' || /^\/workbox-[^/]+\.js$/.test(pathname)) {
    return {
      pathPattern: '/sw.js',
      cacheControl: 'no-cache, max-age=0, must-revalidate',
      rationale: 'Skrip Service Worker wajib selalu divalidasi ulang agar pembaruan PWA tidak macet.',
    };
  }

  if (pathname === '/' || pathname === '/index.html' || !pathname.includes('.')) {
    return {
      pathPattern: '/index.html',
      cacheControl: 'no-cache, must-revalidate',
      rationale: 'Dokumen HTML selalu divalidasi ke origin agar menunjuk hash JS/CSS rilis terbaru.',
    };
  }

  if (pathname.startsWith('/assets/')) {
    return {
      pathPattern: '/assets/*',
      cacheControl: 'public, max-age=31536000, immutable',
      rationale: 'Aset Vite memiliki content-hash unik sehingga aman di-cache di CDN dan browser selama 1 tahun.',
    };
  }

  return {
    pathPattern: pathname,
    cacheControl: 'public, max-age=3600, must-revalidate',
    rationale: 'Aset non-hashed memakai TTL singkat agar pembaruan ikon atau manifest cepat terlihat.',
  };
}

export function diagnoseLegacyCacheHeader(pathname: string, cacheControlHeader: string): string | null {
  if ((pathname === '/' || pathname === '/index.html') && /immutable|max-age=31536000/i.test(cacheControlHeader)) {
    return 'Bahaya: index.html di-cache permanen; pengguna akan terjebak di versi lama dan memicu ChunkLoadError.';
  }
  if (pathname === '/sw.js' && /max-age=31536000/i.test(cacheControlHeader)) {
    return 'Bahaya: sw.js di-cache terlalu lama sehingga Service Worker baru tidak pernah aktif.';
  }
  return null;
}
```

Perhatikan urutan evaluasi kondisinya: `/env.js` dan `/sw.js` (termasuk berkas `workbox-*.js` yang di-generate) diperiksa paling awal, baru diikuti rute navigasi SPA (termasuk URL tanpa titik ekstensi seperti `/bookings/hari-ini`), lalu `/assets/`, dan terakhir fallback TTL singkat 1 jam bagi aset non-hashed. Urutan tersebut krusial agar berkas penting seperti `/env.js` tidak pernah terseret aturan umum.

### Langkah 3 · Mengamankan pemulihan ChunkLoadError

Buka `kode/src/pwa/chunk-recovery.ts`. Modul ini memisahkan deteksi pesan error lintas browser (Chrome/Firefox/Safari) dari kebijakan reload tunggal menggunakan dependency injection terhadap `storage` dan fungsi `reload` sehingga mudah diuji tanpa benar-benar me-reload halaman test runner.

```ts
// File: src/pwa/chunk-recovery.ts
const CHUNK_RELOAD_KEY = 'antrerapi:chunk-reload-attempted';

export function isChunkLoadFailure(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : '';

  return (
    /ChunkLoadError/i.test(message) ||
    /Failed to fetch dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message)
  );
}

export function attemptChunkErrorRecovery(params: {
  error: unknown;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  reload: () => void;
}): 'reloaded' | 'already-attempted' | 'ignored' {
  if (!isChunkLoadFailure(params.error)) {
    return 'ignored';
  }

  if (params.storage.getItem(CHUNK_RELOAD_KEY) === '1') {
    return 'already-attempted';
  }

  params.storage.setItem(CHUNK_RELOAD_KEY, '1');
  params.reload();
  return 'reloaded';
}

export function clearChunkRecoveryFlag(storage: Pick<Storage, 'removeItem'>): void {
  storage.removeItem(CHUNK_RELOAD_KEY);
}
```

Nilai kembalian union literal `'reloaded' | 'already-attempted' | 'ignored'` membuat pemanggil di Error Boundary dapat mencatat metrik observabilitas yang presisi dan memilih UI fallback yang relevan (misalnya hanya melempar ulang ke banner pembaruan manual jika statusnya `'already-attempted'`).

### Langkah 4 · Mendeklarasikan strategi routing Workbox

Buka `kode/src/pwa/workbox-config.ts`. Daftar konstanta `ANTRERAPI_WORKBOX_ROUTES` menyimpan kontrak kebijakan routing PWA sebagai satu sumber kebenaran yang dapat diinspeksi UI konsol, diaudit dalam code review, maupun dipetakan ke konfigurasi Workbox saat build.

```ts
// File: src/pwa/workbox-config.ts
export type WorkboxStrategy = 'NetworkOnly' | 'NetworkFirst' | 'StaleWhileRevalidate' | 'CacheFirst';

export interface WorkboxRouteRule {
  readonly id: string;
  readonly matchDescription: string;
  readonly strategy: WorkboxStrategy;
  readonly cacheName: string;
  readonly backgroundSyncQueue?: string;
}

export const ANTRERAPI_WORKBOX_ROUTES: readonly WorkboxRouteRule[] = [
  {
    id: 'runtime-env-never-cached',
    matchDescription: '/env.js',
    strategy: 'NetworkOnly',
    cacheName: 'none',
  },
  {
    id: 'html-navigation',
    matchDescription: 'request.mode === "navigate"',
    strategy: 'NetworkFirst',
    cacheName: 'antrerapi-pages-v1',
  },
  {
    id: 'hashed-assets',
    matchDescription: '/assets/* (JS, CSS, Font dengan content hash)',
    strategy: 'CacheFirst',
    cacheName: 'antrerapi-assets-v1',
  },
  {
    id: 'public-clinics-directory',
    matchDescription: 'GET /api/v1/public/clinics',
    strategy: 'StaleWhileRevalidate',
    cacheName: 'antrerapi-api-public-v1',
  },
  {
    id: 'checkin-mutation-queue',
    matchDescription: 'POST /api/v1/tenants/*/bookings/*/check-in',
    strategy: 'NetworkOnly',
    cacheName: 'none',
    backgroundSyncQueue: 'antrerapi-checkin-sync-v1',
  },
];
```

Pemberian versi eksplisit pada `cacheName` (misalnya `-v1`) memudahkan proses pembersihan cache saat terjadi perubahan skema respons atau migrasi struktur aplikasi di masa mendatang.

### Langkah 5 · Membangun antrean check-in offline IndexedDB

Buka `kode/src/pwa/offline-checkin-queue.ts`. Kelas `OfflineCheckinQueue` membungkus akses IndexedDB dengan pembukaan dan penutupan koneksi yang rapi, fallback memori bila `indexedDB` tidak tersedia (seperti pada beberapa lingkungan uji jsdom), serta metode `flushPending` yang mengirim header `Idempotency-Key` dan membedakan respons `2xx`, `4xx`, serta `5xx`/network error.

```ts
// File: src/pwa/offline-checkin-queue.ts
export interface QueuedCheckinItem {
  readonly id: string;
  readonly tenantSlug: string;
  readonly bookingId: string;
  readonly idempotencyKey: string;
  readonly queuedAt: string;
  readonly status: 'pending' | 'synced' | 'failed';
}

const DB_NAME = 'antrerapi-offline-db';
const STORE_NAME = 'checkin_queue';

export class OfflineCheckinQueue {
  private memoryFallback: QueuedCheckinItem[] = [];

  private async withStore<T>(
    mode: IDBTransactionMode,
    fn: (store: IDBObjectStore) => Promise<T>,
    fallbackFn: () => T,
  ): Promise<T> {
    if (typeof indexedDB === 'undefined') {
      return fallbackFn();
    }

    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    try {
      const tx = db.transaction(STORE_NAME, mode);
      const store = tx.objectStore(STORE_NAME);
      return await fn(store);
    } finally {
      db.close();
    }
  }

  async enqueue(item: Omit<QueuedCheckinItem, 'status'>): Promise<QueuedCheckinItem> {
    const entry: QueuedCheckinItem = { ...item, status: 'pending' };
    return this.withStore(
      'readwrite',
      (store) =>
        new Promise<QueuedCheckinItem>((resolve, reject) => {
          const req = store.put(entry);
          req.onsuccess = () => resolve(entry);
          req.onerror = () => reject(req.error);
        }),
      () => {
        this.memoryFallback = [...this.memoryFallback.filter((x) => x.id !== entry.id), entry];
        return entry;
      },
    );
  }

  async listAll(): Promise<readonly QueuedCheckinItem[]> {
    return this.withStore(
      'readonly',
      (store) =>
        new Promise<readonly QueuedCheckinItem[]>((resolve, reject) => {
          const req = store.getAll();
          req.onsuccess = () => resolve((req.result as QueuedCheckinItem[]) ?? []);
          req.onerror = () => reject(req.error);
        }),
      () => [...this.memoryFallback],
    );
  }

  async flushPending(baseUrl = ''): Promise<{ syncedCount: number; failedCount: number }> {
    const items = await this.listAll();
    let syncedCount = 0;
    let failedCount = 0;

    for (const item of items) {
      if (item.status !== 'pending') continue;
      try {
        const res = await fetch(
          `${baseUrl}/api/v1/tenants/${item.tenantSlug}/bookings/${item.bookingId}/check-in`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': item.idempotencyKey,
            },
            body: JSON.stringify({ queuedAt: item.queuedAt }),
          },
        );
        if (res.ok) {
          syncedCount += 1;
          await this.updateStatus(item.id, 'synced');
        } else {
          failedCount += 1;
          if (res.status < 500) {
            await this.updateStatus(item.id, 'failed');
          }
        }
      } catch {
        failedCount += 1;
      }
    }

    return { syncedCount, failedCount };
  }

  private async updateStatus(id: string, status: QueuedCheckinItem['status']): Promise<void> {
    await this.withStore(
      'readwrite',
      (store) =>
        new Promise<void>((resolve, reject) => {
          const getReq = store.get(id);
          getReq.onsuccess = () => {
            const current = getReq.result as QueuedCheckinItem | undefined;
            if (!current) {
              resolve();
              return;
            }
            const putReq = store.put({ ...current, status });
            putReq.onsuccess = () => resolve();
            putReq.onerror = () => reject(putReq.error);
          };
          getReq.onerror = () => reject(getReq.error);
        }),
      () => {
        this.memoryFallback = this.memoryFallback.map((x) => (x.id === id ? { ...x, status } : x));
      },
    );
  }
}
```

Perhatikan bagaimana blok `if (res.status < 500)` hanya mengubah status menjadi `failed` untuk error klien permanen (`4xx`). Bila server membalas `503 Service Unavailable` atau `fetch` melempar error jaringan, `status` tidak diubah sehingga item tetap `pending` dan siap dicoba ulang saat sinkronisasi berikutnya.

### Langkah 6 · Merangkai UI konsol AntreRapi

Komponen `App` di `kode/src/app.tsx` (di-mount oleh `kode/src/main.tsx` dengan `<StrictMode>` dan diberi gaya ringan dari `kode/src/styles.css`) menyatukan inspektor aturan `Cache-Control`, daftar aturan Workbox, serta simulasi penyimpanan dan sinkronisasi antrean check-in offline.

```tsx
// File: src/app.tsx
import { useEffect, useMemo, useState } from 'react';
import { getCachePolicyForAsset } from './cdn/cache-headers.ts';
import { OfflineCheckinQueue, type QueuedCheckinItem } from './pwa/offline-checkin-queue.ts';
import { ANTRERAPI_WORKBOX_ROUTES } from './pwa/workbox-config.ts';

const INSPECTED_PATHS = ['/index.html', '/env.js', '/sw.js', '/assets/app-a1b2c3d4.js'] as const;

export function App() {
  const queue = useMemo(() => new OfflineCheckinQueue(), []);
  const [items, setItems] = useState<readonly QueuedCheckinItem[]>([]);
  const [syncSummary, setSyncSummary] = useState<string>('Belum ada sinkronisasi');

  useEffect(() => {
    void queue.listAll().then(setItems);
  }, [queue]);

  async function handleEnqueueOffline() {
    const seq = items.length + 1;
    await queue.enqueue({
      id: `q-${seq}`,
      tenantSlug: 'klinik-sehat',
      bookingId: `BKG-10${seq}`,
      idempotencyKey: `idem-m24-${seq}`,
      queuedAt: '2026-12-16T04:00:00.000Z',
    });
    setItems(await queue.listAll());
  }

  async function handleFlushQueue() {
    const result = await queue.flushPending();
    setItems(await queue.listAll());
    setSyncSummary(`Tersinkron: ${result.syncedCount}, Gagal: ${result.failedCount}`);
  }

  return (
    <main className="shell">
      <section className="panel">
        <span className="badge">AntreRapi · CDN Caching &amp; PWA Offline-First</span>
        <h1>Hosting, CDN Caching &amp; PWA Offline-First</h1>

        <div className="row">
          <button type="button" onClick={() => void handleEnqueueOffline()}>
            Simpan Check-In Offline
          </button>
          <button type="button" className="secondary" onClick={() => void handleFlushQueue()}>
            Sinkronkan Antrean Offline
          </button>
        </div>
        <p data-testid="sync-summary">{syncSummary}</p>
        <p data-testid="queue-count">Total Antrean: {items.length}</p>
      </section>

      <section className="panel">
        <h2>Aturan Emas Cache-Control CDN</h2>
        <div className="grid">
          {INSPECTED_PATHS.map((p) => {
            const policy = getCachePolicyForAsset(p);
            return (
              <article className="card" key={p}>
                <strong>{policy.pathPattern}</strong>
                <p>
                  <code>{policy.cacheControl}</code>
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <h2>Workbox Routing Strategy ({ANTRERAPI_WORKBOX_ROUTES.length} aturan)</h2>
        <ul>
          {ANTRERAPI_WORKBOX_ROUTES.map((r) => (
            <li key={r.id}>
              <strong>{r.strategy}</strong> — {r.matchDescription}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
```

### Langkah 7 · Menguji kebijakan cache, guard reload, dan sinkronisasi MSW

Berkas `kode/test/cdn-pwa.test.tsx` menguji tiga perilaku inti sekaligus: verifikasi header emas plus diagnosis cache legacy, single-reload guard `ChunkLoadError`, dan alur end-to-end tombol UI menyimpan lalu me-replay check-in offline dengan header `Idempotency-Key` yang diverifikasi lewat [MSW](../../../05-lampiran/glosarium.md#msw) 3.

```tsx
// File: test/cdn-pwa.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';
import { diagnoseLegacyCacheHeader, getCachePolicyForAsset } from '../src/cdn/cache-headers.ts';
import { attemptChunkErrorRecovery } from '../src/pwa/chunk-recovery.ts';

const receivedKeys: string[] = [];

const server = setupServer(
  http.post('*/api/v1/tenants/:tenantSlug/bookings/:bookingId/check-in', ({ request, params }) => {
    const key = request.headers.get('Idempotency-Key') ?? '';
    receivedKeys.push(key);
    return HttpResponse.json({ ok: true, bookingId: params.bookingId }, { status: 200 });
  }),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  receivedKeys.length = 0;
  sessionStorage.clear();
});
afterAll(() => server.close());

describe('Modul 24 — CDN Caching, ChunkLoadError & PWA Offline-First', () => {
  it('menerapkan aturan emas Cache-Control CDN dan mendiagnosis bug legacy SW', () => {
    expect(getCachePolicyForAsset('/assets/app-1234.js').cacheControl).toContain('immutable');
    expect(getCachePolicyForAsset('/index.html').cacheControl).toContain('no-cache');
    expect(getCachePolicyForAsset('/env.js').cacheControl).toContain('no-store');
    expect(getCachePolicyForAsset('/sw.js').cacheControl).toContain('max-age=0');

    expect(diagnoseLegacyCacheHeader('/index.html', 'public, max-age=31536000, immutable')).toMatch(/ChunkLoadError/);
  });

  it('melakukan reload satu kali saat ChunkLoadError dan mencegah loop reload', () => {
    const reload = vi.fn();
    const err = new Error('Failed to fetch dynamically imported module');

    expect(attemptChunkErrorRecovery({ error: err, storage: sessionStorage, reload })).toBe('reloaded');
    expect(attemptChunkErrorRecovery({ error: err, storage: sessionStorage, reload })).toBe('already-attempted');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('menyimpan check-in offline dan menyinkronkannya via MSW dengan Idempotency-Key', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /simpan check-in offline/i }));
    await waitFor(() => {
      expect(screen.getByTestId('queue-count').textContent).toBe('Total Antrean: 1');
    });

    await user.click(screen.getByRole('button', { name: /sinkronkan antrean offline/i }));
    await waitFor(() => {
      expect(screen.getByTestId('sync-summary').textContent).toBe('Tersinkron: 1, Gagal: 0');
    });
    expect(receivedKeys).toEqual(['idem-m24-1']);
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut di PowerShell dari direktori `kode/` untuk memasang dependency, menjalankan typecheck, build Vite, test Vitest, serta skrip verifikasi menyeluruh yang juga memeriksa keempat solusi latihan:

```powershell
cd 01-react\bagian-5-devops-dan-operasi\24-hosting-cdn-caching-dan-pwa-offline-first\kode
pnpm install --frozen-lockfile
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan saat menjalankan `pnpm test` dan `pwsh -NoProfile -File .\uji.ps1`:

```text
> antrerapi-m24-cdn-pwa-offline@1.0.0 test
> vitest run

 ✓ test/cdn-pwa.test.tsx (3 tests) 262ms

 Test Files  1 passed (1)
      Tests  3 passed (3)

=== Menguji Modul 24 React · Hosting, CDN Caching & PWA Offline-First ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
dist/index.html                   0.57 kB │ gzip:  0.36 kB
dist/assets/index-DUvGqJCH.css    0.95 kB │ gzip:  0.49 kB
dist/assets/index-DTEnmLLH.js   224.20 kB │ gzip: 70.58 kB
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, manifest.webmanifest, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] CDN caching, ChunkLoadError guard & PWA offline queue terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 24 React).
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah memasang `immutable` atau `max-age` panjang pada `/index.html`, `/env.js`, dan `/sw.js`. Jika `index.html` atau `sw.js` tertahan di cache browser/CDN, perbaikan bug dan rilis baru tidak akan pernah diterima pengguna.

Untuk menjaga keandalan AntreRapi Console di lingkungan multi-tenant dengan trafik tinggi, terapkan konvensi operasional berikut secara konsisten di Nginx, CDN, dan kode aplikasi:

1. **Retensi aset ber-hash selama jendela rilis bergulir:** Saat mengunggah bundle rilis v2 ke object storage atau CDN, pertahankan berkas `/assets/*` milik rilis v1 minimal 24–72 jam (atau beberapa siklus rilis terakhir) sebelum dibersihkan. Tab yang masih terbuka sejak pagi tetap bisa me-lazy-load rute v1 tanpa pernah menyentuh `ChunkLoadError`. Jika arsitektur Anda hanya menyimpan satu container Nginx di belakang CDN, aktifkan fitur retention cache atau pisahkan upload aset statis ber-hash ke bucket permanen.
2. **Konfigurasi header Nginx eksplisit per lokasi:** Hindari satu blok `location /` dengan `expires 1y`. Gunakan blok `location` terpisah sehingga konfigurasi runtime, Service Worker, SPA fallback, dan aset ber-hash selalu mengirim header yang presisi serta menyertakan `Vary: Accept-Encoding`.

```nginx
# Ilustrasi potongan konfigurasi Nginx produksi
location = /env.js {
    add_header Cache-Control "no-store, no-cache, must-revalidate, max-age=0" always;
    try_files $uri =404;
}

location ~ ^/(sw\.js|workbox-[^/]+\.js)$ {
    add_header Cache-Control "no-cache, max-age=0, must-revalidate" always;
    try_files $uri =404;
}

location /assets/ {
    add_header Cache-Control "public, max-age=31536000, immutable" always;
    add_header Vary "Accept-Encoding" always;
    try_files $uri =404;
}

location / {
    add_header Cache-Control "no-cache, must-revalidate" always;
    add_header Vary "Accept-Encoding" always;
    try_files $uri /index.html;
}
```

3. **Pisahkan `try_files` aset dari fallback `index.html`:** Perhatikan bahwa blok `/assets/` mengembalikan `=404` bila berkas hilang, bukan fallback `/index.html`. Mengembalikan HTML dengan kode status `200 OK` untuk permintaan `.js` hanya memperburuk debugging, karena CDN akan ikut meng-cache HTML sebagai berkas JavaScript berstatus `immutable` selama setahun (insiden "HTML poisoned JS cache").
4. **Isolasi cache dan IndexedDB antar-tenant (`BR-01`) serta privasi UU PDP (`BR-05`):** Pada tablet meja depan yang dapat dipakai bergantian atau saat akun admin beralih tenant, jangan menyimpan data pribadi pelanggan lengkap (nomor telepon tanpa mask atau catatan kesehatan) di Cache Storage publik. Kosongkan cache respons API privat saat logout, dan beri batas kedaluwarsa serta kapasitas maksimum (misalnya 200 item atau 24 jam) pada antrean IndexedDB.
5. **Pengamatan dan anggaran keandalan:** Pantau rasio `ChunkLoadError` per rilis, persentase cache hit CDN untuk `/assets/*` (target >95%), kedalaman antrean offline yang gagal tersinkronisasi (`status: 'failed'`), dan usia rata-rata Service Worker aktif. Lonjakan tiba-tiba pada `ChunkLoadError` beberapa menit setelah deploy adalah sinyal awal adanya penghapusan aset terlalu cepat atau aturan cache CDN yang salah.
6. **Jaga konsistensi uang dan format lokal di UI offline (`BR-02`):** Jika antrean offline turut menampilkan ringkasan uang muka (DP) layanan sementara menunggu sinkronisasi, simpan nilai nominal dalam integer Rupiah murni dan format di layer tampilan dengan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` agar bebas galat floating-point.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menangani `ChunkLoadError` dengan memanggil `window.location.reload()` tanpa batas akan memicu infinite reload loop saat koneksi pengguna sedang offline atau CDN mengalami gangguan sementara.

Berikut empat anti-pattern yang paling sering muncul di aplikasi React SPA produksi beserta dampak dan perbaikannya:

### 1. Memasang `immutable` pada `index.html` atau `sw.js`

Kode konfigurasi header yang keliru:

```ts
// Salah: semua file dianggap aman di-cache 1 tahun penuh
export function resolveCacheHeader(_pathname: string): string {
  return 'public, max-age=31536000, immutable';
}
```

Akibatnya: saat rilis baru di-deploy, browser pengguna terus memakai `index.html` dan `sw.js` lama dari cache lokal. Perbaikan keamanan, pembaruan UI, dan skrip Service Worker baru tidak pernah terunduh hingga pengguna menghapus cache browser secara manual.

Perbaikan:

```ts
// Benar: pisahkan env.js (no-store), sw.js/index.html (no-cache), dan /assets/* (immutable)
export function resolveCacheHeader(pathname: string): string {
  if (pathname === '/env.js') return 'no-store, no-cache, must-revalidate, max-age=0';
  if (pathname === '/sw.js') return 'no-cache, max-age=0, must-revalidate';
  if (pathname === '/' || pathname === '/index.html') return 'no-cache, must-revalidate';
  if (pathname.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  return 'public, max-age=3600, must-revalidate';
}
```

### 2. Reload tanpa guard saat `ChunkLoadError`

Kode yang keliru:

```ts
// Salah: setiap kegagalan impor dinamis langsung me-reload tanpa batas
window.addEventListener('unhandledrejection', (event) => {
  if (/ChunkLoadError|dynamically imported module/i.test(String(event.reason))) {
    window.location.reload();
  }
});
```

Akibatnya: ketika resepsionis bekerja di area tanpa sinyal seluler atau CDN mengalami gangguan 502 sementara, tab browser berkedip dan me-reload tanpa henti sehingga membebani server origin sekaligus menghentikan operasional meja depan.

Perbaikan:

```ts
// Benar: batasi reload maksimal satu kali per sesi tab via sessionStorage
import { attemptChunkErrorRecovery } from './pwa/chunk-recovery.ts';

window.addEventListener('unhandledrejection', (event) => {
  const result = attemptChunkErrorRecovery({
    error: event.reason,
    storage: sessionStorage,
    reload: () => window.location.reload(),
  });
  if (result === 'already-attempted') {
    // Serahkan ke Error Boundary UI untuk menawarkan retry manual
  }
});
```

### 3. Replay check-in offline tanpa `Idempotency-Key` dan menghapus item gagal

Kode yang keliru:

```ts
// Salah: tidak membawa Idempotency-Key dan mengosongkan antrean walau gagal
async function syncAll(items: { tenantSlug: string; bookingId: string }[]) {
  for (const item of items) {
    await fetch(`/api/v1/tenants/${item.tenantSlug}/bookings/${item.bookingId}/check-in`, {
      method: 'POST',
    });
  }
  items.length = 0; // item yang gagal 503/offline ikut lenyap!
}
```

Akibatnya: check-in yang sebenarnya gagal karena gangguan sementara hilang tanpa jejak dari antrean meja depan. Sebaliknya, jika kode di-retry saat respons pertama terputus setelah server selesai menulis data, server mencatat kedatangan ganda karena tidak ada `Idempotency-Key`.

Perbaikan:

```ts
// Benar: bawa Idempotency-Key unik per operasi dan pertahankan item gagal sementara
const res = await fetch(
  `/api/v1/tenants/${item.tenantSlug}/bookings/${item.bookingId}/check-in`,
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': item.idempotencyKey },
    body: JSON.stringify({ queuedAt: item.queuedAt }),
  },
);
if (res.ok) {
  await markSynced(item.id);
} else if (res.status < 500) {
  await markFailedForReview(item.id);
}
// Untuk 5xx atau error jaringan, biarkan tetap 'pending' untuk retry berikutnya
```

### 4. Meng-cache endpoint multi-tenant sensitif atau `/env.js` dengan `StaleWhileRevalidate`

Kode yang keliru:

```ts
// Salah: mencampur endpoint ber-auth dan runtime config ke strategi berbasis cache
const routes = [
  { path: '/env.js', strategy: 'CacheFirst', cacheName: 'runtime-v1' },
  { path: '/api/v1/tenants/*/bookings', strategy: 'StaleWhileRevalidate', cacheName: 'api-v1' },
];
```

Akibatnya: pada tablet bersama yang digunakan lebih dari satu cabang atau admin multi-tenant (`klinik-sehat.antrerapi.test` lalu `salon-melati.antrerapi.test`), respons jadwal pelanggan dari tenant sebelumnya bisa tampil sesaat kepada tenant berikutnya (melanggar `BR-01` dan privasi pelanggan `BR-05`), sedangkan `/env.js` yang ter-cache membuat promosi image staging ke produksi tetap menembak API staging.

Perbaikan:

```ts
// Benar: pakai NetworkOnly untuk /env.js dan batasi StaleWhileRevalidate hanya untuk katalog publik
const routes = [
  { path: '/env.js', strategy: 'NetworkOnly', cacheName: 'none' },
  { path: '/api/v1/public/clinics', strategy: 'StaleWhileRevalidate', cacheName: 'antrerapi-api-public-v1' },
];
```

## Di dunia nyata

Bayangkan akhir pekan sibuk di jaringan klinik kecantikan dan salon fiktif yang memakai AntreRapi Console, misalnya `klinik-sehat.antrerapi.test` di Jakarta Selatan dan `salon-melati.antrerapi.test` di Bandung. Pada pukul 10.00 WIB, lebih dari 300 tablet resepsionis aktif melayani antrean pelanggan dengan uang muka (DP) layanan yang dicatat dalam integer Rupiah — contohnya `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(150000)` untuk menampilkan `Rp150.000` pada kartu reservasi.

Di jam sibuk itulah tim rekayasa menemukan bug kecil pada layar jadwal dan merilis hotfix v2.14.1 pukul 10.15 WIB. Karena aset Vite `/assets/*` ber-hash disajikan dengan `public, max-age=31536000, immutable` sementara `/index.html` dan `/sw.js` selalu memakai `no-cache, must-revalidate`, tidak ada kebutuhan untuk meminta ratusan outlet menekan hard refresh. Aset lama dipertahankan sementara di penyimpanan CDN sehingga resepsionis yang masih membuka sesi v2.14.0 tidak menemui `ChunkLoadError` saat berpindah tab. Bahkan bila ada tablet tertentu yang benar-benar mengalami version skew akibat cache proxy ISP lokal, helper `attemptChunkErrorRecovery` melakukan reload tunggal yang mulus via `sessionStorage` dan memulihkan layar tanpa loop.

Dua jam kemudian, router Wi-Fi di cabang `klinik-sehat.antrerapi.test` mengalami gangguan jaringan selama 12 menit akibat pemeliharaan ISP setempat. Tiga pelanggan baru tiba dan harus langsung check-in agar slot dokter tidak terlewat. Karena shell AntreRapi disajikan lewat strategi Workbox `NetworkFirst` dengan timeout pendek, layar check-in tetap responsif di tablet PWA `standalone`. Petugas menyimpan tiga transaksi check-in ke antrean IndexedDB lokal yang masing-masing membawa `Idempotency-Key` unik (`idem-...`). Saat koneksi pulih pada menit ke-13, tablet me-replay antrean secara berurutan. Salah satu respons HTTP sempat terputus di udara ketika pelanggan kedua dikirim ulang, tetapi karena backend mengenali `Idempotency-Key` yang sama, tidak ada nomor antrean ganda yang tercipta. Sementara itu, bila satu booking ternyata baru saja dibatalkan dari aplikasi pelanggan saat outlet sedang offline dan server membalas `409 Conflict`, antrean menandai item tersebut sebagai `failed` tanpa menghentikan sinkronisasi item ketiga yang valid.

Skenario semacam inilah yang membedakan sekadar "frontend berhasil di-build di lokal" dengan "frontend siap dioperasikan secara tahan banting di dunia nyata".

## Latihan

Seluruh latihan berikut terhubung langsung dengan proyek referensi dan solusi teruji di folder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Kerjakan secara mandiri terlebih dahulu sebelum membandingkan dengan solusi resmi.

1. **`[Dasar]` Aturan `Cache-Control` CDN** — Buat fungsi `resolveCdnCacheHeader(path)` yang mengembalikan header tepat untuk `/env.js`, `/sw.js`, `/` atau `/index.html`, `/assets/*`, dan aset non-hashed lainnya. Referensi solusi: [solusi/latihan-1/](solusi/latihan-1/README.md) (`src/cdn-policy.ts`, `test/cdn-policy.test.ts`).
   - *Kriteria selesai:* `/index.html` mengembalikan `'no-cache, must-revalidate'`, `/env.js` mengandung `no-store`, `/sw.js` mengandung `max-age=0`, `/assets/main-89ab.js` mengandung `immutable`, dan `pnpm test` di `solusi/latihan-1/` lulus.

2. **`[Menengah]` `ChunkLoadError` Single-Reload Guard** — Implementasikan fungsi `recoverChunkLoadOnce` yang mendeteksi `ChunkLoadError` maupun `Failed to fetch dynamically imported module`, memanggil `markReloaded` dan `reloadPage` maksimal satu kali per sesi, lalu mengembalikan nilai boolean apakah reload dijalankan. Referensi solusi: [solusi/latihan-2/](solusi/latihan-2/README.md) (`src/chunk-guard.ts`, `test/chunk-guard.test.ts`).
   - *Kriteria selesai:* Pemanggilan pertama untuk error chunk mengembalikan `true` dan memanggil `reloadPage` sekali, pemanggilan kedua mengembalikan `false` tanpa menambah panggilan `reloadPage`, dan `pnpm test` di `solusi/latihan-2/` lulus.

3. **`[Menengah]` Replay Antrean Check-In Offline Idempoten** — Buat fungsi asinkron `replayOfflineQueue(queue, sendCheckin)` yang memproses item berurutan, mengumpulkan `bookingId` yang berhasil ke `synced`, dan mempertahankan item yang gagal (beserta `idempotencyKey`-nya) di `remaining` untuk retry berikutnya. Referensi solusi: [solusi/latihan-3/](solusi/latihan-3/README.md) (`src/offline-sync.ts`, `test/offline-sync.test.ts`).
   - *Kriteria selesai:* Item yang menghasilkan `true` masuk ke `synced`, item yang menghasilkan `false` tetap utuh dengan `idempotencyKey` asalnya di `remaining`, dan `pnpm test` di `solusi/latihan-3/` lulus.

4. **`[Tantangan]` Pembersihan Service Worker Legacy** — Implementasikan fungsi `purgeLegacyServiceWorkerCaches(target)` yang memanggil `unregisterAll()` lalu menghapus hanya bucket cache yang berawalan `legacy-` atau mengandung `html-forever`, tanpa menyentuh cache modern seperti `antrerapi-assets-v1`. Referensi solusi: [solusi/latihan-4/](solusi/latihan-4/README.md) (`src/sw-bridge.ts`, `test/sw-bridge.test.ts`).
   - *Kriteria selesai:* `unregistered` sesuai hasil `unregisterAll()`, `deletedCaches` hanya memuat cache legacy (`['legacy-v1-html']`), cache `antrerapi-assets-v1` tidak terhapus, dan `pnpm test` di `solusi/latihan-4/` lulus.

## Ringkasan

- Pisahkan kebijakan [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) berdasarkan sifat mutabilitas: `/env.js` memakai `no-store`, `/sw.js` dan `/index.html` memakai `no-cache, must-revalidate` dengan validasi [ETag](../../../05-lampiran/glosarium.md#etag), sementara aset ber-hash `/assets/*` memakai `public, max-age=31536000, immutable`.
- Jangan pernah mengembalikan fallback `index.html` berstatus `200 OK` untuk permintaan `/assets/*` yang hilang agar cache CDN tidak teracuni dokumen HTML.
- Pertahankan aset ber-hash rilis sebelumnya selama jendela deploy bergulir, dan lindungi tab lama dari infinite reload loop memakai single-reload guard `sessionStorage` saat terjadi `ChunkLoadError`.
- Padukan Web App Manifest (`display: "standalone"`) dengan strategi routing [Workbox](../../../05-lampiran/glosarium.md#workbox) yang tepat: `NetworkOnly` untuk `/env.js` dan mutasi check-in, `NetworkFirst` untuk navigasi HTML, `StaleWhileRevalidate` untuk katalog publik, dan `CacheFirst` untuk `/assets/*`.
- Rancang antrean check-in offline [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) dengan [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) unik (`BR-04`) dan klasifikasikan respons HTTP secara presisi (`2xx` → `synced`, `4xx` → `failed`, `5xx`/network error → tetap `pending`).
- Patuhi isolasi multi-tenant (`BR-01`) dan perlindungan data pribadi pelanggan (`BR-05`) di penyimpanan browser tablet bersama; jangan mencampurkan antrean atau cache API privat lintas tenant.
- Saat memigrasikan [Service Worker](../../../05-lampiran/glosarium.md#service-worker) legacy yang membekukan `index.html`, perbaiki header `/sw.js` menjadi `no-cache`, jalankan `unregister()`, dan hapus hanya bucket cache `legacy-*` atau `html-forever` agar cache modern tetap utuh.

## Referensi resmi

- [MDN — HTTP Caching (`Cache-Control`, `ETag`, `Vary`)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Cache-Control)
- [Chrome Developers — Workbox Caching Strategies Overview](https://developer.chrome.com/docs/workbox/caching-strategies-overview)
- [Chrome Developers — Workbox Background Sync](https://developer.chrome.com/docs/workbox/modules/workbox-background-sync)
- [web.dev — Progressive Web Apps](https://web.dev/explore/progressive-web-apps)
- [MDN — IndexedDB API](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)
- [Vite — Building for Production](https://vite.dev/guide/build)

## Checkpoint capstone

- [x] Web App Manifest PWA (`/manifest.webmanifest`) dan antrean check-in offline IndexedDB dengan `Idempotency-Key` (`BR-04`) terintegrasi pada [Capstone AntreRapi Milestone M4](../../capstone-saas-booking-console/README.md).
- [x] Pemetaan aturan emas `Cache-Control` CDN (`/env.js` `no-store`, `/index.html` & `/sw.js` `no-cache`, `/assets/*` `immutable`) serta single-reload guard `ChunkLoadError` terverifikasi melalui suite test Vitest + MSW 3.
- [ ] Audit retensi aset ber-hash minimal 24–72 jam, header `Vary: Accept-Encoding`, dan prosedur pembersihan Service Worker legacy di environment staging sebelum rilis produksi penuh.

---

← [Modul 23 · CI/CD, Supply Chain Security & Feature Flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) · [Capstone · SaaS Booking Console (AntreRapi)](../../capstone-saas-booking-console/README.md) →
