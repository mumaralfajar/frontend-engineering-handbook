# Bab 23: Panduan Solusi & Code Review Labs

> **Bagian:** 06 — Latihan, Referensi & Evaluasi | **Level:** Pemula → Architect | **Prasyarat:** Telah mencoba [Bab 22: Hands-On Labs](./22-hands-on-labs-dan-tantangan-arsitektur.md) | **Estimasi Baca:** 60 menit

[Daftar Isi](../README.md) | [← Bab 22: Hands-On Labs & Tantangan Arsitektur](./22-hands-on-labs-dan-tantangan-arsitektur.md) | [Bab Berikutnya: Cheatsheet Side-by-Side & Glossary →](./24-cheatsheet-side-by-side-dan-glossary.md)

---

## Cara Membaca Panduan Solusi Ini

Jangan gunakan file ini untuk menyalin mentah tanpa mencoba menyelesaikan tantangan di [Bab 22](./22-hands-on-labs-dan-tantangan-arsitektur.md). Setiap solusi di bawah menyoroti **keputusan desain kunci**, **cuplikan kode referensi React 19+ & Angular v19+**, serta **kesalahan umum yang paling sering ditemukan saat Code Review**.

---

## Solusi Lab 1: Resilient Async Fetch Utility & State Machine

### Referensi Implementasi (TypeScript Murni)

```typescript
export type FetchResult<T> =
  | { status: "ok"; data: T }
  | { status: "aborted" }
  | { status: "timeout" }
  | { status: "http_error"; httpStatus: number }
  | { status: "invalid_payload"; message: string };

export async function fetchResourceWithTimeout<T>(
  url: string,
  options: {
    timeoutMs: number;
    signal?: AbortSignal;
    validate: (raw: unknown) => T;
  }
): Promise<FetchResult<T>> {
  if (options.signal?.aborted) {
    return { status: "aborted" };
  }

  const internalController = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => internalController.abort();
  options.signal?.addEventListener("abort", onExternalAbort, { once: true });

  const timerId = setTimeout(() => {
    timedOut = true;
    internalController.abort();
  }, options.timeoutMs);

  try {
    const res = await fetch(url, { signal: internalController.signal });
    if (!res.ok) {
      return { status: "http_error", httpStatus: res.status };
    }
    const raw: unknown = await res.json();
    try {
      return { status: "ok", data: options.validate(raw) };
    } catch (e: unknown) {
      return {
        status: "invalid_payload",
        message: e instanceof Error ? e.message : "Schema validation failed",
      };
    }
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return timedOut ? { status: "timeout" } : { status: "aborted" };
    }
    return { status: "http_error", httpStatus: 0 };
  } finally {
    clearTimeout(timerId);
    options.signal?.removeEventListener("abort", onExternalAbort);
  }
}
```

- **Common Reviewer Pitfalls**: Lupa melepas listener `options.signal.removeEventListener` di `finally` (memory leak jika signal hidup lama seperti router signal) dan lupa mengecek `options.signal?.aborted` di awal.

---

## Solusi Lab 2: Compound Banner & Slot Composition

### Kunci Implementasi Side-by-Side

- **React 19+**: Gunakan prop `ref?: Ref<HTMLDivElement>` langsung di parameter fungsi tanpa `forwardRef`. Terapkan peta gaya `const ROLE_MAP = { danger: "alert", warning: "status", info: "status" } as const;` untuk menentukan `role={ROLE_MAP[variant]}` secara deterministik.
- **Angular v19+**: Gunakan `host: { "[attr.role]": "ariaRole()" }` bersama `computed(() => this.variant() === "danger" ? "alert" : "status")`. Di template gunakan `<ng-content select="[slot=badge]" />`, `<ng-content>Konten default tersedia</ng-content>`, dan `<ng-content select="[slot=actions]" />`.
- **Common Reviewer Pitfalls**: Memakai `role="alert"` pada pesan informasi ringan sehingga screen reader menginterupsi pengguna secara agresif.

---

## Solusi Lab 3: Precision Countdown Timer Tanpa Effect Abuse

