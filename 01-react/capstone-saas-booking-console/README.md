<!-- status:draft -->
# Capstone · SaaS Booking Console (AntreRapi)

> Track React (TypeScript 7 · Vite 8) · Spesifikasi produk dan teknis · Dibangun bertahap dalam 5 milestone (±60 jam)

Dokumen ini adalah spesifikasi capstone track React SPA. Setiap modul Bagian I–VI punya bagian **Checkpoint capstone** yang merujuk ke milestone dan aturan bisnis (`BR-xx`) di sini. Capstone ini dirancang agar berjalan **mandiri secara lokal** dengan MSW 3 / mock server Node, sekaligus kompatibel sebagai UI web bagi backend NestJS (`SaaS Booking Multi-tenant`) di [backend-engineering-handbook](https://github.com/mumaralfajar/backend-engineering-handbook).

| Milestone | Dikerjakan setelah | Modul terkait | Estimasi | Fokus |
|---|---|---|---|---|
| M1 | Bagian I | 01–07 | 10 jam | Shell konsol, daftar staf & layanan, routing URL filter, form booking multi-step tervalidasi |
| M2 | Bagian II | 08–12 | 12 jam | TanStack Query sync, Zustand state UI, kalender/drag slot aksesibel WCAG AA, SSE antrean live |
| M3 | Bagian III | 13–17 | 14 jam | Login OIDC PKCE Keycloak + BFF/refresh queue, RBAC/ABAC per tenant, suite Vitest/MSW/Playwright & OTel |
| M4 | Bagian IV–V | 18–24 | 12 jam | Struktur FSD + Turborepo paket `@antrerapi/ui`, Docker Nginx runtime config, CI & PWA offline queue |
| M5 | Bagian VI | 25–30 | 12 jam | i18n ID/EN & zona waktu WIB/WITA/WIT, asisten AI jadwal streaming, React Compiler & publishing UI |

> [!NOTE]
> Milestone **M1–M4** sudah terimplementasi di [`kode/`](kode/README.md) (`react@19.3.1`, `react-router@8.5.4`, `react-hook-form@7.93.0`, `zod@4.6.7`, `@tanstack/react-query@5.108.7`, `zustand@5.1.0`, `tailwindcss@4.3.5`, `@radix-ui/react-dialog@1.3.4`, `dompurify@3.5.1`, `react-error-boundary@6.1.7`, `@playwright/test@1.66.0`, `axe-core@4.14.1`, `msw@3.0.11`, `vite@8.4.2`, `vitest@5.1.2`). Aturan bisnis (`BR-01`–`BR-05`) dan acceptance criteria menjadi kontrak stabil lintas fase.

## Menjalankan dan menguji Milestone M1–M4

```powershell
cd 01-react/capstone-saas-booking-console/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

---

## 1. Ringkasan dan latar belakang bisnis

**PT Antre Rapi Nusantara** (perusahaan fiktif) menyediakan **AntreRapi**, SaaS reservasi untuk UMKM jasa (salon, barbershop, klinik kecantikan, studio). Seluruh nama perusahaan, tenant, staf, dan pelanggan di materi adalah fiktif dengan domain `antrerapi.test` (`salon-melati.antrerapi.test`, `klinik-sehat.antrerapi.test`).

Masalah UI yang harus diselesaikan **AntreRapi Console**:

- Resepsionis perlu melihat ketersediaan puluhan slot staf lintas cabang dalam satu pandangan kalender cepat tanpa lag (`INP <= 200ms`).
- Dua resepsionis atau widget pelanggan bisa menekan booking slot yang sama secara bersamaan — UI harus menampilkan status optimistic dengan rollback aman saat backend membalas `409 Conflict` (`ProblemDetails` RFC 9457).
- Pemilik UMKM sering bekerja di area dengan koneksi Wi-Fi tidak stabil; check-in pelanggan di meja depan harus tetap aman dan tidak memicu aksi ganda.

---

## 2. Tujuan belajar capstone

1. Merancang SPA React 19 + Vite 8 terstruktur dengan pemisahan tegas antara client state (Zustand/URL) dan server state (TanStack Query).
2. Membangun form reservasi bertahap dan penjadwalan kompleks dengan validasi Zod 4, aksesibilitas keyboard WCAG 2.2 AA, dan penanganan error RFC 9457.
3. Mengamankan sesi tenant menggunakan OAuth 2.0 + OIDC PKCE (Keycloak) dengan antrean silent refresh tunggal dan proteksi RBAC/ABAC.
4. Menyajikan pembaruan antrean real-time via SSE serta antrean check-in offline IndexedDB lewat Workbox PWA.
5. Mengorganisasi codebase dengan Feature-Sliced Design (FSD) di dalam Turborepo monorepo dan men-deploy image Nginx non-root berbasis runtime config (`env.js`).

---

## 3. Role pengguna dan aturan bisnis (Business Rules)

- **Role tenant (`OWNER`, `ADMIN`, `STAFF`):** UI menyesuaikan menu dan tombol aksi sesuai permission tenant aktif, sambil tetap mengandalkan penolakan server sebagai batas keamanan final.
- **Aturan bisnis inti:**
  - `BR-01` **Konteks tenant eksplisit:** setiap request membawa identitas tenant aktif (`X-Tenant-Slug` atau subdomain `*.antrerapi.test`); perpindahan tenant di UI wajib mengosongkan seluruh cache TanStack Query tenant sebelumnya.
  - `BR-02` **Uang rupiah bebas floating-point:** harga layanan dan uang muka (DP) dihitung dalam integer rupiah dan diformat dengan `Intl.NumberFormat('id-ID')`.
  - `BR-03` **Waktu UTC & zona cabang:** backend menyimpan waktu dalam UTC; konsol menampilkan jadwal sesuai zona waktu outlet (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`).
  - `BR-04` **Anti double-submit & conflict handling:** setiap aksi pembuatan booking/pembayaran mengirim `Idempotency-Key` UUID per form submission dan menonaktifkan submit berulang; bila menerima `409 Conflict`, UI menampilkan banner pemulihan beserta slot alternatif.
  - `BR-05` **Privasi pelanggan (UU PDP):** nomor telepon dan data pribadi pelanggan hanya dimunculkan sesuai role berwenang dan di-mask di tabel ringkasan (`0812-****-8901`).

