# Modul 06 · Forms & Validasi Kompleks

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±5 jam
> **Prasyarat:** Memahami Signals, `inject()`, dan komponen Standalone (Modul 01–05).

Modul ini membedah arsitektur formulir modern di Angular 22 untuk aplikasi finansial yang menuntut presisi tinggi, mulai dari **Signal Forms** stabil di `@angular/forms/signals` hingga **Typed Reactive Forms** dengan validator cross-field dan [async validator](../../../05-lampiran/glosarium.md#async-validator). Anda juga akan membangun komponen [ControlValueAccessor (CVA)](../../../05-lampiran/glosarium.md#control-value-accessor) khusus nominal Rupiah integer tanpa floating-point (`BR-02`) yang bekerja mulus pada mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) dan `OnPush`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan perbedaan mental model, alur data, dan trade-off arsitektur antara Signal Forms (`@angular/forms/signals`) dan Typed Reactive Forms (`@angular/forms`) pada aplikasi Angular 22 yang berjalan secara Zoneless.
2. Membangun formulir berbasis [Signal](../../../05-lampiran/glosarium.md#signal) menggunakan `form()`, `FormField`, `[formField]`, serta skema validasi deklaratif (`required()`, `min()`, `max()`) yang terikat ketat dengan TypeScript 6 `strictTemplates: true`.
3. Merancang formulir transaksi bertingkat memakai `NonNullableFormBuilder`, `FormArray` dinamis, cross-field validator (`differentAccountsValidator`), dan async validator untuk memverifikasi keberadaan CIF nasabah.
4. Mengimplementasikan `ControlValueAccessor` kustom (`RupiahCvaComponent`) yang memisahkan tampilan ribuan lokal `id-ID` dari nilai model integer Rupiah guna memenuhi aturan bisnis `BR-02`.
5. Mengonfigurasi mekanisme aksesibilitas dan guard submit (status `INVALID`, `PENDING`, `aria-describedby`, dan `aria-invalid`) serta membedakan pola modern dari pola warisan seperti `UntypedFormGroup` dan `[(ngModel)]`.
6. Menguji skema validasi Signal Form, cross-field validator, async validator, serta perilaku komponen CVA secara deterministik menggunakan Vitest 5 dan `TestBed` dalam mode Zoneless.

---

## Konsep

### Masalah yang diselesaikan

Dalam aplikasi web sederhana, sebuah formulir sering dianggap selesai begitu input teks dan tombol kirim berhasil menampilkan payload JSON di console. Di domain operasional perbankan seperti **FinCore Portal** (`fincore.test`), asumsi tersebut langsung runtuh begitu formulir menyentuh uang sungguhan, kepatuhan regulasi, dan concurrency tinggi.

Bayangkan seorang teller memproses pemindahbukuan senilai ratusan juta Rupiah. Setidaknya ada empat kelas kegagalan yang tidak tertangani oleh atribut HTML biasa seperti `required` atau `min`:

- **Distorsi presisi angka (floating-point drift):** jika nominal berupa `"1.500.000"` dikonversi memakai `parseFloat()`, titik ribuan terbaca sebagai desimal sehingga nilainya menjadi `1.5`. Selain itu, aritmetika biner IEEE 754 menghasilkan galat seperti `0.1 + 0.2 === 0.30000000000000004` yang melanggar `BR-02`.
- **Aturan lintas field:** validasi rekening sumber dan tujuan tidak bisa dievaluasi terpisah. Dua nomor rekening yang sah secara format tetap ilegal bila identik.
- **Kebenaran milik server:** status aktif CIF nasabah tidak boleh ditebak dengan regex di browser. Verifikasi membutuhkan async validator yang mengelola status `PENDING`, latensi jaringan, dan pembatalan permintaan usang.
- **Sinkronisasi Zoneless:** di Angular 22 tanpa `Zone.js` dengan `OnPush`, perubahan pada input kustom maupun hasil validasi asinkron wajib terhubung ke Signal atau API reaktif resmi agar DOM selalu terbarui.

Modul ini memadukan dua pendekatan resmi Angular 22: **Signal Forms** untuk skema deklaratif ringkas, serta **Typed Reactive Forms** dan `ControlValueAccessor` untuk kontrol kompleks dan input finansial kustom.

### Model mental dua paradigma: Signal Forms vs Typed Reactive Forms

Angular 22 mempertahankan Typed Reactive Forms sambil menstabilkan Signal Forms di `@angular/forms/signals` karena perbedaan kecocokan arsitektur. Reactive Forms lahir pada era RxJS-sentris dan `Zone.js`, memodelkan form sebagai pohon objek imperatif (`AbstractControl`, `FormGroup`, `FormControl`) dengan stream `valueChanges` dan `statusChanges` yang sudah matang di aplikasi enterprise.

Sebaliknya, Signal Forms dirancang native untuk Signals dan Zoneless. Anda menyimpan data sebagai `signal({ ... })` biasa, lalu membungkusnya dengan `form()` dan skema validasi berbasis fungsi murni. Setiap perubahan model otomatis menurunkan ulang status validitas, error, dan keterikatan DOM lewat graf reaktif berbutir halus tanpa duplikasi state.

| Aspek Arsitektur | Signal Forms (`@angular/forms/signals`) | Typed Reactive Forms (`@angular/forms`) |
| --- | --- | --- |
| Sumber kebenaran | `signal()` model domain | Pohon `FormGroup` / `FormControl` |
| Deklarasi validasi | `form(model, (path) => ...)` | Array `Validators.*` |
| Binding template | `[formField]="limitForm.amount"` | `[formGroup]`, `formControlName` |
| Integrasi Zoneless | Reaktif native tanpa RxJS manual | Perlu disiplin `OnPush` & Signal di CVA |
| Input kustom | Berbasis Signal | Kontrak `ControlValueAccessor` |
| Cocok untuk | Pengaturan, filter, batas limit | Form besar, `FormArray`, CVA finansial |

Kedua paradigma saling melengkapi. Pada FinCore Portal, Signal Forms cocok untuk layar baru yang ringkas, sementara Typed Reactive Forms tetap ideal bagi alur transaksi ber-CVA kompleks.

### Arsitektur Signal Forms (`@angular/forms/signals`) di Angular 22

Signal Forms menyatukan **model data** dan **metadata interaksi form** tanpa menggandakan penyimpanan nilai. Ketika Anda menulis `readonly limitModel = signal({ amount: 250000 })`, nilainya tetap objek TypeScript murni bertipe `{ amount: number }`, bukan pembungkus `FormControl<number>` yang diakses lewat `.value`.

Memanggil `form(this.limitModel, (path) => { ... })` memberi parameter `path` yang aman secara tipe. Aturan `required(path.amount)`, `min(path.amount, 10000)`, dan `max(path.amount, 50000000)` dikompilasi ke graf reaktif internal. Jika properti `amount` diganti menjadi `dailyLimitIdr`, TypeScript 6 bersama `strictTemplates: true` langsung menandai error saat build.

Di template, `[formField]="limitForm.amount"` menyinkronkan nilai, status sentuh, dan validitas secara dua arah. Ketika `limitModel.set({ amount: 500 })` dijalankan, `limitForm().valid()` seketika berubah ke `false` dan memperbarui hanya node DOM pembaca Signal tersebut.

```mermaid
flowchart LR
    A["limitModel = signal({ amount: 250000 })"] --> B["form(limitModel, schema)"]
    B --> C["Aturan: required, min(10000), max(50000000)"]
    C --> D["Node Field (value, valid, errors, touched)"]
    D --> E["Template: [formField]=limitForm.amount"]
    E --> F["Input pengguna di DOM"]
    F --> A
    G["transferForm (NonNullableFormBuilder)"] --> H["differentAccountsValidator (cross-field)"]
    G --> I["RupiahCvaComponent (ControlValueAccessor)"]
    G --> J["Async Validator (Cek CIF ke backend)"]
```

Diagram di atas menegaskan kedua alur: Signal Form membentuk siklus sinkron langsung di sekitar `limitModel`, sedangkan Typed Reactive Form mengoordinasikan pohon kontrol, validator lintas field, CVA, dan pemeriksaan asinkron backend. Karena status Signal Form berupa Signal, derived state seperti kelayakan submit atau sisa kuota cukup dihitung lewat `computed()` tanpa `unsubscribe` manual sehingga risiko memory leak dan stale state turun drastis.

### Typed Reactive Forms, `NonNullableFormBuilder`, dan `FormArray`

Meskipun Signal Forms sangat menarik, **Typed Reactive Forms** tetap menjadi tulang punggung banyak modul enterprise di Angular 22, terutama saat bekerja dengan koleksi dinamis, pipeline RxJS, dan komponen CVA kustom. Di Angular versi lama, `FormBuilder.group({ sourceAccount: ['101-0001'] })` membuat tipe nilai kontrol menjadi `string | null`. Mengapa? Karena pemanggilan `form.reset()` tanpa argumen pada kontrol nullable akan mengembalikan nilainya ke `null`.

Untuk mencegah puluhan pemeriksaan `if (val !== null)` di seluruh kode transaksi, FinCore menggunakan `NonNullableFormBuilder` yang di-inject melalui `inject(NonNullableFormBuilder)`. Dengan builder ini, setiap kontrol secara otomatis menyimpan nilai awal sebagai fallback saat `reset()` dipanggil, sehingga tipe `sourceAccount` menjadi `string` murni dan `amountIdr` menjadi `number` murni. Disiplin tipe ini menutup kelas bug runtime yang biasanya baru muncul ketika teller menekan tombol bersihkan formulir sebelum mulai memproses nasabah berikutnya.

Selain `FormGroup` yang berstruktur tetap, kasus bisnis perbankan kerap membutuhkan **`FormArray`** dinamis—misalnya formulir pencairan payroll massal atau pemindahbukuan multi-penerima dalam satu batch persetujuan. Dalam TypeScript 6 strict, setiap elemen di dalam `FormArray` dapat diketik secara eksplisit sebagai `FormArray<FormGroup<BeneficiaryControls>>`, sehingga operasi `push()`, `removeAt()`, dan agregasi total nominal batch mendapatkan jaminan tipe penuh di editor maupun saat `tsc --noEmit`.

Penting pula memahami empat status utama dalam mesin keadaan (state machine) sebuah `AbstractControl`:

1. **`VALID`:** seluruh validator sinkron dan asinkron selesai dijalankan dan tidak mengembalikan objek error.
2. **`INVALID`:** setidaknya satu validator sinkron atau asinkron mengembalikan objek `ValidationErrors` (misalnya `{ min: ... }` atau `{ sameAccount: true }`).
3. **`PENDING`:** seluruh validator sinkron sudah lulus, namun setidaknya satu async validator masih menunggu respons Promise atau Observable.
4. **`DISABLED`:** kontrol dinonaktifkan secara programatik melalui `control.disable()` sehingga dikecualikan dari validasi maupun dari properti `.value` induk (walaupun tetap muncul di `.getRawValue()`).

Pemahaman perbedaan antara `.value` dan `.getRawValue()` sangat krusial. Pada layar checker (`BR-01`) atau layar ubah limit di mana rekening sumber dikunci dengan `disable()`, membaca `transferForm.value` akan menghilangkan field `sourceAccount`. Jika payload itu dikirim mentah ke endpoint backend, permintaan bisa ditolak karena field wajib hilang. Gunakan `getRawValue()` secara sadar saat Anda memang memerlukan nilai kontrol yang di-disable untuk keperluan tampilan atau pengiriman tervalidasi.

### Validasi cross-field dan async validator dalam transaksi perbankan

Validator kontrol tunggal hanya memeriksa satu nilai pada satu waktu—contohnya `Validators.required` atau `Validators.min(10000)`. Namun aturan bisnis paling kritis di perbankan hampir selalu bersifat **relasional** atau **eksternal**.

**Validator cross-field** ditempatkan pada ancestor bersama—biasanya `FormGroup`—agar fungsi validator menerima referensi ke seluruh kontrol saudara. Pada modul ini, `differentAccountsValidator(group: AbstractControl)` membaca `sourceAccount` dan `targetAccount` sekaligus. Apabila keduanya terisi dan bernilai sama, validator mengembalikan `{ sameAccount: true }`; jika berbeda, ia mengembalikan `null`. Di Angular, error ini melekat pada `transferForm`, bukan pada masing-masing kontrol anak, sehingga template mengeceknya melalui `transferForm.hasError('sameAccount')`.

Mengapa validator cross-field tidak dijalankan hanya pada satu kontrol saja? Bayangkan Anda menaruh logika pembanding itu pada `targetAccount`. Ketika pengguna mengetik `101-0001` di tujuan saat sumber masih `101-0002`, kontrol tujuan berstatus valid. Kemudian pengguna mengubah `sourceAccount` menjadi `101-0001`. Jika validator hanya melekat pada `targetAccount`, Angular tidak memicu ulang validator kontrol tujuan, sehingga form tampak valid padahal rekening sumber dan tujuan kini identik. Menempatkan validator di tingkat `FormGroup` menjamin setiap perubahan pada salah satu anak selalu mengevaluasi ulang invarian relasionalnya.

Sementara itu, **async validator** menangani kebenaran yang berada di luar memori browser, seperti memeriksa apakah CIF penerima benar-benar terdaftar dan tidak diblokir di core banking. Perilaku internal Angular sangat cerdas di sini: **async validator tidak dijalankan selama masih ada validator sinkron yang gagal**. Ini menghemat bandwidth dan beban server karena string kosong atau format CIF yang belum lengkap tidak akan pernah memicu permintaan jaringan ke backend.

Meski demikian, async validator membawa risiko arsitektural tersendiri jika tidak dikendalikan:

- **Banjir permintaan saat mengetik:** tanpa `updateOn: 'blur'` atau strategi debounce di Observable, mengetik 8 karakter nomor CIF dapat menembakkan 8 permintaan beruntun ke API internal.
- **Race condition respons datang terbalik:** respons untuk ketikan ke-4 yang lambat bisa tiba setelah respons untuk ketikan ke-8 yang cepat, sehingga status validasi berubah kembali ke error usang. Di RxJS, ini dimitigasi dengan membatalkan request sebelumnya atau memakai `switchMap`, sejalan dengan aturan `BR-03`.
- **Ketidakpastian status saat submit:** jika pengguna menekan tombol Enter terlalu cepat saat status form masih `PENDING`, submit harus ditahan sampai verifikasi selesai agar permintaan tidak melompati validasi.

Satu prinsip tegas dalam rekayasa frontend finansial: **validasi browser adalah peningkatan UX, bukan batas keamanan**. Setiap aturan `min`, `max`, `sameAccount`, maupun keberadaan CIF wajib diverifikasi ulang oleh backend sebelum mutasi buku besar dieksekusi.

### Jembatan `ControlValueAccessor` (CVA) dan presisi nominal Rupiah (`BR-02`)

Elemen `<input type="text">` native di HTML hanya memahami string, sedangkan backend perbankan (`BR-02`) menuntut angka **integer Rupiah murni**. Anda tidak bisa memakai `<input type="number">` untuk kebutuhan kasir dan teller perbankan karena dua keterbatasan UX dan presisi yang parah: browser tidak memformat pemisah ribuan lokal (`1.500.000`) di dalam `<input type="number">`, dan scroll mouse secara tidak sengaja di atas input yang sedang fokus dapat mengubah nominal transfer tanpa disadari pengguna.

Solusi standar Angular untuk menciptakan kontrol kustom yang terintegrasi penuh dengan `ReactiveFormsModule` maupun `FormsModule` adalah mengimplementasikan antarmuka **`ControlValueAccessor` (CVA)**. Anggap CVA sebagai penerjemah dua arah antara dunia **DOM** (string yang ramah mata manusia) dan dunia **Model Form** (integer yang aman untuk komputasi finansial).

Kontrak CVA terdiri dari empat metode yang masing-masing memiliki tanggung jawab spesifik:

1. **`writeValue(value)` (Model → View):** dipanggil Angular saat form pertama kali diinisialisasi, saat `setValue`/`patchValue` dipanggil, atau saat `reset()` dieksekusi. Tugasnya mengubah integer model menjadi string terformat lokal `id-ID` dan menyimpannya ke Signal `displayValue`. Di sinilah kita harus defensif dengan memeriksa `typeof value === 'number' && Number.isFinite(value)` serta memakai `Math.trunc(value)` untuk membuang potensi bagian desimal yang tersasar.
2. **`registerOnChange(fn)` (View → Model):** Angular menyerahkan fungsi callback `fn`. Komponen menyimpannya sebagai `this.onChange` dan memanggilnya setiap kali pengguna mengubah teks setelah teks di-parse menjadi integer murni lewat `parseRupiahInteger()`.
3. **`registerOnTouched(fn)` (Interaksi → Status Form):** callback disimpan sebagai `this.onTouched` dan dipanggil pada event `(blur)`. Ini memberi tahu Angular bahwa pengguna sudah berinteraksi dengan input sehingga pesan error validasi boleh dimunculkan secara tepat waktu tanpa memarahi pengguna sebelum selesai mengetik.
4. **`setDisabledState(isDisabled)` (Status Kontrol → DOM):** dipanggil saat `control.disable()` atau `control.enable()` dieksekusi. Nilai boolean disimpan dalam Signal `disabled` agar atribut `[disabled]` di template langsung menyesuaikan dalam mode Zoneless.

Agar Angular dapat menemukan implementasi CVA ini saat menjumpai `<fc-rupiah-input formControlName="amountIdr" />`, komponen mendaftarkan dirinya sendiri ke dependency injection token `NG_VALUE_ACCESSOR` dengan `multi: true` dan `forwardRef(() => RupiahCvaComponent)`. Mengapa `forwardRef()` diperlukan? Karena decorator `@Component` dievaluasi oleh JavaScript sebelum deklarasi kelas `RupiahCvaComponent` selesai didefinisikan di atas baris tersebut. Tanpa `forwardRef()`, referensi kelas akan bernilai `undefined` saat runtime.

```mermaid
sequenceDiagram
    participant M as Typed Reactive Form (Model: number)
    participant C as RupiahCvaComponent (CVA)
    participant D as DOM Input (text, id-ID)

    M->>C: writeValue(150000)
    C->>C: formatRupiahDisplay(150000) -> "150.000"
    C->>D: displayValue.set("150.000")
    D->>C: Event input ("Rp 1.500.000")
    C->>C: parseRupiahInteger() -> 1500000
    C->>D: displayValue.set("1.500.000")
    C->>M: onChange(1500000)
    D->>C: Event blur
    C->>M: onTouched()
```

Perhatikan juga alasan penggunaan `Intl.NumberFormat('id-ID')` dibandingkan regex manual untuk memformat ribuan. API internasionalisasi bawaan browser menangani aturan pemisah ribuan lokal Indonesia (`.`) secara baku dan konsisten dengan konfigurasi lokalisasi aplikasi. Sementara pada sisi parsing, `raw.replace(/\D/g, '')` memastikan seluruh karakter non-digit—seperti spasi, simbol `Rp`, maupun titik ribuan—dibuang sebelum `Number.parseInt(digits, 10)` menghasilkan integer basis-10 yang bersih. Tidak ada pemanggilan `parseFloat()`, sehingga tidak ada celah kesalahan parsing titik sebagai desimal.

### Aksesibilitas form, status interaksi, dan kompatibilitas Zoneless

Pada operasional cabang bank yang sibuk, banyak teller bekerja cepat menggunakan keyboard (`Tab`, `Shift+Tab`, `Enter`) tanpa menyentuh mouse, dan sebagian staf mungkin mengandalkan screen reader atau pembesar layar. Formulir yang hanya mengandalkan warna merah untuk menandai input invalid melanggar prinsip aksesibilitas dasar.

Ada tiga pilar UX dan aksesibilitas yang wajib selaras dengan status form Angular:

- **Tampilkan error pada waktu yang tepat:** kombinasikan pemeriksaan `invalid && (touched || submitted)`. Menampilkan pesan merah sejak halaman pertama dibuka sebelum pengguna mengetik apa pun hanya menciptakan kebisingan visual.
- **Tautkan label dan pesan error secara semantik:** setiap kontrol input wajib memiliki `<label for="...">` yang unik, atribut `[attr.aria-invalid]="isInvalid"`, serta `[attr.aria-describedby]` yang mengarah ke `id` elemen pesan error terkait. Untuk pesan status async seperti "Memeriksa status CIF...", gunakan `role="status"` atau `aria-live="polite"` agar screen reader mengumumkan perubahan tanpa memotong navigasi pengguna.
- **Gunakan Signal di dalam komponen CVA untuk Zoneless:** perhatikan di `RupiahCvaComponent` bahwa `displayValue` dan `disabled` disimpan dalam `signal(...)`, bukan properti string/boolean biasa. Di Angular 22 yang berjalan secara Zoneless (`provideZonelessChangeDetection()`), pemanggilan `writeValue()` atau `setDisabledState()` dari kode asinkron atau parent component tidak akan di-patch oleh `Zone.js`. Memakai Signal menjamin pembacaan `[value]="displayValue()"` dan `[disabled]="disabled()"` selalu menandai view terkait sebagai dirty secara deterministik.

Selain itu, penggunaan `inputmode="numeric"` pada `<input type="text">` di `RupiahCvaComponent` menghadirkan keypad numerik otomatis pada perangkat tablet operasional lapangan tanpa mengorbankan kebebasan pemformatan pemisah ribuan yang kita butuhkan.

### Legacy Bridge Note

Jika Anda masuk ke codebase Angular yang dibangun pada era Angular 12 hingga 16, sangat mungkin Anda menemukan sejumlah pola warisan yang berbeda jauh dari baseline Angular 22 FinCore. Mengenali padanan langsungnya akan membantu Anda melakukan migrasi bertahap tanpa merusak fitur transaksi yang sedang berjalan:

| Pola Legacy | Masalah di Angular Modern | Padanan Angular 22 (FinCore) |
| --- | --- | --- |
| `NgModule` + `FormsModule` global | Bundle membengkak, dependensi kabur | Standalone dengan `imports` lokal |
| `[(ngModel)]` di form kompleks | Validasi tersebar di HTML | Signal Forms (`[formField]`) / Reactive Forms |
| `UntypedFormGroup` | Properti bertipe `any`, rawan `null` | `NonNullableFormBuilder` + `strictTemplates` |
| `@Input()`/`@Output()` & `constructor` DI | Boilerplate tinggi | `input()`, `output()`, `model()`, `inject()` |
| `Zone.js` + `detectChanges()` di CVA | Overhead & tampilan tak sinkron | Zoneless, `OnPush`, state `signal()` di CVA |
| Karma + Jasmine | Runner browser berat | Vitest 5 (default `ng test`) |

Hindari pendekatan big bang rewrite saat memigrasikan codebase bank. Mulailah dengan mengetik ulang form paling kritis memakai `NonNullableFormBuilder` dan membungkus input nominal ke `RupiahCvaComponent` bebas `Zone.js`. Untuk layar baru yang mandiri seperti panel pengaturan limit harian atau filter audit, langsung adopsi Signal Forms (`@angular/forms/signals`).

---

## Praktik

Pada bagian praktik ini, kita membedah implementasi nyata yang sudah berjalan di folder [`kode/`](kode/README.md). Seluruh berkas telah dikonfigurasi menggunakan Angular `22.3.3`, TypeScript `6.0.3`, dan Vitest `5.1.2` dengan mode Zoneless aktif.

### Langkah 1 · Menyiapkan konfigurasi proyek, Zoneless, dan TypeScript 6 strict

Sebelum menulis logika form apa pun, periksa bagaimana aplikasi di-bootstrap dan seberapa ketat pemeriksaan compiler yang diterapkan. Pada `kode/package.json`, skrip standar telah dipisahkan dengan jelas: `build` menjalankan `ng build`, `typecheck` menjalankan `tsc --noEmit`, dan `test` menjalankan `ng test --no-watch --no-progress`. Seluruh paket `@angular/*` dipin pada versi `22.3.3`, `typescript` pada `6.0.3`, dan `vitest` pada `5.1.2`.

Pada `kode/tsconfig.json`, aktifkan flag ketat `"strict": true`, `"noImplicitOverride": true`, `"noPropertyAccessFromIndexSignature": true`, `"noImplicitReturns": true`, serta opsi Angular compiler `"strictInjectionParameters": true`, `"strictInputAccessModifiers": true`, dan `"strictTemplates": true`. Flag `strictTemplates` inilah yang menangkap kesalahan tipe pada binding `[formField]="limitForm.amount"` maupun properti Signal yang keliru di dalam template HTML pada saat kompilasi.

Berikut isi nyata `app.config.ts` dan `main.ts` yang menyalakan mode Zoneless sejak titik masuk aplikasi:

```typescript
// File: src/app/app.config.ts
import {
  type ApplicationConfig,
  provideZonelessChangeDetection,
} from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection()],
};
```

```typescript
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
```

Perhatikan bahwa tidak ada impor `zone.js` maupun `bootstrapModule(AppModule)` di sini. Konfigurasi ini memastikan seluruh formulir dan komponen CVA yang kita bangun berikutnya benar-benar diuji dalam kondisi runtime Zoneless murni.

### Langkah 2 · Membangun komponen `ControlValueAccessor` Rupiah (`BR-02`)

Sekarang mari kita telaah [`kode/src/app/rupiah-cva.component.ts`](kode/src/app/rupiah-cva.component.ts). Dua fungsi murni—`parseRupiahInteger` dan `formatRupiahDisplay`—sengaja diekspor terpisah dari kelas komponen agar dapat dipakai ulang dan di-unit-test secara instan tanpa overhead pembuatan DOM.

```typescript
// File: src/app/rupiah-cva.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  forwardRef,
  signal,
} from '@angular/core';
import {
  type ControlValueAccessor,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';

export function parseRupiahInteger(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number.parseInt(digits, 10) : 0;
}

export function formatRupiahDisplay(amount: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.trunc(amount));
}

@Component({
  selector: 'fc-rupiah-input',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RupiahCvaComponent),
      multi: true,
    },
  ],
  template: `
    <input
      type="text"
      inputmode="numeric"
      [value]="displayValue()"
      [disabled]="disabled()"
      (input)="onUserInput($event)"
      (blur)="onTouched()"
    />
  `,
})
export class RupiahCvaComponent implements ControlValueAccessor {
  readonly displayValue = signal('0');
  readonly disabled = signal(false);

  private onChange: (value: number) => void = () => {};
  onTouched: () => void = () => {};

  writeValue(value: number | null): void {
    const num = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : 0;
    this.displayValue.set(formatRupiahDisplay(num));
  }

  registerOnChange(fn: (value: number) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: (value: number) => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  onUserInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const parsed = parseRupiahInteger(input.value);
    this.displayValue.set(formatRupiahDisplay(parsed));
    this.onChange(parsed);
  }
}
```

Beberapa detail penting yang perlu Anda perhatikan pada implementasi ini:

- `providers` mendaftarkan `NG_VALUE_ACCESSOR` dengan `useExisting` (bukan `useClass`) agar Angular memakai instance komponen yang sama yang sedang me-render template, bukan membuat instance bayangan kedua.
- `displayValue` dan `disabled` bertipe `signal`, sehingga pembaruan lewat `writeValue()` atau `setDisabledState()` langsung memicu penjadwalan change detection lokal pada mode `OnPush` + Zoneless.
- `onUserInput` melakukan tiga hal secara sinkron dalam satu langkah: membersihkan input pengguna menjadi integer murni, memperbarui tampilan dengan format `id-ID`, dan mengirim integer murni ke model parent melalui `this.onChange(parsed)`.
- `registerOnTouched` menerima callback `() => void` yang dipicu saat event `(blur)` agar error validasi muncul tepat setelah pengguna meninggalkan field.

### Langkah 3 · Menggabungkan Signal Forms dan Typed Reactive Forms di komponen root

Selanjutnya, buka [`kode/src/app/app.component.ts`](kode/src/app/app.component.ts). Komponen standalone `AppComponent` memperlihatkan bagaimana kedua paradigma hidup berdampingan secara rapi di satu halaman operasional FinCore.

```typescript
// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import {
  type AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { form, FormField, max, min, required } from '@angular/forms/signals';
import { RupiahCvaComponent } from './rupiah-cva.component';

export function differentAccountsValidator(
  group: AbstractControl
): ValidationErrors | null {
  const source = group.get('sourceAccount')?.value;
  const target = group.get('targetAccount')?.value;
  return source && target && source === target ? { sameAccount: true } : null;
}

@Component({
  selector: 'fc-root',
  imports: [ReactiveFormsModule, FormField, RupiahCvaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Transfer &amp; Validasi Form</h1>

      <section>
        <h2>1. Signal Form (Limit Harian)</h2>
        <input
          type="number"
          data-testid="signal-amount"
          [formField]="limitForm.amount"
        />
        <p data-testid="signal-valid">
          Signal Form valid: {{ limitForm().valid() ? 'YA' : 'TIDAK' }}
        </p>
      </section>

      <section [formGroup]="transferForm">
        <h2>2. Typed Reactive Form + Rupiah CVA (BR-02)</h2>
        <fc-rupiah-input formControlName="amountIdr" />
        <p data-testid="reactive-errors">
          Error cross-field: {{ transferForm.hasError('sameAccount') ? 'YA' : 'TIDAK' }}
        </p>
      </section>
    </main>
  `,
})
export class AppComponent {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly limitModel = signal({ amount: 250000 });
  readonly limitForm = form(this.limitModel, (path) => {
    required(path.amount);
    min(path.amount, 10000);
    max(path.amount, 50000000);
  });