### Referensi React 19+ vs Angular v19+

```tsx
// React 19+: Interval sinkronisasi hanya aktif ketika `isRunning && hasRemaining`
export function CountdownTimerReact({ initialSeconds = 900 }: { initialSeconds?: number }) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(true);
  const hasRemaining = secondsLeft > 0;

  useEffect(() => {
    if (!isRunning || !hasRemaining) return;
    const id = setInterval(() => {
      // Functional updater mencegah stale closure!
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning, hasRemaining]);

  // Derived state murni di render body (TIDAK pakai useEffect!)
  const progressPercent = Math.round((secondsLeft / initialSeconds) * 100);
  const isCritical = secondsLeft > 0 && secondsLeft < 60;

  return (
    <section aria-label="Timer pembayaran">
      <p className={isCritical ? "text-red-600" : ""}>{secondsLeft}s ({progressPercent}%)</p>
      <button type="button" onClick={() => setIsRunning((r) => !r)}>
        {isRunning ? "Pause" : "Resume"}
      </button>
      <button type="button" onClick={() => { setSecondsLeft(initialSeconds); setIsRunning(true); }}>
        Reset
      </button>
    </section>
  );
}
```

```typescript
// Angular v19+ (Zoneless Ready): `effect` hanya melacak `isRunning` dan `hasRemaining`
@Component({
  selector: "app-countdown-timer",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p [class.critical]="isCritical()">{{ secondsLeft() }}s ({{ progressPercent() }}%)</p>
    <button type="button" (click)="isRunning.set(!isRunning())">
      {{ isRunning() ? "Pause" : "Resume" }}
    </button>
    <button type="button" (click)="reset()">Reset</button>
  `,
})
export class CountdownTimerComponent {
  readonly initialSeconds = input(900);
  protected readonly secondsLeft = linkedSignal(() => this.initialSeconds());
  protected readonly isRunning = signal(true);

  private readonly hasRemaining = computed(() => this.secondsLeft() > 0);
  protected readonly progressPercent = computed(() =>
    Math.round((this.secondsLeft() / this.initialSeconds()) * 100)
  );
  protected readonly isCritical = computed(
    () => this.secondsLeft() > 0 && this.secondsLeft() < 60
  );

  constructor() {
    effect((onCleanup) => {
      if (!this.isRunning() || !this.hasRemaining()) return;
      const id = setInterval(() => {
        this.secondsLeft.update((prev) => (prev <= 1 ? 0 : prev - 1));
      }, 1000);
      onCleanup(() => clearInterval(id));
    });
  }