---

## 4. Acceptance criteria bertahap (M1–M5)

### M1 · Fondasi & alur booking inti (setelah Bagian I)
- [x] Shell konsol AntreRapi di Vite 8 + React 19.3 dengan routing React Router v8 dan filter status/staf tersimpan di URL search params.
- [x] Form buat/reschedule booking multi-step dengan validasi Zod 4 dan error summary aksesibel (fokus pindah ke error pertama).
- [x] Pencegahan race condition pada pencarian pelanggan/slot memakai `AbortController` dan `<Suspense>` / `useTransition`.

### M2 · Query sync, kalender & SSE live (setelah Bagian II)
- [x] TanStack Query v5 dengan query key factory terisolasi per tenant (`['tenant', slug, ...]`) + optimistic update & rollback check-in.
- [x] Kalender/scheduler & modal konfirmasi lulus audit WCAG 2.2 AA (navigasi panah/Tab, focus trap dialog, `aria-live` pengumuman antrean).
- [x] Koneksi `EventSource` SSE memperbarui papan antrean hari ini secara real-time dengan throttling update.

### M3 · Security, testing & observability (setelah Bagian III)
- [x] Login OIDC PKCE dengan Keycloak (`infra/` profile `auth` atau mock server), silent refresh single-flight queue tanpa race condition, serta pembersihan state saat logout.
- [x] Suite Vitest 5 + Testing Library + MSW 3 (termasuk uji error 409/422 RFC 9457) dan Playwright E2E + `@axe-core/playwright` lulus.
- [x] Error Boundary terpasang per widget utama + OpenTelemetry Web menyuntikkan header `traceparent`.

### M4 · FSD, Turborepo & operasi PWA (setelah Bagian IV–V)
- [x] Refactor ke Feature-Sliced Design dengan batas layer ditegakkan ESLint/Biome dan paket `@antrerapi/ui` di Turborepo.
- [x] Multi-stage Dockerfile Nginx non-root dengan `env.js` runtime configuration dan pipeline CI GitHub Actions + `size-limit` budget.
- [x] Workbox PWA dengan dukungan antrean check-in offline terbatas di IndexedDB saat koneksi terputus sementara.

### M5 · i18n, asisten AI & hardening akhir (setelah Bagian VI)
- [ ] Switch bahasa ID/EN + konversi zona waktu lintas WIB/WITA/WIT yang deterministik di test.
- [ ] Asisten jadwal berbasis streaming AI (`ReadableStream`) dengan preview tool call tervalidasi dan sanitasi Markdown XSS.
- [ ] Audit React Compiler & bundle budget akhir bersih tanpa warning build.
