# Modul 03 · Reactivity, Lifecycle & Side Effect

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi Framework  
**Level:** Dasar  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami Signal Inputs dan control flow Angular 22 (Modul 02).

> **Ringkasan singkat:** Menguasai primitif reaktif [Signals](../../../05-lampiran/glosarium.md#signal) (`signal`, `computed`, `linkedSignal`, `untracked`), manajemen side effect yang aman dengan `effect()` + `onCleanup`, serta `DestroyRef` dan `takeUntilDestroyed()` di arsitektur [Zoneless](../../../05-lampiran/glosarium.md#zoneless) `OnPush`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membangun grafik reaktivitas halus memakai `signal()`, `computed()`, dan `linkedSignal()` (state turunan yang tetap dapat di-override oleh pengguna).
2. Menggunakan `untracked()` untuk membaca Signal di dalam `computed` atau `effect` tanpa mendaftarkan dependensi yang tidak diinginkan.
3. Menjalankan side effect DOM/audit log secara aman dengan `effect((onCleanup) => ...)` dan membersihkan resource via `DestroyRef`.
4. Memigrasikan lifecycle klasik (`ngOnInit`, `ngOnChanges`, `ngOnDestroy`, `ChangeDetectorRef.markForCheck()`) ke pola Signals modern.

---

## Konsep

### 1. `signal`, `computed`, `linkedSignal` & `untracked`

- **`signal(initial)`:** Sumber state reaktif yang memberi tahu Angular saat nilainya berubah.
- **`computed(() => ...)`:** Nilai turunan murni yang lazy dan di-memoize otomatis; dilarang melakukan mutasi state atau HTTP call di dalam `computed`.
- **`linkedSignal(() => ...)`:** State yang otomatis ter-reset ketika source signal berubah (misalnya mereset rekening terpilih menjadi rekening pertama saat teller mengganti cabang bank), namun tetap bisa diubah manual oleh pengguna.
- **`untracked(() => ...)`:** Membaca Signal tanpa menciptakan ketergantungan reaktif.

```mermaid
flowchart LR
    A["selectedBranch signal"] -->|"reset otomatis"| B["activeAccount linkedSignal"]
    B --> C["accountSummary computed"]
    B --> D["effect + onCleanup: Audit Timer"]
    E["DestroyRef"] -->|"cleanup saat komponen hancur"| D
```

### 2. `effect()` Aman & `DestroyRef`

`effect()` hanya ditujukan untuk sinkronisasi ke dunia luar (audit log, `localStorage`, DOM canvas, atau timer). Selalu daftarkan fungsi pembatalan lewat `onCleanup(() => clearTimeout(...))` agar tidak terjadi kebocoran memori saat Signal sumber berubah cepat.

### Legacy Bridge Note

Di codebase Angular v14–v18 berbasis `Zone.js`, pengembang menaruh logika turunan di `ngOnChanges`, inisialisasi di `ngOnInit`, pembersihan di `ngOnDestroy`, serta memanggil `cdr.markForCheck()` pada `OnPush`. Dengan Signals + `linkedSignal` + `DestroyRef`, sebagian besar boilerplate lifecycle tersebut hilang.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/src/app/app.component.ts`](kode/src/app/app.component.ts) — pemilih cabang FinCore (`signal`), rekening aktif (`linkedSignal`), ringkasan (`computed`), serta `effect` + `onCleanup` + `DestroyRef`.
- [`kode/src/app/app.component.spec.ts`](kode/src/app/app.component.spec.ts) — pengujian Vitest 5 via `TestBed` memverifikasi reset otomatis `linkedSignal` dan eksekusi `onCleanup`.

```powershell
cd 03-angular/bagian-1-fondasi-framework/03-reactivity-lifecycle-dan-side-effect/kode
.\uji.ps1
```

Hasil yang diharapkan: `ng build`, `tsc --noEmit`, `ng test --no-watch --no-progress`, dan `solusi/latihan-1..4` lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah menulis state aplikasi lain di dalam `effect()` jika hal tersebut bisa diekspresikan dengan `computed()` atau `linkedSignal()`. Gunakan `effect()` murni untuk side effect eksternal.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Membuka `setInterval` atau event listener di dalam `effect()` tanpa mendaftarkan `onCleanup` akan menumpuk listener setiap kali Signal sumber diperbarui.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — State Turunan `computed()` Saldo Cabang (`solusi/latihan-1/`):**
   Implementasikan `createLedgerMetrics()` memakai `signal()` dan `computed()` untuk menghitung total nominal dan jumlah transaksi.
2. **Latihan 2 — Reset Otomatis via `linkedSignal()` (`solusi/latihan-2/`):**
   Buat `createBranchAccountSelector()` yang mereset rekening terpilih setiap kali cabang berubah, namun tetap dapat di-set manual.
3. **Latihan 3 — Pembacaan Non-Reaktif dengan `untracked()` (`solusi/latihan-3/`):**
   Tulis utilitas `buildAuditSnapshot(amountSignal, operatorSignal)` yang hanya melacak `amountSignal` sementara `operatorSignal` dibaca via `untracked()`.
4. **Latihan 4 — Detektor Anti-Pattern Lifecycle Lama (`solusi/latihan-4/`):**
   Buat `hasLegacyLifecycleHook(source)` untuk mendeteksi pemakaian `ngOnChanges` / `markForCheck()` pada komponen baru.

---

## Di dunia nyata

Pada meja teller FinCore (`fincore.test`), ketika supervisor berpindah dari cabang Jakarta ke Surabaya, `linkedSignal` langsung mereset pilihan rekening aktif ke daftar cabang baru tanpa race condition atau efek berantai `ngOnChanges`.

---

## Ringkasan

- `computed()` untuk nilai turunan murni; `linkedSignal()` untuk state yang mereset saat sumber berubah tetapi tetap bisa di-override.
- `effect()` selalu disertai `onCleanup` atau `DestroyRef` untuk mencegah memory leak.

---

## Referensi resmi

- [Angular Docs: Signals & `linkedSignal`](https://angular.dev/guide/signals)
- [Angular Docs: Effects & Lifecycle](https://angular.dev/guide/signals#effects)

---

## Checkpoint capstone

- [x] State portal FinCore memakai `signal`, `computed`, `linkedSignal`, serta `DestroyRef` tanpa `Zone.js` pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 02: Komponen, Komposisi & Control Flow](../02-komponen-komposisi-dan-control-flow/README.md) · [Modul 04: Dependency Sharing & Code Reuse →](../04-dependency-sharing-dan-code-reuse/README.md) · [Silabus](../../../SILABUS.md)