  readonly transferForm = this.fb.group(
    {
      sourceAccount: ['101-0001', [Validators.required]],
      targetAccount: ['101-0002', [Validators.required]],
      amountIdr: [150000, [Validators.min(10000)]],
    },
    { validators: [differentAccountsValidator] }
  );
}
```

Amati dua kontras penting di komponen ini:

1. Bagian pertama memakai `limitModel` (Signal) dan `form(this.limitModel, ...)` dari `@angular/forms/signals`. Tidak ada `FormBuilder` ataupun `Validators.*`. Aturan `required`, `min`, dan `max` terikat langsung pada jalur `path.amount`, dan status validitas dibaca di template dengan `limitForm().valid()`.
2. Bagian kedua memakai `this.fb.group(...)` dari `NonNullableFormBuilder` dengan `differentAccountsValidator` yang ditempatkan pada objek opsi `{ validators: [...] }` di level grup induk, serta mengikat komponen kustom `<fc-rupiah-input formControlName="amountIdr" />`. Dengan demikian, setiap perubahan pada `sourceAccount` atau `targetAccount` langsung mengevaluasi ulang aturan anti-transfer-ke-rekening-sendiri.

### Langkah 4 · Menulis dan menelaah pengujian Vitest 5 berbasis `TestBed` Zoneless

Di [`kode/src/app/app.component.spec.ts`](kode/src/app/app.component.spec.ts), kita menguji tiga lapisan sekaligus: fungsi murni parsing/formatting Rupiah, reaktivitas Signal Form saat nilai model melanggar batas `min`, serta munculnya error cross-field pada Reactive Form saat rekening sumber dan tujuan disamakan.

```typescript
// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import {
  formatRupiahDisplay,
  parseRupiahInteger,
} from './rupiah-cva.component';

