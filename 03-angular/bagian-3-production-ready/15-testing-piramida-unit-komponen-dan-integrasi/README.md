# Modul 15 · Testing Piramida: Unit, Komponen & Integrasi

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
> **Prasyarat:** Menguasai SignalStore, `HttpTestingController`, dan `ComponentHarness` (Modul 08–10).

Modul ini membahas strategi pengujian [Testing trophy](../../../05-lampiran/glosarium.md#testing-trophy) untuk aplikasi **Angular 22** mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) berbasis [Vitest](../../../05-lampiran/glosarium.md#vitest) 5: mulai dari unit test domain murni, pengujian terintegrasi `@ngrx/signals` `SignalStore` bersama `HttpTestingController`, hingga component test Material M3 yang tangguh lewat [ComponentHarness](../../../05-lampiran/glosarium.md#component-harness). Seluruh pola dikontekstualisasikan pada **FinCore Portal** (`*.fincore.test`) untuk menjaga kepatuhan maker-checker (`BR-01`), presisi Rupiah integer (`BR-02`), dan perlindungan PII (`BR-04`).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membedakan peran analisis statis, unit test domain murni, integration test `SignalStore` + `HttpTestingController`, component test berbasis [ComponentHarness](../../../05-lampiran/glosarium.md#component-harness), dan E2E test Playwright dalam model [Testing trophy](../../../05-lampiran/glosarium.md#testing-trophy).
2. Mengonfigurasi dan menjalankan suite [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 pada `TestBed` Angular 22 mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) memakai `provideZonelessChangeDetection()` dan sinkronisasi deterministik tanpa `Zone.js`.
3. Membuat abstraksi pengujian komponen Angular Material 22 / CDK melalui `ComponentHarness` dan `TestbedHarnessEnvironment` agar suite tahan terhadap refactoring DOM internal.
4. Menguji kontrak request dan respons HTTP menggunakan `provideHttpClientTesting()` serta `HttpTestingController.verify()`, termasuk skenario error RFC 9457 dan pemeriksaan header keamanan.
5. Men-debug test suite flaky akibat asumsi timing asinkron, kebocoran state global di `TestBed`, serta ketergantungan pada selector CSS internal.
6. Menjelaskan strategi migrasi suite legacy Karma/Jasmine (`fakeAsync`/`tick`), Protractor, class interceptor lama, serta pengujian keamanan terhadap `bypassSecurityTrustHtml` dan `ErrorHandler` yang membocorkan PII ke log.

---

## Konsep

### Masalah yang diselesaikan

Tim frontend aplikasi operasional perbankan sering terjebak dalam dua ekstrem yang sama-sama mahal. Ekstrem pertama adalah menumpuk seluruh pengujian ke skenario end-to-end (E2E) yang memakan puluhan menit di CI, rapuh terhadap latensi staging, dan baru gagal setelah kode terlanjur di-merge. Ketika satu label tombol berubah atau dialog sedikit melambat, pipeline merah dan tim mulai mengabaikan sinyal kegagalan (alert fatigue). Ekstrem kedua adalah over-mocked unit testing: setiap komponen diuji dengan mengganti hampir seluruh kolaboratornya memakai stub lalu memanggil method internal secara langsung. Suite tampak hijau dengan line coverage di atas 90 persen, tetapi tetap meloloskan bug saat integrasi `HttpClient`, reaktivitas Signals, dan template Material dijalankan bersama.

Pada **FinCore Portal**, kesalahan strategi pengujian berdampak langsung pada kepatuhan operasional. Portal ini menangani data nasabah CIF, mutasi rekening, dan otorisasi transfer bernilai besar dengan prinsip dual control (`BR-01`). Jika refactoring `TransferApprovalStore` tanpa sengaja menghapus pemeriksaan `target.makerId === checkerId`, risiko fraud meningkat. Demikian pula, kebocoran perhitungan nominal ke floating-point (`BR-02`) atau pesan error yang memantulkan NIK ke log browser (`BR-04`) harus tertangkap di lapis pengujian cepat sebelum mencapai lingkungan uji pengguna.

Di Angular 22, runtime berjalan tanpa `Zone.js` sebagai default ([Zoneless](../../../05-lampiran/glosarium.md#zoneless)), memakai **Signals** untuk reaktivitas granular, dan memindahkan runner pengujian default dari Karma ke **Vitest 5** melalui `@angular/build:unit-test`. Tanpa `Zone.js`, tidak ada lagi monkey-patching global terhadap `setTimeout`, `Promise`, maupun event DOM. Kebiasaan lama seperti memanggil `fixture.detectChanges()` di setiap baris atau membungkus spec dengan `fakeAsync()` kehilangan determinisme dan menyembunyikan bug penjadwalan asli yang akan muncul di browser pengguna.

### Model Testing Trophy dan keseimbangan piramida di FinCore

Pada aplikasi web yang sarat interaksi UI, state reaktif, dan kontrak HTTP asinkron, sebagian besar bug produksi lahir di integration seam antar-bagian: apakah komponen meneruskan ID transaksi ke store, apakah store memperbarui Signal secara immutable setelah respons HTTP tiba, dan apakah tombol persetujuan benar-benar menghilang atau menampilkan error ketika aturan bisnis menolak aksi tersebut.

Model [Testing trophy](../../../05-lampiran/glosarium.md#testing-trophy) menyesuaikan porsi piramida agar selaras dengan profil risiko tersebut. Fondasinya adalah **Static Analysis**: TypeScript 6.0 dengan `strict: true` dan `strictTemplates: true` menangkap salah ketik properti template, ketidakcocokan tipe event, serta akses properti nullable sebelum satu baris test berjalan. Di atasnya terdapat **Pure Unit Test** untuk aturan bisnis deterministik tanpa DOM maupun Angular DI—misalnya kalkulasi biaya admin Rupiah integer (`BR-02`) atau validasi transisi status. Porsi terbesar adalah **Integration Test** yang menggabungkan `SignalStore`, `HttpTestingController`, komponen `OnPush`, dan `ComponentHarness`. Puncaknya adalah **E2E Test** [Playwright](../../../05-lampiran/glosarium.md#playwright) yang hanya fokus pada alur kritis lintas halaman.

```mermaid
flowchart LR
    A["Static Analysis (TypeScript 6 strictTemplates)"] --> B["Pure Unit Test (Domain BR-01..BR-05)"]
    B --> C["Integration Test (SignalStore + HttpTestingController + ComponentHarness)"]
    C --> D["E2E Playwright (Alur Kritis Lintas Halaman)"]
```

Tabel berikut merangkum trade-off kecepatan, daya diagnostik, dan risiko masing-masing lapis di FinCore:

| Lapis | Fokus di FinCore | Kecepatan | Daya diagnostik | Risiko bila berlebihan |
|---|---|---|---|---|
| Static Analysis | Tipe DTO, kontrak Signal input, `strictTemplates` | Detik | Sangat tinggi | Tidak menguji perilaku runtime |
| Pure Unit Test | [Pure function](../../../05-lampiran/glosarium.md#pure-function) `calculateTransferTotalIdr`, `assertValidApprovalFlow` | Milidetik | Sangat tinggi | Melewatkan bug sambungan UI/HTTP |
| Integration Test | `TransferApprovalStore` + `HttpTestingController` + `ComponentHarness` | Ratusan ms–detik | Tinggi | Lambat bila merakit seluruh app |
| E2E Playwright | Login OIDC/BFF `*.fincore.test`, alur maker-checker | Puluhan detik–menit | Sedang | Flaky & mahal (ice-cream cone) |

Sebagai patokan operasional, jumlah integration test dijaga minimal setara atau lebih banyak daripada E2E test, sementara porsi E2E tidak melebihi 20 persen dari total kasus uji. Komposisi ini memastikan regresi pada `BR-01`, `BR-02`, atau `BR-04` terdeteksi dalam hitungan detik saat pull request dibuka.

### Arsitektur eksekusi Zoneless `TestBed` dan Vitest 5

Pada era lama, `Zone.js` membungkus hampir seluruh API asinkron browser sehingga `NgZone` dapat memicu dirty checking dari root komponen ke seluruh cabang pohon setiap kali callback selesai. Pendekatan tersebut menambah overhead memori, memperbesar bundle, dan menyulitkan pembacaan stack trace. Di mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) Angular 22, [Change detection](../../../05-lampiran/glosarium.md#change-detection) hanya dijadwalkan secara eksplisit saat sebuah Signal yang dibaca template berubah, event template dieksekusi, `markForCheck()` atau `async` pipe menerima emisi baru, atau `ComponentRef.setInput()` memperbarui nilai input.

Di dalam **Vitest 5**, eksekusi test berjalan di atas ESM murni (`"type": "module"`), isolasi worker paralel, serta API mocking bawaan seperti `vi.spyOn()`, `vi.fn()`, dan [Fake timer](../../../05-lampiran/glosarium.md#fake-timers). Builder `@angular/build:unit-test` mengompilasi template memakai compiler Ivy dan menjalankannya langsung di atas runner Vitest menggunakan `jsdom` (atau browser mode bila diperlukan).

```mermaid
sequenceDiagram
    participant Spec as Vitest Spec
    participant TB as TestBed (Zoneless)
    participant Store as TransferApprovalStore
    participant HTTP as HttpTestingController
    participant Harness as TransferApprovalHarness

    Spec->>TB: configureTestingModule(provideZonelessChangeDetection)
    Spec->>Store: store.loadQueue()
    Store->>HTTP: GET /api/v1/approvals
    Spec->>HTTP: expectOne + req.flush(payload)
    HTTP-->>Store: Promise selesai & patchState(items)
    Spec->>HTTP: httpTesting.verify()
    Spec->>Harness: approveById('TX-15')
    Harness->>TB: klik button Material & tunggu stabilitas
    TB-->>Harness: Signal pendingCount() terhitung ulang
    Harness-->>Spec: getPendingText() -> "Menunggu: 0"
```

Dalam alur tersebut, kita tidak memanggil `fixture.detectChanges()` berulang kali. `ComponentHarness` bersama `TestbedHarnessEnvironment` otomatis mengeksekusi penstabilan change detection sebelum mengembalikan hasil pembacaan DOM. Bila Anda berinteraksi tanpa harness—misalnya mengubah Signal langsung di dalam test lalu membaca `nativeElement.textContent`—panggil `await fixture.whenStable()`. Cara ini membuat test tetap jujur: jika komponen gagal memicu reaktivitas Signal di mode Zoneless, test akan langsung gagal alih-alih terselamatkan secara semu oleh `fixture.detectChanges()` paksa.

Untuk logika pewaktuan seperti debounce pencarian CIF (300 ms) atau retry backoff, gunakan [Fake timer](../../../05-lampiran/glosarium.md#fake-timers) Vitest tanpa `Zone.js`:

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('Debounce pencarian CIF FinCore', () => {
  afterEach(() => vi.useRealTimers());

  it('menunda pemanggilan API hingga jeda 300ms terpenuhi', () => {
    vi.useFakeTimers();
    const fetchCif = vi.fn();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const onInput = (cif: string) => {
      clearTimeout(timer);
      timer = setTimeout(() => fetchCif(cif), 300);
    };

    onInput('00123');
    onInput('00123456');
    vi.advanceTimersByTime(299);
    expect(fetchCif).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(fetchCif).toHaveBeenCalledOnce();
    expect(fetchCif).toHaveBeenCalledWith('00123456');
  });
});
```

Memanggil `vi.useRealTimers()` di `afterEach` mencegah kebocoran timer virtual ke test lain sekaligus membuat pengujian berjalan instan dan deterministik.

### Strategi pengujian berlapis: Pure Domain, SignalStore, dan HTTP Contract

Pemisahan antara **logika domain murni**, **state management reaktif**, dan **komunikasi jaringan** menjaga suite tetap cepat. Jika aturan biaya admin Rupiah dan orkestrasi HTTP dicampur di dalam komponen, setiap edge case terpaksa menyalakan `TestBed` dan merakit DOM Material yang sebenarnya tidak diperlukan.

Pada lapis **Pure Domain**, aturan finansial dan kepatuhan ditulis sebagai fungsi TypeScript murni tanpa impor `@angular/*`. Contohnya, pemformatan nominal integer Rupiah (`BR-02`) dengan `Intl.NumberFormat('id-ID', ...)` dapat diuji terhadap angka nol, negatif, maupun floating-point dalam hitungan milidetik:

```ts
export function formatRupiahIdr(amountIdr: number): string {
  if (!Number.isSafeInteger(amountIdr)) {
    throw new RangeError('BR-02: Nominal wajib berupa safe integer Rupiah.');
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountIdr);
}
```

Pada lapis **`@ngrx/signals` [SignalStore](../../../05-lampiran/glosarium.md#ngrx-signalstore)**, pengujian masuk ke Angular DI ([Dependency injection](../../../05-lampiran/glosarium.md#dependency-injection)) dengan biaya minimal. Kita menguji kontrak publik store: state awal, penolakan `BR-01` saat `makerId === checkerId`, serta pembaruan array immutable sehingga derived signal `pendingCount()` ikut berubah. Karena store menerima `HttpClient` lewat `inject(HttpClient)`, cukup daftarkan `provideHttpClient()` diikuti `provideHttpClientTesting()` di `TestBed`—urutan ini wajib agar backend pengujian menimpa backend HTTP asli tanpa membuka koneksi ke `api.fincore.test`.

Pada lapis **HTTP Contract**, `HttpTestingController` memeriksa tidak hanya URL dan metode HTTP, melainkan juga:

- **Header & privasi:** keberadaan `Idempotency-Key` pada mutasi (`BR-03`) serta tidak adanya NIK mentah pada query string URL (`BR-04`).
- **Bentuk payload:** nominal `amountIdr` wajib integer positif, bukan string `"Rp 2.000.000"` atau angka pecahan.
- **Skenario error:** simulasi `403`/`422` berformat [Problem Details (RFC 9457)](../../../05-lampiran/glosarium.md#problem-details) agar UI menangani kegagalan tanpa crash atau membocorkan stack trace.
- **Kebersihan antrean:** pemanggilan `httpTesting.verify()` menangkap request nyasar atau double fetch yang tertinggal.

Bila Anda menguji modul berbasis `fetch` langsung di luar `HttpClient`, [MSW](../../../05-lampiran/glosarium.md#msw) menjadi pelengkap yang baik; untuk service dan `SignalStore` berbasis `HttpClient`, `HttpTestingController` tetap paling presisi dan cepat. Khusus pada functional interceptor seperti `authInterceptor` atau `idempotencyInterceptor`, gunakan `provideHttpClient(withInterceptors([idempotencyInterceptor]))` diikuti `provideHttpClientTesting()` di `TestBed`, lalu jalankan satu request dummy untuk memastikan header keamanan dan `Idempotency-Key` benar-benar menempel sebelum request keluar.

### Threat model pengujian di FinCore Portal

Pada portal operasional perbankan internal seperti **FinCore Portal** (`*.fincore.test`), tujuan pengujian bukan sekadar memastikan tombol dapat diklik dan daftar transaksi tampil di layar. Kita perlu menyusun test case berdasarkan threat model bisnis dan kepatuhan regulasi yang paling relevan:

- **Bypass kontrol ganda (`BR-01`):** bagaimana jika tombol persetujuan sempat tampil selama satu frame atau dipicu lewat pemanggilan store langsung ketika `makerId === checkerId`? Oleh karena itu, penolakan `BR-01` wajib diuji pada dua titik sekaligus: di level store (mencegah mutasi state walau UI terlewati) dan di level komponen melalui harness (memastikan antarmuka menampilkan status sesuai kontrak).
- **Kerusakan presisi nominal (`BR-02`):** di JavaScript, operasi floating-point seperti `0.1 + 0.2` menghasilkan galat pembulatan kecil yang tidak dapat ditoleransi dalam akuntansi core banking. Unit test domain murni wajib memverifikasi bahwa nilai pecahan, `NaN`, `Infinity`, atau angka di luar batas safe integer selalu ditolak dengan pesan jelas, sementara lapisan tampilan memformat nilai integer melalui `Intl.NumberFormat('id-ID', ...)` tanpa mengubah tipe data model.
- **Injeksi skrip lintas situs (XSS) via catatan transaksi:** ketika UI menampilkan catatan alasan koreksi jurnal dari input pengguna lain atau integrasi eksternal, penggunaan `bypassSecurityTrustHtml` membuka pintu XSS. Pengujian negatif harus menyuntikkan payload uji seperti `<img src="x" onerror="window.__xss=1">` dan memverifikasi bahwa teks di-escape atau disanitasi sehingga atribut berbahaya tidak pernah muncul di DOM.
- **Kebocoran PII pada telemetry dan URL (`BR-04` / UU PDP):** nomor NIK 16 digit, nomor rekening, dan email nasabah tidak boleh terbawa ke query string URL, `console.error`, maupun payload error tracker eksternal. Di lapis `HttpTestingController`, kita memeriksa `req.request.urlWithParams` terhadap pola 16 digit numerik; di lapis global `ErrorHandler`, kita menggunakan `vi.spyOn` untuk memastikan sanitizer log selalu meng-mask data sensitif sebelum meneruskan error.

Pendekatan berbasis threat model ini mengarahkan waktu engineering ke area berisiko tertinggi alih-alih mengejar persentase coverage semu pada kode getter/setter sepele.

### ComponentHarness sebagai abstraksi perilaku UI yang tahan refactoring

Penyebab paling sering turunnya kepercayaan tim pada test komponen adalah selector fragility. Jika puluhan spec meng-query `.mdc-button__label` atau menembus struktur overlay CDK secara manual, upgrade minor Angular Material langsung merusak seluruh suite meskipun perilaku aplikasi tidak berubah.

[ComponentHarness](../../../05-lampiran/glosarium.md#component-harness) dari `@angular/cdk/testing` menerapkan pola Page Object di level komponen. Pemilik komponen menjaga selector internal di dalam harness, sedangkan test konsumen memanggil method domain seperti `await harness.approveById('TX-15')` atau `await harness.getPendingText()`. Tiga keuntungan utamanya adalah:

1. **Portabilitas lintas environment:** harness yang sama berjalan di `TestbedHarnessEnvironment` (`jsdom`) maupun environment browser nyata tanpa mengubah isi skenario.
2. **Komposisi resmi:** `TransferApprovalHarness` memakai `MatButtonHarness.with({ text: 'Setujui TX-15' })` sehingga otomatis memvalidasi status tombol dan berinteraksi sebagaimana pengguna menekan tombol Material M3.
3. **Sinkronisasi Zoneless otomatis:** method harness menunggu penjadwalan change detection selesai sebelum mengembalikan nilai.

Pendekatan ini sejalan dengan filosofi [Testing Library](../../../05-lampiran/glosarium.md#testing-library): uji dari sudut pandang perilaku pengguna dan atribut [ARIA](../../../05-lampiran/glosarium.md#aria) (kepatuhan [WCAG](../../../05-lampiran/glosarium.md#wcag)), bukan detail CSS atau method privat. Saat merancang harness untuk komponen FinCore yang memiliki beberapa varian state (misalnya baris transaksi yang belum disetujui dibanding yang sudah disetujui), manfaatkan tiga primitif resmi CDK sesuai semantiknya:

- **`this.locatorFor(...)`**: dipakai untuk elemen yang wajib ada; melempar error deskriptif secara otomatis jika elemen hilang sehingga bug UI cepat terlacak.
- **`this.locatorForOptional(...)`**: dipakai untuk elemen kondisional seperti banner error `BR-01` atau tombol persetujuan yang hilang setelah transaksi berstatus disetujui, mengembalikan `null` bila tidak di-render.
- **`this.locatorForAll(...)`**: dipakai untuk daftar baris transaksi atau item mutasi sehingga Anda dapat memverifikasi jumlah item dan urutan tampilan secara bersih tanpa meng-query `DebugElement.queryAll` secara manual.

Dibandingkan memanipulasi `DebugElement` atau `fixture.nativeElement` langsung di setiap spec, pemisahan ini membuat file test berfokus pada skenario bisnis yang terbaca seperti spesifikasi fungsional.

### Legacy Bridge Note

Project Angular v14–v18 umumnya masih membawa Karma + Jasmine, Protractor, class-based `HttpInterceptor`, `bypassSecurityTrustHtml`, dan `ErrorHandler` kustom lama. Tabel berikut memetakan migrasi aman ke Angular 22 + Vitest 5 Zoneless:

| Pola legacy | Masalah utama | Padanan di Angular 22 + Vitest 5 |
|---|---|---|
| Karma + Jasmine (`spyOn`, `done()`) | Lambat, maintenance Karma berhenti, ESM rumit | `@angular/build:unit-test` dengan **Vitest 5** (`vi.spyOn()`, `vi.fn()`, `async`/`await`) |
| `waitForAsync` / `fakeAsync` / `tick` | Bergantung pada `zone.js/testing`, tidak selaras Zoneless | `vi.useFakeTimers()` + `vi.advanceTimersByTime()` dan `await fixture.whenStable()` |
| Protractor + selector XPath/CSS dalam | Dihentikan sejak Angular 15 dan sangat flaky | `ComponentHarness` untuk integration test, **Playwright** untuk E2E |
| Class `HttpInterceptor` lama | Boilerplate `HTTP_INTERCEPTORS` & mock `HttpHandler` manual | `HttpInterceptorFn` diuji via `provideHttpClient(withInterceptors([...]))` + `provideHttpClientTesting()` |
| `bypassSecurityTrustHtml` tanpa uji keamanan | Berisiko memicu XSS bila input berasal dari data eksternal | Hindari atau sanitasi allowlist; tulis negative test payload `<img src=x onerror=...>` |
| Global `ErrorHandler` membocorkan PII | Mengirim NIK, rekening, atau email `nasabah@fincore.test` ke log ([UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) / `BR-04`) | Unit test `ErrorHandler` memakai `vi.spyOn` yang memastikan NIK 16 digit & token di-mask sebelum di-log |

Terapkan migrasi bertahap bergaya strangler: tulis seluruh fitur dan spec baru memakai Vitest 5 Zoneless, lalu konversi spec legacy saat menyentuh modulnya. Untuk interceptor class lama dan `ErrorHandler`, selalu tambah characterization test sebelum me-refactor agar kontrak error dan redaksi PII tetap utuh.

---

## Praktik

Pada bagian ini kita menelusuri berkas nyata di direktori `kode/` yang menggabungkan unit test `SignalStore`, pengujian kontrak HTTP via `HttpTestingController`, dan pengujian komponen Material M3 lewat `TransferApprovalHarness`. Seluruh berkas di bawah dikutip verbatim dari `kode/`.

### Langkah 1 · Menyiapkan konfigurasi Angular 22, TypeScript 6, dan Vitest 5

Di `kode/angular.json`, target `test` memakai builder `@angular/build:unit-test` dengan `tsconfig.spec.json`, sedangkan `kode/tsconfig.json` mengaktifkan `strict: true` dan `strictTemplates: true`. Berikut isi `kode/tsconfig.spec.json`:

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "outDir": "./out-tsc/spec",
    "types": ["vitest/globals"]
  },
  "include": ["src/**/*.spec.ts", "src/**/*.d.ts"]
}
```

Konfigurasi aplikasi pada `kode/src/app/app.config.ts` mengaktifkan mode Zoneless dan `FetchBackend`:

```ts
// File: src/app/app.config.ts
import { provideHttpClient, withFetch } from '@angular/common/http';
import {
  type ApplicationConfig,
  provideZonelessChangeDetection,
} from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection(), provideHttpClient(withFetch())],
};
```

Menyamakan `provideZonelessChangeDetection()` di aplikasi dan `TestBed` memastikan perilaku change detection selama pengujian identik dengan runtime produksi. Selain itu, konfigurasi ketat pada `kode/tsconfig.json` seperti `strict: true`, `noImplicitOverride: true`, `noPropertyAccessFromIndexSignature: true`, `strictInjectionParameters: true`, `strictInputAccessModifiers: true`, dan `strictTemplates: true` bertindak sebagai penjaga lapis pertama Testing Trophy. Setiap ketidaksesuaian nama Signal, tipe parameter `inject()`, atau kontrak binding template langsung gagal saat `tsc --noEmit` berjalan, jauh sebelum Vitest mengeksekusi satu skenario pun.

### Langkah 2 · Membangun SignalStore antrean persetujuan

Seluruh state antrean otorisasi dan aturan maker-checker (`BR-01`) dipusatkan pada `TransferApprovalStore` agar dapat diuji tanpa merakit template UI terlebih dahulu.

```ts
// File: src/app/transfer-approval.store.ts
import { HttpClient } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';

export interface ApprovalItem {
  readonly id: string;
  readonly makerId: string;
  readonly amountIdr: number;
  readonly approved: boolean;
}

export interface ApprovalState {
  readonly items: readonly ApprovalItem[];
  readonly error: string | null;
}

export const TransferApprovalStore = signalStore(
  { providedIn: 'root' },
  withState<ApprovalState>({ items: [], error: null }),
  withComputed(({ items }) => ({
    pendingCount: computed(
      () => items().filter((item) => !item.approved).length
    ),
  })),
  withMethods((store, http = inject(HttpClient)) => ({
    async loadQueue(): Promise<void> {
      const items = await firstValueFrom(
        http.get<ApprovalItem[]>('/api/v1/approvals')
      );
      patchState(store, { items, error: null });
    },

    approve(txId: string, checkerId: string): boolean {
      const target = store.items().find((i) => i.id === txId);
      if (!target) return false;
      if (target.makerId === checkerId) {
        patchState(store, {
          error: 'BR-01: Maker dilarang menyetujui transaksi sendiri.',
        });
        return false;
      }
      patchState(store, {
        items: store
          .items()
          .map((i) => (i.id === txId ? { ...i, approved: true } : i)),
        error: null,
      });
      return true;
    },
  }))
);
```

Tiga pilihan desain yang membuat store ini mudah diuji: `items` dijaga `readonly` dan selalu di-update secara immutable ([Immutability](../../../05-lampiran/glosarium.md#immutability)), `pendingCount` dihitung otomatis sebagai [Derived state](../../../05-lampiran/glosarium.md#derived-state) lewat `computed()`, dan `loadQueue()` membungkus `http.get()` dengan `firstValueFrom()` sehingga alur `req.flush()` dan `await loadPromise` linear serta mudah dibaca.

### Langkah 3 · Merancang komponen presentasional `OnPush`

Komponen `TransferApprovalComponent` membaca Signal dari store, me-render daftar transaksi memakai `@for` dengan `track item.id`, dan mendelegasikan klik tombol ke `store.approve(...)`. Pada contoh ringkas ini nominal dicetak langsung; pada antarmuka produksi FinCore, integer `amountIdr` wajib diformat melalui `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` atau `CurrencyPipe` ber-locale `id-ID` agar pemisah ribuan konsisten tanpa mengubah tipe integer di model state.

```ts
// File: src/app/transfer-approval.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TransferApprovalStore } from './transfer-approval.store';

@Component({
  selector: 'fc-transfer-approval',
  imports: [MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <p data-testid="pending-count">Menunggu: {{ store.pendingCount() }}</p>
      @for (item of store.items(); track item.id) {
        <div>
          <span>{{ item.id }} · Rp {{ item.amountIdr }}</span>
          @if (!item.approved) {
            <button
              mat-flat-button
              type="button"
              (click)="store.approve(item.id, 'CHK-15')"
            >
              Setujui {{ item.id }}
            </button>
          }
        </div>
      }
    </section>
  `,
})
export class TransferApprovalComponent {
  readonly store = inject(TransferApprovalStore);
}
```

Komponen root `AppComponent` menyematkan `<fc-transfer-approval />` dengan strategi `OnPush`:

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TransferApprovalComponent } from './transfer-approval.component';

@Component({
  selector: 'fc-root',
  imports: [TransferApprovalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M15 · Piramida Testing Vitest &amp; Harness</h1>
      <fc-transfer-approval />
    </main>
  `,
})
export class AppComponent {}
```

### Langkah 4 · Membungkus interaksi Material M3 dengan `TransferApprovalHarness`

`TransferApprovalHarness` mewarisi `ComponentHarness` dari `@angular/cdk/testing` dan mengomposisikan `MatButtonHarness` agar seluruh interaksi tombol Material berjalan lewat kontrak resminya.

```ts
// File: src/app/transfer-approval.harness.ts
import { ComponentHarness } from '@angular/cdk/testing';
import { MatButtonHarness } from '@angular/material/button/testing';

export class TransferApprovalHarness extends ComponentHarness {
  static hostSelector = 'fc-transfer-approval';

  private readonly getCountEl = this.locatorFor('[data-testid="pending-count"]');

  async approveById(txId: string): Promise<void> {
    const btn = await this.locatorFor(
      MatButtonHarness.with({ text: `Setujui ${txId}` })
    )();
    await btn.click();
  }

  async getPendingText(): Promise<string> {
    const el = await this.getCountEl();
    return el.text();
  }
}
```

Karena `getCountEl` bersifat privat di dalam harness, perubahan elemen `<p>` menjadi `<output role="status">` hanya memerlukan suntingan pada satu baris file ini.

### Langkah 5 · Menggabungkan tiga lapis pengujian di `app.component.spec.ts`

Berkas `kode/src/app/app.component.spec.ts` menguji pemuatan HTTP via `HttpTestingController`, penolakan `BR-01` pada `TransferApprovalStore`, serta klik tombol Material lewat `TestbedHarnessEnvironment` dalam satu alur deterministik.

```ts
// File: src/app/app.component.spec.ts
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { TransferApprovalHarness } from './transfer-approval.harness';
import { TransferApprovalStore } from './transfer-approval.store';

describe('Modul 15 · Piramida Testing (Unit Store, HTTP Mock & ComponentHarness)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  it('menguji SignalStore + HttpTestingController + ComponentHarness secara terpadu', async () => {
    const httpTesting = TestBed.inject(HttpTestingController);
    const store = TestBed.inject(TransferApprovalStore);

    const loadPromise = store.loadQueue();
    const req = httpTesting.expectOne('/api/v1/approvals');
    req.flush([
      { id: 'TX-15', makerId: 'MKR-01', amountIdr: 2000000, approved: false },
    ]);
    await loadPromise;
    httpTesting.verify();

    expect(store.approve('TX-15', 'MKR-01')).toBe(false);
    expect(store.error()).toContain('BR-01');

    const fixture = TestBed.createComponent(AppComponent);
    const rootLoader = TestbedHarnessEnvironment.loader(fixture);
    const harness = await rootLoader.getHarness(TransferApprovalHarness);

    expect(await harness.getPendingText()).toContain('1');
    await harness.approveById('TX-15');
    expect(await harness.getPendingText()).toContain('0');
  });
});
```

Perhatikan urutan eksekusi: `loadPromise` dipicu lebih dulu karena `HttpClient` bersifat cold observable yang baru menembak request saat di-subscribe oleh `firstValueFrom`. Setelah `req.flush(...)` dan `await loadPromise`, `httpTesting.verify()` memastikan tidak ada request ganda yang tertinggal. Skenario negatif `BR-01` diverifikasi sebelum harness menekan tombol persetujuan sebagai `CHK-15` hingga tampilan berubah dari `'1'` menjadi `'0'` tanpa `fixture.detectChanges()` manual.

Ketika aplikasi FinCore bertumbuh lebih besar dari contoh satu berkas ini, pola yang sama mudah dipecah ke beberapa blok `it(...)` terpisah memakai `afterEach(() => httpTesting.verify())` serta helper pembuat fixture (`createApprovalItem(overrides)`). Dengan begitu, bila endpoint `/api/v1/approvals` tiba-tiba berubah bentuk atau terjadi kegagalan aksesibilitas pada `MatButtonHarness`, laporan Vitest langsung menunjuk satu kasus uji yang gagal secara presisi tanpa mengganggu verifikasi kasus lain.

### Menjalankan dan menguji

Jalankan perintah berikut dari dalam direktori `kode/` untuk memasang dependensi, melakukan build produksi, memeriksa tipe TypeScript 6, menjalankan Vitest 5, serta mengeksekusi skrip verifikasi `uji.ps1` (yang juga memeriksa `solusi/latihan-1..4/`):

```powershell
cd C:\Users\mumar\projects\frontend-engineering-handbook\03-angular\bagian-3-production-ready\15-testing-piramida-unit-komponen-dan-integrasi\kode
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Contoh keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 15 Angular (Testing Piramida Vitest & Harness) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] Vitest, HttpTestingController & ComponentHarness terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 15 Angular).
```

Bila ada tahap gagal, pastikan Node.js `>= 26`, pnpm `>= 10`, dan perintah dijalankan langsung di dalam folder `kode/`.

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** setiap pull request yang menyentuh aturan bisnis (`BR-01..BR-05`), kontrak API, interceptor keamanan, atau `ErrorHandler` wajib lulus quality gate berlapis di CI: `tsc --noEmit` (`strictTemplates: true`), suite unit/integrasi Vitest 5 mode Zoneless tanpa retry masking, dan `httpTesting.verify()` pada setiap spec HTTP. Jangan pernah mengaktifkan auto-retry di unit/integration test untuk menutupi flakiness; test yang intermiten adalah sinyal bug asinkron atau kebocoran state yang harus di-debug sampai tuntas.

Pedoman kerja standar lintas squad FinCore:

- **Uji kontrak publik, bukan detail privat:** hindari memanggil method privat lewat `as any`. Fokus pada input → output di pure function, state dan error di `SignalStore`, request serta header di HTTP layer, dan perilaku pengguna di `ComponentHarness`.
- **Satu alasan gagal per kasus uji:** pada aplikasi nyata, pecah `app.component.spec.ts` menjadi beberapa blok `it(...)` terpisah—load antrean, penolakan `BR-01`, error RFC 9457, dan klik persetujuan—agar laporan CI langsung menunjuk lapisan yang rusak.
- **Wajibkan negative security & compliance tests:** uji bahwa maker gagal menyetujui transaksi sendiri (`BR-01`), nominal desimal ditolak (`BR-02`), payload berbahaya seperti `<img onerror=...>` tidak di-render ke DOM, dan `ErrorHandler` terbukti meng-redact NIK 16 digit maupun token sesi sebelum menulis ke logger (`BR-04`).
- **Isolasi penuh di `afterEach()`:** panggil `httpTesting.verify()`, `vi.useRealTimers()`, dan `vi.restoreAllMocks()` di `afterEach()` agar assertion yang gagal di tengah blok `it(...)` tidak meninggalkan request menggantung atau timer virtual ke test berikutnya.
- **Selaraskan locale dan runtime:** gunakan `provideZonelessChangeDetection()` di `TestBed` serta `Intl.NumberFormat('id-ID', ...)` atau `LOCALE_ID: 'id-ID'` pada pengujian format mata uang agar hasil identik di laptop Windows maupun runner CI Linux.
- **Pantau kesehatan Testing Trophy:** jaga rasio E2E maksimal 20 persen dari total test dan pantau durasi tiap file spec agar feedback loop PR tetap di bawah hitungan menit.

Matriks eksekusi pipeline CI berikut membantu tim membagi tanggung jawab pengujian tanpa memperlambat alur kerja harian developer:

| Tahap CI | Pemeriksaan wajib | Alat utama | Target durasi | Perlakuan saat gagal |
|---|---|---|---|---|
| Local pre-push / PR cepat | Typecheck ketat & Pure Unit Test | `tsc --noEmit`, Vitest 5 | `< 30 detik` | Blokir penggabungan PR |
| PR Integration Gate | `SignalStore` + `HttpTestingController` + `ComponentHarness` | `@angular/build:unit-test` (Zoneless) | `1–3 menit` | Blokir penggabungan PR |
| Pre-release / Staging | E2E alur kritis maker-checker & audit visual | Playwright | `5–10 menit` | Blokir rilis hingga akar masalah beres |
| Nightly / Dependency upgrade | Seluruh suite penuh + pemeriksaan `pnpm audit` | Vitest 5 + Playwright + audit CI | `10–15 menit` | Buat tiket prioritas tim platform |

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** menutupi test suite flaky dengan `await new Promise((r) => setTimeout(r, 500))`, mengulang `fixture.detectChanges()` tanpa henti, atau melepas `httpTesting.verify()` demi menghijaukan CI. Cara tersebut tidak memperbaiki race condition—ia hanya memperlambat pipeline dan meloloskan bug sinkronisasi Zoneless ke production.

### 1. Memakai `fixture.detectChanges()` berulang atau menyisakan `fakeAsync` di Zoneless

**Kode salah:**

```ts
import { fakeAsync, flush, tick } from '@angular/core/testing';

it('menyetujui transaksi (pola legacy)', fakeAsync(() => {
  const fixture = TestBed.createComponent(AppComponent);
  fixture.detectChanges();
  store.approve('TX-15', 'CHK-15');
  fixture.detectChanges();
  tick(300);
  flush();
  expect(fixture.nativeElement.textContent).toContain('Menunggu: 0');
}));
```

**Akibatnya:** spec bergantung pada `zone.js/testing`, tidak mewakili runtime Zoneless produksi, dan menutupi bug ketika komponen gagal memperbarui Signal secara reaktif.

**Kode benar:**

```ts
it('menyetujui transaksi secara deterministik di Zoneless', async () => {
  const fixture = TestBed.createComponent(AppComponent);
  const loader = TestbedHarnessEnvironment.loader(fixture);
  const harness = await loader.getHarness(TransferApprovalHarness);

  expect(await harness.getPendingText()).toContain('1');
  await harness.approveById('TX-15');
  expect(await harness.getPendingText()).toContain('0');
});
```

Bila berinteraksi tanpa harness setelah mutasi Signal langsung, cukup gunakan `await fixture.whenStable()`.

### 2. Meng-query selector internal Angular Material alih-alih `ComponentHarness`

**Kode salah:**

```ts
const btn = fixture.nativeElement.querySelector(
  'button.mat-mdc-unelevated-button .mdc-button__label'
) as HTMLElement;
btn.click();
fixture.detectChanges();
```

**Akibatnya:** perubahan minor markup internal Material M3 mematahkan puluhan test sekaligus, dan `.click()` mentah mengabaikan status `disabled` atau elemen yang terhalang.

**Kode benar:**

```ts
const loader = TestbedHarnessEnvironment.loader(fixture);
const harness = await loader.getHarness(TransferApprovalHarness);
await harness.approveById('TX-15');
```

### 3. Melewatkan `httpTesting.verify()` dan pemeriksaan PII di URL

**Kode salah:**

```ts
it('memuat antrean persetujuan', async () => {
  const promise = store.loadQueue();
  const req = httpTesting.expectOne((r) => r.url.includes('/approvals'));
  req.flush([{ id: 'TX-15', makerId: 'MKR-01', amountIdr: 2000000, approved: false }]);
  await promise;
  expect(store.pendingCount()).toBe(1);
});
```

**Akibatnya:** request ganda, metode HTTP keliru, atau kebocoran NIK di query string (`/api/v1/approvals?nik=3171000000000001`) tetap lolos hijau.

**Kode benar:**

```ts
afterEach(() => httpTesting.verify());

it('memuat antrean GET tanpa PII di URL', async () => {
  const promise = store.loadQueue();
  const req = httpTesting.expectOne('/api/v1/approvals');
  expect(req.request.method).toBe('GET');
  expect(req.request.urlWithParams).not.toMatch(/\d{16}/);
  req.flush([
    { id: 'TX-15', makerId: 'MKR-01', amountIdr: 2000000, approved: false },
  ]);
  await promise;
  expect(store.pendingCount()).toBe(1);
});
```

### 4. Menguji kalkulasi domain murni hanya lewat browser E2E

**Kode salah (ilustrasi anti-pattern strategi):**

```ts
test('menolak nominal pecahan 100.25', async ({ page }) => {
  await page.goto('https://portal.fincore.test/login');
  await page.getByLabel('Email').fill('teller@fincore.test');
  // Setup browser penuh hanya untuk mengecek satu fungsi matematika
});
```

**Akibatnya:** terbentuk pola ice-cream cone yang lambat di CI dan menyulitkan diagnosa saat gagal.

**Kode benar:** uji seluruh variasi aturan nominal (`BR-02`), transisi state, dan kontrak payload di unit test Vitest murni yang selesai dalam milidetik; sisakan Playwright untuk alur lintas halaman kritis.

---

## Di dunia nyata

Menjelang rilis kuartalan **FinCore Portal** (`portal.fincore.test`), tim platform diminta meng-upgrade Angular Material untuk penyesuaian aksesibilitas warna tombol sekaligus merapikan `TransferApprovalStore` agar mendukung filter batas nominal. Pada organisasi yang masih memakai Karma/Jasmine dengan selector `.mdc-button__label`, perubahan itu sering memicu code freeze berhari-hari akibat puluhan test merah palsu dan regresi manual di UAT.

Dengan arsitektur pengujian modul ini, upgrade Material tidak mematahkan test fitur karena seluruh interaksi komponen melewati `TransferApprovalHarness`; jika ada perubahan struktur internal Material M3, perbaikannya terlokalisasi di satu file harness milik tim design system. Sebelum membuka PR, `pnpm run typecheck` memverifikasi template dengan `strictTemplates: true`, sedangkan Vitest 5 Zoneless mengeksekusi skenario domain `BR-01`, `BR-02`, dan kontrak `HttpTestingController` dalam hitungan detik.

Saat tim audit internal melaporkan kasus tepi—misalnya checker ID kosong yang tidak boleh lolos aturan persetujuan atau potensi kebocoran NIK pada error `403 Forbidden`—engineer langsung menambahkan regression test di `TransferApprovalStore`, verifier payload HTTP, dan negative test redaksi PII di `ErrorHandler`. Seluruh bukti verifikasi otomatis tersimpan permanen di repositori sebagai pengaman setiap perubahan berikutnya.

Selain menjaga kualitas rilis, struktur pengujian yang konsisten juga memangkas waktu onboarding engineer baru. Ketika seorang developer baru bergabung ke squad operasional FinCore, ia cukup menjalankan `pnpm test` untuk melihat kontrak bisnis utama (`BR-01..BR-05`) bekerja secara hidup dan membaca file `*.harness.ts` sebagai dokumentasi interaksi UI yang selalu sinkron dengan kode. Dan jika suatu saat muncul test flaky karena kebocoran timer atau state `TestBed` yang belum dibersihkan, disiplin tim adalah tidak membiarkan test tersebut masuk ke daftar skip permanen: periksa isolasi `afterEach()`, pastikan seluruh promise telah di-await, serta verifikasi tidak ada ketergantungan pada jam sistem nyata sebelum menyalakannya kembali sebagai gate wajib.

---

## Latihan

Setiap latihan berada pada subfolder mandiri di `solusi/` lengkap dengan `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, kode di `src/`, dan suite Vitest 5 di `test/`. Jalankan `pnpm install`, `pnpm run typecheck`, dan `pnpm test` di masing-masing folder.

1. **Latihan 1 `[Dasar]` · Pure Domain Unit Test Nominal Rupiah (`BR-02`)** — Buka [solusi/latihan-1/](solusi/latihan-1/README.md) (`src/transfer-calc.ts`, `test/transfer-calc.test.ts`). Implementasikan dan uji `calculateTransferTotalIdr(amountIdr, feeIdr)` agar menjumlahkan integer Rupiah tanpa floating-point, termasuk kasus tepi biaya `0`, nominal `0`, dan nilai negatif.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1/` lulus 100%, menerima integer positif + biaya non-negatif, serta melempar error berpesan `BR-02` untuk input pecahan seperti `100.25`.

2. **Latihan 2 `[Menengah]` · Helper Pengujian Transisi State Store** — Buka [solusi/latihan-2/](solusi/latihan-2/README.md) (`src/approval-flow.ts`, `test/approval-flow.test.ts`). Bangun `assertValidApprovalFlow(from, to)` untuk status `'PENDING' | 'APPROVED' | 'REJECTED'` agar status tidak berpindah mundur, lalu perluas pengujian untuk seluruh 9 pasangan kombinasi `(from, to)`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2/` lulus 100%, hanya `PENDING → APPROVED` dan `PENDING → REJECTED` yang bernilai `true`, sementara 7 transisi lain bernilai `false`.

3. **Latihan 3 `[Menengah]` · Verifier Kontrak Payload HTTP Mock** — Buka [solusi/latihan-3/](solusi/latihan-3/README.md) (`src/http-contract.ts`, `test/http-contract.test.ts`). Bangun `verifyTransferHttpPayload(payload: unknown)` untuk memeriksa kontrak request mutasi transfer dan uji kasus `null`, primitif, `idempotencyKey` kosong/spasi, serta `amountIdr` pecahan atau negatif.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3/` lulus 100%, hanya mengembalikan `true` bila objek non-null memiliki `idempotencyKey` non-kosong setelah `.trim()` dan `amountIdr` integer positif.

4. **Latihan 4 `[Tantangan]` · Penganalisis Rasio Testing Trophy** — Buka [solusi/latihan-4/](solusi/latihan-4/README.md) (`src/pyramid-health.ts`, `test/pyramid-health.test.ts`). Implementasikan `evaluateTestingPyramidHealth(counts)` sebagai health gate anti ice-cream cone di CI (`e2e <= 20%` dan `integration >= e2e`), termasuk batas `total === 0` dan tepat 20 persen E2E.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4/` lulus 100%, mengembalikan `false` saat `total === 0`, `integration < e2e`, atau `e2e / total > 0.2`, dan mengembalikan `true` untuk `{ unit: 30, integration: 50, e2e: 10 }`.

---

## Ringkasan

- [Testing trophy](../../../05-lampiran/glosarium.md#testing-trophy) memadukan analisis statis (`strictTemplates: true`), pure unit test domain, porsi utama integration test (`SignalStore` + `HttpTestingController` + `ComponentHarness`), dan E2E Playwright yang ramping (`<= 20%`).
- Pada Angular 22 [Zoneless](../../../05-lampiran/glosarium.md#zoneless), **Vitest 5** berjalan lewat `@angular/build:unit-test` dengan `provideZonelessChangeDetection()` sehingga perilaku change detection saat test identik dengan produksi.
- Gunakan `await fixture.whenStable()` alih-alih `fixture.detectChanges()` berulang, serta ganti `fakeAsync`/`tick` dengan [Fake timer](../../../05-lampiran/glosarium.md#fake-timers) Vitest (`vi.useFakeTimers()` dan `vi.advanceTimersByTime()`).
- Pisahkan aturan domain murni (`BR-02`, transisi status) dari Angular agar puluhan kasus tepi selesai diuji dalam milidetik.
- Pasangkan `provideHttpClient()` dengan `provideHttpClientTesting()` dan panggil `httpTesting.verify()` di `afterEach()` untuk menangkap request ganda, salah metode, serta kebocoran PII (`BR-04`).
- Bungkus locator Angular Material 22 / CDK di dalam [ComponentHarness](../../../05-lampiran/glosarium.md#component-harness) agar suite kebal terhadap refactoring DOM internal.
- Saat migrasi dari legacy, tambahkan negative security test untuk `bypassSecurityTrustHtml`, refactor interceptor class ke `HttpInterceptorFn`, dan pastikan `ErrorHandler` meng-redact PII sebelum menulis log.

---

## Referensi resmi

- [Angular Docs · Testing Overview](https://angular.dev/guide/testing)
- [Angular Docs · Testing Components with Harnesses](https://angular.dev/guide/testing/using-component-harnesses)
- [Vitest Documentation · Guide & Fake Timers](https://vitest.dev/guide/)
- [Playwright Documentation · Best Practices](https://playwright.dev/docs/best-practices)
- [MDN Web Docs · `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)
- [OWASP Cheat Sheet Series · Cross Site Scripting Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)

---

## Checkpoint capstone

- [x] Seluruh unit/integration test FinCore lulus di Vitest 5 mode Zoneless dan memakai `ComponentHarness` pada [Capstone FinCore Portal Milestone M3](../../capstone-fincore-portal/README.md).
- [ ] Negative test maker-checker (`BR-01`), nominal Rupiah integer (`BR-02`), dan redaksi PII pada `ErrorHandler` (`BR-04`) terverifikasi tanpa `fakeAsync` maupun `zone.js/testing`.
- [ ] Rasio suite FinCore mematuhi batas Testing Trophy (`integration >= e2e` dan `e2e <= 20%`) sebelum lanjut ke Modul 16 (Playwright E2E & CI Gates).

---

**Navigasi:** [← Modul 14: Otorisasi, XSS/CSRF & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) · [Bagian III: Production-Ready](../README.md) · [Modul 16: End-to-End Testing & CI Gates →](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) · [Silabus](../../../SILABUS.md)
