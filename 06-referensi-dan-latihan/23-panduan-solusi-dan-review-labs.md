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
    try {
      const raw: unknown = await res.json();
      return { status: "ok", data: options.validate(raw) };
    } catch (e: unknown) {
      // Jika abort/timeout terjadi tepat saat membaca body stream, teruskan ke outer catch!
      if (timedOut || internalController.signal.aborted || options.signal?.aborted) {
        throw e;
      }
      return {
        status: "invalid_payload",
        message: e instanceof Error ? e.message : "Invalid JSON or schema validation failed",
      };
    }
  } catch {
    if (timedOut) {
      return { status: "timeout" };
    }
    if (internalController.signal.aborted || options.signal?.aborted) {
      return { status: "aborted" };
    }
    return { status: "http_error", httpStatus: 0 };
  } finally {
    clearTimeout(timerId);
    options.signal?.removeEventListener("abort", onExternalAbort);
  }
}
```

- **Common Reviewer Pitfalls**:
  1. Memeriksa error abort dengan `err instanceof DOMException && err.name === "AbortError"` yang rapuh jika pembatalan membawa custom abort reason; lebih aman memeriksa `timedOut` lalu `internalController.signal.aborted || options.signal?.aborted`.
  2. Menaruh `await res.json()` di luar `try/catch` dalam dapat salah mengklasifikasikan HTML error proxy (`200 OK` non-JSON) menjadi network failure (`httpStatus: 0`) alih-alih `invalid_payload`.
  3. Lupa melepas listener `options.signal.removeEventListener` di `finally` atau lupa mengecek `options.signal?.aborted` di awal fungsi.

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
  const progressPercent = initialSeconds > 0 ? Math.round((secondsLeft / initialSeconds) * 100) : 0;
  const isCritical = secondsLeft > 0 && secondsLeft < 60;

  return (
    <section aria-label="Timer pembayaran">
      <p className={isCritical ? "text-red-600" : ""}>{secondsLeft}s ({progressPercent}%)</p>
      <button type="button" disabled={!hasRemaining} onClick={() => setIsRunning((r) => !r)}>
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
// Angular v19+ (Zoneless & SSR-Safe Ready)
@Component({
  selector: "app-countdown-timer",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p [class.critical]="isCritical()">{{ secondsLeft() }}s ({{ progressPercent() }}%)</p>
    <button type="button" [disabled]="!hasRemaining()" (click)="isRunning.set(!isRunning())">
      {{ isRunning() ? "Pause" : "Resume" }}
    </button>
    <button type="button" (click)="reset()">Reset</button>
  `,
})
export class CountdownTimerComponent {
  readonly initialSeconds = input(900);
  protected readonly secondsLeft = linkedSignal(() => this.initialSeconds());
  protected readonly isRunning = signal(true);

  protected readonly hasRemaining = computed(() => this.secondsLeft() > 0);
  protected readonly progressPercent = computed(() => {
    const total = this.initialSeconds();
    return total > 0 ? Math.round((this.secondsLeft() / total) * 100) : 0;
  });
  protected readonly isCritical = computed(
    () => this.secondsLeft() > 0 && this.secondsLeft() < 60
  );

