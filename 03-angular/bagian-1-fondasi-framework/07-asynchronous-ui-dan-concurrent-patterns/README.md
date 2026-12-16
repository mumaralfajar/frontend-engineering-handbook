# Modul 07 · Asynchronous UI & Concurrent Patterns

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi Framework  
**Level:** Menengah  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami Signals, `DestroyRef`, dan Routing/Forms (Modul 01–06).

> **Ringkasan singkat:** Menguasai inti RxJS ([Cold observable](../../../05-lampiran/glosarium.md#cold-observable) vs [Hot observable](../../../05-lampiran/glosarium.md#hot-observable), `Subject`/`BehaviorSubject`), [RxJS flattening operators](../../../05-lampiran/glosarium.md#rxjs-flattening-operators) (`switchMap` anti-race-condition pencarian CIF, `exhaustMap` anti-double-submit transaksi `BR-03` dengan [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key)), `takeUntilDestroyed()`, serta interop `toSignal`/`toObservable`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membedakan `Observable` vs `Promise` serta [Cold observable](../../../05-lampiran/glosarium.md#cold-observable) vs [Hot observable](../../../05-lampiran/glosarium.md#hot-observable).
2. Memilih [RxJS flattening operators](../../../05-lampiran/glosarium.md#rxjs-flattening-operators) secara tepat: `switchMap` untuk pencarian CIF real-time, `exhaustMap` untuk mencegah double submit (`BR-03`), `concatMap` untuk urutan eksekusi ketat, dan `mergeMap` untuk paralel independen.
3. Mencegah memory leak dengan `takeUntilDestroyed()` dan `AsyncPipe`, serta menghubungkan stream RxJS ke [Signals](../../../05-lampiran/glosarium.md#signal) via `toSignal()` dan `toObservable()`.
4. Memigrasikan pola manual `Subscription.unsubscribe()` di `ngOnDestroy` dan `Subject takeUntil` lama ke `takeUntilDestroyed()`.

---

## Konsep

### 1. Flattening Operators Penentu Kebenaran UI FinCore (`BR-03`)

Pemilihan operator flattening menentukan kebenaran data di aplikasi perbankan:
- **`switchMap` (Pencarian CIF):** Membatalkan inner observable lama secara otomatis jika ketikan baru masuk, mencegah respons lambat menimpa hasil terbaru (anti-race-condition).
- **`exhaustMap` (Submit Transfer):** Mengabaikan klik ganda selama request transaksi masih berlangsung (*in-flight*), dipadukan dengan [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) (`BR-03`).
- **`concatMap` (Antrean Berurutan):** Menunggu task sebelumnya selesai sebelum memulai berikutnya.

```mermaid
flowchart LR
    A["Input Search CIF"] -->|"switchMap"| B["Batalkan Request Lama"]
    C["Klik Submit Transfer"] -->|"exhaustMap"| D["Abaikan Klik Ganda In-Flight"]
    B --> E["toSignal -> UI Reaktif Zoneless"]
    D --> E
```

### 2. Memory-Safe Subscriptions & RxJS ↔ Signals Interop

Dengan `takeUntilDestroyed()` dari `@angular/core/rxjs-interop`, subscription otomatis berhenti saat komponen dihancurkan. Sementara itu, `toSignal(obs$, { initialValue })` mengubah `Observable` menjadi `Signal` siap pakai di template tanpa perlu memanggil `.subscribe()` manual.

### Legacy Bridge Note

Pada codebase Angular lama, setiap komponen harus menyimpan properti `private destroy$ = new Subject<void>();`, menaruh `.pipe(takeUntil(this.destroy$))` di setiap stream, lalu memanggil `this.destroy$.next(); this.destroy$.complete();` di `ngOnDestroy()`. Di Angular 22, seluruh boilerplate tersebut digantikan oleh `takeUntilDestroyed()` atau `toSignal()`.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/src/app/cif-search.service.ts`](kode/src/app/cif-search.service.ts) — simulasi pencarian CIF dan eksekusi transfer ber-idempotency key.
- [`kode/src/app/app.component.ts`](kode/src/app/app.component.ts) — `switchMap` + `toSignal()` untuk pencarian CIF dan `exhaustMap` + `takeUntilDestroyed()` untuk submit transfer.
- [`kode/src/app/app.component.spec.ts`](kode/src/app/app.component.spec.ts) — pengujian Vitest 5 membuktikan respons usang `switchMap` dibatalkan dan klik ganda `exhaustMap` diabaikan.

```powershell
cd 03-angular/bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/kode
.\uji.ps1
```

Hasil yang diharapkan: `ng build`, `tsc --noEmit`, `ng test --no-watch --no-progress`, dan `solusi/latihan-1..4` lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Wajibkan `exhaustMap` untuk seluruh aksi mutasi finansial (`approve`, `transfer`, `blockAccount`) dan sertakan `Idempotency-Key` unik per niat transaksi (`BR-03`).

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menggunakan `mergeMap` untuk tombol submit transfer atau `switchMap` untuk tombol hapus/bayar: `mergeMap` membiarkan klik ganda mengirim transfer dua kali, sedangkan `switchMap` bisa membatalkan di sisi client padahal server sudah memproses pembayaran! Gunakan `exhaustMap`.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Pencarian CIF dengan `switchMap` (`solusi/latihan-1/`):**
   Implementasikan `searchWithSwitchMap(query$, fetchFn)` dan buktikan bahwa respons query lama yang datang terlambat dibatalkan.
2. **Latihan 2 — Proteksi Double Submit dengan `exhaustMap` (`solusi/latihan-2/`):**
   Buat `submitWithExhaustMap(click$, postFn)` yang mengabaikan klik kedua saat request pertama masih berjalan.
3. **Latihan 3 — Antrean Jurnal Berurutan dengan `concatMap` (`solusi/latihan-3/`):**
   Tulis `queueWithConcatMap(jobs$, runFn)` agar seluruh jurnal diproses berurutan sesuai antrean.
4. **Latihan 4 — Audit Subscription Aman Memori (`solusi/latihan-4/`):**
   Buat `auditMemorySafeSubscription(source)` untuk memastikan `.subscribe(` selalu disertai `takeUntilDestroyed` atau `unsubscribe`.

---

## Di dunia nyata

Pada meja CS dan teller `fincore.test`, kombinasi `switchMap` di kotak pencarian CIF dan `exhaustMap` pada tombol persetujuan transaksi mencegah insiden double transfer saat jaringan kantor cabang mengalami lonjakan latensi.

---

## Ringkasan

- `switchMap` membatalkan request usang (cocok untuk search); `exhaustMap` mengabaikan pemicu baru saat in-flight (wajib untuk submit finansial `BR-03`).
- `takeUntilDestroyed()` dan `toSignal()` menghilangkan boilerplate `ngOnDestroy` dan `Subscription.unsubscribe()`.

---

## Referensi resmi

- [Angular Docs: RxJS Interop (`toSignal`, `takeUntilDestroyed`)](https://angular.dev/ecosystem/rxjs-interop)
- [RxJS Docs: Flattening Operators](https://rxjs.dev/api/operators/exhaustMap)

---

## Checkpoint capstone

- [ ] Pencarian CIF bebas race condition (`switchMap`) dan submit transfer anti-double-submit (`exhaustMap` + `Idempotency-Key`, `BR-03`) diterapkan pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 06: Forms & Validasi Kompleks](../06-forms-dan-validasi-kompleks/README.md) · [Bagian I: Fondasi Framework](../README.md) · [Silabus](../../../SILABUS.md)
