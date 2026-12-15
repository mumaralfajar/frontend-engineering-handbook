# Modul 19 · Design patterns & clean architecture di frontend

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±4 jam
>
> **Prasyarat:** [Modul 18 · Arsitektur folder, Feature-Sliced Design & boundaries](../18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md), [Facade pattern](../../../05-lampiran/glosarium.md#facade-pattern), [Strategy pattern](../../../05-lampiran/glosarium.md#strategy-pattern), [Command pattern](../../../05-lampiran/glosarium.md#command-pattern), Node.js `>= 26`, dan pnpm `>= 10`

Design patterns di React bukan berarti meniru arsitektur backend Java/C# berisi puluhan class *RepositoryImpl* dan *AbstractServiceFactory*. Sebaliknya, Clean Architecture yang tepat guna di frontend memisahkan **logika domain murni** (perhitungan tarif, adapter DTO, riwayat command) dari **komponen UI** dan menyembunyikan kerumitan koordinasi di balik **Custom Hook Facade** yang tipis dan mudah diuji.

Modul ini membahas batas antara Clean/Hexagonal ringan vs over-engineering di frontend, penerapan praktis [Adapter / ACL](../../../05-lampiran/glosarium.md#acl), [Strategy Pattern](../../../05-lampiran/glosarium.md#strategy-pattern), [Command Pattern](../../../05-lampiran/glosarium.md#command-pattern) (Undo/Redo), dan [Facade Pattern](../../../05-lampiran/glosarium.md#facade-pattern) pada konsol **AntreRapi** (`PT Antre Rapi Nusantara`), serta cara membongkar God Component warisan.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Memisahkan model domain UI yang bersih dari kontrak DTO API (`snake_case`) memakai **Adapter / Anti-Corruption Layer** (`adaptBookingDtoToDomain`) beserta masking PII (`BR-05`).
2. Mengganti percabangan `if/else` perhitungan harga menjadi **Strategy Pattern** bertipe ketat (`PricingStrategy`) menggunakan integer rupiah bebas floating-point (`BR-02`).
3. Membangun **Command Pattern** (`applyCommand`, `undoCommand`, `redoCommand`) untuk fitur Undo/Redo pemindahan jadwal outlet.
4. Merangkum koordinasi Adapter, Strategy, dan Command di balik **Facade Hook** (`useBookingConsoleFacade`) tanpa terjebak over-abstraksi class wrapper.

---

## Konsep

```mermaid
flowchart LR
    DTO["Legacy DTO (snake_case)"] --> ADAPTER["Adapter / ACL (Domain + BR-05)"]
    ADAPTER --> FACADE["Facade Hook (useBookingConsoleFacade)"]
    STRATEGY["Strategy (PricingTier BR-02)"] --> FACADE
    COMMAND["Command History (Undo / Redo)"] --> FACADE
    FACADE --> UI["React Component (Tipis & Deklaratif)"]
```

### Masalah yang diselesaikan

Saat logika konversi DTO, rumus diskon, dan histori pembatalan ditaruh langsung di dalam komponen JSX, komponen membengkak menjadi *God Component* ratusan baris yang sulit diuji. Sebaliknya, meniru pola backend secara berlebihan (misalnya membungkus `useState` ke class *UseCase* berlapis interface tanpa nilai tambah) justru menambah boilerplate dan mematahkan ergonomi React Hooks.

### 1. Clean Architecture Ringan: Domain Murni vs Adapter DTO

- **Domain Murni:** Fungsi TypeScript tanpa impor `react` atau `fetch` (`pricing-strategy.ts`, `command-history.ts`). Dapat diuji dalam hitungan milidetik.
- **Adapter (`booking-adapter.ts`):** Menerjemahkan `booking_id`, `customer_phone`, dan `total_idr` dari API menjadi model konsol sekaligus langsung me-mask nomor telepon (`BR-05`).

### 2. Strategy, Command (Undo/Redo) & Facade Hook

- **Strategy (`getPricingStrategy`):** Memetakan `regular`, `member`, dan `happy-hour` ke fungsi kalkulasi integer IDR murni.
- **Command (`applyCommand` / `undoCommand` / `redoCommand`):** Menyimpan aksi reversibel (`execute` & `undo`) di array `past`/`future` yang immutable.
- **Facade Hook (`useBookingConsoleFacade`):** Satu hook publik yang memberi komponen hanya apa yang dibutuhkan layar, sehingga JSX tetap bersih.

### Legacy Bridge Note

Codebase React lama sering memadukan God Component berisi 600 baris dengan service class OOP kaku:

```typescript
// Pseudo-code, tidak untuk dijalankan
class BookingServiceWrapper {
  constructor(private readonly apiClient: ApiClient) {}
  // Memaksa DI manual untuk fungsi fetch sederhana!
}
```

Membongkar pola ini cukup dengan mengekstrak fungsi transformasi murni ke file domain terpisah, lalu merakitnya lewat satu Custom Hook Facade yang idiomatik.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m19-design-patterns`) mengimplementasikan Adapter DTO, Strategy tarif, Command Undo/Redo, serta Facade Hook konsol AntreRapi.

### Langkah 1 · Adapter DTO & Masking (`booking-adapter.ts`)

```typescript
// File: src/domain/booking-adapter.ts
// ...
export function adaptBookingDtoToDomain(dto: LegacyBookingDto): BookingDomainModel {
  return {
    id: dto.booking_id,
    customerName: dto.customer_name,
    maskedPhone: maskPhoneBr05(dto.customer_phone),
    slotTime: dto.slot_time,
    baseRupiah: Math.round(dto.total_idr),
  };
}
```

### Langkah 2 · Facade Hook (`use-booking-console-facade.ts`)

```typescript
// File: src/hooks/use-booking-console-facade.ts
// ...
  function rescheduleSlot(bookingId: string, nextSlotTime: string) {
    const prevBooking = history.current.find((b) => b.id === bookingId);
    if (!prevBooking || prevBooking.slotTime === nextSlotTime) return;
    const prevSlotTime = prevBooking.slotTime;

    setHistory((h) =>
      applyCommand(h, {
        label: `Geser ${bookingId} ke ${nextSlotTime}`,
        execute: (rows) =>
          rows.map((r) => (r.id === bookingId ? { ...r, slotTime: nextSlotTime } : r)),
        undo: (rows) =>
          rows.map((r) => (r.id === bookingId ? { ...r, slotTime: prevSlotTime } : r)),
      }),
    );
  }
```

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-4-arsitektur-skala-besar/19-design-patterns-dan-clean-architecture-di-frontend/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 19 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Pertahankan fungsi domain (`Strategy`, `Adapter`, `Command`) tetap murni bebas `react` dan efek samping jaringan agar 100% deterministik dan cepat diuji di Vitest.

- **Mulai dari fungsi dan Custom Hook terlebih dahulu:** Jangan membuat class atau interface abstrak bila sebuah fungsi murni atau hook sudah cukup.
- **Satukan titik pemetaan DTO di Adapter:** Komponen UI tidak boleh mengenal nama field backend seperti `customer_phone` atau `total_idr`.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Membungkus setiap endpoint tunggal ke dalam tiga lapis `Repository → Service → UseCase → Hook` tanpa logika bisnis nyata hanya menambah file boilerplate dan memperlambat tim.

### 1. Over-abstraksi wrapper berlapis tanpa logika domain

```typescript
// Pseudo-code, tidak untuk dijalankan
class GetBookingsUseCase {
  execute() { return this.repo.fetch(); } // Hanya meneruskan panggilan!
}
```

**Akibatnya:** Perubahan satu field memaksa engineer mengedit lima file sekaligus. **Perbaikannya:** Panggil TanStack Query + Adapter DTO langsung dari Facade Hook.

### 2. Memutasi state lama di dalam `Command`

```typescript
// Pseudo-code, tidak untuk dijalankan
execute: (rows) => { rows[0].slotTime = '14:00'; return rows; } // Mutasi referensi!
```

**Akibatnya:** `undo` membaca referensi yang sudah berubah sehingga gagal kembali ke jadwal awal. **Perbaikannya:** Selalu kembalikan salinan array/objek baru (immutability).

---

## Di dunia nyata

Pada aplikasi reservasi dan POS berskala tim, kombinasi Adapter DTO, Strategy tarif promosi, Command Undo/Redo, dan Facade Hook menjaga UI tetap ringan sambil membuat aturan bisnis sensitif seperti harga (`BR-02`) dan privasi (`BR-05`) teruji penuh.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Bangun `mapLegacyBookingDto` sebagai Adapter DTO `snake_case` → domain dengan masking telepon `BR-05` ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* Field `booking_id`, `customer_phone`, dan `total_idr` terpetakan bersih dan telepon ter-mask.
2. **[Menengah]** Implementasikan `createPricingEngine` berbasis Strategy Pattern (`regular`, `vip`, `promo`) ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* Seluruh tier menghitung integer IDR akurat dan angka desimal ditolak.
3. **[Menengah]** Bangun `createUndoRedoStack` dengan batas `maxHistory` untuk Command Pattern ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* `execute`, `undo`, dan `redo` mengembalikan state yang tepat.
4. **[Tantangan]** Buat custom hook `useScheduleFacade` dan uji memakai `renderHook` ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* Diskon persentase dan `moveSlot`/`undoLastMove` bekerja lewat `renderHook`.

---

## Ringkasan

- Gunakan **Clean Architecture ringan** di frontend: pisahkan fungsi domain murni dari komponen React tanpa over-abstraksi class OOP.
- **Adapter / ACL** melindungi UI dari perubahan kontrak DTO API sekaligus menegakkan aturan bisnis seperti `BR-05`.
- **Strategy** dan **Command (Undo/Redo)** memodelkan variasi aturan bisnis dan aksi reversibel secara immutable, lalu dirangkum oleh **Facade Hook**.

---

## Referensi resmi

- [React Documentation · Reusing Logic with Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)
- [Patterns.dev · Design Patterns for Modern Web Apps](https://www.patterns.dev/)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M4):

- [ ] Seluruh halaman konsol berkomunikasi lewat Facade Hook dan Adapter DTO tanpa mengakses raw DTO backend di JSX.

---

← [18 · Arsitektur folder, Feature-Sliced Design & boundaries](../18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [20 · Monorepo, shared design system & tooling](../20-monorepo-shared-design-system-dan-tooling/README.md) →
