# Bab 09: Forms & Validasi Kompleks

> **Bagian:** 02 — Core Framework Side-by-Side | **Level:** Menengah → Architect | **Prasyarat:** [Bab 08](./08-routing-dan-navigasi-enterprise.md) | **Estimasi Baca:** 50 menit

[Daftar Isi](../README.md) | [← Bab 08: Routing & Navigasi Enterprise](./08-routing-dan-navigasi-enterprise.md) | [Bab Berikutnya: Async Programming & RxJS vs Async/Await →](./10-asynchronous-programming-dan-rxjs-vs-async.md)

---

## Mengapa Forms Menjadi Batu Uji Arsitektur Frontend?

Form login 2 field sangat mudah dibuat dengan pendekatan apa pun. Namun aplikasi bisnis nyata (*checkout e-commerce, onboarding KYC fintech, form invoice ERP*) menuntut:
1. **Dynamic Field Arrays**: Tambah/hapus item baris secara dinamis dengan validasi per baris.
2. **Cross-Field Validation**: Tanggal selesai harus setelah tanggal mulai; password & konfirmasi harus sama; limit persetujuan bergantung pada nilai nominal transaksi.
3. **Async Validation**: Cek ketersediaan email/username atau validasi nomor rekening ke API secara *debounced* dengan pembatalan request lama.
4. **Dirty, Touched & Submission Lifecycle**: Pesan error hanya tampil setelah pengguna menyentuh field atau menekan Submit, serta tombol Submit nonaktif saat proses berlangsung.
5. **Accessibility (A11y)**: Binding `aria-invalid`, `aria-describedby`, dan fokus otomatis ke field error pertama.

```mermaid
flowchart LR
    IN["Input User (Ketik / Blur / Submit)"] --> VAL["Sync Schema & Cross-Field Validation"]
    VAL -- "Valid" --> ASYNC["Debounced Async Validator (API Check)"]
    VAL -- "Invalid" --> ERR["Tampilkan Error Hanya Jika Touched / Submitted"]
    ASYNC -- "Pending" --> SPIN["Indikator Validating... (Block Submit)"]
    ASYNC -- "Valid" --> SUB["Submit Idempoten (Disable Button / Optimistic UI)"]
```

---

## 1. Implementasi React 19+: React 19 Form Actions vs React Hook Form + Zod

### 1.1 React 19 Native Form Actions (`useActionState`, `useFormStatus`, `useOptimistic`)

React 19 memperkenalkan primitif form bawaan yang sangat elegan untuk form sederhana hingga menengah maupun integrasi *Server Actions* (di Next.js):
- `useActionState(actionFn, initialState)`: Mengelola state hasil submit, error server, dan status `isPending` tanpa menulis boilerplate `useState` bertumpuk.
- `useFormStatus()` (diimpor dari `react-dom`): Membaca status `pending` form induk langsung dari komponen tombol anak (*design system submit button*).
- `useOptimistic()`: Menampilkan hasil pembaruan seketika sebelum request server selesai, dan otomatis rollback bila server gagal.

```tsx
// QuickProfileForm.tsx — React 19 Native Form Actions
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

interface FormActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

function SubmitButton() {
  // Membaca status pending dari <form> induk terdekat secara otomatis!
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending}>
      {pending ? "Menyimpan..." : "Simpan Profil"}
    </button>
  );
}

async function updateProfileAction(
  _prevState: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const displayName = String(formData.get("displayName") ?? "").trim();
  if (displayName.length < 3) {
    return { status: "error", message: "Nama minimal 3 karakter." };
  }
  const res = await fetch("/api/profile", {
    method: "POST",
    body: JSON.stringify({ displayName }),
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) {
    return { status: "error", message: "Gagal menyimpan profil di server." };
  }
  return { status: "success", message: "Profil berhasil diperbarui." };
}

export function QuickProfileForm({ defaultName }: { defaultName: string }) {
  const [state, formAction] = useActionState(updateProfileAction, { status: "idle" });

  return (
    <form action={formAction}>
      <label htmlFor="displayName">Nama Tampilan</label>
      <input id="displayName" name="displayName" defaultValue={defaultName} required />
      {state.status === "error" && (
        <p role="alert" className="error">{state.message}</p>
      )}
      {state.status === "success" && (
        <p className="success">{state.message}</p>
      )}
      <SubmitButton />
    </form>
  );
}
```

### 1.2 React Enterprise Form: React Hook Form + Zod (Uncontrolled + Field Array + Cross-Field)

Untuk form enterprise ber-field banyak (20–100+ field, conditional field, *multi-step wizard*, *dynamic array*), memakai `useState` (*controlled input*) di setiap ketikan memicu re-render seluruh pohon form (*input lag*). **React Hook Form (RHF)** berbasis **uncontrolled DOM `ref`** sehingga mengetik di 1 input tidak me-render ulang input lainnya, dan **Zod** menjaga *single source of truth* antara validasi runtime dan tipe TypeScript!