describe('Modul 06 — Signal Forms, Typed Reactive Forms & Rupiah CVA', () => {
  it('memvalidasi Signal Form min/max, cross-field Reactive Form, dan CVA Rupiah integer BR-02', async () => {
    expect(parseRupiahInteger('Rp 1.500.000')).toBe(1500000);
    expect(formatRupiahDisplay(1500000)).toContain('1.500.000');

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('[data-testid="signal-valid"]')?.textContent
    ).toContain('YA');

    fixture.componentInstance.limitModel.set({ amount: 500 });
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[data-testid="signal-valid"]')?.textContent
    ).toContain('TIDAK');

    fixture.componentInstance.transferForm.patchValue({ targetAccount: '101-0001' });
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[data-testid="reactive-errors"]')?.textContent
    ).toContain('YA');
  });
});
```

Perhatikan pola pengujian modern di Angular 22 + Vitest 5: alih-alih memanggil `fixture.detectChanges()` berulang kali secara paksa untuk menutupi masalah reaktivitas, pengujian memakai `await fixture.whenStable()`. Dalam mode Zoneless (`provideZonelessChangeDetection()`), `whenStable()` menunggu scheduler change detection selesai memproses Signal yang berubah sehingga tes benar-benar memverifikasi bahwa komponen akan diperbarui dengan sendirinya di browser sungguhan.

### Menjalankan dan menguji

Jalankan perintah berikut dari terminal PowerShell di dalam direktori `kode/` untuk memasang dependensi (jika belum terpasang), menjalankan unit test Vitest, lalu memverifikasi seluruh 7 pemeriksaan modul (termasuk keempat solusi latihan):

```powershell
cd 03-angular/bagian-1-fondasi-framework/06-forms-dan-validasi-kompleks/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran verifikasi penuh dari `.\uji.ps1` yang diharapkan:

```text
=== Menguji Modul 06 Angular 22 · Signal Forms, Reactive Forms & CVA ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Signal Forms, Typed Reactive Form & Rupiah CVA terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 06 Angular).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Simpan nominal uang sebagai integer Rupiah murni di model form (`BR-02`), nonaktifkan tombol submit saat status form `INVALID` atau `PENDING` (ketika async validator masih berjalan), jangan pernah menaruh data PII mentah seperti NIK atau saldo ke log error browser (`BR-04`), dan hubungkan setiap pesan error inline ke input terkait memakai `aria-describedby` serta `aria-invalid`.

Beberapa konvensi berikut menjaga kualitas form perbankan tetap konsisten saat dikembangkan lintas squad:

1. **Pisahkan format presentasi dari tipe data model:** seluruh angka uang disimpan sebagai `number` integer (atau string desimal / `BigInt` khusus transaksi institusional yang mendekati batas `Number.MAX_SAFE_INTEGER`, yaitu sekitar 9 kuadriliun Rupiah) dan diformat hanya pada lapisan presentasi dengan `Intl.NumberFormat('id-ID')`.
2. **Kendalikan frekuensi async validator dan mitigasi race condition (`BR-03`):** untuk pengecekan CIF atau keunikan nomor referensi ke API backend, gunakan `updateOn: 'blur'` pada field sensitif beban tinggi atau tambahkan debounce 300–400 ms dengan pembatalan permintaan sebelumnya (`switchMap` / `AbortSignal`). Saat pengguna menekan tombol kirim, pakai `exhaustMap` dan sertakan `Idempotency-Key` agar klik ganda pada jaringan cabang yang lambat tidak pernah menghasilkan pendebitan ganda.
3. **Selaraskan form dengan prinsip maker-checker (`BR-01`):** pada layar persetujuan supervisor, pastikan field yang terkunci dirender dalam status `readonly` atau `disabled`, tampilkan pesan alasan yang jelas, dan baca payload memakai `getRawValue()` hanya bila backend memang memerlukan seluruh kolom identitas. Validasi hak akses maker vs checker tetap mutlak ditegakkan di backend.
4. **Lindungi privasi data nasabah (`BR-04`):** saat mengirim error validasi atau telemetry ke sistem observabilitas, catat kode error dan nama field (misalnya `targetAccount: sameAccount`), bukan nilai yang diketik teller. NIK, nomor rekening lengkap, dan nominal nasabah dilarang masuk ke `console.log` maupun pesan stack trace.
5. **Jaga konsistensi zona waktu dan tanggal bisnis (`BR-05`):** bila form memiliki input `businessDate` atau jadwal eksekusi transfer, simpan tanggal sebagai format ISO `YYYY-MM-DD` atau UTC timestamp yang tegas, lalu tampilkan ke teller sesuai zona waktu cabang (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`).
6. **Gunakan skema pesan error terpusat:** daripada menulis 15 blok `@if` yang berbeda-beda di setiap halaman, buat komponen kecil penampil error yang memetakan key `ValidationErrors` (`required`, `min`, `max`, `sameAccount`, `cifNotFound`) menjadi kalimat Bahasa Indonesia yang jelas dan dapat ditindaklanjuti pengguna.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menggunakan `parseFloat()` atau menyimpan nominal transaksi sebagai string berformat titik (`"1.500.000"`) di payload API adalah sumber bug finansial paling mahal di aplikasi perbankan. Di JavaScript, `parseFloat("1.500.000")` mengembalikan `1.5`, bukan satu setengah juta Rupiah. Gunakan `RupiahCvaComponent` yang selalu memancarkan integer murni.

