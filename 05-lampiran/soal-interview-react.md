# Bank Soal Interview: React

> **Status:** Selesai · 12 pertanyaan wawancara teknis React 19 + Vite 8 untuk level Junior–Menengah, Senior, dan Staff/Arsitek beserta poin jawaban kuat dan sinyal bahaya (red flag).

---

## Level Junior–Menengah (Soal 1–4)

1. **Mengapa derived state sebaiknya dihitung langsung saat render ketimbang disinkronkan lewat `useEffect`?**
   - **Poin Jawaban Kuat:** Menghindari satu siklus render tambahan yang sia-sia, mencegah UI menampilkan nilai basi sesaat, dan menyederhanakan aliran data searah.
   - **Red Flag:** Menjawab "karena `useEffect` selalu lebih lambat" tanpa memahami masalah render ganda dan sinkronisasi state.

2. **Jelaskan penyebab terjadinya stale closure di dalam `useEffect` atau event handler async, serta cara memperbaikinya.**
   - **Poin Jawaban Kuat:** Callback menangkap nilai state/props dari siklus render lama ketika dependency array tidak lengkap atau timer/listener tidak dibersihkan; diperbaiki lewat dependency array jujur, functional updater `setState(prev => ...)`, atau cleanup `AbortController`.
   - **Red Flag:** Menyarankan menonaktifkan rule `exhaustive-deps` dengan komentar `eslint-disable`.

3. **Kapan `key` prop pada daftar elemen menyebabkan bug UI jika diisi index array?**
   - **Poin Jawaban Kuat:** Saat item ditambah di tengah, dihapus, atau diurutkan ulang, React salah mengaitkan state lokal komponen anak (misalnya isi `<input>`) ke item berbeda. Gunakan ID stabil dari domain.
   - **Red Flag:** Mengira `key` hanya untuk menghilangkan warning console React.

4. **Bagaimana React 19 menyederhanakan penanganan form submit asinkron dibanding pola `useState` manual?**
   - **Poin Jawaban Kuat:** Memanfaatkan Form Actions dan `useActionState` untuk melacak `isPending`, hasil error/sukses, serta mencegah double-submit tanpa boilerplate flag boolean terpisah.
   - **Red Flag:** Tidak mengetahui perbedaan state submit transisional vs validasi skema client.

---

## Level Senior (Soal 5–8)

5. **Bagaimana Anda membagi tanggung jawab antara URL SearchParams, TanStack Query, dan Zustand 5?**
   - **Poin Jawaban Kuat:** URL SearchParams untuk filter/halaman agar link dapat dibagikan; TanStack Query untuk server cache, deduplikasi, dan background refetch; Zustand 5 (dengan selector `useShallow`) khusus untuk client UI state lintas komponen yang tidak berasal dari API.
   - **Red Flag:** Menyalin respons API dari TanStack Query ke Zustand store tanpa alasan jelas.

6. **Bagaimana cara mencegah double-submit dan race condition pada mutasi pembayaran atau booking di React SPA?**
   - **Poin Jawaban Kuat:** Mengunci tombol saat `isPending`, menyertakan `idempotencyKey` unik per percobaan transaksi, serta membatalkan request pencarian sebelumnya dengan `AbortSignal`.
   - **Red Flag:** Hanya mengandalkan `disabled={loading}` di tombol UI tanpa idempotency key.

7. **Mengapa menyimpan token JWT di `localStorage` berisiko pada aplikasi SaaS, dan bagaimana pola aman di React SPA?**
   - **Poin Jawaban Kuat:** `localStorage` dapat dibaca oleh script apa pun jika terjadi XSS; pola aman memakai BFF dengan cookie `HttpOnly`, `Secure`, `SameSite=Lax`, serta sanitasi HTML eksternal memakai DOMPurify.
   - **Red Flag:** Menganggap `localStorage` aman selama memakai HTTPS.

8. **Jelaskan peran MSW 3 dalam piramida pengujian React modern dibanding mocking `global.fetch` manual.**
   - **Poin Jawaban Kuat:** MSW mencegat request pada lapisan jaringan standar (`fetch`/XHR), sehingga kode aplikasi, interceptor auth, dan retry TanStack Query teruji utuh tanpa mengotori kode produksi dengan flag mock.
   - **Red Flag:** Hanya mengetes komponen UI dengan memalsukan hook TanStack Query sepenuhnya.

---

## Level Staff / Arsitek (Soal 9–12)

9. **Apa dampak React Compiler terhadap penggunaan `useMemo` dan `useCallback` di codebase besar?**
   - **Poin Jawaban Kuat:** Compiler melakukan memoization otomatis yang aman pada komponen murni, mengurangi boilerplate manual, namun tetap menuntut kepatuhan Rules of React (tidak memutasi props/state di tempat saat render).
   - **Red Flag:** Mengira React Compiler otomatis memperbaiki komponen yang melakukan mutasi objek langsung.

10. **Bagaimana merancang Feature-Sliced Design (FSD) dan batas modul di monorepo React multi-squad?**
    - **Poin Jawaban Kuat:** Memisahkan lapisan `app -> pages -> widgets -> features -> entities -> shared`, melarang impor lintas fitur sejajar, serta menegakkan aturan boundary lewat linter di CI.
    - **Red Flag:** Membiarkan barrel file `index.ts` bercabang saling mengimpor hingga terjadi circular dependency.

11. **Bagaimana mengaudit dan menurunkan skor INP yang buruk (misalnya 420 ms) pada tabel jadwal padat di React?**
    - **Poin Jawaban Kuat:** Memakai Chrome DevTools Performance trace untuk membedakan input delay vs rendering, melokalkan state ke komponen sel/baris, memakai `useDeferredValue`, serta menerapkan virtualization untuk ribuan baris.
    - **Red Flag:** Menebak-nebak lalu membungkus seluruh aplikasi dengan `React.memo` tanpa profiling.

12. **Kapan aplikasi React + Vite 8 harus tetap dipertahankan sebagai SPA, dan kapan sebaiknya dipindahkan ke Next.js?**
    - **Poin Jawaban Kuat:** Pertahankan React + Vite 8 untuk console/dashboard di belakang login dengan hosting statis murah; pindah atau split ke Next.js hanya jika halaman publik butuh SEO organik, OpenGraph dinamis, atau SSR cepat.
    - **Red Flag:** Memigrasikan seluruh aplikasi internal ke Next.js tanpa analisis kebutuhan SEO/hosting.

---

← [Lampiran](README.md) · [Silabus](../SILABUS.md)