```tsx
// InvoiceForm.tsx — React Hook Form + Zod + Dynamic FieldArray + Cross-Field Validation
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";

const invoiceSchema = z
  .object({
    issueDate: z.string().min(1, "Tanggal terbit wajib diisi"),
    dueDate: z.string().min(1, "Jatuh tempo wajib diisi"),
    items: z
      .array(
        z.object({
          sku: z.string().min(2, "SKU minimal 2 karakter"),
          qty: z.number().int().min(1, "Minimal 1"),
          unitPrice: z.number().positive("Harga harus positif"),
        })
      )
      .min(1, "Minimal terdapat 1 item invoice"),
  })
  // Cross-field validation
  .refine((data) => new Date(data.dueDate) >= new Date(data.issueDate), {
    message: "Jatuh tempo tidak boleh sebelum tanggal terbit",
    path: ["dueDate"],
  });

type InvoiceFormValues = z.infer<typeof invoiceSchema>;

export function InvoiceForm({ onSubmitInvoice }: { onSubmitInvoice: (v: InvoiceFormValues) => Promise<void> }) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      issueDate: "",
      dueDate: "",
      items: [{ sku: "", qty: 1, unitPrice: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  return (
    <form onSubmit={handleSubmit(onSubmitInvoice)} noValidate>
      <div>
        <label htmlFor="issueDate">Tanggal Terbit</label>
        <input id="issueDate" type="date" {...register("issueDate")} aria-invalid={!!errors.issueDate} />
      </div>

      <div>
        <label htmlFor="dueDate">Jatuh Tempo</label>
        <input
          id="dueDate"
          type="date"
          {...register("dueDate")}
          aria-invalid={!!errors.dueDate}
          aria-describedby={errors.dueDate ? "dueDate-err" : undefined}
        />
        {errors.dueDate && (
          <span id="dueDate-err" role="alert">{errors.dueDate.message}</span>
        )}
      </div>

      <fieldset>
        <legend>Daftar Item</legend>
        {fields.map((field, index) => (
          <div key={field.id}>
            <input
              placeholder="SKU"
              {...register(`items.${index}.sku`)}
              aria-invalid={!!errors.items?.[index]?.sku}
            />
            <input
              type="number"
              {...register(`items.${index}.qty`, { valueAsNumber: true })}
            />
            <input
              type="number"
              {...register(`items.${index}.unitPrice`, { valueAsNumber: true })}
            />
            <button type="button" onClick={() => remove(index)} disabled={fields.length === 1}>
              Hapus
            </button>
          </div>
        ))}
        <button type="button" onClick={() => append({ sku: "", qty: 1, unitPrice: 0 })}>
          + Tambah Baris
        </button>
      </fieldset>

      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Mengirim..." : "Terbitkan Invoice"}
      </button>
    </form>
  );
}
```

---

## 2. Implementasi Angular v19+: Typed Reactive Forms & `ControlValueAccessor`

Angular memandang Form sebagai **model data reaktif eksplisit** yang sangat terstruktur (*Typed Reactive Forms*). Setiap `FormControl`, `FormGroup`, dan `FormArray` memiliki status `valid`, `invalid`, `pending` (untuk async validator!), `dirty`, dan `touched` secara *out-of-the-box* tanpa perlu library form eksternal.

### 2.1 Typed Reactive Forms: `NonNullableFormBuilder`, Cross-Field & Async Validator

