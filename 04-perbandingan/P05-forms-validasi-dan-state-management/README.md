# P05 · Forms, Validasi & State Management

**Bagian:** 04 · Perbandingan Lintas Framework  
**Level:** Menengah–Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami pengelolaan form dan state pada minimal dua track framework.

> **Ringkasan singkat:** Membandingkan arsitektur form kompleks dan state management di React 19 (React Hook Form + Zod + Form Actions + [Zustand](../../05-lampiran/glosarium.md#zustand)), Next.js 16 ([Server Actions](../../05-lampiran/glosarium.md#server-actions) + URL SearchParams + Context-scoped Zustand), dan Angular 22 (Typed Reactive Forms / Signal Forms + NgRx SignalStore), serta kapan memilih state lokal, URL state, atau [FSM](../../05-lampiran/glosarium.md#fsm) formal.

---

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. Memilih pola form dan validasi (skema Zod vs validator Angular) beserta strategi anti-double-submit yang aman.
2. Memetakan pembagian state (URL state, server cache, client UI state, dan [FSM](../../05-lampiran/glosarium.md#fsm)) secara konsisten lintas framework.
3. Menghindari kebocoran state antar-request saat memakai store global di aplikasi SSR seperti Next.js.

---

## Analisis & perbandingan

```mermaid
flowchart LR
    A["Jenis State"] --> B["Filter / Halaman -> URL SearchParams"]
    A --> C["Data Backend -> TanStack Query / Server DAL / httpResource"]
    A --> D["Alur Multi-Tahap Ketat -> FSM (Discriminated Union)"]
    A --> E["Form Transaksi -> RHF+Zod / Server Action / Angular Forms"]
```

| Dimensi | React 19 + Vite 8 | Next.js 16 App Router | Angular 22 (Signals / Zoneless) |
|---|---|---|---|
| **Form & validasi** | React Hook Form + Zod resolver + `useActionState`. | Form client + [Server Actions](../../05-lampiran/glosarium.md#server-actions) (`"use server"`) + Zod di server. | Typed Reactive Forms / Signal Forms + `ControlValueAccessor`. |
| **Client state store** | [Zustand](../../05-lampiran/glosarium.md#zustand) 5 (`useShallow`) atau `useReducer`. | URL SearchParams + Zustand di-scope per React Context. | `@ngrx/signals` `signalStore` + `patchState`. |
| **Anti-double-submit** | `isPending` + `idempotencyKey` per percobaan. | `useFormStatus` / `useActionState` + token idempotensi. | Operator RxJS `exhaustMap` + `idempotencyKey`. |
| **State machine formal** | Discriminated union + `useReducer` / XState. | Discriminated union di action state & DAL. | Service FSM berbasis `signal<RecordState>`. |

> [!IMPORTANT]
> **Di production:** Untuk nominal uang (`BR-02`) seperti saldo atau harga IDR, validasi tampilan di browser hanyalah kenyamanan UX; validasi integer non-negatif dan batas limit wajib ditegakkan ulang di server atau BFF.

> [!WARNING]
> **Jebakan:** Menyimpan state form atau sesi di variabel modul global pada aplikasi Next.js SSR berisiko membuat data request pengguna A bocor ke render pengguna B pada proses Node.js yang sama.

---

## Di dunia nyata

- **AntreRapi (React):** Filter layanan disimpan di URL agar tautan dapat dibagikan, sementara slot booking multi-langkah divalidasi oleh Zod + React Hook Form.
- **NusaMarket (Next.js):** Setiap [Server Action](../../05-lampiran/glosarium.md#server-actions) checkout memvalidasi ulang keranjang dan total harga dari database, bukan mempercayai angka dari form client.
- **FinCore Portal (Angular):** Input nominal memakai `ControlValueAccessor` menjaga tipe integer murni (`BR-02`), sedangkan alur persetujuan Maker–Checker–Verifier dikunci oleh FSM `ApprovalWorkflowService` (`BR-01`).

---

## Latihan refleksi

1. Mengapa filter tabel dan nomor halaman lebih tepat disimpan di URL `searchParams` daripada di Zustand atau NgRx SignalStore?
2. Apa keuntungan memodelkan status form mutasi sebagai discriminated union (`'idle' | 'submitting' | 'success' | 'error'`) dibanding tiga boolean terpisah (`isLoading`, `isSuccess`, `isError`)?
3. Bagaimana cara mengikat komponen input custom (misalnya input rupiah berpemisah ribuan) ke form library di React vs Angular?

---

## Bacaan lanjutan

- [React Docs: Sharing State Between Components](https://react.dev/learn/sharing-state-between-components)
- [Next.js Docs: Updating Data with Server Actions](https://nextjs.org/docs/app/getting-started/updating-data)
- [NgRx Docs: SignalStore](https://ngrx.io/guide/signals)

---

**Navigasi:** [← P04 · Routing, Data Fetching & Caching](../P04-routing-data-fetching-dan-caching/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P06 · Security, SSR & Hydration Model →](../P06-security-ssr-dan-hydration/README.md)
