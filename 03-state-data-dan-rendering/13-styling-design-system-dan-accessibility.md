# Bab 13: Styling, Design System & Accessibility (A11y)

> **Bagian:** 03 — State, Data Layer, UI & Rendering Lanjut | **Level:** Menengah → Architect | **Prasyarat:** [Bab 05](../02-core-side-by-side/05-arsitektur-komponen-dan-template.md) | **Estimasi Baca:** 45 menit

[Daftar Isi](../README.md) | [← Bab 12: Integrasi API, Realtime & Backend](./12-integrasi-api-realtime-dan-backend.md) | [Bab Berikutnya: SSR, Meta-Framework & Performa Web →](./14-ssr-meta-framework-dan-performa-web.md)

---

## Mengapa Styling & A11y Harus Dirancang sebagai Sistem, Bukan Tambalan?

Di awal proyek, menulis CSS ad-hoc terasa cepat. Namun setelah 6 bulan dan 80 halaman fitur, tanpa **Design System** dan standar **Accessibility (WCAG 2.2 AA)**, aplikasi mengalami: warna tombol berbeda-beda di tiap modul, mode gelap rusak, dialog modal tidak bisa ditutup dengan tombol `Escape`, serta perubahan 1 komponen library pihak ketiga merusak tata letak seluruh produk.

Arsitektur UI modern memisahkan sistem visual menjadi tiga lapis:
1. **Design Tokens** (variabel CSS semantik untuk warna, tipografi, spasi, radius, shadow).
2. **Headless Primitives** (logika perilaku kompleks seperti keyboard navigation, focus trap, collision positioning dropdown, dan ARIA state — tanpa mengikat gaya visual).
3. **Styled Design System Components** (lapisan merek perusahaan di atas primitives menggunakan Tailwind CSS, CSS Modules, atau Angular Material M3).

```mermaid
flowchart LR
    PT["1. Primitive Tokens (--blue-600: #2563eb)"] --> ST["2. Semantic Tokens (--color-action-primary)"]
    ST --> CT["3. Component Tokens (--btn-bg-hover)"]
    CT --> HL["4. Headless UI Primitives (Radix / React Aria / Angular CDK)"]
    HL --> DS["5. Branded Design System (Button, Modal, DataTable)"]
```

---

## 1. Design Tokens & Arsitektur Styling Modern

### Hierarki Primitive vs Semantic Tokens

Jangan pernah memakai warna mentah seperti `#2563EB` atau `bg-blue-600` langsung di puluhan komponen bisnis. Bungkus di dalam **Semantic CSS Custom Properties** sehingga mendukung Light Mode, Dark Mode, dan Multi-Tenant White-Labeling dengan hanya mengganti atribut `data-theme="dark"` pada `<html>`.

```css
/* tokens.css — Dipakai bersama baik di proyek React maupun Angular */
@layer tokens {
  :root {
    /* Primitive */
    --palette-slate-950: #090d16;
    --palette-slate-50: #f8fafc;
    --palette-indigo-600: #4f46e5;
    --palette-red-600: #dc2626;

    /* Semantic */
    --surface-canvas: var(--palette-slate-50);
    --text-primary: var(--palette-slate-950);
    --action-primary-bg: var(--palette-indigo-600);
    --status-danger: var(--palette-red-600);
    --radius-md: 0.5rem;
  }

  [data-theme="dark"] {
    --surface-canvas: #0b1120;
    --text-primary: #f1f5f9;
    --action-primary-bg: #6366f1;
  }
}
```

### Tailwind CSS v4 & Class Variance Authority (CVA)

Tailwind CSS tetap populer di React dan semakin banyak dipakai di Angular (sering berdampingan dengan Angular Material via `@layer` agar tidak bentrok spesifisitas). Untuk mengelola varian komponen Design System (`variant`, `size`, `disabled`), pola standar di TS adalah **CVA (`class-variance-authority`)**: deklaratif, type-safe, dan bebas dari kondisi string berantakan.

---

