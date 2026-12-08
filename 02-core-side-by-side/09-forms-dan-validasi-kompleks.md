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
// QuickProfileForm.tsx — React 19 Native Form Actions (handles auto-reset & network errors)
import { useActionState, useOptimistic } from "react";
import { useFormStatus } from "react-dom";

interface FormActionState {
  status: "idle" | "success" | "error";
  submittedName?: string; // Simpan input non-sensitif agar tidak ter-reset ke nilai lama oleh React 19!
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
    return { status: "error", submittedName: displayName, message: "Nama minimal 3 karakter." };
  }
  try {
    const res = await fetch("/api/profile", {
      method: "POST",
      body: JSON.stringify({ displayName }),
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) {
      return { status: "error", submittedName: displayName, message: "Gagal menyimpan profil di server." };
    }
    return { status: "success", submittedName: displayName, message: "Profil berhasil diperbarui." };
  } catch {
    return { status: "error", submittedName: displayName, message: "Koneksi jaringan terputus." };
  }
}

export function QuickProfileForm({ defaultName }: { defaultName: string }) {
  const [state, formAction, isPending] = useActionState(updateProfileAction, { status: "idle" });
  const persistedName = state.submittedName ?? defaultName;

  // React 19 `useOptimistic`: menampilkan nama baru seketika saat action berjalan, lalu otomatis rollback bila gagal!
  const [optimisticName, setOptimisticName] = useOptimistic(persistedName);

  return (
    <form
      action={async (formData) => {
        const nextName = String(formData.get("displayName") ?? "").trim();
        setOptimisticName(nextName);
        await formAction(formData);
      }}
    >
      <p aria-live="polite">Preview Nama: <strong>{optimisticName}</strong> {isPending && "(Menyinkronkan...)"}</p>
      <label htmlFor="displayName">Nama Tampilan</label>
      {/* Catatan keamanan: jangan pernah menyimpan field sensitif (mis. password) ke FormActionState! */}
      <input id="displayName" name="displayName" defaultValue={persistedName} required />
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
// InvoiceForm.tsx — React Hook Form + Zod + Dynamic FieldArray + Cross-Field + Full A11y Errors
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

const invoiceSchema = z
  .object({
    issueDate: z.string().min(1, "Tanggal terbit wajib diisi"),
    dueDate: z.string().min(1, "Jatuh tempo wajib diisi"),
    items: z
      .array(
        z.object({
          sku: z.string().min(2, "SKU minimal 2 karakter"),
          qty: z.number({ invalid_type_error: "Jumlah wajib diisi angka" }).int().min(1, "Minimal 1"),
          unitPrice: z.number({ invalid_type_error: "Harga wajib diisi angka" }).positive("Harga harus positif"),
        })
      )
      .min(1, "Minimal terdapat 1 item invoice"),
  })
  .refine((data) => !data.issueDate || !data.dueDate || new Date(data.dueDate) >= new Date(data.issueDate), {
    message: "Jatuh tempo tidak boleh sebelum tanggal terbit",
    path: ["dueDate"],
  });

type InvoiceFormValues = z.infer<typeof invoiceSchema>;

export function InvoiceForm({ onSubmitInvoice }: { onSubmitInvoice: (v: InvoiceFormValues) => Promise<void> }) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    shouldFocusError: true, // Otomatis memindahkan fokus keyboard ke field error pertama saat submit!
    defaultValues: {
      issueDate: "",
      dueDate: "",
      items: [{ sku: "", qty: 1, unitPrice: 10_000 }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  // Granular watch: hanya komponen atau bagian yang butuh total yang berlangganan via useWatch
  const watchedItems = useWatch({ control, name: "items" }) ?? [];
  const estimatedTotal = watchedItems.reduce(
    (sum, item) => sum + (Number.isFinite(item?.qty) ? item.qty : 0) * (Number.isFinite(item?.unitPrice) ? item.unitPrice : 0),
    0
  );

  const onValidSubmit = async (values: InvoiceFormValues) => {
    try {
      await onSubmitInvoice(values);
    } catch (err: unknown) {
      setError("root", {
        message: err instanceof Error ? err.message : "Gagal menerbitkan invoice.",
      });
    }
  };

  return (
    <form onSubmit={handleSubmit(onValidSubmit)} noValidate>
      {errors.root && <p role="alert">{errors.root.message}</p>}

      <div>
        <label htmlFor="issueDate">Tanggal Terbit</label>
        <input
          id="issueDate"
          type="date"
          {...register("issueDate")}
          aria-invalid={!!errors.issueDate}
          aria-describedby={errors.issueDate ? "issueDate-err" : undefined}
        />
        {errors.issueDate && <span id="issueDate-err" role="alert">{errors.issueDate.message}</span>}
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
        {errors.dueDate && <span id="dueDate-err" role="alert">{errors.dueDate.message}</span>}
      </div>

      <fieldset>
        <legend>Daftar Item (Estimasi: Rp {estimatedTotal.toLocaleString("id-ID")})</legend>
        {fields.map((field, index) => {
          const itemErr = errors.items?.[index];
          return (
            <div key={field.id}>
              <input
                aria-label={`SKU item ${index + 1}`}
                placeholder="SKU"
                {...register(`items.${index}.sku`)}
                aria-invalid={!!itemErr?.sku}
              />
              {itemErr?.sku && <span role="alert">{itemErr.sku.message}</span>}

              <input
                aria-label={`Jumlah item ${index + 1}`}
                type="number"
                {...register(`items.${index}.qty`, {
                  setValueAs: (v) => (v === "" ? undefined : Number(v)),
                })}
                aria-invalid={!!itemErr?.qty}
              />
              {itemErr?.qty && <span role="alert">{itemErr.qty.message}</span>}

              {/* Contoh <Controller> untuk membungkus komponen custom Design System di RHF */}
              <Controller
                control={control}
                name={`items.${index}.unitPrice`}
                render={({ field: priceField }) => (
                  <input
                    aria-label={`Harga item ${index + 1}`}
                    type="number"
                    value={priceField.value ?? ""}
                    onBlur={priceField.onBlur}
                    onChange={(e) =>
                      priceField.onChange(e.target.value === "" ? undefined : Number(e.target.value))
                    }
                    aria-invalid={!!itemErr?.unitPrice}
                  />
                )}
              />
              {itemErr?.unitPrice && <span role="alert">{itemErr.unitPrice.message}</span>}

              <button type="button" onClick={() => remove(index)} disabled={fields.length === 1}>
                Hapus
              </button>
            </div>
          );
        })}
        <button type="button" onClick={() => append({ sku: "", qty: 1, unitPrice: 10_000 })}>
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
*(Untuk validasi asinkron di React Hook Form — misal cek email unik — tambahkan aturan `validate` debounced dengan `AbortController` atau validasikan di step handler sebelum berpindah langkah wizard sambil mengecek `formState.isValidating`.)*

---

## 2. Implementasi Angular v19+: Typed Reactive Forms & `ControlValueAccessor`

Angular memandang Form sebagai **model data reaktif eksplisit** yang sangat terstruktur (*Typed Reactive Forms*). Setiap `FormControl`, `FormGroup`, dan `FormArray` memiliki status `valid`, `invalid`, `pending` (untuk async validator!), `dirty`, dan `touched` secara *out-of-the-box* tanpa perlu library form eksternal.

### 2.1 Typed Reactive Forms: `NonNullableFormBuilder`, Cross-Field & Async Validator

```typescript
// invoice-form.component.ts — Typed Reactive Forms + OnPush/Zoneless Events Signal + Fail-Closed Async Validator
import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import {
  AbstractControl,
  AsyncValidatorFn,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from "@angular/forms";
import { catchError, map, of, switchMap, timer } from "rxjs";
import { InvoiceValidationApi } from "./invoice-validation.api";

interface DateRangeControls {
  issueDate: FormControl<string>;
  dueDate: FormControl<string>;
}

// 1. Cross-field validator bertipe kuat
const dateRangeValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const group = control as FormGroup<DateRangeControls>;
  const issue = group.controls.issueDate?.value;
  const due = group.controls.dueDate?.value;
  if (!issue || !due) return null;
  return new Date(due) >= new Date(issue) ? null : { dueBeforeIssue: true };
};

// 2. Debounced Async Validator (Fail-Closed saat API error agar duplikasi tetap tertolak aman!)
function uniqueInvoiceNoValidator(api: InvoiceValidationApi): AsyncValidatorFn {
  return (control: AbstractControl) => {
    const value = String(control.value ?? "").trim();
    if (!value) return of(null);
    return timer(400).pipe(
      switchMap(() => api.checkInvoiceNumberAvailable(value)),
      map((isAvailable) => (isAvailable ? null : { invoiceNoTaken: true })),
      catchError(() => of({ invoiceCheckFailed: true }))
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
        <input
          id="invNo"
          formControlName="invoiceNumber"
          [attr.aria-invalid]="form.controls.invoiceNumber.invalid && form.controls.invoiceNumber.touched"
          aria-describedby="invNo-err"
        />
        @if (invoiceStatus() === "PENDING") {
          <small aria-live="polite">Memeriksa nomor invoice...</small>
        }
        @if (form.controls.invoiceNumber.hasError("invoiceNoTaken")) {
          <span id="invNo-err" role="alert">Nomor invoice sudah terdaftar!</span>
        } @else if (form.controls.invoiceNumber.hasError("invoiceCheckFailed")) {
          <span id="invNo-err" role="alert">Gagal memverifikasi nomor invoice. Coba lagi.</span>
        }
      </div>

      <div>
        <label for="issue">Tanggal Terbit</label>
        <input id="issue" type="date" formControlName="issueDate" />
        <label for="due">Jatuh Tempo</label>
        <input
          id="due"
          type="date"
          formControlName="dueDate"
          [attr.aria-invalid]="form.hasError('dueBeforeIssue')"
          aria-describedby="due-err"
        />
        @if (
          form.hasError("dueBeforeIssue") &&
          (form.controls.dueDate.touched || form.controls.issueDate.dirty)
        ) {
          <span id="due-err" role="alert">Jatuh tempo tidak boleh sebelum tanggal terbit</span>
        }
      </div>

      <fieldset formArrayName="items">
        <legend>Daftar Item</legend>
        @for (itemGroup of form.controls.items.controls; track itemGroup; let idx = $index) {
          <div [formGroupName]="idx">
            <input
              [attr.aria-label]="'SKU item ' + (idx + 1)"
              placeholder="SKU"
              formControlName="sku"
              [attr.aria-invalid]="itemGroup.controls.sku.invalid && itemGroup.controls.sku.touched"
            />
            <input
              [attr.aria-label]="'Jumlah item ' + (idx + 1)"
              type="number"
              formControlName="qty"
              [attr.aria-invalid]="itemGroup.controls.qty.invalid && itemGroup.controls.qty.touched"
            />
            <input
              [attr.aria-label]="'Harga item ' + (idx + 1)"
              type="number"
              formControlName="unitPrice"
              [attr.aria-invalid]="itemGroup.controls.unitPrice.invalid && itemGroup.controls.unitPrice.touched"
            />
            <button type="button" (click)="removeItem(idx)" [disabled]="form.controls.items.length === 1">
              Hapus
            </button>
          </div>
        }
        <button type="button" (click)="addItem()">+ Tambah Baris</button>
      </fieldset>

      <!-- Jangan disable tombol hanya karena form.invalid agar submit() bisa memicu markAllAsTouched()! -->
      <button type="submit" [disabled]="invoiceStatus() === 'PENDING' || isSubmitting()">
        {{ isSubmitting() ? "Mengirim..." : "Terbitkan Invoice" }}
      </button>
    </form>
  `,
})
export class InvoiceFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(InvoiceValidationApi);
  private readonly hostEl = inject(ElementRef<HTMLElement>);

  protected readonly isSubmitting = signal(false);

  protected readonly form = this.fb.group(
    {
      invoiceNumber: this.fb.control("", {
        validators: [Validators.required, Validators.minLength(4)],
        asyncValidators: [uniqueInvoiceNoValidator(this.api)],
      }),
      issueDate: this.fb.control("", Validators.required),
      dueDate: this.fb.control("", Validators.required),
      items: this.fb.array([this.createItemGroup()], [Validators.minLength(1)]),
    },
    { validators: [dateRangeValidator] }
  );

  // Jembatani statusChanges / form.events (v18+) ke Signal agar UI OnPush & Zoneless otomatis refresh!
  protected readonly invoiceStatus = toSignal(this.form.controls.invoiceNumber.statusChanges, {
    initialValue: this.form.controls.invoiceNumber.status,
  });

  private createItemGroup() {
    return this.fb.group({
      sku: this.fb.control("", [Validators.required, Validators.minLength(2)]),
      qty: this.fb.control(1, [Validators.required, Validators.min(1)]),
      unitPrice: this.fb.control(10_000, [Validators.required, Validators.min(1)]),
    });
  }

  protected addItem(): void {
    this.form.controls.items.push(this.createItemGroup());
  }

  protected removeItem(index: number): void {
    this.form.controls.items.removeAt(index);
  }

  protected submit(): void {
    if (this.form.pending) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // Fokus otomatis ke field error pertama demi aksesibilitas
      const firstInvalid = this.hostEl.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]');
      firstInvalid?.focus();
      return;
    }
    // getRawValue() memastikan field yang sedang disabled juga ikut terbaca secara type-safe
    const payload = this.form.getRawValue();
    console.info("Payload siap kirim:", payload);
  }
}
```

> **Unified `AbstractControl.events` (Angular v18+/v19+) & Signal Forms**: Selain `statusChanges`, Angular menyediakan `control.events` yang memancarkan `ValueChangeEvent`, `StatusChangeEvent`, `TouchedChangeEvent`, `FormSubmittedEvent`, dan `FormResetEvent` dalam satu stream (dapat dihubungkan ke `toSignal()`). Ekosistem Angular juga tengah mengeksplorasi API **Signal Forms** masa depan untuk mengurangi boilerplate CVA.

### 2.2 Custom Input Design System dengan `ControlValueAccessor` (CVA)

Saat membangun komponen custom Angular seperti `<app-currency-input inputId="amt" formControlName="amount" />` atau `<app-date-picker />`, komponen tersebut harus mengimplementasikan interface **`ControlValueAccessor`** agar terhubung mulus ke Angular Reactive Forms maupun Template-Driven Forms (termasuk propagasi state `disabled`, `touched`, dan `setValue`).

```typescript
// currency-input.component.ts — Sinkron DOM langsung (anti desync huruf) & mendukung nilai 0 serta inputId
import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from "@angular/core";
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
      [id]="inputId() || null"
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
  readonly inputId = input<string>("");
  protected readonly displayValue = signal("");
  protected readonly isDisabled = signal(false);

  private onChange: (val: number | null) => void = () => {};
  protected onTouched: () => void = () => {};

  writeValue(value: number | null): void {
    const validNum = typeof value === "number" && !Number.isNaN(value);
    this.displayValue.set(validNum ? value.toLocaleString("id-ID") : "");
  }

  registerOnChange(fn: (val: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.isDisabled.set(disabled);
  }

  protected onUserInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const rawDigits = inputEl.value.replace(/\D/g, "");
    const numeric = rawDigits !== "" ? Number(rawDigits) : null;
    const formatted = numeric !== null ? numeric.toLocaleString("id-ID") : "";

    // Sinkronkan DOM langsung agar huruf non-angka (mis. "abc") langsung terhapus meski Signal sama!
    inputEl.value = formatted;
    this.displayValue.set(formatted);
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