```typescript
// invoice-form.component.ts
import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import {
  AbstractControl,
  AsyncValidatorFn,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from "@angular/forms";
import { catchError, map, of, switchMap, timer } from "rxjs";
import { InvoiceValidationApi } from "./invoice-validation.api";

// 1. Cross-field validator bertipe kuat
const dateRangeValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const issue = group.get("issueDate")?.value as string;
  const due = group.get("dueDate")?.value as string;
  if (!issue || !due) return null;
  return new Date(due) >= new Date(issue) ? null : { dueBeforeIssue: true };
};

// 2. Debounced Async Validator untuk cek keunikan nomor invoice ke server
function uniqueInvoiceNoValidator(api: InvoiceValidationApi): AsyncValidatorFn {
  return (control: AbstractControl) => {
    const value = String(control.value ?? "").trim();
    if (!value) return of(null);
    return timer(400).pipe(
      switchMap(() => api.checkInvoiceNumberAvailable(value)),
      map((isAvailable) => (isAvailable ? null : { invoiceNoTaken: true })),
      catchError(() => of(null))
    );
  };
}

@Component({
  selector: "app-invoice-form",
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <div>
        <label for="invNo">Nomor Invoice</label>
        <input id="invNo" formControlName="invoiceNumber" />
        @if (form.controls.invoiceNumber.pending) {
          <small>Memeriksa nomor invoice...</small>
        }
        @if (form.controls.invoiceNumber.hasError("invoiceNoTaken")) {
          <span role="alert">Nomor invoice sudah terdaftar!</span>
        }
      </div>

      <div>
        <label for="issue">Tanggal Terbit</label>
        <input id="issue" type="date" formControlName="issueDate" />
        <label for="due">Jatuh Tempo</label>
        <input id="due" type="date" formControlName="dueDate" />
        @if (form.hasError("dueBeforeIssue") && form.controls.dueDate.touched) {
          <span role="alert">Jatuh tempo tidak boleh sebelum tanggal terbit</span>
        }
      </div>

      <fieldset formArrayName="items">
        <legend>Daftar Item</legend>
        @for (itemGroup of form.controls.items.controls; track itemGroup; let idx = $index) {
          <div [formGroupName]="idx">
            <input placeholder="SKU" formControlName="sku" />
            <input type="number" formControlName="qty" />
            <input type="number" formControlName="unitPrice" />
            <button type="button" (click)="removeItem(idx)" [disabled]="form.controls.items.length === 1">
              Hapus
            </button>
          </div>
        }
        <button type="button" (click)="addItem()">+ Tambah Baris</button>
      </fieldset>

      <button type="submit" [disabled]="form.invalid || form.pending">
        Terbitkan Invoice
      </button>
    </form>
  `,
})
export class InvoiceFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(InvoiceValidationApi);

  protected readonly form = this.fb.group(
    {
      invoiceNumber: this.fb.control("", {
        validators: [Validators.required, Validators.minLength(4)],
        asyncValidators: [uniqueInvoiceNoValidator(this.api)],
      }),
      issueDate: this.fb.control("", Validators.required),
      dueDate: this.fb.control("", Validators.required),
      items: this.fb.array([this.createItemGroup()]),
    },
    { validators: [dateRangeValidator] }
  );

  private createItemGroup() {
    return this.fb.group({
      sku: this.fb.control("", [Validators.required, Validators.minLength(2)]),
      qty: this.fb.control(1, [Validators.required, Validators.min(1)]),
      unitPrice: this.fb.control(0, [Validators.required, Validators.min(1)]),
    });
  }

  protected addItem(): void {
    this.form.controls.items.push(this.createItemGroup());
  }

  protected removeItem(index: number): void {
    this.form.controls.items.removeAt(index);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    // getRawValue() memastikan field yang sedang disabled juga ikut terbaca secara type-safe
    const payload = this.form.getRawValue();
    console.info("Payload siap kirim:", payload);
  }
}
```

### 2.2 Custom Input Design System dengan `ControlValueAccessor` (CVA)

Saat membangun komponen custom Angular seperti `<app-currency-input formControlName="amount" />` atau `<app-date-picker />`, komponen tersebut harus mengimplementasikan interface **`ControlValueAccessor`** agar terhubung mulus ke Angular Reactive Forms maupun Template-Driven Forms (termasuk propagasi state `disabled`, `touched`, dan `setValue`).

```typescript
// currency-input.component.ts (Ringkas)
import { ChangeDetectionStrategy, Component, forwardRef, signal } from "@angular/core";
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from "@angular/forms";

@Component({
  selector: "app-currency-input",
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CurrencyInputComponent),
      multi: true,
    },
  ],
  template: `
    <input
      type="text"
      inputmode="numeric"
      [value]="displayValue()"
      [disabled]="isDisabled()"
      (input)="onUserInput($event)"
      (blur)="onTouched()"
    />
  `,
})
export class CurrencyInputComponent implements ControlValueAccessor {
  protected readonly displayValue = signal("");
  protected readonly isDisabled = signal(false);

  private onChange: (val: number) => void = () => {};
  protected onTouched: () => void = () => {};

  writeValue(value: number | null): void {
    this.displayValue.set(value != null ? value.toLocaleString("id-ID") : "");
  }

  registerOnChange(fn: (val: number) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.isDisabled.set(disabled);
  }

  protected onUserInput(event: Event): void {
    const rawDigits = (event.target as HTMLInputElement).value.replace(/\D/g, "");
    const numeric = rawDigits ? Number(rawDigits) : 0;
    this.displayValue.set(numeric ? numeric.toLocaleString("id-ID") : "");
    this.onChange(numeric);
  }
}
```

> **Catatan Template-Driven Forms Angular**: Untuk form sederhana 1–2 input (seperti search box), `[(ngModel)]` tetap tersedia, namun pada aplikasi enterprise yang butuh validasi kompleks, dynamic array, atau unit testing logika form tanpa DOM, **Typed Reactive Forms adalah standar utama**.

---

## 3. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Mengikat 100 Input dengan Controlled `useState` di React & Lupa `markAllAsTouched`

```tsx
// BAD (React): Setiap ketikan di 1 input me-render ulang seluruh 100 baris field sekaligus
function HugeFormBad() {
  const [form, setForm] = useState({ field1: "", field2: "", /* ... 98 field lainnya */ });
  return (
    <input
      value={form.field1}
      onChange={(e) => setForm((prev) => ({ ...prev, field1: e.target.value }))}
    />
  );
}

