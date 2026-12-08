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
/* styles/app.css — Design Tokens + Tailwind CSS v4 (CSS-First Configuration) */
@layer tokens, theme, base, components, utilities;

@import "tailwindcss";

/* Aktifkan dark variant berbasis atribut data-theme pada Tailwind v4 */
@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

@layer tokens {
  :root {
    --palette-slate-950: #090d16;
    --palette-slate-50: #f8fafc;
    --palette-indigo-600: #4f46e5;
    --palette-red-600: #dc2626;

    --surface-canvas: var(--palette-slate-50);
    --surface-hover: rgba(9, 13, 22, 0.06);
    --text-primary: var(--palette-slate-950);
    --action-primary-bg: var(--palette-indigo-600);
    --status-danger: var(--palette-red-600);
    --radius-md: 0.5rem;
  }

  [data-theme="dark"] {
    color-scheme: dark; /* Pastikan scrollbar & input native browser ikut gelap */
    --surface-canvas: #0b1120;
    --surface-hover: rgba(241, 245, 249, 0.1);
    --text-primary: #f1f5f9;
    --action-primary-bg: #6366f1;
    --status-danger: #f87171; /* Kontras aman WCAG AA di atas latar gelap */
  }
}

/* Mapping token ke utility Tailwind v4 (`bg-action-primary`, `text-primary`, `rounded-md`) */
@theme {
  --color-surface-canvas: var(--surface-canvas);
  --color-surface-hover: var(--surface-hover);
  --color-text-primary: var(--text-primary);
  --color-action-primary: var(--action-primary-bg);
  --color-status-danger: var(--status-danger);
  --radius-md: var(--radius-md);
}
```

### Tailwind CSS v4 & Class Variance Authority (CVA)

Tailwind CSS v4 beralih ke konfigurasi *CSS-first* via `@theme` dan `@custom-variant`, sehingga token CSS langsung menjadi utility class semantik (`bg-action-primary`). Untuk mengelola varian komponen Design System (`variant`, `size`), gabungkan **CVA (`class-variance-authority`)** dengan `tailwind-merge` agar class override dari consumer (`className="h-12"`) tidak bentrok dengan varian default.

---

## 2. Implementasi React 19+: Radix UI / shadcn/ui + Tailwind v4 + CVA

Ekosistem React modern beralih dari library monolitik (di mana tim berjuang menimpa CSS internal vendor) menuju **Headless Primitives** (**Radix UI** atau **React Aria**) yang digabungkan dengan kode komponen milik sendiri (**shadcn/ui** model — *copy & own the source code* ke repo internal sehingga tim punya kontrol 100% atas styling dan aksesibilitas).

```tsx
// Button.tsx — Design System Button dengan CVA + tailwind-merge (cn) + React 19 ComponentProps
import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-primary disabled:opacity-50 disabled:pointer-events-none",
  {
    variants: {
      variant: {
        primary: "bg-action-primary text-white hover:opacity-90",
        danger: "bg-status-danger text-white hover:opacity-90",
        ghost: "bg-transparent text-text-primary hover:bg-surface-hover",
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

export type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
```

```tsx
// ConfirmDialog.tsx — Radix Dialog terkontrol + Async Confirm + Loading State
import * as Dialog from "@radix-ui/react-dialog";
import { useState, type ReactNode } from "react";
import { Button } from "./Button";

export function ConfirmDialog({
  title,
  description,
  trigger,
  onConfirm,
}: {
  title: string;
  description: string;
  trigger: ReactNode;
  onConfirm: () => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      await onConfirm();
      setOpen(false); // Tutup HANYA setelah mutasi async berhasil!
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg bg-surface-canvas p-6 shadow-xl">
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="sm" aria-label="Tutup dialog" disabled={isSubmitting}>
                ✕
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="mt-2 text-sm">{description}</Dialog.Description>
          <div className="mt-4 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="ghost" disabled={isSubmitting}>Batal</Button>
            </Dialog.Close>
            <Button variant="danger" onClick={handleConfirm} disabled={isSubmitting}>
              {isSubmitting ? "Memproses..." : "Ya, Konfirmasi"}
            </Button>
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
// confirm-dialog.component.ts — Menggunakan @angular/cdk/dialog (Portal Overlay, Scroll Lock, FocusTrap & Focus Restore otomatis!)
import { LiveAnnouncer } from "@angular/cdk/a11y";
import { DIALOG_DATA, Dialog, DialogRef } from "@angular/cdk/dialog";
import { ChangeDetectionStrategy, Component, inject } from "@angular/core";

export interface ConfirmDialogData {
  title: string;
  description: string;
}

@Component({
  selector: "app-confirm-dialog-panel",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dialog-panel" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" aria-describedby="dlg-desc">
      <h2 id="dlg-title">{{ data.title }}</h2>
      <p id="dlg-desc">{{ data.description }}</p>
      <div class="actions">
        <button type="button" cdkFocusInitial (click)="dialogRef.close(false)">Batal</button>
        <button type="button" (click)="confirm()">Ya, Konfirmasi</button>
      </div>
    </div>
  `,
})
export class ConfirmDialogPanelComponent {
  protected readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);
  protected readonly data = inject<ConfirmDialogData>(DIALOG_DATA);
  private readonly announcer = inject(LiveAnnouncer);

  protected confirm(): void {
    // Non-blocking announcement agar penutupan dialog tidak tertahan ~100ms
    void this.announcer.announce("Aksi berhasil dikonfirmasi", "polite");
    this.dialogRef.close(true);
  }
}

// Pemakaian di komponen pemanggil (otomatis bebas SSR hydration mismatch & clipping parent overflow!):
// const ref = inject(Dialog).open<boolean>(ConfirmDialogPanelComponent, {
//   data: { title: "Hapus Akun?", description: "Tindakan ini permanen." },
// });
```

---

## 4. Membangun Internal Design System, Storybook & Release Governance

Ketika perusahaan memiliki lebih dari 2 aplikasi (atau tim React dan Angular berdampingan):
1. **Multi-Framework Token Sharing**: Publikasikan *Design Tokens* dalam format JSON (Style Dictionary) yang meng-output file CSS Variables (`tokens.css`) serta preset Tailwind agar aplikasi React dan Angular tetap seragam secara visual.
2. **Storybook 8 (`play` Interaction Test + A11y CI)**: Dokumentasikan seluruh varian (`loading`, `empty`, `error`, overflow) dan jalankan `@storybook/addon-a11y` otomatis di CI:

```tsx
// Button.stories.tsx (Storybook 8 CSF3 + Interaction Test)
import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, userEvent, within } from "@storybook/test";
import { Button } from "./Button";

const meta: Meta<typeof Button> = { component: Button, args: { onClick: fn() } };
export default meta;

export const PrimaryClick: StoryObj<typeof Button> = {
  args: { children: "Simpan", variant: "primary" },
  play: async ({ canvasElement, args }) => {
    const btn = within(canvasElement).getByRole("button", { name: "Simpan" });
    await userEvent.click(btn);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};
```

3. **Versioning & Governance**: Kelola rilis paket UI dengan **Semantic Versioning** + **Changesets** di monorepo, jaga `peerDependencies` (`react`, `@angular/core`) tidak terkunci kaku, umumkan deprecation satu versi mayor sebelumnya, serta jalankan visual regression test (Playwright `toHaveScreenshot()` atau Chromatic).

---

## 5. Checklist Production Accessibility (WCAG 2.2 AA)

| Aspek A11y | Implementasi Wajib di Production |
| :--- | :--- |
| **Keyboard Navigation & Focus Trap** | Semua aksi dapat dioperasikan dengan `Tab`, `Enter`, `Space`, `Escape`, dan Arrow Keys. Pertahankan `:focus-visible`, dan gunakan Portal + Focus Trap + Focus Restoration pada modal. |
| **WCAG 2.2 AA: Target Size (`2.5.8`) & Focus Not Obscured (`2.4.11`)** | Ukuran target klik/sentuh minimal **24×24 CSS px** (ideal **44×44 px** di mobile). Pastikan elemen yang difokus tidak tertutup sticky header/cookie banner (`scroll-margin-top: 5rem`). |
| **WCAG 2.2 AA: Dragging, Redundant Entry & Auth (`2.5.7`, `3.3.7`, `3.3.8`)** | Setiap fitur *drag-and-drop* wajib punya alternatif tombol klik (*pindah naik/turun*); jangan memaksa user mengetik ulang data sama di satu alur; jangan memblokir `paste` / password manager di form login! |
| **Dynamic Announcements (`aria-live`) & Route Focus** | Gunakan `aria-live="polite"` / `LiveAnnouncer` untuk toast/status dan `role="alert"` untuk error kritis; perbarui `<title>` dokumen + sediakan skip-link saat berpindah rute SPA. |
| **Motion & Contrast** | Kontras teks minimal **4.5:1** (normal) dan **3:1** (teks besar/ikon/outline fokus). Hormati `@media (prefers-reduced-motion: reduce)` untuk mematikan animasi berat. |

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
2. **Design Tokens**: Apa dampak negatif langsung jika pengembang menulis class `bg-blue-700` secara langsung di 400 tempat alih-alih memakai semantic token seperti `bg-action-primary` (dari `@theme` / `--action-primary-bg`) saat perusahaan meminta penambahan Dark Mode atau mode High-Contrast?
3. **Mini-Challenge**: Rancang komponen `ToastNotification` dengan region `aria-live="polite"`, tombol close yang bisa dijangkau keyboard, serta animasi yang otomatis nonaktif bila sistem operasi pengguna mengaktifkan *Reduced Motion* — baik di React maupun Angular.

---

[Daftar Isi](../README.md) | [← Bab 12: Integrasi API, Realtime & Backend](./12-integrasi-api-realtime-dan-backend.md) | [Bab Berikutnya: SSR, Meta-Framework & Performa Web →](./14-ssr-meta-framework-dan-performa-web.md)
