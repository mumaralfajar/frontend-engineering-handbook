# Modul 02 · Komponen, Komposisi & Control Flow

**Level:** Dasar  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami mental model Server-First dan batas `'use client'` pada Modul 01.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menyusun komposisi [Server Component](../../../05-lampiran/glosarium.md#server-component) di dalam [Client component](../../../05-lampiran/glosarium.md#client-component) dengan meneruskan JSX melalui prop `children`.
2. Memvalidasi aturan serialisasi props yang melintasi batas jaringan Server → Client.
3. Menerapkan rendering kondisional, daftar ber-`key` unik, serta boundary `<Suspense>`.
4. Memecah komponen React lama yang menaruh seluruh halaman di bawah satu wrapper `'use client'`.

---

## 1. Pola Komposisi `children` Slot

Client Component tidak boleh mengimpor modul Server Component secara langsung karena akan memaksa modul server ikut masuk ke bundle browser. Sebaliknya, pada [kode/src/app/page.tsx](kode/src/app/page.tsx), Server Component induk me-render `<ProductCardList />` di server lalu meneruskan hasilnya sebagai `children` ke dalam `<FilterDrawer>` (`'use client'`).

```mermaid
flowchart LR
    A["HomePage (Server Component)"] -->|"Render di Server"| B["ProductCardList (Server JSX)"]
    B -->|"Teruskan sebagai children"| C["FilterDrawer ('use client')"]
```

---

## 2. Aturan Serialisasi Props Server → Client

Setiap prop yang dikirim dari Server Component ke Client Component harus dapat diserialisasi oleh protokol RSC. Fungsi, class instance (selain tipe bawaan tertentu seperti `Date`), dan `Symbol` akan ditolak. Fungsi `isSerializableRscProp` pada [kode/src/lib/serialization-guard.ts](kode/src/lib/serialization-guard.ts) membantu memverifikasi struktur DTO sebelum dikirim ke Client Component.

> [!IMPORTANT]
> **Di production:** Selalu kirim DTO polos (objek JSON, array, string, number, boolean) dari Server ke Client Component, bukan seluruh objek model database atau fungsi callback.

> [!WARNING]
> **Jebakan:** Meneruskan fungsi handler `onFilter={() => ...}` dari Server Component `page.tsx` ke Client Component akan langsung menggagalkan kompilasi/runtime RSC.

---

## 3. Jembatan Legacy: Memecah Wrapper Client Monolitik

Saat memigrasikan halaman SPA lama, tim sering menaruh `'use client'` di paling atas agar kompilasi cepat lolos. Refactor bertahap dilakukan dengan memindahkan pembungkus layout ke Server Component dan menyisipkan komponen daun interaktif di slot `children`.

---

## 4. Latihan Praktik

1. **Guard Serialisasi Props Server → Client** — Tulis fungsi yang melempar `TypeError` jika prop mengandung fungsi atau `Symbol`.  
   *Kriteria selesai:* Callback fungsi langsung ditolak sementara objek JSON polos lolos. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Pola Komposisi `children` Slot** — Implementasikan `ClientPanel` bertanda `'use client'` yang me-render slot `children` dari Server.  
   *Kriteria selesai:* Konten slot anak tampil utuh di dalam panel client. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Key Stabil & Unik pada List JSX** — Buat validator yang menolak SKU duplikat saat membangun daftar key.  
   *Kriteria selesai:* Duplikat SKU melempar error. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Memecah Wrapper `'use client'` Monolitik** — Implementasikan helper yang memisahkan bagian non-interaktif ke `serverParts` dan interaktif ke `clientIslands`.  
   *Kriteria selesai:* Pembagian tepat sesuai flag `interactive`. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [ ] Komposisi slot Server Component ke pulau Client dan daftar produk ber-key stabil diterapkan pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).

---

## Rangkuman

- Gunakan pola `children` slot agar Client Component dapat membungkus konten yang tetap di-render di server.
- Pastikan props lintas batas Server → Client bebas fungsi, `Symbol`, dan class kustom.

---

## Referensi

- [Next.js Docs — Composition Patterns](https://nextjs.org/docs/app/getting-started/server-and-client-components#interleaving-server-and-client-components)

---

← [Modul 01 · Anatomi Project & Mental Model Rendering](../01-anatomi-project-dan-mental-model-rendering/README.md) · [Modul 03 · Reactivity, Lifecycle & Side Effect](../03-reactivity-lifecycle-dan-side-effect/README.md) →