// GOOD (React): React Hook Form hanya mengisolasi re-render pada field yang error/watch,
// atau pakai `<Controller>` / `useWatch({ control, name: "field1" })` secara granular.
```

### Kasus 2: Mengakses Error Aksesibilitas Tanpa `aria-invalid` / `aria-describedby`

```html
<!-- BAD: Screen reader tidak tahu input mana yang bermasalah dan mengapa -->
<input type="email" />
<span class="red">Email tidak valid</span>

<!-- GOOD: Hubungkan input ke pesan error secara terprogram -->
<input
  id="email"
  type="email"
  aria-invalid="true"
  aria-describedby="email-error"
/>
<span id="email-error" role="alert">Format email tidak valid</span>
```

---

## 4. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **React Legacy**: Proyek lama sebelum React 19 memakai `onSubmit` manual dengan `useState` (`isLoading`, `error`) atau Formik / Redux-Form. Saat ini Formik tidak lagi aktif dikembangkan; tim modern beralih ke **React Hook Form + Zod** untuk client forms kompleks atau **React 19 Form Actions** untuk form berbasis mutasi server.
- **Angular Legacy**: Sebelum Angular v14, `FormGroup` dan `FormControl` bersifat **untyped (`any`)** sehingga `form.value.typo` tidak pernah ditangkap TypeScript. Pada codebase lama kamu mungkin melihat `UntypedFormBuilder` atau `UntypedFormGroup` (hasil migrasi otomatis Angular v14) yang perlu dimigrasikan bertahap ke `NonNullableFormBuilder` atau `FormBuilder` bertipe eksplisit.

---

## 5. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Memilih Arsitektur Form & Validasi

| Skenario | Pilihan Terbaik di React 19+ | Pilihan Terbaik di Angular v19+ | Alasan & Konsekuensi |
| :--- | :--- | :--- | :--- |
| **Form Mutasi Cepat / Search / Server Action (1–5 field)** | **React 19 Native Form Actions (`useActionState` + `useFormStatus`)** | **Reactive Form ringan** atau **`model()` Signal binding** | Minim boilerplate dan zero library eksternal di React; progressive enhancement bawaan. |
| **Form Enterprise Kompleks (Multi-step, Dynamic Array, Conditional Rules)** | **React Hook Form + Zod (`zodResolver`)** | **Typed Reactive Forms (`NonNullableFormBuilder`)** | RHF + Zod memberi performa tanpa lag dan schema validation yang bisa dipakai ulang di backend Node/Next.js. Angular Typed Reactive Forms sudah built-in tanpa menambah bundle size eksternal. |
| **Integrasi Library Validasi Schema (Zod/Valibot) di Angular** | Standar via `@hookform/resolvers/zod`. | Gunakan Typed Reactive Forms untuk struktur kontrol + helper validator yang memanggil `schema.safeParse(group.getRawValue())`. | Memungkinkan tim backend dan frontend memakai satu file Zod schema yang sama untuk validasi bisnis lintas-stack. |

---

## 6. Cek Pemahaman & Mini-Challenge

1. **Performa & UX**: Mengapa `useForm()` dari React Hook Form tidak memicu re-render komponen utama pada setiap ketikan keyboard (*keystroke*), sementara `useState` konvensional selalu memicunya?
2. **Angular Form Values**: Apa perbedaan hasil `this.form.value` dibandingkan `this.form.getRawValue()` ketika salah satu `FormControl` sedang dalam keadaan `disable()`? Mana yang lebih aman saat mengirim payload ke backend?
3. **Mini-Challenge (Bridge ke [Lab 5](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Rancang *Multi-Step Onboarding Form* 3 langkah (Step 1: Identitas & Cek Email Asinkron, Step 2: Daftar Alamat Dinamis minimal 1, Step 3: Ringkasan & Persetujuan) yang mempertahankan state antar langkah, mencegah pindah langkah jika step saat ini invalid, dan menampilkan pesan error aksesibel.

---

[Daftar Isi](../README.md) | [← Bab 08: Routing & Navigasi Enterprise](./08-routing-dan-navigasi-enterprise.md) | [Bab Berikutnya: Async Programming & RxJS vs Async/Await →](./10-asynchronous-programming-dan-rxjs-vs-async.md)