## 2. Implementasi React 19+: Radix UI / shadcn/ui + Tailwind + CVA

Ekosistem React modern beralih dari library monolitik (di mana tim berjuang menimpa CSS internal vendor) menuju **Headless Primitives** (**Radix UI** atau **React Aria**) yang digabungkan dengan kode komponen milik sendiri (**shadcn/ui** model — *copy & own the source code* ke repo internal sehingga tim punya kontrol 100% atas styling dan aksesibilitas).

```tsx
// Button.tsx — Design System Button dengan CVA + React 19 direct ref prop
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes, Ref } from "react";

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-[var(--radius-md)] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 disabled:pointer-events-none",
  {
    variants: {
      variant: {
        primary: "bg-[var(--action-primary-bg)] text-white hover:opacity-90",
        danger: "bg-[var(--status-danger)] text-white hover:opacity-90",
        ghost: "bg-transparent text-[var(--text-primary)] hover:bg-black/5",
      },
      size: {
        sm: "h-8 px-3 text-sm",
        md: "h-10 px-4 text-base",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  ref?: Ref<HTMLButtonElement>; // React 19: tanpa forwardRef
}

export function Button({ variant, size, className = "", ref, type = "button", ...props }: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={`${buttonVariants({ variant, size })} ${className}`}
      {...props}
    />
  );
}
```

```tsx
// ConfirmDialog.tsx — Menggunakan Radix Dialog Primitive untuk A11y Focus Trap & Escape Key otomatis
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "./Button";

export function ConfirmDialog({
  title,
  description,
  onConfirm,
}: {
  title: string;
  description: string;
  onConfirm: () => void;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button variant="danger">Hapus Akun</Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-lg bg-[var(--surface-canvas)] p-6 shadow-xl">
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm">{description}</Dialog.Description>
          <div className="mt-4 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="ghost">Batal</Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button variant="danger" onClick={onConfirm}>Ya, Hapus</Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
```

---

## 3. Implementasi Angular v19+: Angular CDK & Angular Material M3 (Plus Spartan UI)

Keunggulan rahasia Angular dibanding hampir semua ekosistem lain adalah **`@angular/cdk` (Component Dev Kit)** resmi yang dipelihara langsung oleh tim Angular. CDK menyediakan primitif aksesibilitas dan UI tingkat enterprise tanpa memaksakan tema visual Material:
- **`@angular/cdk/a11y`**: `FocusTrap`, `LiveAnnouncer`, `FocusMonitor`, `ListKeyManager`.
- **`@angular/cdk/overlay`**: Portal & smart positioning untuk dropdown, tooltip, modal yang otomatis membalik arah bila mentok tepi viewport.
- **`@angular/cdk/scrolling`**: Virtual scrolling untuk puluhan ribu baris data.
- **`@angular/cdk/drag-drop`**, **`@angular/cdk/table`**, **`@angular/cdk/dialog`**.

Untuk aplikasi yang butuh komponen siap pakai berstandar enterprise, **Angular Material (Material 3 / M3)** memanfaatkan design tokens CSS variables modern (`@include mat.theme(...)`), sementara tim yang menginginkan pengalaman ala *shadcn/ui* di Angular dapat memakai **Spartan UI (`spartan/ng`)** yang dibangun di atas Angular CDK + Signals + Tailwind!