Berikut empat kesalahan yang paling sering terjadi saat membangun form kompleks di Angular 22 beserta cara memperbaikinya:

### 1. Mem-parse nominal berformat `id-ID` memakai `parseFloat` atau `Number()`

**Kode salah:**

```typescript
function bacaNominal(inputValue: string): number {
  return parseFloat(inputValue); // "1.500.000" -> 1.5!
}
```

**Akibatnya:** Pemisah ribuan titik khas Indonesia dibaca sebagai tanda desimal oleh parser angka ECMAScript. Transaksi sebesar Rp 1.500.000 bisa berubah menjadi Rp 1,5 atau gagal validasi minimum dengan pesan yang membingungkan teller. Lebih parah lagi, input dengan prefiks `"Rp 1.500.000"` menghasilkan `NaN`.

**Kode benar:**

```typescript
export function parseRupiahInteger(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number.parseInt(digits, 10) : 0;
}
```

Seluruh karakter non-digit dibuang secara eksplisit sebelum dikonversi dalam basis-10, sehingga `"Rp 1.500.000"` maupun `"1.500.000"` selalu menghasilkan integer `1500000`.

### 2. Memasang validator cross-field pada kontrol anak alih-alih `FormGroup`

**Kode salah:**

```typescript
const formSalah = fb.group({
  sourceAccount: ['101-0001'],
  targetAccount: [
    '101-0002',
    [(ctrl) => (ctrl.value === ctrl.parent?.get('sourceAccount')?.value ? { sameAccount: true } : null)],
  ],
});
```