  constructor() {
    // afterRenderEffect tidak pernah berjalan saat SSR sehingga aman dari kebocoran interval di server Node.js
    afterRenderEffect((onCleanup) => {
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

- **Common Reviewer Pitfalls**:
  1. Memasukkan `secondsLeft` mentah ke dependency array `useEffect` di React atau membacanya langsung di dalam `effect()` Angular, yang membuat `setInterval` terus dihancurkan dan dibuat ulang setiap detik! Mengekstrak boolean `hasRemaining` membuat interval dibuat sekali sampai mencapai `0`.
  2. **Clock Drift & SSR**: Di production payment nyata, tab browser yang dipindah ke background di-throttle menjadi >=1 detik/tick oleh browser; untuk akurasi penuh hitung sisa detik dari deadline timestamp (`Math.max(0, Math.ceil((endsAtMs - Date.now()) / 1000))`), serta hindari menjalankan `setInterval` di server SSR (`afterRenderEffect` atau `afterNextRender`).

---

## Solusi Lab 4: Typeahead Search & Idempotent Submit

- **Kunci React**:
  - Simpan `idempotencyKey` per item/transaksi aktif (generate ulang `crypto.randomUUID()` hanya setelah sukses atau transaksi baru, **bukan** saat retry error jaringan!).
  - Batalkan request pencarian lama memakai `AbortController` di `useEffect` cleanup + bungkus update hasil dengan `useDeferredValue(results)` agar input tidak macet.
- **Kunci Angular**:
  - Pencarian dengan `initialValue: []` agar tipe `Signal<OrderDto[]>` bebas `undefined`.
  - **Jebakan `exhaustMap` per-baris**: Jika daftar memiliki 20 baris item, menaruh satu `submitClick$` di parent akan mengabaikan klik di Baris B saat Baris A sedang diproses! Pisahkan tombol ke sub-komponen per baris (`OrderRowComponent`) dengan `submitClick$` masing-masing, atau gunakan `groupBy((item) => item.id)` + `mergeMap((group$) => group$.pipe(exhaustMap(...)))`.

```typescript
// Angular Lab 4: Search Stream + Per-Item Idempotent ExhaustMap
readonly query = signal("");
readonly results = toSignal(
  toObservable(this.query).pipe(
    map((q) => q.trim()),
    debounceTime(300),
    distinctUntilChanged(),
    switchMap((q) =>
      q.length < 2
        ? of<OrderRow[]>([])
        : this.api.search(q).pipe(catchError(() => of<OrderRow[]>([])))
    )
  ),
  { initialValue: [] as OrderRow[] }
);

// Di parent memakai groupBy agar setiap orderId terkunci independen:
private readonly processClick$ = new Subject<{ id: string; idempotencyKey: string }>();

// Dalam constructor:
this.processClick$
  .pipe(
    groupBy((req) => req.id),
    mergeMap((group$) =>
      group$.pipe(
        exhaustMap((req) =>
          this.api.processShipment(req.id, req.idempotencyKey).pipe(catchError(() => EMPTY))
        )
      )
    ),
    takeUntilDestroyed()
  )
  .subscribe();
```

- **Common Reviewer Pitfalls**: Menaruh `catchError` di luar `switchMap`/`exhaustMap` (mematikan stream selamanya setelah 1 error `500`), atau memakai `switchMap` untuk aksi tombol `POST` yang bisa menggandakan pengiriman.

---

## Solusi Lab 5: Multi-Step Onboarding Form

- **Kunci Arsitektur**:
  - Gunakan **1 instance form utama** (`useForm` di React atau 1 `FormGroup` besar berisi sub-group `step1`, `step2`, `step3` di Angular) di parent wizard, lalu tampilkan langkah aktif dengan `@switch` / JSX conditional sambil tetap mempertahankan nilai langkah sebelumnya.
  - Pastikan async email validator hanya menempel pada field email Step 1 (bukan validator level `FormGroup` root) dan blokir tombol "Lanjut" selama validasi async masih `pending` / `isValidating`:
    - Di React RHF: panggil `const valid = await trigger(["shopName", "email", "startDate", "endDate"]);` dan cek `!formState.isValidating` sebelum `setStep(2)`.
    - Di Angular: cek `if (this.form.controls.step1.invalid || this.form.controls.step1.pending) { this.form.controls.step1.markAllAsTouched(); return; }`.
  - **Unsaved Changes Guard Dual Layer**:
    1. Navigasi dalam SPA: `CanDeactivateFn` (Angular) atau `useBlocker` pada React Router **Data Router** (`createBrowserRouter` / Framework mode).
    2. Tutup tab / reload browser: pasang event listener `window.addEventListener("beforeunload", ...)` saat `isDirty && !isSubmitted`.
- **Common Reviewer Pitfalls**: Meng-unmount form per langkah dengan state terpisah sehingga isian Step 1 hilang saat user kembali dari Step 2, atau memakai `useBlocker` di luar Data Router React Router.

---

## Solusi Lab 6: Anti-Corruption Layer + Optimistic Mutation Rollback

- **Kunci Arsitektur**:
  - Mapper murni tidak boleh menelan tipe cacat secara diam-diam (`Number.isFinite` check + parsing error **RFC 9457 (penerus RFC 7807)** `ProblemDetails`).
  - Pada React TanStack Query: `onMutate` selalu memanggil `await queryClient.cancelQueries(...)`; `onError` mengembalikan `previousData` bila tersedia; `onSettled` tetap melakukan `invalidateQueries`.
  - Pada Angular NgRx SignalStore: blokir klik berulang pada SKU yang sedang in-flight (`pendingSkus`), simpan `prevSnapshot` sebelum optimistik, dan jamin `finally` menghapus kunci SKU yang pending:

```typescript
// Angular Lab 6: NgRx SignalStore Optimistic Increment + Rollback 409 Conflict
async incrementStock(sku: string): Promise<void> {
  const prevSnapshot = store.itemsById()[sku];
  if (!prevSnapshot || store.pendingSkus()[sku]) return; // Guard jika SKU belum ada atau in-flight!

  patchState(store, (s) => ({
    error: null,
    pendingSkus: { ...s.pendingSkus, [sku]: true },
    itemsById: { ...s.itemsById, [sku]: { ...prevSnapshot, stock: prevSnapshot.stock + 1 } },
  }));

  try {
    const updated = await firstValueFrom(api.incrementStock(sku));
    patchState(store, (s) => ({
      itemsById: { ...s.itemsById, [sku]: mapInventoryDtoToDomain(updated) },
    }));
  } catch (err: unknown) {
    // Rollback atomik ke snapshot sebelum klik jika 409 Conflict atau gagal jaringan
    patchState(store, (s) => ({
      itemsById: { ...s.itemsById, [sku]: prevSnapshot },
      error: parseProblemDetails(err).detail,
    }));
  } finally {
    patchState(store, (s) => {
      const { [sku]: _done, ...restPending } = s.pendingSkus;
      return { pendingSkus: restPending };
    });
  }
}
```

- **Common Reviewer Pitfalls**: Mengandalkan `onError` tanpa `onSettled` invalidate, tidak membatalkan query aktif di `onMutate`, atau membiarkan klik +1 berturut-turut menimpa `prevSnapshot` dengan nilai optimistik sementara.

---

## Solusi Lab 7: Single-Flight Refresh Queue & RBAC/ABAC

- **Kunci Review**:
  - Selaraskan dengan arsitektur [Bab 15](../04-keamanan-kualitas-dan-enterprise/15-authentication-authorization-dan-frontend-security.md):
    1. **React**: Gunakan factory `createAuthFetchClient({ apiOrigin, onSessionExpired })` (SSR-safe, trusted-origin check, single-flight `refreshInFlightPromise` di `finally` reset, `hasNotifiedExpiration` single redirect, dan stale-token guard).
    2. **Angular**: Gunakan DI-scoped `TokenRefreshCoordinatorService` dengan `refreshInFlight$` + `shareReplay({ bufferSize: 1, refCount: true })` + `finalize(() => (this.refreshInFlight$ = null))`, disertai `SKIP_AUTH` & `IS_AUTH_RETRY` `HttpContextToken` (bukan variabel module global `isRefreshing` + `BehaviorSubject`!).

```typescript
// Angular Lab 7: Ringkas TokenRefreshCoordinatorService (DI-scoped, bebas infinite hang & SSR leak)
@Injectable({ providedIn: "root" })
export class TokenRefreshCoordinatorService {
  private readonly auth = inject(AuthSessionService);
  private refreshInFlight$: Observable<string> | null = null;

  refreshSingleFlight(failedToken: string | null): Observable<string> {
    const latest = this.auth.getAccessToken();
    if (latest !== null && latest !== failedToken) return of(latest);

    if (!this.refreshInFlight$) {
      this.refreshInFlight$ = this.auth.refreshAccessToken$().pipe(
        shareReplay({ bufferSize: 1, refCount: true }),
        finalize(() => { this.refreshInFlight$ = null; })
      );
    }
    return this.refreshInFlight$;
  }
}
```

  - **Verifikasi Test Integration (Vitest + MSW)**: Gunakan counter `let refreshCalls = 0;` pada handler `http.post("/api/auth/refresh", ...)` dan panggil `Promise.all([api('/a'), api('/b'), api('/c'), api('/d')])` → assert `expect(refreshCalls).toBe(1)`. Untuk **ABAC Security**, uji bahwa user dengan role `CHECKER` yang ID-nya sama dengan `payout.makerId` tidak melihat tombol Approve meskipun punya permission `PAYOUT_APPROVE`.

---

## Solusi Lab 8: High-Volume Virtualized Ledger + Web Worker + MSW Test

- **Kunci Performa**:
  - **React**: `useVirtualizer({ count: filteredRows.length, getScrollElement: () => parentRef.current, estimateSize: () => 48 })` + Web Worker (`new Worker(new URL("./ledger.worker.ts", import.meta.url), { type: "module" })`). Pastikan **`worker.terminate()`** dipanggil pada cleanup `useEffect` agar worker thread berhenti saat komponen unmount!
  - **Angular**: `<cdk-virtual-scroll-viewport itemSize="48" style="height: 600px; display: block;">` + `*cdkVirtualFor="let row of filteredRows(); trackBy: trackById"` + `Web Worker` (`ng generate web-worker ledger`) dengan `inject(DestroyRef).onDestroy(() => worker.terminate())`. Gunakan CSS eksplisit pada viewport karena CSS polos belum tentu punya Tailwind.
- **Kunci Testing & A11y**:
  - Sediakan status terakses: `@if (filteredRows().length === 0) { <p role="status" aria-live="polite">Tidak ada transaksi yang cocok.</p> }`.
  - Di test MSW, pastikan handler `http.get("/api/ledger", ...)` mengembalikan status `503` pada skenario kedua, lalu verifikasi komponen menampilkan tombol "Coba Lagi" dan elemen `role="alert"`.
  - **Catatan Vitest (`jsdom`)**: Environment `jsdom` tidak menyediakan konstruktor `Worker` bawaan; uji fungsi pure filter Worker secara langsung dalam unit test terpisah dan mock/shim `Worker` (atau pakai `@vitest/web-worker`) pada test integrasi komponen.

---

## Solusi Lab 9: System Design — Multi-Tenant SaaS & Offline-First Field App

### Keputusan Arsitektur Referensi

1. **Strategi Monorepo (Nx Polyglot atau Angular/React Homogen)**:
   - Jika seluruh tim berlatar belakang TypeScript yang kuat di enterprise forms + offline sync terstruktur, **Nx Monorepo dengan Angular v19+ (untuk Field App & SaaS) atau React + Next.js (SaaS publik) + Vite PWA (Field App)** sama-sama valid. Yang krusial: **shared domain libs** (`libs/shared/sync-engine`, `libs/shared/domain-schemas`, `libs/shared/design-tokens`) ditulis dalam TypeScript murni tanpa ketergantungan framework!
2. **Alur Outbox Sync Offline-First**:

```mermaid
flowchart LR
    FORM["Form Inspeksi (Validasi Lokal Zod/Reactive)"] --> IDB["Simpan ke IndexedDB Outbox (status: PENDING, idempotencyKey)"]
    IDB --> NET{"navigator.onLine & Trigger Sync"}
    NET -- "Offline" --> WAIT["Tampilkan Badge 'Tersimpan Lokal (Menunggu Sinyal)'"]
    NET -- "Online" --> SYNC["Worker / Queue Kirim Berurutan + If-Match Header"]
    SYNC -- "HTTP 200/201" --> DONE["Tandai SYNCED & Bersihkan Blob Foto Lama"]
    SYNC -- "HTTP 409 Conflict" --> CONF["Masuk Tab 'Perlu Resolusi Konflik' untuk Ditinjau Petugas"]
```

   - **Fallback Cross-Browser Sync**: `Background Sync API` (`SyncManager`) tidak didukung di Safari iOS maupun Firefox! Wajib kombinasikan dengan listener `window.addEventListener("online", flushOutbox)` + trigger flush otomatis saat aplikasi dibuka kembali ke foreground (`visibilitychange`), serta kirim header `If-Match` / `version` agar server bisa mendeteksi `409 Conflict`.
3. **Boundary Nx (`project.json` tags)**: Pisahkan `scope:saas-analytics`, `scope:field-ops`, dan `scope:shared` agar modul analitik SaaS yang penuh chart library berat (ECharts/D3) **tidak pernah ikut ter-bundle** ke dalam aplikasi lapangan offline yang harus ringan di tablet lapangan.

---

## Solusi Lab 10: Legacy Migration & Production DevOps Pipeline

1. **Roadmap Migrasi 3 Kuartal (Strangler Fig)**:
   - *Q1 (Stabilisasi & Quality Gate)*: Pasang TypeScript strict di file baru, Vitest + Playwright untuk 5 alur bisnis utama, serta Docker/Nginx multi-stage dengan `runtime-config.json` + header cache yang benar.
   - *Q2 (Strangler Proxy & Shared Shell)*: Routing fitur baru diarahkan ke bundle modern (React 19 Vite / Angular v19 Standalone Zoneless), sementara rute legacy tetap berjalan tanpa gangguan bisnis. Jalankan codemod otomatis untuk file yang disentuh (*Boy Scout Rule*).
   - *Q3 (Decommission Legacy)*: Migrasikan 2 modul tersisa bertrafik tinggi, cabut library usang (`Moment.js`, `Enzyme`/`Karma`, `Zone.js`/`NgModules`), ukur penurunan ukuran bundle & peningkatan metrik **INP / LCP** sebagai bukti ROI ke manajemen.
2. **Runtime Config Injection (Non-Root Container Safe)**:
   - Pada `Dockerfile.spa`, jalankan `nginxinc/nginx-unprivileged` (port `8080`, UID 101). Pasang `docker-entrypoint.sh` (`#!/bin/sh` wajib di **baris pertama!**) yang melakukan validasi `: "${API_URL:?}"` lalu menjalankan `envsubst '${API_URL} ${OIDC_ISSUER}'` ke **`/tmp/env.js`** (karena UID 101 tidak punya hak tulis di `/usr/share/nginx/html/`). Di `nginx.conf`, sajikan `location = /assets/env.js { alias /tmp/env.js; add_header Cache-Control "no-store, no-cache, must-revalidate" always; ... }` **sebelum** blok `/assets/`.

---

[Daftar Isi](../README.md) | [← Bab 22: Hands-On Labs & Tantangan Arsitektur](./22-hands-on-labs-dan-tantangan-arsitektur.md) | [Bab Berikutnya: Cheatsheet Side-by-Side & Glossary →](./24-cheatsheet-side-by-side-dan-glossary.md)