```typescript
// accessible-modal.component.ts — Contoh pemakaian Angular CDK A11y (CdkTrapFocus + LiveAnnouncer)
import { A11yModule, LiveAnnouncer } from "@angular/cdk/a11y";
import { ChangeDetectionStrategy, Component, inject, input, output } from "@angular/core";

@Component({
  selector: "app-accessible-modal",
  imports: [A11yModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    "(keydown.escape)": "closed.emit()",
  },
  template: `
    @if (isOpen()) {
      <div class="backdrop" (click)="closed.emit()">
        <div
          class="dialog-panel"
          role="dialog"
          aria-modal="true"
          [attr.aria-labelledby]="titleId"
          cdkTrapFocus
          [cdkTrapFocusAutoCapture]="true"
          (click)="$event.stopPropagation()"
        >
          <h2 [id]="titleId">{{ title() }}</h2>
          <ng-content />
          <div class="actions">
            <button type="button" (click)="confirm()">Konfirmasi</button>
            <button type="button" (click)="closed.emit()">Tutup</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AccessibleModalComponent {
  readonly isOpen = input.required<boolean>();
  readonly title = input.required<string>();
  readonly closed = output<void>();
  readonly confirmed = output<void>();

  private readonly announcer = inject(LiveAnnouncer);
  protected readonly titleId = `modal-title-${Math.random().toString(36).slice(2, 8)}`;

  protected async confirm(): Promise<void> {
    await this.announcer.announce("Aksi berhasil dikonfirmasi", "polite");
    this.confirmed.emit();
  }
}
```

---

## 4. Membangun Internal Design System & Storybook

Ketika perusahaan memiliki lebih dari 2 aplikasi (atau tim React dan Angular berdampingan):
1. **Multi-Framework Token Sharing**: Publikasikan *Design Tokens* dalam format JSON (Style Dictionary) yang meng-output file CSS Variables (`tokens.css`) serta preset Tailwind agar aplikasi React dan Angular tetap seragam secara visual.
2. **Storybook**: Wajib untuk mengembangkan komponen UI secara terisolasi (*Component-Driven Development*), mendokumentasikan semua varian & edge cases (`loading`, `empty`, `text overflow 200 karakter`, `error`), dan menjalankan **Accessibility Addon (`@storybook/addon-a11y` / axe-core)** plus **Interaction Tests** langsung di browser nyata.
3. **API Ergonomics**: Jangan membuat 15 boolean props saling bertabrakan (`isPrimary`, `isSecondary`, `isOutline`, `isDanger`). Gunakan union enum (`variant: "primary" | "secondary" | "danger"`), dan hindari membocorkan class CSS internal sebagai kontrak publik.

---

## 5. Checklist Production Accessibility (WCAG 2.2 AA)

| Aspek A11y | Implementasi Wajib di Production |
| :--- | :--- |
| **Keyboard Navigation** | Semua aksi dapat dioperasikan hanya dengan `Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`, dan Arrow Keys (pada menu/tablist). Fokus outline (`:focus-visible`) **dilarang dihapus** (`outline: none` tanpa pengganti adalah pelanggaran WCAG!). |
| **Focus Management Modal** | Saat modal terbuka, fokus otomatis masuk ke dalam modal (*Focus Trap*); saat modal tertutup, fokus **wajib kembali** ke tombol pemicu sebelumnya (*Focus Restoration*). |
| **Dynamic Announcements (`aria-live`)** | Notifikasi toast, hasil pencarian filter, dan jumlah item baru diumumkan lewat `aria-live="polite"` (atau `LiveAnnouncer` di Angular CDK). Pesan error kritis memakai `role="alert"`. |
| **Route Change Announcement** | Pada SPA, berpindah halaman tidak me-reload tab. Perbarui `<title>` dokumen secara dinamis dan sediakan skip-link ("Lewati ke konten utama") serta reset fokus ke heading utama (`h1`). |
| **Motion & Contrast** | Kontras teks minimal **4.5:1** (normal) dan **3:1** (teks besar/ikon). Hormati preferensi OS pengguna dengan `@media (prefers-reduced-motion: reduce)` untuk mematikan animasi berat. |

---

## 6. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Menghapus Focus Ring & Mematikan Scroll/Escape Secara Manual Tanpa Focus Trap

```css
/* BAD: Menghilangkan outline fokus demi "estetika", membutakan pengguna keyboard! */
button:focus,
input:focus {
  outline: none;
}

/* GOOD: Hilangkan hanya ring saat klik mouse, tetapi PERTAHANKAN ring kontras tinggi saat navigasi keyboard */
button:focus-visible,
input:focus-visible {
  outline: 2px solid var(--action-primary-bg);
  outline-offset: 2px;
}
```

### Kasus 2: Membangun Dropdown/Modal Sendiri Tanpa Library Primitif (Z-Index & Clipping Bug)

```tsx
// BAD: Membuat modal/dropdown dengan `position: absolute; z-index: 9999` di dalam container `overflow: hidden`
// Hasilnya terpotong oleh parent card, tidak punya focus trap, dan salah posisi di tepi layar!

// GOOD: Selalu gunakan Portal + Focus Trap + Collision Detection
// React -> Radix UI / React Aria / Floating UI
// Angular -> @angular/cdk/overlay & @angular/cdk/a11y (CdkTrapFocus)
```

---

## 7. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **React Legacy**: Era 2017–2021 didominasi **Runtime CSS-in-JS** (`styled-components`, `@emotion/styled`). Di era **React Server Components (Next.js App Router)**, runtime CSS-in-JS bermasalah karena memaksa komponen menjadi Client Component dan menyuntikkan `<style>` di runtime. Ekosistem modern beralih ke **zero-runtime CSS** (Tailwind CSS, CSS Modules, Panda CSS, Vanilla Extract).
- **Angular Legacy**: Angular Material v14 ke bawah menggunakan implementasi custom sebelum bermigrasi ke **MDC (Material Design Components)** di v15 dan **Material 3 Tokens** di v18–v19+. Jika meng-upgrade aplikasi Angular lama, bersiaplah memperbaiki selector CSS yang dulu menembus class internal `.mat-form-field` memakai `::ng-deep` (yang kini *deprecated* dan harus digantikan oleh Design Tokens resmi M3).

---

## 8. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Strategi Component Library — "Buy Ready-Made" vs "Headless + Own Code"

| Opsi Strategi UI | Contoh di React | Contoh di Angular | Cocok Untuk | Trade-off & Konsekuensi |
| :--- | :--- | :--- | :--- | :--- |
| **1. Ready-Made Suite (Opini Tinggi)** | MUI (Material UI), Ant Design | **Angular Material (M3)**, PrimeNG | Dashboard B2B/ERP internal di mana kecepatan delivery dan konsistensi tabel/form jauh lebih penting daripada keunikan visual merek. | Sangat cepat di awal, tetapi kustomisasi desain di luar pakem vendor sering memakan waktu ekstra. |
| **2. Headless Primitives + Tailwind (Copy/Own)** | **Radix UI / React Aria + shadcn/ui** | **Angular CDK + Tailwind / Spartan UI** | Produk consumer-facing dengan identitas visual khas, *Design System* perusahaan jangka panjang, dan kebutuhan kontrol bundle maksimal. | Butuh investasi awal tim untuk merakit dan mendokumentasikan komponen di Storybook, namun bebas dari *vendor lock-in*. |

---

## 9. Cek Pemahaman & Mini-Challenge

1. **A11y Diagnosis**: Mengapa menggunakan `div` dengan `onClick` dan hanya mengandalkan CSS `z-index: 999` untuk membuat popup dialog gagal memenuhi WCAG 2.2 AA? Sebutkan 3 fitur yang otomatis kamu dapatkan saat memakai Radix Dialog (React) atau Angular CDK Dialog/Overlay.
2. **Design Tokens**: Apa dampak negatif langsung jika pengembang menulis class `bg-blue-700` secara langsung di 400 tempat alih-alih memakai semantic token seperti `bg-[var(--action-primary-bg)]` saat perusahaan meminta penambahan Dark Mode atau mode High-Contrast?
3. **Mini-Challenge**: Rancang komponen `ToastNotification` dengan region `aria-live="polite"`, tombol close yang bisa dijangkau keyboard, serta animasi yang otomatis nonaktif bila sistem operasi pengguna mengaktifkan *Reduced Motion* — baik di React maupun Angular.

---

[Daftar Isi](../README.md) | [← Bab 12: Integrasi API, Realtime & Backend](./12-integrasi-api-realtime-dan-backend.md) | [Bab Berikutnya: SSR, Meta-Framework & Performa Web →](./14-ssr-meta-framework-dan-performa-web.md)
