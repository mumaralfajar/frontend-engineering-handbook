# Bank Soal Interview: Next.js

> **Status:** Selesai · 12 pertanyaan wawancara teknis Next.js 16 App Router untuk level Junior–Menengah, Senior, dan Staff/Arsitek beserta poin jawaban kuat dan sinyal bahaya (red flag).

---

## Level Junior–Menengah (Soal 1–4)

1. **Apa perbedaan mendasar antara React Server Components (RSC) dan Client Components (`"use client"`) di Next.js 16?**
   - **Poin Jawaban Kuat:** RSC dieksekusi hanya di server dan tidak mengirim JS komponennya ke browser, sedangkan `"use client"` menandai batas modul yang di-hydrate di client untuk interaktivitas (`useState`, event browser).
   - **Red Flag:** Mengira `"use client"` berarti komponen sama sekali tidak di-render di server saat SSR awal.

2. **Mengapa kita tetap harus meminimalkan penempatan `"use client"` di komponen layout teratas?**
   - **Poin Jawaban Kuat:** Menandai parent tinggi sebagai `"use client"` menarik seluruh impor pohon di bawahnya ke bundel JS client, kecuali Server Component diteruskan sebagai `children` slot.
   - **Red Flag:** Menambahkan `"use client"` di semua file agar tidak perlu memikirkan batas server/client.

3. **Bagaimana cara mencegah request waterfall saat halaman Server Component membutuhkan 3 sumber data independen?**
   - **Poin Jawaban Kuat:** Menjalankan query secara paralel memakai `Promise.all` atau memecah bagian lambat ke dalam komponen terpisah yang dibungkus `<Suspense>` agar streaming HTML tetap instan.
   - **Red Flag:** Menulis tiga `await` berurutan di satu fungsi `page.tsx` tanpa alasan ketergantungan data.

4. **Apa fungsi `loading.tsx` dan `error.tsx` pada App Router?**
   - **Poin Jawaban Kuat:** `loading.tsx` otomatis membungkus segmen rute dengan React `<Suspense>` untuk streaming fallback instan, sedangkan `error.tsx` (wajib `"use client"`) bertindak sebagai Error Boundary segmen rute.
   - **Red Flag:** Lupa bahwa `error.tsx` harus berupa Client Component.

---

## Level Senior (Soal 5–8)

5. **Jelaskan model Cache Components (`"use cache"`) di Next.js 16 beserta peran `cacheTag` dan `updateTag`.**
   - **Poin Jawaban Kuat:** Caching di Next.js 16 bersifat opt-in lewat `"use cache"` di file/komponen/fungsi; `cacheTag` melabeli entri cache agar saat mutasi terjadi di Server Action, `updateTag`/`revalidateTag` segera menginvalidasi data terkait.
   - **Red Flag:** Mengira setiap `fetch()` di Next.js 16 otomatis ter-cache selamanya seperti perilaku awal Next.js 13/14.

6. **Mengapa pemeriksaan sesi di `proxy.ts` saja belum cukup untuk mengamankan Server Actions dan Route Handlers?**
   - **Poin Jawaban Kuat:** Server Actions diekspos sebagai HTTP POST endpoint publik yang dapat dipanggil langsung melewati navigasi UI; Data Access Layer (`server-only`) tetap wajib memverifikasi sesi, otorisasi peran/kepemilikan, dan skema Zod di setiap mutasi.
   - **Red Flag:** Berasumsi jika user tidak melihat tombol di UI atau diblokir di `proxy.ts`, endpoint mutasi otomatis aman.

7. **Bagaimana mencegah kebocoran data sensitif (seperti NIK atau hash password) melalui payload RSC?**
   - **Poin Jawaban Kuat:** Hanya lewatkan DTO terproyeksi (field yang benar-benar tampil di UI) dari Server Component ke Client Component melalui fungsi DAL `server-only`, karena seluruh props Client Component terlihat di HTML/RSC stream.
   - **Red Flag:** Melempar seluruh baris objek ORM/database langsung ke props Client Component.

8. **Mengapa store Zustand global di level modul berbahaya pada aplikasi Next.js SSR, dan bagaimana memperbaikinya?**
   - **Poin Jawaban Kuat:** Proses Node.js server melayani banyak pengguna sekaligus; variabel modul global bisa membocorkan state antar-request. Solusinya membuat factory store yang disediakan lewat React Context per-tree.
   - **Red Flag:** Memakai singleton `create(...)` global untuk menyimpan data keranjang atau user di Next.js.

---

## Level Staff / Arsitek (Soal 9–12)

9. **Bagaimana merancang Partial Prerendering (PPR) dan streaming pada halaman produk e-commerce dengan stok/harga personal?**
   - **Poin Jawaban Kuat:** Shell statis dan deskripsi produk di-cache dengan `"use cache"`, sedangkan komponen harga personal/keranjang membaca `cookies()` di dalam `<Suspense>` dinamis sehingga TTFB tetap rendah tanpa kebocoran cache antar-user.
   - **Red Flag:** Mematikan seluruh caching halaman hanya karena ada satu badge nama pengguna di header.

10. **Bagaimana strategi memverifikasi CSP nonce, `proxy.ts`, dan Server Actions secara meyakinkan di CI?**
    - **Poin Jawaban Kuat:** Menjalankan Playwright E2E melawan `next build && next start` (bukan hanya unit test jsdom) guna memeriksa header CSP per request, redirect autentikasi, dan mutasi DB/mock nyata.
    - **Red Flag:** Hanya mengandalkan unit test Vitest untuk mengklaim alur SSR dan `proxy.ts` aman.

11. **Jelaskan arsitektur Docker `output: "standalone"` non-root untuk Next.js 16 agar image ramping dan aman.**
    - **Poin Jawaban Kuat:** Multi-stage build menyalin hanya `.next/standalone`, `.next/static`, dan `public`, lalu dijalankan dengan user non-root (`USER nextjs`) serta memisahkan runtime env dari variabel publik `NEXT_PUBLIC_*`.
    - **Red Flag:** Menyalin seluruh `node_modules` devDependencies dan menjalankan container sebagai `root`.

12. **Bagaimana merencanakan migrasi dari Pages Router ke App Router pada aplikasi produksi besar tanpa menghentikan rilis?**
    - **Poin Jawaban Kuat:** Memanfaatkan koeksistensi `pages/` dan `app/` dalam satu repositori (memigrasikan rute demi rute, memindahkan `getServerSideProps` ke Server Component + DAL, dan mengisolasi Client Islands) atau memakai Multi-Zones bila tim terpisah.
    - **Red Flag:** Menghentikan fitur produk selama 4 bulan untuk menulis ulang seluruh `pages/` sekaligus.

---

← [Lampiran](README.md) · [Silabus](../SILABUS.md)
