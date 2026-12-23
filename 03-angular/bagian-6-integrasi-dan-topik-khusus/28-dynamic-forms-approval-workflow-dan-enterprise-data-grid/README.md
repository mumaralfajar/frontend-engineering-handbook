# Modul 28 · Dynamic Forms, Approval Workflow UI & Enterprise Data Grid

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±5 jam  
> **Prasyarat:** Menguasai Typed Reactive Forms, Signals, [FSM](../../../05-lampiran/glosarium.md#fsm), serta standar [WCAG](../../../05-lampiran/glosarium.md#wcag) & [ARIA](../../../05-lampiran/glosarium.md#aria) dari Modul 06, 08, dan 10.

Modul ini memandu Anda membangun tiga pilar UI operasional kelas enterprise di FinCore Portal: generator formulir berbasis skema JSON di atas Reactive Forms, alur persetujuan berjenjang (`Maker -> Checker -> Verifier`, `BR-01`) berbasis [FSM](../../../05-lampiran/glosarium.md#fsm) dengan audit trail, serta enterprise data grid berbasis [Signal](../../../05-lampiran/glosarium.md#signal) dan [Zoneless](../../../05-lampiran/glosarium.md#zoneless) yang mendukung kolom di-pin, pengurutan deterministik, dan navigasi keyboard penuh.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Merancang `DynamicFormBuilderService` untuk menerjemahkan skema JSON konfigurasi produk perbankan menjadi `FormGroup` beserta validator sinkron secara deterministik dan mudah diuji.
2. Memodelkan workflow persetujuan multi-tahap (`Maker -> Checker -> Verifier`) menggunakan [FSM](../../../05-lampiran/glosarium.md#fsm) eksplisit sehingga pemisahan tugas (`BR-01`) dan pencatatan audit trail terjaga pada setiap transisi state.
3. Menerapkan arsitektur enterprise data grid berbasis [Signal](../../../05-lampiran/glosarium.md#signal) dan `OnPush` [Zoneless](../../../05-lampiran/glosarium.md#zoneless) dengan pengurutan murni, pagination deterministik, kolom di-pin, serta strategi [Virtualization](../../../05-lampiran/glosarium.md#virtualization) untuk dataset besar.
4. Mengonfigurasi navigasi keyboard (`ArrowDown`, `ArrowUp`, `Home`, `End`) dan atribut semantik `role="grid"`, `role="row"`, `role="gridcell"`, serta `aria-selected` agar antarmuka memenuhi standar [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA.
5. Membedakan trade-off antara komponen grid custom ringan berbasis Angular CDK dibandingkan library data grid komersial, serta mengidentifikasi batas tanggung jawab antara validasi client dan penegakan aturan bisnis di backend.
6. Menguji layanan dynamic forms, transisi persetujuan `BR-01`, logika query pagination, dan navigasi keyboard secara otomatis menggunakan Vitest 5 pada lingkungan Zoneless.

---

## Konsep

### Masalah yang diselesaikan

Portal operasional back-office seperti **FinCore Portal** (`portal.fincore.test`) menghadapi tiga tuntutan utama yang melampaui pola aplikasi web biasa.

Pertama, aturan produk finansial berubah lebih cepat daripada siklus rilis frontend. Syarat `tenorBulan` atau `plafonIdr` dapat diperketat oleh komite risiko kapan saja. Menulis setiap variasi field secara statis di template HTML membuat setiap penyesuaian produk tertahan pipeline build dan deployment.

Kedua, mutasi bernilai besar wajib melewati **dual control** (`BR-01`): `Maker`, `Checker`, dan `Verifier` harus berasal dari tiga aktor berbeda. Pengelolaan status memakai kumpulan flag boolean seperti `isSubmitted`, `isChecked`, dan `isApproved` mudah memicu kombinasi state mustahil atau celah pelanggaran aktor saat terjadi klik ganda.

Ketiga, petugas back-office memproses ratusan hingga ribuan antrean CIF memakai keyboard. Me-render seluruh DOM sekaligus membebani memori, hilangnya kolom `cifId` saat scroll horizontal memutus konteks baris, dan ketiadaan navigasi panah dengan `aria-selected` menghambat operator cepat maupun pengguna teknologi bantu.

Di FinCore, ketiganya membentuk satu alur utuh: skema dinamis membentuk input produk, FSM mengawal persetujuan hingga `verified_final`, dan data grid menampilkan antrean tersebut untuk ditinjau lintas peran.

---

### JSON-driven Dynamic Forms di atas Typed Reactive Forms

Mengapa tidak memakai HTML mentah dari backend? Menyuntikkan string HTML dari jaringan membuka celah [XSS](../../../05-lampiran/glosarium.md#xss), mematikan kompilasi AOT, dan menyulitkan pengujian unit. Pendekatan aman memperlakukan backend sebagai penyedia **metadata JSON deklaratif**, sementara frontend tetap memegang kendali penuh atas rendering, aksesibilitas, dan instansiasi validator.

Skema dinamis memisahkan tiga lapis tanggung jawab:

1. **Kontrak skema (`DynamicFieldSchema`):** Menentukan `key`, `required`, batas numerik `min`, dan `initialValue`.
2. **Pabrik kontrol (`DynamicFormBuilderService`):** Mengubah skema secara murni menjadi `FormGroup` berisi `FormControl` beserta validator sinkron tanpa efek samping jaringan.
3. **Presentasi (template Angular):** Melakukan iterasi `@for` dengan `track field.key`, menautkan `<label for="...">`, menampilkan error saat `invalid && touched`, dan mem-format tampilan Rupiah tanpa mengubah nilai integer di model (`BR-02`).

| Pendekatan | Kecepatan ubah produk | Keamanan XSS | Dukungan `strictTemplates` | Kasus ideal |
|---|---|---|---|---|
| Form statis | Lambat (wajib deploy) | Tinggi | Penuh | Alur inti stabil (login, transfer standar) |
| JSON-driven Dynamic Forms | Cepat (ubah metadata) | Tinggi | Tinggi pada wrapper | Produk kredit, deposito, parameter |
| HTML dari backend | Cepat tetapi rapuh | Rendah | Tidak ada | Tidak direkomendasikan |

Pada TypeScript 6 `strict: true`, bentuk `Record<string, FormControl>` tidak mengetik nama kunci statis saat kompilasi. Karena itu, akses kontrol memakai `form.get(field.key)` disertai narrow type check dan validasi runtime sebelum payload dikirim ke API.

Contoh skema produk fiktif dari `https://api.fincore.test/v1/product-schemas/kredit-mikro`:

```ts
// Ilustrasi kontrak skema JSON produk kredit mikro (data fiktif)
export interface ProductFieldMetadata {
  readonly key: string;
  readonly label: string;
  readonly required?: boolean;
  readonly min?: number;
  readonly max?: number;
  readonly unit?: 'IDR' | 'BULAN' | 'PERSEN';
  readonly initialValue?: string | number;
}

export const KREDIT_MIKRO_SCHEMA: readonly ProductFieldMetadata[] = [
  {
    key: 'plafonIdr',
    label: 'Plafon Pengajuan (Rp)',
    required: true,
    min: 1_000_000,
    max: 500_000_000,
    unit: 'IDR',
    initialValue: 25_000_000,
  },
  {
    key: 'tenorBulan',
    label: 'Tenor Pinjaman (bulan)',
    required: true,
    min: 3,
    max: 60,
    unit: 'BULAN',
    initialValue: 12,
  },
];
```

Simpan `plafonIdr` sebagai **integer Rupiah** murni (`25_000_000`), bukan string terformat atau floating-point (`BR-02`). Format presentasi dilakukan di UI via `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` agar `Validators.min` selalu akurat. Sertakan pula `schemaVersion` pada setiap pengajuan draft supaya pengajuan lama tetap di-render memakai versi skema saat dibuat meskipun skema baru sudah terbit.

---

### Approval workflow multi-tahap berbasis FSM (`BR-01`) dan audit trail

[FSM](../../../05-lampiran/glosarium.md#fsm) memodelkan siklus hidup persetujuan sebagai himpunan terbatas status yang **saling eksklusif**: satu `ApprovalRecord` hanya berada pada tepat satu `ApprovalStage` dalam satu waktu.

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> submitted_maker: submitMaker(actorA)
    submitted_maker --> checked_checker: "approveChecker(actorB != actorA)"
    checked_checker --> verified_final: "verifyFinal(actorC != actorA, actorB)"
    submitted_maker --> rejected: "reject(actorB, reason)"
    checked_checker --> rejected: "reject(actorC, reason)"
    verified_final --> [*]
    rejected --> [*]
```

Diagram di atas memperlihatkan perbedaan fundamental antara FSM dan pengelolaan status berbasis boolean. Dengan tipe union literal:

```ts
export type ApprovalStage =
  | 'draft'
  | 'submitted_maker'
  | 'checked_checker'
  | 'verified_final'
  | 'rejected';
```

Setiap metode transisi menegakkan dua **invarian** sebelum menghasilkan state baru:

1. **Urutan tahap (guard state):** `approveChecker()` menolak jika `stage !== 'submitted_maker'`; `verifyFinal()` menolak jika `stage !== 'checked_checker'`. Lompatan tahap langsung ke `verified_final` mustahil terjadi.
2. **Pemisahan tugas (`BR-01`):** `approveChecker()` menolak `cur.makerId === actorId`, sedangkan `verifyFinal()` menolak **keduanya**: `cur.checkerId === actorId || cur.makerId === actorId` agar menutup celah kolusi dua orang ketika Maker mencoba mengesahkan tahap akhir.

Gunakan **immutability** pada [Signal](../../../05-lampiran/glosarium.md#signal): selalu kembalikan objek dan array `auditTrail` baru melalui spread operator, bukan mutasi *in-place*. Di Angular [Zoneless](../../../05-lampiran/glosarium.md#zoneless), Signal memakai kesetaraan referensi (`Object.is`) sehingga mutasi di tempat dapat melewatkan pembaruan tampilan. Pada audit produksi, lengkapi setiap entri dengan **timestamp UTC ISO-8601** (di-format ke `Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura` sesuai cabang, `BR-05`), versi optimistic locking, dan header `traceparent`.

---

### Arsitektur Enterprise Data Grid berbasis Signals & Zoneless

Data grid enterprise menggabungkan data baris, pengurutan (`sortDir`), pagination (`page`, `pageSize`), seleksi (`selectedIndex`), serta inline edit. Di Angular klasik berbasis `Zone.js`, event DOM apa pun berpotensi memicu [Change detection](../../../05-lampiran/glosarium.md#change-detection) menyeluruh. Mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) di Angular 22 membuang `Zone.js` dan mengandalkan [Signal](../../../05-lampiran/glosarium.md#signal) untuk memperbarui bagian view yang benar-benar membaca state terkait.

```mermaid
flowchart LR
    A["input rows (readonly EnterpriseGridRow[])"] --> C["computed sortedRows()"]
    B["signal sortDir ('asc' / 'desc')"] --> C
    C --> D["DOM @for (track row.cifId)"]
    E["KeyboardEvent (ArrowDown / ArrowUp)"] --> F["signal selectedIndex()"]
    F --> G["Binding aria-selected"]
    G --> D
```

Tiga prinsip desain menopang `EnterpriseGridComponent`:

1. **Derivasi murni dengan `computed()`:** Salin array (`[...this.rows()]`) sebelum memanggil `.sort(...)` karena `.sort()` memodifikasi array asal di tempat. Karena `computed()` di-memoize, pengurutan ulang hanya berjalan ketika `rows()` atau `sortDir()` berubah, bukan saat `selectedIndex()` berpindah.
2. **Identitas stabil lewat `track row.cifId`:** Hindari `track $index` agar Angular menggunakan ulang node DOM berdasarkan identitas bisnis saat urutan berubah, sehingga fokus keyboard dan state inline edit tetap menempel ke nasabah yang benar.
3. **Kolom di-pin & strategi dataset besar:** Kunci kolom `cifId` (`data-pinned="true"`) memakai CSS `position: sticky; left: 0;` berlatar solid. Di atas ±100–200 baris, terapkan **server-side pagination & sorting** (`?page=1&pageSize=25&sortDir=desc`) atau [Virtualization](../../../05-lampiran/glosarium.md#virtualization) (`cdk-virtual-scroll-viewport`) agar DOM tetap ringan.

| Kriteria | Custom Grid + Angular CDK | Library Grid Komersial |
|---|---|---|
| Ukuran bundel awal | Kecil (aman untuk bundle budget) | Besar (puluhan–ratusan kB gzip) |
| Kendali WCAG / ARIA | Penuh sesuai alur internal | Baik, kustomisasi berat butuh effort |
| Pivot, grouping, ekspor Excel | Bangun mandiri bila perlu | Bawaan siap pakai |
| Lisensi & lock-in | Nol | Berbayar per developer/seat |

Untuk **inline edit** (misalnya catatan pada status `draft`), pisahkan state `editingCifId` dan salinan `FormControl` lokal. Terapkan [Optimistic update](../../../05-lampiran/glosarium.md#optimistic-update) hanya jika aman di-rollback; untuk pengesahan finansial final, selalu tunggu konfirmasi otoritatif server.

---

### Navigasi keyboard dan aksesibilitas WCAG 2.2 AA (`role="grid"`)

Dalam spesifikasi WAI-ARIA, `role="grid"` adalah *composite interactive widget* untuk menjelajahi baris memakai tombol panah, `Home`, dan `End`. Dua pola fokus yang umum digunakan:

1. **[Roving tabindex](../../../05-lampiran/glosarium.md#roving-tabindex):** Hanya elemen aktif yang ber-`tabindex="0"`, elemen lain `-1`, dan fokus DOM berpindah saat panah ditekan agar satu `Tab` langsung keluar dari grid.
2. **Container fokus + `aria-selected`:** Container `[role="grid"]` memegang `tabindex="0"` tunggal (cocok dengan `EnterpriseGridComponent`), sementara baris aktif ditandai `[attr.aria-selected]="selectedIndex() === idx"` agar fokus stabil saat baris di-sort ulang atau di-virtualisasi.

Aturan [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA wajib: beri nama terakses (`aria-label`), lakukan clamping indeks dalam `[0, totalRows - 1]` (tangani `totalRows <= 0`), sediakan indikator `:focus-visible` berkontras minimal 3:1, dukung `Home`/`End`, dan umumkan perubahan pengurutan atau persetujuan via `aria-live="polite"`.

---

### Legacy Bridge Note

Pada aplikasi Angular klasik (v12–v16), hambatan migrasi umumnya berasal dari pola berikut:

- **`NgModule` raksasa:** Satu `SharedModule` mengimpor `FormsModule`, `ReactiveFormsModule`, dan Material v14 sekaligus sehingga merusak tree-shaking. Angular 22 standalone memungkinkan komponen di-import langsung di pemakainya.
- **Untyped `FormGroup`:** Nilai kontrol bertipe `any` sehingga bug nama kunci atau perubahan tipe baru muncul saat runtime. Gunakan `FormControl<T>` ketat dengan `strictTemplates: true`.
- **`*ngIf`/`*ngFor` tanpa `trackBy`:** Polling server membangun ulang DOM, menghilangkan fokus keyboard dan inline edit. Ganti ke `@for (...; track row.cifId)`.
- **`Zone.js` dengan `ChangeDetectionStrategy.Default`:** Event minor memeriksa ulang seluruh grid. Beralih ke [Zoneless](../../../05-lampiran/glosarium.md#zoneless) (`provideZonelessChangeDetection()`), `OnPush`, dan Signals membatasi pembaruan secara lokal.
- **RxJS nested `subscribe()`:** Alur `submitMaker().subscribe(() => approveChecker().subscribe(...))` rawan kebocoran memori dan double submission. Isolasi FSM ke layanan Signal murni, lalu gunakan `exhaustMap` (dengan `Idempotency-Key`) di lapisan HTTP.
- **Angular Material/CDK v14 legacy:** Struktur non-MDC tidak lagi didukung. Ekstrak logika sorting, pagination, dan keyboard ke fungsi murni sebelum bermigrasi ke CDK/Material M3 v22 secara bertahap.

---

## Praktik

Pada bagian praktik ini, kita membedah implementasi nyata yang berada di folder `./kode/`. Semua perintah diuji pada Node.js `>= 26` dan `pnpm >= 10` dengan stack Angular `22.3.3`, TypeScript `6.0.3`, dan Vitest `5.1.2`.

Struktur inti berkas sumber yang relevan adalah sebagai berikut:

- `kode/src/app/app.config.ts` — konfigurasi aplikasi Angular Zoneless.
- `kode/src/main.ts` — entry point bootstrap standalone.
- `kode/src/app/core/dynamic-form-builder.service.ts` — generator `FormGroup` dari skema JSON.
- `kode/src/app/core/approval-workflow.service.ts` — mesin status persetujuan `BR-01` berbasis Signal.
- `kode/src/app/shared/enterprise-grid.component.ts` — komponen grid `role="grid"` dengan navigasi keyboard.
- `kode/src/app/app.component.ts` — integrasi ketiga modul pada tampilan root.
- `kode/src/app/app.component.spec.ts` — unit & component test di atas Vitest 5.

### Langkah 1 · Konfigurasi bootstrap Zoneless dan compiler ketat

Di `tsconfig.json`, proyek mengaktifkan `strict: true`, `noImplicitOverride: true`, `noPropertyAccessFromIndexSignature: true`, `noImplicitReturns: true`, `noFallthroughCasesInSwitch: true`, serta opsi compiler Angular ketat `strictInjectionParameters: true`, `strictInputAccessModifiers: true`, dan `strictTemplates: true`. Konfigurasi ini memastikan kesalahan tipe di template (misalnya salah nama sinyal input atau lupa null check) gagal di waktu build, bukan di layar operasional cabang.

Bootstrap aplikasi berada pada `app.config.ts` dan `main.ts` tanpa satu pun `NgModule` maupun `Zone.js`:

```ts
// File: src/app/app.config.ts
import { type ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection()],
};
```

```ts
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
```

Dengan `provideZonelessChangeDetection()`, setiap pembaruan tampilan di proyek ini digerakkan secara eksplisit oleh Signal (misalnya `workflow.record()`, `sortedRows()`, `selectedIndex()`) dan event binding template.

### Langkah 2 · Membangun `DynamicFormBuilderService` dari skema JSON

Buka `kode/src/app/core/dynamic-form-builder.service.ts`. Service ini di-inject di root injector (`providedIn: 'root'`) dan mengubah array `DynamicFieldSchema` menjadi satu objek `FormGroup` yang siap dipakai di template atau divalidasi langsung di unit test:

```ts
// File: src/app/core/dynamic-form-builder.service.ts
import { Injectable } from '@angular/core';
import { FormControl, FormGroup, Validators, type ValidatorFn } from '@angular/forms';

export interface DynamicFieldSchema {
  readonly key: string;
  readonly required?: boolean;
  readonly min?: number;
  readonly initialValue?: string | number;
}

@Injectable({ providedIn: 'root' })
export class DynamicFormBuilderService {
  buildFormGroup(schemas: readonly DynamicFieldSchema[]): FormGroup {
    const group: Record<string, FormControl> = {};
    for (const field of schemas) {
      const validators: ValidatorFn[] = [];
      if (field.required) validators.push(Validators.required);
      if (typeof field.min === 'number') validators.push(Validators.min(field.min));
      group[field.key] = new FormControl(field.initialValue ?? '', validators);
    }
    return new FormGroup(group);
  }
}
```

Poin penting untuk dicermati:

- Parameter `schemas` bertipe `readonly DynamicFieldSchema[]` untuk menegaskan bahwa service tidak memodifikasi kontrak skema input.
- Pemeriksaan `typeof field.min === 'number'` jauh lebih aman daripada `if (field.min)`, karena nilai batas `0` bersifat *falsy* di JavaScript. Jika seseorang menulis `if (field.min)`, aturan `min: 0` (misalnya melarang nilai negatif untuk biaya administrasi) akan terlewat secara diam-diam.
- Nullish coalescing `field.initialValue ?? ''` memastikan nilai awal `0` tidak tertimpa string kosong `''`, berbeda dengan operator `||` yang salah memperlakukan `0` sebagai kosong.

### Langkah 3 · Memodelkan `ApprovalWorkflowService` berbasis FSM dan `BR-01`

Lanjutkan ke `kode/src/app/core/approval-workflow.service.ts`. Service ini menyimpan satu `ApprovalRecord` immutable di dalam `signal<ApprovalRecord>` dan menyediakan tiga metode transisi eksplisit: `submitMaker`, `approveChecker`, dan `verifyFinal`:

```ts
// File: src/app/core/approval-workflow.service.ts
import { Injectable, signal } from '@angular/core';

export type ApprovalStage =
  | 'draft'
  | 'submitted_maker'
  | 'checked_checker'
  | 'verified_final'
  | 'rejected';

export interface ApprovalRecord {
  readonly requestId: string;
  readonly stage: ApprovalStage;
  readonly makerId?: string;
  readonly checkerId?: string;
  readonly verifierId?: string;
  readonly auditTrail: readonly string[];
}

@Injectable({ providedIn: 'root' })
export class ApprovalWorkflowService {
  readonly record = signal<ApprovalRecord>({
    requestId: 'REQ-2801',
    stage: 'draft',
    auditTrail: [],
  });

  submitMaker(actorId: string): void {
    const cur = this.record();
    if (cur.stage !== 'draft') {
      throw new Error('Transisi tidak valid: hanya draft yang dapat diajukan Maker.');
    }
    this.record.set({
      ...cur,
      stage: 'submitted_maker',
      makerId: actorId,
      auditTrail: [...cur.auditTrail, `MAKER:${actorId}`],
    });
  }

  approveChecker(actorId: string): void {
    const cur = this.record();
    if (cur.stage !== 'submitted_maker') {
      throw new Error('Transisi tidak valid: belum diajukan Maker.');
    }
    if (cur.makerId === actorId) {
      throw new Error('BR-01: Checker tidak boleh sama dengan Maker.');
    }
    this.record.set({
      ...cur,
      stage: 'checked_checker',
      checkerId: actorId,
      auditTrail: [...cur.auditTrail, `CHECKER:${actorId}`],
    });
  }

  verifyFinal(actorId: string): void {
    const cur = this.record();
    if (cur.stage !== 'checked_checker') {
      throw new Error('Transisi tidak valid: belum disetujui Checker.');
    }
    if (cur.checkerId === actorId || cur.makerId === actorId) {
      throw new Error('BR-01: Verifier wajib berbeda dari Maker dan Checker.');
    }
    this.record.set({
      ...cur,
      stage: 'verified_final',
      verifierId: actorId,
      auditTrail: [...cur.auditTrail, `VERIFIER:${actorId}`],
    });
  }
}
```

Perhatikan kejelasan logika guard pada setiap transisi:

1. Transisi selalu dimulai dengan pemeriksaan status asal (`cur.stage !== ...`).
2. Pemeriksaan pemisahan tugas (`BR-01`) dijalankan sebelum pembaruan state. Pada tahap akhir, `verifyFinal` menolak aktor yang sama dengan **salah satu** dari `checkerId` ataupun `makerId`.
3. Pembaruan dilakukan dengan `this.record.set({ ... })` dan array `auditTrail` baru (`[...cur.auditTrail, ...]`) sehingga tidak ada mutasi di tempat. Setiap entri audit mempertahankan urutan kronologis aksi aktor yang tidak bisa disisipi ulang dari luar karena bertipe `readonly string[]`.

Sebagai perluasan di proyek Anda sendiri, Anda dapat menambahkan metode `reject(actorId, reason)` yang memvalidasi status asal (`submitted_maker` atau `checked_checker`), memastikan `reason` tidak kosong, dan mencatat alasan penolakan ke `auditTrail` bersama timestamp UTC ISO-8601.

### Langkah 4 · Menyusun `EnterpriseGridComponent` dengan Signals, kolom di-pin, dan navigasi keyboard

Sekarang periksa `kode/src/app/shared/enterprise-grid.component.ts`. Komponen ini menerapkan `ChangeDetectionStrategy.OnPush`, menerima data melalui [Signal input](../../../05-lampiran/glosarium.md#signal-input) `input.required<readonly EnterpriseGridRow[]>()`, menghitung baris terurut secara memoized lewat `computed()`, menandai kolom `cifId` dengan `data-pinned="true"`, serta mengelola navigasi baris dengan `ArrowDown` dan `ArrowUp`:

```ts
// File: src/app/shared/enterprise-grid.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';

export interface EnterpriseGridRow {
  readonly cifId: string;
  readonly customerName: string;
  readonly amountIdr: number;
  readonly stage: string;
}

@Component({
  selector: 'fc-enterprise-grid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      role="grid"
      tabindex="0"
      aria-label="Antrean Persetujuan FinCore"
      (keydown)="onKeydown($event)"
    >
      @for (row of sortedRows(); track row.cifId; let idx = $index) {
        <div
          role="row"
          [attr.aria-selected]="selectedIndex() === idx"
          [attr.data-cif]="row.cifId"
        >
          <span role="gridcell" data-pinned="true">{{ row.cifId }}</span>
          <span role="gridcell">{{ row.customerName }}</span>
          <span role="gridcell">{{ row.amountIdr }}</span>
          <span role="gridcell">{{ row.stage }}</span>
        </div>
      }
    </div>
  `,
})
export class EnterpriseGridComponent {
  readonly rows = input.required<readonly EnterpriseGridRow[]>();
  readonly sortDir = signal<'asc' | 'desc'>('asc');
  readonly selectedIndex = signal(0);

  readonly sortedRows = computed(() => {
    const dir = this.sortDir();
    return [...this.rows()].sort((a, b) =>
      dir === 'asc' ? a.amountIdr - b.amountIdr : b.amountIdr - a.amountIdr
    );
  });

  onKeydown(event: KeyboardEvent): void {
    const max = this.sortedRows().length - 1;
    if (max < 0) return;
    if (event.key === 'ArrowDown') {
      this.selectedIndex.update((i) => Math.min(max, i + 1));
    } else if (event.key === 'ArrowUp') {
      this.selectedIndex.update((i) => Math.max(0, i - 1));
    }
  }
}
```

Perhatikan beberapa detail arsitektur yang patut Anda bawa ke kode produksi:

- Atribut `[attr.aria-selected]="selectedIndex() === idx"` menulis string `'true'` atau `'false'` ke DOM sehingga teknologi bantu dan assertion pengujian dapat membaca baris mana yang sedang terpilih.
- `data-pinned="true"` menyediakan hook styling CSS (`[data-pinned="true"] { position: sticky; left: 0; background: #fff; }`) untuk mengunci kolom `cifId` selama scroll horizontal tanpa mengotori logika TypeScript.
- Pada `onKeydown`, penjagaan awal `if (max < 0) return;` mencegah `selectedIndex` berubah ke indeks negatif saat grid belum memiliki data. Di lingkungan nyata, tambahkan `event.preventDefault()` saat tombol panah ditangani agar layar browser tidak ikut menggulir ke bawah secara tidak sengaja bersamaan dengan perpindahan baris.

### Langkah 5 · Mengintegrasikan layanan dan grid di `AppComponent`

Buka `kode/src/app/app.component.ts`. Di sinilah `ApprovalWorkflowService`, `DynamicFormBuilderService`, dan `EnterpriseGridComponent` dihubungkan menggunakan fungsi `inject()` modern tanpa constructor parameter injection:

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ApprovalWorkflowService } from './core/approval-workflow.service';
import { DynamicFormBuilderService } from './core/dynamic-form-builder.service';
import {
  EnterpriseGridComponent,
  type EnterpriseGridRow,
} from './shared/enterprise-grid.component';

@Component({
  selector: 'fc-root',
  standalone: true,
  imports: [ReactiveFormsModule, EnterpriseGridComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore · Dynamic Forms, Approval FSM &amp; Enterprise Grid</h1>
      <p data-testid="stage">{{ workflow.record().stage }}</p>
      <fc-enterprise-grid [rows]="rows()" />
    </main>
  `,
})
export class AppComponent {
  readonly workflow = inject(ApprovalWorkflowService);
  private readonly formBuilder = inject(DynamicFormBuilderService);
  readonly productForm = this.formBuilder.buildFormGroup([
    { key: 'tenorBulan', required: true, min: 3, initialValue: 12 },
  ]);
  readonly rows = signal<readonly EnterpriseGridRow[]>([
    { cifId: 'CIF-101', customerName: 'Siti Rahma', amountIdr: 5000000, stage: 'draft' },
    { cifId: 'CIF-102', customerName: 'Budi Santoso', amountIdr: 12000000, stage: 'submitted_maker' },
  ]);
}
```

Semua properti reaktif (`workflow.record().stage` dan `rows()`) dibaca langsung oleh template dengan overhead minimal, dan komponen tidak perlu memanggil `ChangeDetectorRef.markForCheck()` satu kali pun.

### Langkah 6 · Menulis pengujian otomatis dengan Vitest 5

Di `kode/src/app/app.component.spec.ts`, kedua kontrak kritis—validasi dinamis + FSM `BR-01`, serta navigasi keyboard `role="grid"`—diverifikasi dalam mode Zoneless memakai `appConfig.providers`:

```ts
// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';
import { ApprovalWorkflowService } from './core/approval-workflow.service';
import { DynamicFormBuilderService } from './core/dynamic-form-builder.service';

describe('Modul 28 · Dynamic Forms, Approval FSM & Enterprise Data Grid', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('membangun FormGroup dari skema JSON dan menegakkan BR-01 pada approval FSM', () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });
    const builder = TestBed.inject(DynamicFormBuilderService);
    const form = builder.buildFormGroup([
      { key: 'plafonIdr', required: true, min: 1000000, initialValue: 500000 },
    ]);
    expect(form.valid).toBe(false);
    form.get('plafonIdr')?.setValue(2500000);
    expect(form.valid).toBe(true);

    const wf = TestBed.inject(ApprovalWorkflowService);
    wf.submitMaker('MAKER-01');
    expect(() => wf.approveChecker('MAKER-01')).toThrow(/BR-01/);
    wf.approveChecker('CHECKER-02');
    expect(() => wf.verifyFinal('CHECKER-02')).toThrow(/BR-01/);
    wf.verifyFinal('VERIFIER-03');
    expect(wf.record().stage).toBe('verified_final');
    expect(wf.record().auditTrail).toEqual([
      'MAKER:MAKER-01',
      'CHECKER:CHECKER-02',
      'VERIFIER:VERIFIER-03',
    ]);
  });

  it('mendukung navigasi keyboard ArrowDown/ArrowUp pada EnterpriseGridComponent', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [...appConfig.providers],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const grid = fixture.nativeElement.querySelector('[role="grid"]') as HTMLElement;
    const rowsBefore = fixture.nativeElement.querySelectorAll('[role="row"]');
    expect(rowsBefore[0].getAttribute('aria-selected')).toBe('true');

    grid.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();
    const rowsAfter = fixture.nativeElement.querySelectorAll('[role="row"]');
    expect(rowsAfter[1].getAttribute('aria-selected')).toBe('true');
  });
});
```

Perhatikan pola pengujian yang sehat: `afterEach(() => TestBed.resetTestingModule())` mencegah kebocoran state antar-test, dan `expect(() => wf.approveChecker('MAKER-01')).toThrow(/BR-01/)` memverifikasi aturan bisnis secara negatif—membuktikan bahwa sistem **benar-benar menolak** pelanggaran pemisahan tugas.

### Menjalankan dan menguji

Masuk ke folder `kode/` dari root modul ini, lalu jalankan perintah verifikasi PowerShell berikut:

```powershell
cd kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan pada Vitest 5:

```text
> fincore-m28-dynamic-forms-grid@1.0.0 test
> ng test --no-watch --no-progress

Application bundle generation complete.

 RUN  v5.1.2 .../kode

 ✓  fincore-m28  src/app/app.component.spec.ts (2 tests) 44ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
```

Skrip `uji.ps1` menjalankan 7 pemeriksaan otomatis secara menyeluruh: versi Node.js & pnpm, build + typecheck + Vitest di `kode/`, typecheck + Vitest di `solusi/latihan-1` hingga `latihan-4`, konsistensi header `File:`, bebas UTF-8 BOM/NUL byte, kelengkapan struktur berkas, dan verifikasi aturan `BR-01` serta stage `verified_final`. Keluaran akhirnya berupa:

```text
=== Menguji Modul 28 Angular (Dynamic Forms, Approval FSM & Grid) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] Dynamic Forms, Approval FSM BR-01 & Enterprise Grid terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 28 Angular).
```

---

## Konvensi & best practice production

Ketika ketiga komponen ini dinaikkan dari contoh pembelajaran menuju aplikasi operasional perbankan nyata seperti `portal.fincore.test`, terapkan standar rekayasa berikut secara konsisten.

> [!IMPORTANT]
> **Di production:** Jangan pernah memercayai validasi skema JSON atau pemeriksaan `BR-01` yang hanya berjalan di browser. Validasi frontend bertujuan memberikan umpan balik cepat kepada operator; penegakan hukum bisnis yang otoritatif wajib diulang di backend (BFF/API core banking) menggunakan identitas pengguna dari token sesi terverifikasi, pengecekan `version` optimistic locking untuk mencegah overwrite konkuren, serta header `Idempotency-Key` pada setiap mutasi persetujuan agar klik ganda atau retry jaringan tidak menciptakan persetujuan ganda.

1. **Beri versi skema JSON dan validasi sebelum membangun form:** Validasi struktur skema yang datang dari API memakai parser ketat (misalnya Zod atau runtime type guard) sebelum di-pass ke `DynamicFormBuilderService`. Simpan `schemaVersion` bersama setiap pengajuan sehingga pengajuan lama yang kembali dibuka oleh Checker atau Verifier selalu di-render memakai skema yang tepat saat pengajuan itu dibuat.
2. **Standarkan format Rupiah (`BR-02`) dan timestamp bisnis (`BR-05`):** Kirim dan hitung semua nominal uang sebagai integer Rupiah. Format hanya di lapisan tampilan memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` (atau pipe terpusat). Simpan seluruh waktu audit di server dalam format UTC ISO-8601 (`2026-12-23T04:15:30.000Z`) dan konversi ke zona waktu cabang (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) sesuai metadata profil cabang operator.
3. **Lindungi data pribadi sesuai UU PDP (`BR-04`):** Di enterprise data grid yang menampilkan daftar nasabah, lakukan masking default pada kolom PII sensitif seperti NIK (`3171********0001`), nomor telepon, atau alamat. Fitur pengungkapan penuh (*unmask*) tidak boleh dilakukan dengan sekadar membalik flag lokal—melainkan harus memanggil endpoint audit khusus (`POST /api/cif/{cifId}/reveal-pii`) disertai alasan bisnis wajib yang tercatat permanen pada audit trail.
4. **Terapkan kontrol akses berlapis ([RBAC](../../../05-lampiran/glosarium.md#rbac) + [ABAC](../../../05-lampiran/glosarium.md#abac)):** Menyembunyikan tombol "Approve" bagi `makerId === currentUser.id` membantu kejelasan UX, tetapi atribut seperti kode cabang (`branchCode`) dan batas kewenangan nominal (*approval limit*) wajib dievaluasi bersama oleh server sebelum transisi stage diizinkan.
5. **Lindungi setiap aksi submit dari race condition (`BR-03`):** Pasangkan tombol submit persetujuan dengan operator RxJS `exhaustMap` (abaikan klik baru selama request sebelumnya masih berjalan) atau flag Signal `isSubmitting`, serta lampirkan header [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) unik per niat aksi. Untuk pencarian dan filter grid dari server, gunakan `switchMap` agar respons lama yang datang terlambat tidak menimpa hasil pencarian yang lebih baru.
6. **Jaga performa DOM grid dan stabilitas urutan:** Untuk tampilan di atas 100–200 baris, wajib gunakan pagination sisi server atau [Virtualization](../../../05-lampiran/glosarium.md#virtualization) (`cdk-virtual-scroll-viewport`). Pastikan pengurutan selalu menyertakan *tie-breaker* stabil (misalnya jika `amountIdr` sama, urutkan sekunder berdasarkan `cifId` menaik) agar baris tidak melompat-lompat antar-halaman saat pagination berpindah dari halaman 1 ke halaman 2.
7. **Sertakan konteks visual aksesibel pada grid:** Gunakan warna kontras tinggi (rasio minimal 4.5:1 untuk teks sel dan 3:1 untuk outline fokus), jangan pernah mengandalkan warna saja untuk membedakan status (`draft`, `submitted_maker`, `checked_checker`, `verified_final`, `rejected` wajib selalu menyertakan label teks eksplisit), dan tambahkan region `aria-live="polite"` untuk mengumumkan perubahan pengurutan maupun keberhasilan transisi persetujuan.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Empat anti-pattern berikut sering lolos dari code review sepintas karena kode tampak "jalan normal" pada pengujian manual dengan dua baris data dummy. Begitu aplikasi masuk ke produksi dengan puluhan operator konkuren, jaringan cabang lambat, dan audit kepatuhan OJK, masing-masing akan berubah menjadi insiden operasional yang mahal.

### 1. Boolean explosion menggantikan FSM pada workflow persetujuan

**Kode salah:**

```ts
// Anti-pattern: status workflow dipecah ke banyak boolean bebas
interface BadApprovalState {
  isDraft: boolean;
  isSubmitted: boolean;
  isChecked: boolean;
  isVerified: boolean;
  isRejected: boolean;
  lastActorId?: string;
}

function approve(state: BadApprovalState, actorId: string): BadApprovalState {
  return { ...state, isChecked: true, lastActorId: actorId };
}
```

**Akibatnya:** Kombinasi mustahil seperti `{ isDraft: true, isVerified: true, isRejected: true }` dapat tercipta tanpa error compiler. Selain itu, karena hanya satu `lastActorId` yang disimpan, begitu Checker menyetujui, identitas Maker hilang sehingga sistem tidak dapat lagi memverifikasi apakah Verifier berbeda dari Maker (`BR-01`).

**Kode benar:** Gunakan discriminated union `ApprovalStage` beserta properti aktor terpisah (`makerId`, `checkerId`, `verifierId`), lalu validasi status asal serta ketiga aktor secara eksplisit pada setiap transisi seperti di `ApprovalWorkflowService` pada Langkah 3.

### 2. Memodifikasi array Signal di tempat dan memakai `$index` di `@for`

**Kode salah:**

```ts
// Anti-pattern: mutasi in-place merusak deteksi perubahan Zoneless
readonly sortedRows = computed(() => {
  const dir = this.sortDir();
  return this.rows().sort((a, b) =>
    dir === 'asc' ? a.amountIdr - b.amountIdr : b.amountIdr - a.amountIdr
  );
});
```

```html
<!-- Anti-pattern: melacak berdasarkan posisi indeks array -->
@for (row of sortedRows(); track $index) {
  <div role="row">{{ row.cifId }} - {{ row.customerName }}</div>
}
```

**Akibatnya:** `this.rows().sort(...)` memutasi array input milik parent secara diam-diam. Pada komponen Angular [Zoneless](../../../05-lampiran/glosarium.md#zoneless), pembaruan array dengan referensi yang sama bisa tidak memicu recomputation di komponen saudara. Sementara itu, `track $index` membuat Angular menukar teks di dalam elemen DOM yang salah saat urutan berubah, sehingga input inline edit yang sedang terbuka tertempel ke nasabah yang keliru.

**Kode benar:** Salin array terlebih dahulu (`[...this.rows()].sort(...)`) sebelum mengurutkan, dan selalu gunakan kunci bisnis yang unik serta stabil (`track row.cifId`) pada blok `@for`.

### 3. Mengabaikan nilai `0` pada validator dinamis dan memakai floating-point untuk Rupiah

**Kode salah:**

```ts
// Anti-pattern: falsy check melewatkan min: 0 dan initialValue: 0
function buildControl(field: { min?: number; initialValue?: number }): FormControl {
  const validators = [];
  if (field.min) {
    validators.push(Validators.min(field.min));
  }
  return new FormControl(field.initialValue || '', validators);
}
```

**Akibatnya:** Skema `min: 0` tidak pernah terpasang sehingga operator dapat memasukkan nominal negatif (`-500000`), dan nilai awal sah `0` berubah diam-diam menjadi string kosong `''` yang langsung memicu error `required`. Jika nilai nominal juga dihitung dengan desimal (misalnya bunga atau cicilan `0.1 + 0.2`), pembulatan IEEE 754 menghasilkan selisih Rp1 yang menggagalkan rekonsiliasi jurnal harian.

**Kode benar:** Periksa keberadaan angka menggunakan `typeof field.min === 'number'`, gunakan nullish coalescing `field.initialValue ?? ''`, dan simpan semua nominal uang sebagai integer Rupiah (`BR-02`) yang di-format lewat `Intl.NumberFormat('id-ID', ...)` hanya saat di-render.

### 4. Me-render ribuan baris sekaligus dan melupakan batas indeks navigasi keyboard

**Kode salah:**

```ts
// Anti-pattern: indeks bisa menjadi -1 atau melebihi panjang baris
onKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    this.selectedIndex.update((i) => i + 1);
  } else if (event.key === 'ArrowUp') {
    this.selectedIndex.update((i) => i - 1);
  }
}
```

```html
<!-- Anti-pattern: tabindex positif merusak urutan Tab alami -->
<div role="grid">
  @for (row of allTenThousandRows(); track row.cifId; let idx = $index) {
    <div role="row" [attr.tabindex]="idx + 1">{{ row.cifId }}</div>
  }
</div>
```

**Akibatnya:** Menekan `ArrowUp` di baris pertama menghilangkan highlight pilihan (`selectedIndex = -1`), dan menekan `ArrowDown` berulang kali membuat fokus "hilang" jauh di bawah tabel. Menggunakan nilai [Tabindex](../../../05-lampiran/glosarium.md#tabindex) positif (`1, 2, 3, ...`) memaksa pengguna keyboard menekan `Tab` ribuan kali sebelum mencapai tombol navigasi halaman berikutnya, sementara me-render 10.000 baris sekaligus melumpuhkan browser operator di perangkat cabang ber-RAM terbatas.

**Kode benar:** Batasi indeks dengan `Math.min(totalRows - 1, current + 1)` dan `Math.max(0, current - 1)` (atau tangani `totalRows <= 0`), terapkan pola `tabindex="0"` tunggal di container grid atau [Roving tabindex](../../../05-lampiran/glosarium.md#roving-tabindex), serta kombinasikan server-side pagination atau [Virtualization](../../../05-lampiran/glosarium.md#virtualization) untuk dataset besar.

---

## Di dunia nyata

Pada skenario operasional **Bank Nusantara Digital** (bank fiktif edukasi untuk FinCore Portal di domain `*.fincore.test`), ketiga pola dalam modul ini bertemu setiap hari di meja layanan kredit komersial dan operasional cabang dari Sabang sampai Merauke:

- **Peluncuran produk tanpa rilis frontend (*zero-downtime product launch*):** Tim manajemen produk di kantor pusat Jakarta menerbitkan skema JSON baru untuk program Kredit Modal Kerja musiman dengan batas `tenorBulan` minimal 6 bulan dan `plafonIdr` minimal Rp10.000.000. Backend menyimpan skema versi baru (`schemaVersion: 'kmk-2026-v3'`) di konfigurasi produk, sementara frontend di ratusan cabang yang memuat `portal.fincore.test` langsung me-render formulir dan validator yang tepat pada sesi berikutnya tanpa menunggu pipeline rebuild atau deployment container baru.
- **Alur persetujuan lintas cabang & lintas zona waktu:** Seorang Teller (`maker@fincore.test`) di cabang Makassar (`Asia/Makassar`) mengajukan koreksi limit fasilitas nasabah CIF `CIF-102` senilai Rp12.000.000 pukul 10.15 WITA (tersimpan di server sebagai `2026-12-23T02:15:00.000Z`). Supervisor kepatuhan (`checker@fincore.test`) di Jakarta (`Asia/Jakarta`) melihat pengajuan yang sama pukul 09.15 WIB pada antrean enterprise data grid miliknya dengan masking NIK default (`BR-04`), lalu menyetujui tahap tengah. Jika akun Maker atau Checker mencoba mengesahkan ulang pengajuan yang sama pada tahap Verifier (`verifier@fincore.test`), aturan `BR-01` di frontend dan backend langsung menolaknya dan mencatat upaya pelanggaran tersebut ke log audit.
- **Produktivitas operator keyboard-first:** Tim rekonsiliasi back-office meninjau ratusan baris antrean setiap pagi menjelang *cut-off* kliring. Dengan kolom `cifId` di-pin di sebelah kiri, sorting deterministik berbasis nominal Rupiah terbesar (`desc`) agar transaksi berisiko tinggi tampil di halaman pertama, serta navigasi keyboard `ArrowDown`, `ArrowUp`, `Home`, dan `End`, seorang operator dapat menyisir seluruh antrean halaman demi halaman sambil mendengarkan konfirmasi `aria-selected` tanpa mengalami kelelahan gerak tangan maupun perlambatan browser.

---

## Latihan

Seluruh latihan berada di folder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Setiap subfolder merupakan proyek TypeScript + Vitest mandiri dengan `package.json`, `tsconfig.json`, `src/`, dan `test/`. Anda dapat memverifikasi setiap solusi dengan masuk ke foldernya lalu menjalankan `pnpm run typecheck && pnpm test`.

### Latihan 1 · Validator Dinamis dari Metadata Skema JSON `[Dasar]`

Lokasi referensi: `solusi/latihan-1/` (`src/dynamic-validators.ts` dan `test/dynamic-validators.test.ts`).

Implementasikan fungsi murni `buildDynamicFieldValidators(meta: FieldMeta, value: unknown): string[]` untuk memeriksa apakah suatu nilai memenuhi aturan `required` dan batas bawah numerik `min` dari metadata skema JSON. Pastikan nilai `null`, `undefined`, dan string kosong `''` menghasilkan pesan error `required`, sedangkan nilai angka valid seperti `0` tidak dianggap kosong, dan aturan `min: 0` tetap dievaluasi dengan benar.

- *Kriteria selesai:* Fungsi mengembalikan array kosong `[]` untuk nilai yang memenuhi semua aturan, mengembalikan pesan `${meta.key} wajib diisi.` saat field wajib kosong, mengembalikan `${meta.key} minimal ${meta.min}.` saat nilai numerik kurang dari `meta.min`, serta `pnpm run typecheck && pnpm test` lulus hijau di `solusi/latihan-1/`.

### Latihan 2 · Transisi Approval Workflow Multi-Tahap `BR-01` `[Menengah]`

Lokasi referensi: `solusi/latihan-2/` (`src/approval-stage.ts` dan `test/approval-stage.test.ts`).

Bangun fungsi murni `transitionApprovalStage(state: WorkflowState, actorId: string): WorkflowState` yang memajukan status dari `'draft'` → `'submitted_maker'` → `'checked_checker'` → `'verified_final'` secara immutable. Tegakkan aturan `BR-01` sehingga Checker wajib berbeda dari Maker, Verifier wajib berbeda dari Maker maupun Checker, dan transisi setelah `'verified_final'` ditolak dengan pesan error yang jelas.

- *Kriteria selesai:* Memanggil `transitionApprovalStage` dengan aktor yang melanggar `BR-01` melempar error berawalan `BR-01:`, pemanggilan pada state `'verified_final'` melempar error `'Workflow sudah final.'`, objek `state` lama tidak pernah termutasi, serta `pnpm run typecheck && pnpm test` lulus hijau di `solusi/latihan-2/`.

### Latihan 3 · Query Sorting & Pagination Deterministik untuk Data Grid `[Menengah]`

Lokasi referensi: `solusi/latihan-3/` (`src/grid-query.ts` dan `test/grid-query.test.ts`).

Rancang fungsi murni `queryGridPage(items: readonly GridItem[], sortDir: 'asc' | 'desc', page: number, pageSize: number): GridItem[]` yang mengurutkan daftar item berdasarkan `amount` secara ascending atau descending tanpa memodifikasi array asal, lalu memotong halaman ke-`page` (berbasis indeks 1) dengan ukuran `pageSize`. Pastikan nilai `page` kecil seperti `0` atau negatif tetap aman (`Math.max(0, (page - 1) * pageSize)`).

- *Kriteria selesai:* Array `items` input tidak berubah urutannya setelah pemanggilan fungsi, pemanggilan halaman 1 dan 2 dengan `sortDir: 'desc'` dan `pageSize: 2` mengembalikan potongan urutan yang akurat tanpa duplikasi maupun kehilangan baris, serta `pnpm run typecheck && pnpm test` lulus hijau di `solusi/latihan-3/`.

### Latihan 4 · Resolver Indeks Navigasi Keyboard Grid `[Tantangan]`

Lokasi referensi: `solusi/latihan-4/` (`src/grid-keyboard.ts` dan `test/grid-keyboard.test.ts`).

Implementasikan fungsi murni `resolveNextGridRowIndex(current: number, key: 'ArrowDown' | 'ArrowUp' | 'Home' | 'End', totalRows: number): number` untuk menghitung indeks baris berikutnya secara aman. Tangani seluruh kasus tepi: daftar kosong (`totalRows <= 0` mengembalikan `-1`), lompatan `Home` ke `0`, lompatan `End` ke `totalRows - 1`, serta clamping `ArrowDown` dan `ArrowUp` agar tidak pernah keluar dari rentang `[0, totalRows - 1]`.

- *Kriteria selesai:* Seluruh transisi untuk `'ArrowDown'`, `'ArrowUp'`, `'Home'`, dan `'End'` selalu berada dalam batas valid (atau `-1` saat `totalRows <= 0`), integrasi perilaku ini dapat dipakai langsung di dalam `EnterpriseGridComponent.onKeydown`, serta `pnpm run typecheck && pnpm test` lulus hijau di `solusi/latihan-4/`.

---

## Ringkasan

- **JSON-driven Dynamic Forms** memisahkan metadata aturan produk (skema JSON berversi) dari rendering Angular dan validator Reactive Forms, sehingga perubahan syarat produk perbankan tidak menuntut rilis ulang frontend dan tetap bebas risiko XSS.
- **Perhatikan kasus tepi numerik** pada generator kontrol: gunakan `typeof field.min === 'number'` dan `field.initialValue ?? ''` agar nilai sah `0` tidak hilang, serta pertahankan nominal Rupiah sebagai integer (`BR-02`) yang di-format hanya di tampilan lewat `Intl.NumberFormat('id-ID', ...)`.
- **Approval FSM (`BR-01`)** menggantikan flag boolean terpisah dengan union stage yang saling eksklusif (`draft` → `submitted_maker` → `checked_checker` → `verified_final` / `rejected`), menjaga pemisahan identitas Maker, Checker, dan Verifier secara immutable serta menghasilkan audit trail berurutan.
- **Penegakan produksi wajib di dua sisi:** Validasi form dan pemeriksaan `BR-01` di browser hanya untuk UX cepat; backend wajib memvalidasi ulang otorisasi, `version` optimistic locking, `Idempotency-Key` (`BR-03`), serta mencatat timestamp UTC ISO-8601 yang ditampilkan menurut zona waktu cabang (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`).
- **Enterprise Data Grid berbasis Signals & Zoneless** memaksimalkan efisiensi render dengan `computed()` murni (salin array sebelum `.sort()`), `track row.cifId` yang stabil, kolom `cifId` di-pin (`position: sticky`), serta pagination sisi server atau [Virtualization](../../../05-lampiran/glosarium.md#virtualization) untuk dataset besar.
- **Aksesibilitas `role="grid"`** membutuhkan label terakses (`aria-label`), status baris aktif (`aria-selected`), clamping indeks navigasi keyboard (`ArrowDown`, `ArrowUp`, `Home`, `End`), serta indikator fokus kontras tinggi sesuai [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA.
- **Hindari anti-pattern klasik** seperti `NgModule` raksasa, untyped `FormGroup`, `*ngFor` tanpa `trackBy`, mutasi array di dalam Signal, dan nested `subscribe()` pada workflow persetujuan.

---

## Referensi resmi

- [Angular Docs: Dynamic Forms](https://angular.dev/guide/forms/dynamic-forms)
- [Angular Docs: Reactive Forms](https://angular.dev/guide/forms/reactive-forms)
- [Angular Docs: Signals Overview](https://angular.dev/guide/signals)
- [Angular Docs: Zoneless Change Detection](https://angular.dev/guide/zoneless)
- [Angular CDK: Scrolling & Virtual Scroll](https://material.angular.dev/cdk/scrolling/overview)
- [WAI-ARIA Authoring Practices Guide: Grid Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)
- [MDN Web Docs: Intl.NumberFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)
- [Vitest Documentation](https://vitest.dev/guide/)

---

## Checkpoint capstone

- [x] JSON-driven Dynamic Forms, approval workflow multi-tahap `BR-01`, serta enterprise data grid dengan navigasi keyboard penuh terpasang di [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md).
- [ ] Seluruh validasi `BR-01`, batas nominal integer Rupiah (`BR-02`), masking PII default (`BR-04`), dan format zona waktu cabang (`BR-05`) telah Anda verifikasi ulang pada alur integrasi end-to-end dengan API mock/backend.
- [ ] Pengujian otomatis `kode/` dan `solusi/latihan-1..4` lulus hijau melalui `pwsh -NoProfile -File .\uji.ps1` tanpa error tipe maupun peringatan aksesibilitas.

---

**Navigasi:** [← Modul 27: RxJS & Reactive Architecture](../27-rxjs-dan-reactive-architecture-mendalam-finansial/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Modul 29: Migrasi Angular Klasik → Standalone/Zoneless →](../29-migrasi-angular-klasik-ke-standalone-signals-dan-zoneless/README.md) · [Silabus](../../../SILABUS.md)