**Akibatnya:** Jika pengguna mengubah `sourceAccount` menjadi `'101-0002'` setelah `targetAccount` terisi, validator di `targetAccount` tidak dijalankan ulang oleh Angular. Formulir tampak valid padahal rekening sumber dan tujuan kini sama persis.

**Kode benar:**

```typescript
const formBenar = fb.group(
  {
    sourceAccount: ['101-0001', [Validators.required]],
    targetAccount: ['101-0002', [Validators.required]],
  },
  { validators: [differentAccountsValidator] }
);
```

Dengan menaruh `differentAccountsValidator` pada opsi tingkat `FormGroup`, perubahan pada salah satu kontrol anak selalu memicu evaluasi ulang terhadap invarian keduanya.

### 3. Menggunakan properti biasa (bukan Signal) di dalam CVA pada mode Zoneless dan lupa status `PENDING`

**Kode salah:**

```typescript
@Component({
  selector: 'fc-bad-cva',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<input [value]="displayValue" [disabled]="isDisabled" />`,
})
export class BadCvaComponent implements ControlValueAccessor {
  displayValue = '0';
  isDisabled = false;

  writeValue(value: number): void {
    this.displayValue = String(value); // Tidak menandai view dirty di Zoneless!
  }
  registerOnChange(): void {}
  registerOnTouched(): void {}
  setDisabledState(disabled: boolean): void {
    this.isDisabled = disabled; // DOM bisa tetap aktif!
  }
}
```

**Akibatnya:** Saat `patchValue()` atau `control.disable()` dipanggil dari kode asinkron atau parent component dalam mode Zoneless, tampilan `<input>` tetap menampilkan angka lama atau tetap bisa diketik pengguna karena Angular tidak pernah diberi sinyal bahwa state komponen berubah.

**Kode benar:** Simpan `displayValue` dan `disabled` sebagai `signal()`, simpan callback `registerOnChange` dan `registerOnTouched`, dan pastikan tombol submit menonaktifkan diri ketika status form `INVALID` atau `PENDING`:

```html
<button type="submit" [disabled]="transferForm.invalid || transferForm.pending">
  Ajukan Transaksi