  protected reset(): void {
    this.secondsLeft.set(this.initialSeconds());
    this.isRunning.set(true);
  }
}
```

- **Common Reviewer Pitfalls**: Memasukkan `secondsLeft` mentah ke dependency array `useEffect` di React atau membacanya langsung di dalam `effect()` Angular, yang membuat `setInterval` terus dihancurkan dan dibuat ulang setiap detik! Mengekstrak boolean `hasRemaining` memastikan interval hanya dibuat sekali dan berhenti tepat saat waktu mencapai `0`.

---

## Solusi Lab 4: Typeahead Search & Idempotent Submit

- **Kunci React**: Simpan `idempotencyKey` di state/ref per transaksi aktif (generate ulang `crypto.randomUUID()` hanya setelah sukses atau user membuat transaksi baru, **bukan** saat retry error jaringan!). Gunakan `useEffect` cleanup dengan `controller.abort()` untuk pencarian.
- **Kunci Angular**:
  - Pencarian: `toObservable(this.query).pipe(debounceTime(300), distinctUntilChanged(), switchMap(q => api.search(q).pipe(catchError(() => of([])))))`.
  - Submit tombol: `submitClick$.pipe(exhaustMap(item => api.process(item.id, item.idempotencyKey).pipe(catchError(...))), takeUntilDestroyed())`.
- **Common Reviewer Pitfalls**: Menaruh `catchError` di luar `switchMap`/`exhaustMap`, atau memakai `switchMap` untuk aksi tombol `POST` yang membuat transaksi pembayaran ganda.

---

## Solusi Lab 5: Multi-Step Onboarding Form

- **Kunci Arsitektur**:
  - Gunakan **1 instance form utama** (`useForm` di React atau 1 `FormGroup` besar berisi sub-group `step1`, `step2`, `step3` di Angular) di parent wizard, lalu tampilkan langkah aktif dengan `@switch` / JSX conditional sambil tetap mempertahankan nilai langkah sebelumnya.
  - Sebelum pindah dari Step 1 → Step 2:
    - Di React RHF: panggil `const valid = await trigger(["shopName", "email", "startDate", "endDate"]);` sebelum `setStep(2)`.
    - Di Angular: cek `if (this.form.controls.step1.invalid || this.form.controls.step1.pending) { this.form.controls.step1.markAllAsTouched(); return; }`.
  - **Unsaved Changes Guard**: Bandingkan `isDirty && !isSubmitted` di `CanDeactivateFn` (Angular) atau `useBlocker` (React Router v7).
- **Common Reviewer Pitfalls**: Meng-unmount form per langkah dengan state terpisah tanpa mengangkat state ke parent sehingga isian Step 1 terhapus saat user kembali dari Step 2.

---

## Solusi Lab 6: Anti-Corruption Layer + Optimistic Mutation Rollback

- **Kunci Arsitektur**:
  - Mapper murni tidak boleh melempar error diam-diam; validasi tipe angka dan konversi sen ke Rupiah terpusat di satu file `inventory.mapper.ts`.
  - Pada React TanStack Query: `onMutate` harus selalu memanggil `await queryClient.cancelQueries(...)` agar GET yang sedang berjalan tidak menimpa data optimistik dengan data lama; `onError` mengembalikan `previousData` dari konteks; `onSettled` tetap melakukan `invalidateQueries`.
  - Pada Angular NgRx SignalStore: simpan `const prevSnapshot = store.itemsById()[sku];`, terapkan `patchState` optimistik, jalankan `firstValueFrom(api.incrementStock(sku))` di blok `try/catch`, dan kembalikan `prevSnapshot` di `catch` bila gagal `409 Conflict`.
- **Common Reviewer Pitfalls**: Mengandalkan `onError` saja tanpa `onSettled` invalidate, atau lupa membatalkan query aktif di `onMutate`.

---

## Solusi Lab 7: Single-Flight Refresh Queue & RBAC/ABAC

- **Kunci Review**:
  - Baik di React (`refreshInFlightPromise`) maupun Angular (`isRefreshing` + `BehaviorSubject`), kondisi kunci wajib ditangani:
    1. Request ke `/auth/refresh` itu sendiri **dikecualikan** dari mekanisme retry 401.
    2. Bila refresh gagal, pastikan flag `isRefreshing = false` / `refreshInFlightPromise = null` tetap di-reset (di `finally` atau `catchError`) agar login ulang selanjutnya tidak macet!
    3. Request ke-2..ke-4 yang sedang menunggu antrean harus memakai `take(1)` setelah `filter(t => t !== null)` di RxJS, atau membubarkan error secara bersih jika `refreshedToken$` gagal.
  - **ABAC Security**: Di test integrasi, verifikasi bahwa user dengan role `CHECKER` yang ID-nya sama dengan `payout.makerId` tidak melihat tombol Approve meskipun memiliki permission `PAYOUT_APPROVE`.

---

## Solusi Lab 8: High-Volume Virtualized Ledger + Web Worker + MSW Test

- **Kunci Performa**:
  - **React**: `useVirtualizer({ count: filteredRows.length, getScrollElement: () => parentRef.current, estimateSize: () => 48 })` + Web Worker (`new Worker(new URL("./ledger.worker.ts", import.meta.url), { type: "module" })`) yang memproses array 10.000 item di background thread.
  - **Angular**: `<cdk-virtual-scroll-viewport itemSize="48" class="h-[600px]">` + `*cdkVirtualFor="let row of filteredRows(); trackBy: trackById"` + `Web Worker` (`ng generate web-worker ledger`) terhubung ke Signal output.
- **Kunci Testing**: Di test MSW, pastikan handler `http.get("/api/ledger", ...)` mengembalikan status `503` pada skenario kedua, lalu verifikasi komponen menampilkan tombol "Coba Lagi" dan elemen `role="alert"`.

---

## Solusi Lab 9: System Design — Multi-Tenant SaaS & Offline-First Field App

### Keputusan Arsitektur Referensi

1. **Strategi Monorepo (Nx Polyglot atau Angular/React Homogen)**:
   - Jika seluruh tim berlatar belakang TypeScript yang kuat di enterprise forms + offline sync terstruktur, **Nx Monorepo dengan Angular v19+ (untuk Field App & SaaS) atau React + Next.js (SaaS publik) + Vite PWA (Field App)** sama-sama valid. Yang krusial: **shared domain libs** (`libs/shared/sync-engine`, `libs/shared/domain-schemas`, `libs/shared/design-tokens`) ditulis dalam TypeScript murni tanpa ketergantungan framework!
2. **Alur Outbox Sync Offline-First**:

```mermaid
flowchart LR
    FORM["Form Inspeksi (Validasi Lokal Zod/Reactive)"] --> IDB["Simpan ke IndexedDB Outbox (status: PENDING, idempotencyKey)"]
    IDB --> NET{"navigator.onLine & Background Sync?"}
    NET -- "Offline" --> WAIT["Tampilkan Badge 'Tersimpan Lokal (Menunggu Sinyal)'"]
    NET -- "Online" --> SYNC["Worker / Queue Kirim Berurutan (concatMap / sequential loop)"]
    SYNC -- "HTTP 200/201" --> DONE["Tandai SYNCED & Bersihkan Blob Foto Lama"]
    SYNC -- "HTTP 409 Conflict" --> CONF["Masuk Tab 'Perlu Resolusi Konflik' untuk Ditinjau Petugas"]
