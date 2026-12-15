# Modul 23: CI/CD, Supply Chain Security & Feature Flags

**Track:** Next.js · **Bagian V:** DevOps & Operasi · **Level:** Lanjut · **Estimasi waktu:** 4 jam

> **Ringkasan singkat:** Otomasi *pipeline* CI/CD Next.js dengan *secret leak scan* sebelum *merge*, keamanan rantai pasok melalui dependensi terkunci serta [SBOM](../../05-lampiran/glosarium.md#sbom), dan evaluasi [OpenFeature](../../05-lampiran/glosarium.md#openfeature) di sisi server (`proxy.ts` dan SSR) tanpa kedipan UI (*flicker*).

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda diharapkan mampu:

1. Merancang *pipeline* CI/CD Next.js yang mencakup *typecheck*, `next build`, pengujian otomatis, pemindaian kebocoran *secret* di bundel klien, dan pemeriksaan anggaran ukuran rute (*route bundle budget*).
2. Menerapkan praktik *supply chain security* dengan `pnpm install --frozen-lockfile`, penyematan versi paket (*pinned dependencies*), serta pembuatan inventaris [SBOM](../../05-lampiran/glosarium.md#sbom) (*Software Bill of Materials*).
3. Mengevaluasi *feature flag* berstandar [OpenFeature](../../05-lampiran/glosarium.md#openfeature) di `proxy.ts` dan *Server Component* secara deterministik agar pengguna menerima varian yang konsisten tanpa *layout shift* atau *flicker*.
4. Menerapkan *trunk-based development* dengan *feature flag* sebagai pengganti *long-lived feature branch*.

---

## Pipeline CI/CD & Supply Chain Security

Aplikasi Next.js modern memiliki dua permukaan risiko di *pipeline* CI:
1. **Kebocoran bundel klien:** Variabel server atau *token* internal tidak sengaja diimpor oleh komponen berlabel `'use client'`, sehingga ikut terkompilasi ke dalam `.next/static/chunks/`.
2. **Kompromi rantai pasok (*supply chain*):** Perubahan versi dependensi transitif tanpa verifikasi *lockfile*, skrip `postinstall` mencurigakan, atau ketiadaan daftar komponen perangkat lunak ([SBOM](../../05-lampiran/glosarium.md#sbom)) saat audit kerentanan (*CVE*).

```mermaid
flowchart LR
    A["Pull Request<br/>(Trunk-Based)"] --> B["Install Terkunci<br/>(--frozen-lockfile)"]
    B --> C["Typecheck, Lint & Test"]
    C --> D["next build + Secret Scan<br/>(.next/static)"]
    D --> E["Generate SBOM<br/>(CycloneDX-ready)"]
    E --> F["Preview Deploy &<br/>OpenFeature Rollout"]
```

> [!IMPORTANT]
> **Di production:** Wajibkan `--frozen-lockfile` di setiap langkah CI, sematkan versi dependensi inti tanpa rentang longgar (`^`/`~`) pada *lockfile* yang dikomit, dan jalankan pemindaian string rahasia terhadap hasil `.next/static/` sebelum *artifact* diizinkan naik ke *registry*.

---

## Feature Flags Sisi Server via OpenFeature

Menaruh evaluasi *feature flag* hanya di `useEffect` pada komponen klien menyebabkan pengguna melihat tampilan lama sesaat sebelum berubah (*flash/flicker*), serta memperbesar *CLS* (*Cumulative Layout Shift*).

Dengan pola [OpenFeature](../../05-lampiran/glosarium.md#openfeature) di sisi server:
1. `proxy.ts` membaca identitas *session* atau *bucket* pengguna dari *cookie* / *header* dan menetapkan *flag* deterministik pada tingkat permintaan (*request*).
2. *Server Component* mengevaluasi *provider* OpenFeature yang sama untuk me-*render* HTML awal yang langsung sesuai dengan varian pengguna (*zero flicker*).
3. Klien hanya menerima hasil evaluasi boolean/varian yang aman bagi publik—bukan seluruh daftar eksperimen internal perusahaan.

> [!WARNING]
> **Jebakan:** Jangan mengevaluasi *feature flag* dengan `Math.random()` di dalam komponen yang di-*render* di server dan di klien secara terpisah. Hal itu memicu *hydration mismatch* dan varian pengguna berubah setiap kali halaman dimuat ulang. Gunakan *hash* deterministik berbasis `userId` atau `sessionId`.

---

## Jembatan Legacy

Alur kerja *branching* lama sering mengandalkan *long-lived feature branch* berumur berminggu-minggu untuk fitur besar di Next.js *Pages Router*, lalu mengevaluasi *flag* di sisi klien dengan *SDK* ber-`useEffect`. Memindahkan ke *trunk-based development* + *server-side* [OpenFeature](../../05-lampiran/glosarium.md#openfeature) menghapus konflik *merge* masif dan menghilangkan *flicker* pada halaman *SSR*.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Pemindai Kebocoran Secret di Bundel Klien (`solusi/latihan-1/`):**
   Buat fungsi pemindai teks bundel `.next/static` yang mendeteksi pola *token* sensitif (misalnya `sk_live_`, `DATABASE_URL`, atau `PRIVATE_KEY`).
2. **Latihan 2 — Evaluator OpenFeature Deterministik (`solusi/latihan-2/`):**
   Implementasikan `evaluateFlag(flagKey, context, rules)` dengan *percentage rollout* deterministik berbasis *hash* `targetingKey` serta *override* per *tenant*.
3. **Latihan 3 — Generator Ringkas SBOM & Audit Lockfile (`solusi/latihan-3/`):**
   Tulis utilitas yang membaca daftar dependensi dari `package.json` dan menghasilkan dokumen inventaris *SBOM* minimal (format komponen + versi tersemat) serta menandai versi tidak valid (`latest` / `*`).
4. **Latihan 4 — Penjaga Anggaran Ukuran Rute (`solusi/latihan-4/`):**
   Implementasikan fungsi pemeriksa *route bundle budget* yang menolak *build* jika total ukuran *chunk* suatu rute melebihi ambang batas (misalnya 180 KB).

---

## Checkpoint capstone

- [ ] *Pipeline* CI/CD memverifikasi `lint:boundaries`, *typecheck*, `next build`, pengujian unit & *Playwright* tanpa kebocoran *secret* klien pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).

---

**Navigasi:** [← Modul 22: Containerization, Multi-Stage Docker & Runtime Config](../22-containerization-multistage-docker-dan-runtime-config/README.md) · [Modul 24: Hosting, CDN Caching & PWA Offline-First →](../24-hosting-cdn-caching-dan-pwa-offline-first/README.md)
