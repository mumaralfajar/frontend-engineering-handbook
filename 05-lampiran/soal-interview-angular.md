# Bank Soal Interview: Angular

> **Status:** Selesai · 12 pertanyaan wawancara teknis Angular 22 (Signals/Zoneless) untuk level Junior–Menengah, Senior, dan Staff/Arsitek beserta poin jawaban kuat dan sinyal bahaya (red flag).

---

## Level Junior–Menengah (Soal 1–4)

1. **Apa keunggulan Angular 22 mode Zoneless + Signals dibanding arsitektur Zone.js klasik?**
   - **Poin Jawaban Kuat:** Menghilangkan overhead monkey-patching `Zone.js`, mengecilkan bundel awal, menghasilkan stack trace yang bersih, dan hanya menandai view yang membaca `signal()` terkait untuk diperbarui.
   - **Red Flag:** Mengira Zoneless berarti `setTimeout` atau `Promise` tidak lagi bisa memperbarui UI di Angular.

2. **Kapan harus memakai `computed()` dibanding `effect()` saat bekerja dengan Angular Signals?**
   - **Poin Jawaban Kuat:** `computed()` dipakai untuk seluruh nilai turunan sinkron secara deklaratif tanpa side effect; `effect()` hanya untuk sinkronisasi ke API eksternal/imperatif (seperti logging atau DOM canvas), bukan menyalin nilai antar-signal.
   - **Red Flag:** Menggunakan `effect()` untuk mengisi signal kedua setiap kali signal pertama berubah.

3. **Bagaimana `ControlValueAccessor` (CVA) menjembatani input nominal rupiah integer (`BR-02`) dengan Reactive Forms?**
   - **Poin Jawaban Kuat:** CVA memisahkan representasi tampilan terformat (`1.500.000` di `<input>`) dari nilai model (`1500000` integer lewat `onChange`) sehingga validasi batas nominal tetap akurat tanpa float.
   - **Red Flag:** Menyimpan string ber-titik `"Rp 1.500.000"` langsung ke dalam nilai `FormControl`.

4. **Mengapa operator RxJS `switchMap` cocok untuk pencarian CIF namun berbahaya untuk tombol submit transfer (`exhaustMap`)?**
   - **Poin Jawaban Kuat:** `switchMap` membatalkan request lama saat input baru datang (ideal untuk autocomplete agar hasil usang tidak menimpa hasil terbaru), sedangkan `exhaustMap` mengabaikan klik beruntun hingga request transfer selesai sehingga mencegah double-submit.
   - **Red Flag:** Menggunakan `mergeMap` untuk keduanya tanpa mempertimbangkan race condition atau transaksi ganda.

---

## Level Senior (Soal 5–8)

5. **Bagaimana Anda merancang single-flight token refresh pada `HttpInterceptorFn` saat 5 request paralel mendapat `401`?**
   - **Poin Jawaban Kuat:** Menyimpan satu `Observable` / `Promise` refresh yang sedang berjalan (`inFlightRefresh$`) menggunakan `shareReplay(1)` dan membersihkan referensinya di `finalize`, sehingga hanya 1 request `/refresh` dikirim sementara 4 request lain menunggu dan di-retry.
   - **Red Flag:** Membiarkan setiap interceptor yang menerima `401` langsung menembak endpoint `/refresh` secara bersamaan.

6. **Mengapa `CanMatchFn` lebih aman daripada `CanActivateFn` untuk menyembunyikan modul portal Checker?**
   - **Poin Jawaban Kuat:** `CanMatchFn` mengevaluasi izin sebelum Angular mencocokkan rute dan mengunduh lazy chunk JS modul terkait, sedangkan `CanActivateFn` tetap memuat bundel rute tersebut terlebih dahulu.
   - **Red Flag:** Mengandalkan route guard Angular sebagai pengganti otorisasi di backend.

7. **Mengapa `shareReplay(1)` tanpa `refCount: true` sering menyebabkan memory leak pada stream kurs valas?**
   - **Poin Jawaban Kuat:** Tanpa `refCount: true`, `shareReplay(1)` menahan langganan ke sumber upstream tetap hidup selamanya walaupun seluruh komponen subscriber sudah `OnDestroy`.
   - **Red Flag:** Menjawab "karena `shareReplay` tidak mendukung `takeUntilDestroyed`".

8. **Bagaimana memuat konfigurasi environment secara runtime (`public/config.json`) di image Docker Nginx tanpa rebuild?**
   - **Poin Jawaban Kuat:** Menggunakan `provideAppInitializer(() => inject(RuntimeConfigService).loadConfig())` untuk mengambil `/config.json` saat startup aplikasi serta mengatur Nginx `Cache-Control: no-store` khusus pada `/config.json`.
   - **Red Flag:** Melakukan `ng build` ulang dengan `fileReplacements` untuk setiap environment staging/production.

---

## Level Staff / Arsitek (Soal 9–12)

9. **Bagaimana strategi menegakkan batas modul Nx (`feature`, `data-access`, `ui`, `util`) pada tim perbankan multi-squad?**
   - **Poin Jawaban Kuat:** Memberi tag tipe library di tiap slice, melarang `ui`/`util` mengimpor `data-access` atau `feature`, serta menjadikannya gate wajib (`lint:boundaries`) di CI sebelum build.
   - **Red Flag:** Mengizinkan komponen `shared/ui` menyuntikkan service HTTP atau store domain tertentu.

10. **Bagaimana merancang antrean offline outbox dengan `@angular/service-worker` yang tetap patuh pada `BR-03` dan `BR-04`?**
    - **Poin Jawaban Kuat:** Mengonfigurasi `ngsw-config.json` (prefetch app shell, freshness API) dengan header `no-store` pada `ngsw.json`, menyimpan draf offline ber-`idempotencyKey` (`BR-03`), dan menolak keras penyimpanan NIK 16-digit mentah di browser storage (`BR-04`).
    - **Red Flag:** Men-cache seluruh respons endpoint API sensitif dengan strategi `performance` jangka panjang tanpa mempertimbangkan PII.

11. **Bagaimana merencanakan migrasi aplikasi Angular v16 (`NgModule` + `Zone.js`) menuju Angular 22 (`Standalone` + `Signals` + `Zoneless`) tanpa big-bang rewrite?**
    - **Poin Jawaban Kuat:** Upgrade versi mayor bertahap per hop, jalankan schematic resmi CLI (`standalone`, `control-flow`, `inject`, `signal-input-migration`) per domain fitur, manfaatkan `importProvidersFrom` selama fase hibrid, lalu audit kesiapan Zoneless sebelum mencabut `zone.js`.
    - **Red Flag:** Menghapus `zone.js` di hari pertama tanpa memigrasikan komponen yang masih memutasi state di luar Signal/`OnPush`.

12. **Bagaimana mengamankan asisten CS berbasis streaming AI (`ReadableStream` + RAG) di Angular 22?**
    - **Poin Jawaban Kuat:** Mendekode chunk stream dengan `TextDecoder({ stream: true })` ke Signal dengan dukungan `AbortController`, menyanitasi output HTML via `DomSanitizer`/penghapusan `script`/`on*`/`javascript:` + CSP `Trusted Types`, menampilkan sitasi SOP, dan mewajibkan gerbang konfirmasi human-in-the-loop bebas PII (`BR-04`).
    - **Red Flag:** Mengikat string HTML mentah dari LLM langsung ke `[innerHTML]` memakai `bypassSecurityTrustHtml`.

---

← [Lampiran](README.md) · [Silabus](../SILABUS.md)
