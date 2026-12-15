# Modul 24 · Hosting, CDN Caching & PWA Offline-First

**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai containerization & header Nginx pada Modul 22 serta pipeline CI/CD pada Modul 23.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menerapkan aturan emas [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) di CDN dan Nginx agar `index.html` selalu segar sementara aset ber-hash di-cache `immutable`.
2. Menangani `ChunkLoadError` saat rilis bertahap dengan guard `sessionStorage` agar tidak terjadi infinite reload loop.
3. Merancang [PWA](../../../05-lampiran/glosarium.md#pwa) Offline-First untuk AntreRapi menggunakan [Workbox](../../../05-lampiran/glosarium.md#workbox) routing strategy dan antrean check-in [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) yang idempoten.
4. Mendiagnosis dan membersihkan Service Worker legacy yang salah meng-cache `index.html` selamanya.

---

## 1. Aturan Emas CDN Caching

Setiap deploy Vite menghasilkan nama berkas ber-hash seperti `/assets/app-a1b2c3d4.js`, sedangkan titik masuk aplikasi selalu berada di `/index.html`. Kesalahan menyamakan `Cache-Control` antara keduanya menyebabkan pengguna melihat layar putih atau `ChunkLoadError`.

```mermaid
flowchart LR
    A["Request /index.html atau /sw.js"] -->|"no-cache, must-revalidate"| B["Validasi ke Origin / CDN"]
    C["Request /env.js"] -->|"no-store, max-age=0"| B
    D["Request /assets/* (hashed)"] -->|"public, max-age=31536000, immutable"| E["Langsung dari Browser/CDN Cache"]
```

Implementasi pada [kode/src/cdn/cache-headers.ts](kode/src/cdn/cache-headers.ts) memetakan keempat pola utama:

- `/env.js`: `no-store, no-cache, must-revalidate, max-age=0` — tidak boleh pernah tersimpan di disk browser atau edge CDN.
- `/sw.js` dan `/workbox-*.js`: `no-cache, max-age=0, must-revalidate` — browser harus selalu mengecek byte Service Worker terbaru.
- `/index.html`: `no-cache, must-revalidate` — selalu memvalidasi ETag agar menunjuk hash aset terbaru.
- `/assets/*`: `public, max-age=31536000, immutable` — aman di-cache 1 tahun penuh karena hash berubah setiap isi file berubah.

---

## 2. Pemulihan `ChunkLoadError` Saat Rilis Bergulir

Saat versi baru di-deploy ke CDN, pengguna yang sudah membuka tab sebelumnya masih memegang `index.html` lama. Jika mereka menavigasi ke rute lazy-loaded yang hash-nya sudah diganti, browser melempar `ChunkLoadError` atau `Failed to fetch dynamically imported module`.

Helper `attemptChunkErrorRecovery` di [kode/src/pwa/chunk-recovery.ts](kode/src/pwa/chunk-recovery.ts) memeriksa flag `sessionStorage` (`antrerapi:chunk-reload-attempted`):

1. Jika error cocok dengan kegagalan memuat chunk dan reload belum pernah dicoba pada sesi tab ini, simpan flag lalu panggil `window.location.reload()`.
2. Jika sudah pernah reload, hentikan percobaan agar Error Boundary dapat menampilkan UI fallback yang ramah tanpa infinite loop.

---

## 3. PWA Offline-First AntreRapi: Workbox & Antrean IndexedDB

Petugas front-desk klinik AntreRapi sering menghadapi koneksi seluler yang putus-nyambung saat melakukan check-in pasien.

1. **Web App Manifest ([kode/public/manifest.webmanifest](kode/public/manifest.webmanifest)):** Mendefinisikan `display: "standalone"`, `start_url: "/"`, dan ikon PWA.
2. **Strategi Routing [Workbox](../../../05-lampiran/glosarium.md#workbox) ([kode/src/pwa/workbox-config.ts](kode/src/pwa/workbox-config.ts)):**
   - `NetworkOnly` untuk `/env.js` dan mutasi `POST .../check-in` (ditopang Background Sync queue).
   - `NetworkFirst` untuk navigasi HTML.
   - `StaleWhileRevalidate` untuk direktori klinik publik.
   - `CacheFirst` untuk `/assets/*`.
3. **Antrean Check-In [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) ([kode/src/pwa/offline-checkin-queue.ts](kode/src/pwa/offline-checkin-queue.ts)):** Menyimpan payload check-in beserta `Idempotency-Key` unik ketika offline, lalu me-replay secara berurutan ketika koneksi pulih agar backend tidak mencatat check-in ganda.

> [!IMPORTANT]
> **Di production:** Jangan pernah memasang `immutable` atau `max-age` panjang pada `/index.html`, `/env.js`, dan `/sw.js`. Jika `index.html` atau `sw.js` tertahan di cache browser/CDN, perbaikan bug dan rilis baru tidak akan pernah diterima pengguna.

> [!WARNING]
> **Jebakan:** Menangani `ChunkLoadError` dengan memanggil `window.location.reload()` tanpa batas akan memicu infinite reload loop saat koneksi pengguna sedang offline atau CDN mengalami gangguan sementara.

---

## 4. Jembatan Legacy: Mengganti Service Worker yang Membekukan `index.html`

Aplikasi legacy sering mendaftarkan Service Worker kustom dengan `cache.match(event.request)` untuk `index.html` tanpa revalidasi. Akibatnya, aplikasi tetap menampilkan versi bulan lalu meski server sudah diperbarui.

Langkah perbaikan aman:

1. Sajikan `sw.js` baru dengan `Cache-Control: no-cache, max-age=0, must-revalidate`.
2. Jalankan pembersihan cache `legacy-*` dan `unregister()` Service Worker lama sebelum mengaktifkan konfigurasi Workbox baru.

---

## 5. Latihan Praktik

1. **Aturan `Cache-Control` CDN** — Tulis resolver header cache yang membedakan `/index.html`, `/env.js`, `/sw.js`, dan `/assets/*`.  
   *Kriteria selesai:* `/env.js` memakai `no-store` dan `/assets/*` memakai `immutable`. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **`ChunkLoadError` Single-Reload Guard** — Implementasikan guard agar `reloadPage` dipanggil maksimal satu kali per sesi tab.  
   *Kriteria selesai:* Pemanggilan kedua untuk `ChunkLoadError` mengembalikan `false`. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Replay Antrean Check-In Offline Idempoten** — Buat fungsi replay yang mempertahankan item gagal di antrean dan menghapus item yang sukses.  
   *Kriteria selesai:* Item yang gagal tetap tersimpan untuk retry berikutnya. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Pembersihan Service Worker Legacy** — Implementasikan helper untuk meng-unregister SW lama dan menghapus cache `legacy-*` tanpa menyentuh cache `antrerapi-assets-v1`.  
   *Kriteria selesai:* Cache modern tetap utuh dan SW legacy terhapus. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Rangkuman

- Pisahkan kebijakan cache antara `index.html`/`sw.js` (`no-cache`), `/env.js` (`no-store`), dan `/assets/*` (`immutable`).
- Tangani `ChunkLoadError` dengan single-reload guard di `sessionStorage`.
- Gabungkan strategi Workbox dan antrean IndexedDB ber-`Idempotency-Key` untuk menjaga alur check-in AntreRapi tetap andal saat offline.

---

## Checkpoint capstone

- [x] Web App Manifest PWA (`/manifest.webmanifest`) dan antrean check-in offline IndexedDB dengan `Idempotency-Key` terintegrasi pada [Capstone AntreRapi Milestone M4](../../capstone-saas-booking-console/README.md).

---

## Referensi

- [Workbox Caching Strategies](https://developer.chrome.com/docs/workbox/caching-strategies-overview)
- [MDN — HTTP Caching (`Cache-Control`)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Cache-Control)
- [web.dev — Progressive Web Apps](https://web.dev/explore/progressive-web-apps)

---

← [Modul 23 · CI/CD, Supply Chain Security & Feature Flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) · [Capstone · SaaS Booking Console (AntreRapi)](../../capstone-saas-booking-console/README.md) →