```

3. **Boundary Nx (`project.json` tags)**: Pisahkan `scope:saas-analytics`, `scope:field-ops`, dan `scope:shared` agar modul analitik SaaS yang penuh chart library berat (ECharts/D3) **tidak pernah ikut ter-bundle** ke dalam aplikasi lapangan offline yang harus ringan di tablet lapangan.

---

## Solusi Lab 10: Legacy Migration & Production DevOps Pipeline

1. **Roadmap Migrasi 3 Kuartal (Strangler Fig)**:
   - *Q1 (Stabilisasi & Quality Gate)*: Pasang TypeScript strict di file baru, Vitest + Playwright untuk 5 alur bisnis utama, serta Docker/Nginx multi-stage dengan `runtime-config.json` + header cache yang benar.
   - *Q2 (Strangler Proxy & Shared Shell)*: Routing fitur baru diarahkan ke bundle modern (React 19 Vite / Angular v19 Standalone Zoneless), sementara rute legacy tetap berjalan tanpa gangguan bisnis. Jalankan codemod otomatis untuk file yang disentuh (*Boy Scout Rule*).
   - *Q3 (Decommission Legacy)*: Migrasikan 2 modul tersisa bertrafik tinggi, cabut library usang (`Moment.js`, `Enzyme`/`Karma`, `Zone.js`/`NgModules`), ukur penurunan ukuran bundle & peningkatan metrik **INP / LCP** sebagai bukti ROI ke manajemen.
2. **Runtime Config Injection**:
   - Pada `Dockerfile`, gunakan custom `docker-entrypoint.sh` yang menjalankan `envsubst` pada `env.template.js` → `/usr/share/nginx/html/assets/env.js` sebelum `exec nginx -g "daemon off;"`. File `env.js` diberi header `Cache-Control: no-store`.

---

[Daftar Isi](../README.md) | [← Bab 22: Hands-On Labs & Tantangan Arsitektur](./22-hands-on-labs-dan-tantangan-arsitektur.md) | [Bab Berikutnya: Cheatsheet Side-by-Side & Glossary →](./24-cheatsheet-side-by-side-dan-glossary.md)
