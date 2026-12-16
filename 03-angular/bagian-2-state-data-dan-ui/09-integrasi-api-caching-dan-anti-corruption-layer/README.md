# Modul 09 · Integrasi API, Caching & Anti-Corruption Layer

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian II:** State, Data & UI  
**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai Angular Signals, DI `inject()`, dan SignalStore (Modul 01–08).

> **Ringkasan singkat:** Membangun lapisan komunikasi HTTP modern di Angular 22 memakai `HttpClient` dengan `FetchBackend` (`withFetch()`), functional `HttpInterceptorFn` untuk standardisasi error [Problem Details](../../../05-lampiran/glosarium.md#problem-details) RFC 9457, data fetching deklaratif berbasis [Signal](../../../05-lampiran/glosarium.md#signal) (`resource()`, `rxResource()`, `httpResource()`), serta [Anti-corruption layer](../../../05-lampiran/glosarium.md#acl) (ACL) yang mengisolasi model domain FinCore dari bentuk DTO backend core banking.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi `provideHttpClient(withFetch(), withInterceptors([...]))` di Angular 22 serta menyusun functional `HttpInterceptorFn` yang bersih dan composable.
2. Menormalkan respons error API perbankan menjadi struktur [Problem Details](../../../05-lampiran/glosarium.md#problem-details) RFC 9457 yang konsisten.
3. Menggunakan `resource()`, `rxResource()` (dengan properti `stream`), dan `httpResource()` untuk data fetching reaktif tanpa boilerplate `subscribe()` manual.
4. Membangun layanan [Anti-corruption layer](../../../05-lampiran/glosarium.md#acl) yang memetakan DTO backend (`cif_no`, `nik_raw`, `balance_minor`, `business_date_utc`) ke model domain FinCore (`BR-02`, `BR-04`, `BR-05`).
5. Membaca pola legacy berbasis class `HttpInterceptor` (`XMLHttpRequest`) dan `pipe(catchError)` berulang di komponen.

---

## Konsep

### 1. FetchBackend & Functional `HttpInterceptorFn`

Di Angular 22, `provideHttpClient(withFetch(), withInterceptors([baseUrlInterceptor, rfc9457ErrorInterceptor]))` memakai `FetchBackend` yang ramah SSR dan streaming. Functional interceptor memproses request secara berurutan tanpa class boilerplate atau `@Injectable()` di modul terpisah.

### 2. Data Fetching Deklaratif: `resource()`, `rxResource()`, & `httpResource()`

Angular 22 menyediakan tiga primitif read-only berbasis Signal yang otomatis membatalkan request sebelumnya saat `params` berubah:
- **`httpResource()`:** Paling ringkas untuk GET HTTP langsung; terintegrasi dengan `HttpClient` dan interceptor, mendukung `defaultValue` dan fungsi `parse`.
- **`rxResource()`:** Memakai properti `stream: ({ params }) => Observable<T>` ketika kita ingin menggabungkan operator RxJS seperti `map` atau `retry`.
- **`resource()`:** Memakai `loader: async ({ params, abortSignal }) => ...` berbasis `Promise` / `fetch` murni.

### 3. Anti-Corruption Layer (ACL) untuk Core Banking

```mermaid
flowchart LR
    A["Core Banking DTO (snake_case, UTC, nik_raw)"] --> B["HttpInterceptorFn (RFC 9457)"]
    B --> C["CustomerAclService (mapCustomerDtoToDomain)"]
    C --> D["Domain FinCore (maskedNik BR-04, integer balanceIdr BR-02, WIB BR-05)"]
```

Dengan ACL, perubahan nama field dari tim backend core banking hanya menyentuh satu mapper di `CustomerAclService`, bukan puluhan komponen UI.

### Legacy Bridge Note

Pada project Angular v14–v16 lama, Anda akan menemukan class `implements HttpInterceptor` yang di-register lewat `{ provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }`, memakai `XMLHttpRequest`, serta memanggil `this.http.get(...).subscribe(...)` langsung di komponen. Anda bisa memigrasikan interceptor ke fungsi `HttpInterceptorFn` sambil mempertahankan logika header dan retry yang sama.

---

## Contoh implementasi

1. **RFC 9457 Normalizer** (`kode/src/app/core/problem-details.ts`): Memetakan error HTTP mentah menjadi `FinCoreProblemDetails`.
2. **Functional Interceptors** (`kode/src/app/core/fincore-http.interceptors.ts`): Menambahkan header korelasi `X-FinCore-Channel` serta menormalkan kegagalan menjadi RFC 9457.
3. **ACL + `httpResource` + `rxResource`** (`kode/src/app/core/customer-acl.service.ts`): Memetakan DTO nasabah menjadi model domain aman (`BR-02` integer Rupiah, `BR-04` masking NIK, `BR-05` tanggal WIB).
4. **Unit Test `HttpTestingController`** (`kode/src/app/app.component.spec.ts`): Menguji `httpResource()` dan interceptor RFC 9457 dengan `provideHttpClientTesting()` di Vitest 5.

---

## Di dunia nyata

Di proyek integrasi core banking Indonesia, API lama sering mengirim angka saldo sebagai string desimal `"1500000.00"` atau field `nik_raw` 16 digit secara terbuka. Tanpa [Anti-corruption layer](../../../05-lampiran/glosarium.md#acl) di batas HTTP, data mentah tersebut bocor langsung ke template komponen, melanggar [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (`BR-04`) sekaligus memicu bug pembulatan float (`BR-02`).

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan fungsi ACL murni `mapCustomerDtoToDomain` dengan validasi saldo integer (`BR-02`) dan masking NIK (`BR-04`).
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun parser `normalizeProblemDetails` sesuai RFC 9457 untuk payload `application/problem+json` maupun error jaringan tak terduga.
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang fungsi kebijakan retry selektif (`shouldRetryHttpStatus`) yang hanya mengulang status `429` dan `503` (tidak mengulang `400`/`403`/`404`).
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan [Query key factory](../../../05-lampiran/glosarium.md#query-key-factory) & cache store sederhana per CIF dengan invalidasi deterministik.

---

## Bacaan lanjutan

- [Angular Docs: HttpClient & Interceptors](https://angular.dev/guide/http)
- [Angular Docs: Async Reactivity with Resources](https://angular.dev/guide/signals/resource)

---

## Checkpoint capstone

- [ ] Integrasi API portal FinCore memakai `FetchBackend`, `HttpInterceptorFn` (RFC 9457), `httpResource()`, dan Anti-Corruption Layer pada [Capstone FinCore Portal Milestone M2](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 08: Client State & State Machine](../08-client-state-dan-state-machine/README.md) · [Bagian II: State, Data & UI](../README.md) · [Modul 10: Styling Modern & Aksesibilitas →](../10-styling-modern-design-system-dan-aksesibilitas/README.md) · [Silabus](../../../SILABUS.md)