</button>
```

### 4. Menerima `null` atau `NaN` tanpa penjagaan di `writeValue()`

**Kode salah:**

```typescript
writeValue(value: number): void {
  this.displayValue.set(new Intl.NumberFormat('id-ID').format(value));
}
```

**Akibatnya:** Saat form di-reset pada komponen warisan yang mengirim `null`, atau jika suatu integrasi API mengembalikan `NaN`/`Infinity`, input menampilkan teks `"NaN"` atau `"0"` yang tidak konsisten, bahkan bisa melempar galat saat diolah ulang oleh fungsi lain.

**Kode benar:**

```typescript
writeValue(value: number | null): void {
  const num = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : 0;
  this.displayValue.set(formatRupiahDisplay(num));
}
```

Guard defensif ini memastikan `writeValue()` selalu mengonversi masukan anomali menjadi integer aman sebelum memformatnya untuk tampilan DOM.

---

## Di dunia nyata

Pada skenario operasional **FinCore Portal** milik **Bank Nusantara Digital** (domain fiktif `fincore.test`), tim operasional cabang memproses ratusan instruksi pemindahbukuan dan koreksi jurnal setiap pagi menjelang jam kliring. Di sinilah seluruh konsep modul ini bekerja bersamaan sebagai satu kesatuan arsitektur.

Seorang teller (`TELLER_MAKER`) membuka layar pemindahbukuan. Form batas limit harian dibangun menggunakan Signal Forms sehingga perubahan paket layanan nasabah langsung memperbarui batas `min` dan `max` secara instan tanpa subscription manual. Di panel bawah, form instruksi transfer memakai Typed Reactive Forms dengan `FormArray` saat nasabah korporat mengirimkan pencairan gaji ke beberapa rekening sekaligus. Input nominal memakai `RupiahCvaComponent` sehingga teller bisa mengetik `"125000000"` atau menempel `"Rp 125.000.000"` dari lembar kerja, lalu langsung melihat tampilan rapi `125.000.000` sementara model Angular hanya menampung integer `125000000` (`BR-02`).

Ketika teller memilih rekening tujuan, `differentAccountsValidator` langsung mencegah pemindahbukuan ke rekening sendiri sebelum menyentuh jaringan. Bersamaan dengan itu, setelah teller berpindah field (`blur`), async validator memeriksa keberadaan dan status blokir CIF nasabah penerima ke API internal (`cif.fincore.test`). Selama permintaan masih berjalan, indikator status ringan ber-`aria-live` aktif dan tombol submit berada dalam keadaan nonaktif (`PENDING`).

Begitu nilai transaksi melewati ambang otorisasi cabang, pengajuan teller tidak langsung membukukan dana melainkan masuk antrean **maker-checker** (`BR-01`). Saat supervisor (`SUPERVISOR_CHECKER`) membuka detail pengajuan, kontrol form yang sama di-render ulang dalam mode nonaktif (`setDisabledState(true)`), NIK nasabah di-mask sebagian sesuai kebijakan UU PDP (`BR-04`), dan tombol setuju dijaga agar user ID pembuat tidak bisa menyetujui pengajuannya sendiri. Jika koneksi cabang sempat tersendat saat supervisor menekan tombol persetujuan, penguncian status pengiriman dan `Idempotency-Key` (`BR-03`) mencegah pencatatan transaksi ganda.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya lengkap dengan unit test Vitest 5 tersedia di [`solusi/`](solusi/). Kerjakan secara berurutan, pikirkan kasus tepi (edge case), lalu jalankan `pnpm test` di tiap subfolder solusi atau `.\uji.ps1` dari `kode/` untuk memverifikasi hasil Anda.

1. **`[Dasar]` Latihan 1 — Parser & Formatter Nominal Rupiah Integer `BR-02` (`solusi/latihan-1/`):**
   Buka `src/rupiah-parser.ts` dan `test/rupiah-parser.test.ts`. Implementasikan `parseRupiahInteger(raw: string): number` yang menghapus seluruh karakter non-digit lalu mengembalikan integer basis-10 (atau `0` jika tidak ada digit), serta `formatRupiahDisplay(amount: number): string` memakai `Intl.NumberFormat('id-ID')` dan `Math.trunc()`. Uji juga dengan kasus tepi seperti string kosong `""`, `"Rp 0"`, atau masukan bercampur spasi dan simbol mata uang.
   - *Kriteria selesai:* `parseRupiahInteger('Rp 2.500.000')` mengembalikan `2500000`, `formatRupiahDisplay(2500000)` mengembalikan `'2.500.000'`, dan seluruh test di `solusi/latihan-1` lulus `pnpm test` serta `pnpm run typecheck`.

2. **`[Dasar]` Latihan 2 — Cross-Field Validator Rekening Sumber vs Tujuan (`solusi/latihan-2/`):**
   Buka `src/cross-field.ts` dan `test/cross-field.test.ts`. Buat fungsi murni `validateDifferentAccounts(sourceAccount: string, targetAccount: string)` yang memangkas spasi berlebih (`trim()`) sebelum membandingkan kedua nomor rekening. Kembalikan `{ sameAccount: true }` apabila keduanya identik, atau `null` jika berbeda. Pikirkan mengapa pemangkasan spasi penting ketika teller menempel nomor rekening dari dokumen eksternal.
   - *Kriteria selesai:* `validateDifferentAccounts('101-01', '101-01')` mengembalikan `{ sameAccount: true }`, `validateDifferentAccounts('101-01', '101-02')` mengembalikan `null`, spasi ujung tidak meloloskan rekening kembar, dan `pnpm test` di `solusi/latihan-2` lulus tanpa error TypeScript.

3. **`[Menengah]` Latihan 3 — Validasi Batas Skema Signal Form (`solusi/latihan-3/`):**
   Buka `src/transfer-bounds.ts` dan `test/transfer-bounds.test.ts`. Tulis `validateTransferBounds(amount: number, minIdr = 10_000, maxIdr = 50_000_000): boolean` yang hanya meloloskan angka bilangan bulat (`Number.isInteger(amount)`) di dalam rentang inklusif `minIdr` hingga `maxIdr`. Pastikan angka pecahan seperti `10000.5` maupun angka di luar batas (`5000` atau `60000000`) ditolak.
   - *Kriteria selesai:* `validateTransferBounds(250000)` mengembalikan `true`, `validateTransferBounds(5000)` mengembalikan `false`, `validateTransferBounds(10000.5)` mengembalikan `false`, serta `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-3` lulus hijau.

4. **`[Tantangan]` Latihan 4 — Async Validator Keberadaan CIF (`solusi/latihan-4/`):**
   Buka `src/async-cif.ts` dan `test/async-cif.test.ts`. Implementasikan `checkCifExistsAsync(cif: string, lookupFn: (cif: string) => Promise<boolean>)` yang menunggu hasil `lookupFn(cif)` secara asinkron, mengembalikan `null` bila CIF terdaftar, dan mengembalikan objek `{ cifNotFound: true }` jika tidak ditemukan. Setelah solusi dasar lulus, perluas eksperimen pribadi Anda dengan memikirkan bagaimana membatalkan lookup usang menggunakan `AbortSignal` ketika teller mengetik cepat.
   - *Kriteria selesai:* `await checkCifExistsAsync('CIF-1001', lookup)` mengembalikan `null`, `await checkCifExistsAsync('CIF-9999', lookup)` mengembalikan `{ cifNotFound: true }`, dan seluruh pemeriksaan `solusi/latihan-4` beserta `kode/uji.ps1` lulus `7/7`.

---

## Ringkasan

- **Signal Forms (`@angular/forms/signals`)** menyimpan sumber kebenaran langsung pada `signal()` model domain, mendeklarasikan aturan validasi secara fungsional melalui `form(model, (path) => ...)`, dan mengikat elemen DOM dengan `[formField]` yang selaras secara native dengan mode Zoneless.
- **Typed Reactive Forms** dengan `NonNullableFormBuilder` dan `FormArray` tetap menjadi pilihan solid untuk form enterprise multi-bagian, integrasi pipeline RxJS, serta pengikatan komponen kustom yang sudah mapan.
- **Cross-field validator** wajib dipasang pada `FormGroup` induk—bukan pada salah satu kontrol anak—agar perubahan pada kontrol mana pun selalu memicu evaluasi ulang invarian relasionalnya (contoh: `sourceAccount !== targetAccount`).
- **Async validator** hanya dijalankan setelah seluruh validator sinkron lulus; selama statusnya `PENDING`, tombol submit harus dinonaktifkan dan panggilan backend perlu dijaga dari race condition (`BR-03`).
- **`ControlValueAccessor` (CVA)** memisahkan representasi visual manusia (`1.500.000` dengan `Intl.NumberFormat('id-ID')`) dari nilai model integer Rupiah (`1500000`) untuk mencegah galat floating-point sesuai aturan bisnis `BR-02`.
- Di Angular 22 yang berjalan secara **Zoneless** (`provideZonelessChangeDetection()`), seluruh state internal CVA seperti `displayValue` dan `disabled` harus memakai `signal()` agar `writeValue()` dan `setDisabledState()` selalu memperbarui DOM.
- Validasi di browser hanya merupakan lapisan UX dan kecepatan umpan balik; keamanan transaksi, otorisasi maker-checker (`BR-01`), dan perlindungan PII (`BR-04`) tetap wajib diverifikasi ulang oleh backend.

---

## Referensi resmi

- [Angular Docs: Signal Forms Overview](https://angular.dev/guide/forms/signals/overview) — panduan resmi `@angular/forms/signals`, skema validasi, dan direktif `[formField]`.
- [Angular Docs: Typed Reactive Forms](https://angular.dev/guide/forms/typed-forms) — penggunaan `NonNullableFormBuilder`, `FormGroup`, `FormArray`, dan keamanan tipe strict.
- [Angular Docs: ControlValueAccessor API Reference](https://angular.dev/api/forms/ControlValueAccessor) — kontrak resmi empat metode CVA dan token `NG_VALUE_ACCESSOR`.
- [MDN Web Docs: Intl.NumberFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat) — pemformatan angka dan mata uang lokal (`id-ID`) baku browser.
- [TypeScript Documentation: Strict Mode](https://www.typescriptlang.org/tsconfig/#strict) — referensi flag keamanan tipe TypeScript yang mendasari validasi template dan model form.
- [Vitest Documentation](https://vitest.dev/guide/) — panduan pengujian unit dan komponen modern yang menjadi default runner Angular 22 CLI.

---

## Checkpoint capstone

- [x] Form transaksi FinCore memakai Signal Forms + Typed Reactive Forms dengan input nominal Rupiah CVA (`BR-02`) pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).
- [ ] Perluas pengujian lokal Anda dengan skenario error `PENDING` pada async validator CIF serta verifikasi `aria-describedby` dan status nonaktif tombol submit sebelum melanjutkan ke Modul 07.

---

**Navigasi:** [← Modul 05: Routing & Navigasi](../05-routing-dan-navigasi/README.md) · [Modul 07: Asynchronous UI & Concurrent Patterns →](../07-asynchronous-ui-dan-concurrent-patterns/README.md) · [Silabus](../../../SILABUS.md)
