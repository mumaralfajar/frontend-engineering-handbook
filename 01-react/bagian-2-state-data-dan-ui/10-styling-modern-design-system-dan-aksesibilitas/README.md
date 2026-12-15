# Modul 10 · Styling modern, design system & aksesibilitas

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±4 jam
>
> **Prasyarat:** [Modul 09 · Integrasi API, caching & anti-corruption layer](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md), [WCAG](../../../05-lampiran/glosarium.md#wcag), Node.js `>= 26`, dan pnpm `>= 10`

Membangun konsol operasional **AntreRapi** (`PT Antre Rapi Nusantara`) yang cepat dan dapat diakses oleh semua resepsionis membutuhkan lebih dari sekadar menempelkan class utility di JSX. Tanpa design token terpusat dan penyelesai konflik class, tampilan tombol cepat melenceng saat dikustomisasi. Di sisi aksesibilitas, modal dialog atau toolbar slot tanpa [focus trap](../../../05-lampiran/glosarium.md#focus-trap) dan [roving tabindex](../../../05-lampiran/glosarium.md#roving-tabindex) akan memutus navigasi pengguna keyboard.

Modul ini membahas **Tailwind CSS 4.3** berbasis CSS-first (token `@theme`), penggabungan class bebas konflik (`clsx` + `tailwind-merge` + `class-variance-authority`), komponen [Headless UI](../../../05-lampiran/glosarium.md#headless-ui) **Radix UI** dengan pola kepemilikan kode ala shadcn/ui, praktik **WCAG 2.2 AA** nyata, serta perbandingan **CSS-in-JS runtime** pada codebase legacy.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengonfigurasi **Tailwind CSS 4.3** secara CSS-first (`@import "tailwindcss";` dan `@theme`) di atas Vite 8 tanpa file konfigurasi JS besar.
2. Membangun helper `cn()` (`clsx` + `tailwind-merge`) dan varian komponen memakai `cva` agar prop `className` dari pemanggil selalu menang secara deterministik.
3. Mengomposisikan komponen headless **Radix UI Dialog** menjadi dialog konfirmasi bergaya Tailwind dengan focus trap, Escape-to-close, dan pengumuman `aria-live`.
4. Mengimplementasikan navigasi keyboard **roving tabindex** (`ArrowRight`, `ArrowLeft`, `Home`, `End`) serta memverifikasi rasio kontras warna WCAG 2.2 AA (`>= 4.5:1`).
5. Menjelaskan alasan performa mengapa codebase modern meninggalkan **CSS-in-JS runtime** (`styled-components` / Emotion).

---

## Konsep

```mermaid
flowchart LR
    A["Tailwind 4.3 @theme Tokens"] --> B["cn() = clsx + twMerge + cva"]
    B --> C["Komponen UI Milik Sendiri (ala shadcn/ui)"]
    D["Radix UI Primitives (Focus Trap & ARIA)"] --> C
    E["Roving Tabindex (Arrow / Home / End)"] --> C
```

### Masalah yang diselesaikan

Ada tiga masalah klasik pada design system tim frontend. Pertama, penggabungan string class Tailwind mentah (`"px-4 " + props.className`) membiarkan urutan stylesheet CSS menentukan pemenang secara acak. Kedua, menulis modal dialog dari nol sering melupakan pengembalian fokus ke tombol pemicu saat modal ditutup, focus trap `Tab`, dan penutupan via `Escape`. Ketiga, menempatkan `tabIndex={0}` di semua tombol toolbar memaksa pengguna keyboard menekan `Tab` puluhan kali untuk melewati satu kelompok tombol.

### 1. Tailwind CSS 4.3 CSS-First & Pencegahan Konflik (`cn` + `cva`)

Tailwind CSS v4 beralih ke konfigurasi **CSS-first** melalui plugin `@tailwindcss/vite` dan direktif `@theme` di file CSS utama (`src/styles.css`). Token semantik seperti `--color-brand-primary` langsung tersedia sebagai utility class `bg-brand-primary`.

Untuk komponen reusable ala shadcn/ui, padukan dua alat:

- **`cva` (`class-variance-authority`)** mendefinisikan matriks varian (`variant: primary | secondary | danger`, `size: sm | md`) beserta nilai default.
- **`cn()` (`twMerge(clsx(...))`)** menghapus class Tailwind yang saling bertabrakan dari sisi utilitas—misalnya `cn('px-4 py-2', 'px-6')` menghasilkan `'py-2 px-6'`. Di React 19, komponen tombol juga menerima `ref` langsung sebagai prop biasa tanpa perlu pembungkus `forwardRef`.

### 2. Komponen Headless Radix UI & Kepemilikan Kode

Alih-alih mengimpor library UI raksasa yang sulit dikustomisasi, pola shadcn/ui menaruh komponen headless seperti `@radix-ui/react-dialog` di folder kode proyek sendiri (`src/components/`). Radix menangani perilaku aksesibilitas yang rumit (portal DOM, focus trap, pengembalian fokus saat tutup, `aria-labelledby`, `aria-describedby`, dan tombol `Escape`), sementara tim memegang penuh markup dan styling Tailwind-nya.

### 3. Aksesibilitas WCAG 2.2 AA: Roving Tabindex & Kontras

Pada kelompok kontrol horizontal seperti pemilih slot AntreRapi (`09:00`, `10:00`, `11:00`, `13:00`), pola **roving tabindex** menjaga agar hanya item terpilih yang memiliki `tabIndex={0}`, sementara item lainnya memiliki `tabIndex={-1}`. Saat pengguna menekan `ArrowRight`, `ArrowLeft`, `Home`, atau `End`, fokus berpindah langsung antar-slot, sedangkan menekan `Tab` langsung melompati seluruh grup menuju tombol **Konfirmasi slot**. Selain itu, rasio kontras warna teks normal harus mencapai minimal `4.5:1` berdasarkan [relative luminance](../../../05-lampiran/glosarium.md#relative-luminance).

### Legacy Bridge Note

Pada aplikasi React generasi 2018–2022, styling sering memakai **CSS-in-JS runtime** seperti `styled-components` atau Emotion:

```tsx
// Pseudo-code, tidak untuk dijalankan
const PrimaryBtn = styled.button`
  background: ${(props) => (props.$danger ? '#b91c1c' : '#0f172a')};
  padding: 8px 16px;
`;
```

Library tersebut menyuntikkan tag `<style>` secara dinamis di browser saat render berjalan, menambah ukuran bundle JavaScript, serta tidak kompatibel mulus dengan React Server Components maupun Concurrent rendering tanpa konfigurasi ekstra. Tailwind CSS 4.3 memindahkan seluruh resolusi class dan design token ke waktu build sehingga runtime CSS-in-JS menjadi nol kilobyte.

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m10-design-system-a11y`) memadukan Tailwind CSS 4.3, `cva` + `cn`, roving tabindex, dan Radix UI Dialog.

### Langkah 1 · Design Tokens `@theme` & Helper `cn` + `Button`

```css
/* File: src/styles.css */
@import "tailwindcss";

@theme {
  --color-brand-primary: #0f172a;
  --color-brand-surface: #f8fafc;
  --color-danger: #b91c1c;
  --color-success: #15803d;
}

body {
  background-color: var(--color-brand-surface);
  color: var(--color-brand-primary);
  font-family: system-ui, -apple-system, sans-serif;
}
```

```tsx
// File: src/components/ui/button.tsx
// ...
const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-brand-primary text-white hover:bg-slate-800',
        secondary: 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100',
        danger: 'bg-danger text-white hover:bg-red-800',
      },
      size: {
        sm: 'px-3 py-1.5 text-sm',
        md: 'px-4 py-2 text-base',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);
```

### Langkah 2 · Roving Tabindex untuk Toolbar Slot

```tsx
// File: src/components/slot-roving-toolbar.tsx
// ...
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % SLOT_CHOICES.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + SLOT_CHOICES.length) % SLOT_CHOICES.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = SLOT_CHOICES.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const targetSlot = SLOT_CHOICES[nextIndex];
    if (targetSlot) {
      onSelect(targetSlot);
      buttonRefs.current[nextIndex]?.focus();
    }
  }
```

### Langkah 3 · Modal Konfirmasi Radix UI + `aria-live`

```tsx
// File: src/components/confirm-booking-dialog.tsx
// ...
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>
          <Button variant="primary">Konfirmasi slot {selectedSlot.id}</Button>
        </Dialog.Trigger>

        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-slate-950/50" />
          <Dialog.Content className="fixed top-1/2 left-1/2 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-slate-200 bg-white p-6 shadow-xl focus:outline-none">
            <Dialog.Title className="text-lg font-semibold text-slate-900">
              Konfirmasi reservasi AntreRapi
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-slate-700">
              Pastikan pelanggan siap check-in pada slot {selectedSlot.label} dengan tarif{' '}
              {formatRupiah(selectedSlot.priceRupiah)}.
            </Dialog.Description>
```

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-2-state-data-dan-ui/10-styling-modern-design-system-dan-aksesibilitas/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 10 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah menghapus `outline` fokus (`outline-none`) pada elemen interaktif tanpa menyediakan indikator pengganti yang jelas (`focus-visible:outline-2`). Pengguna navigasi keyboard sangat bergantung pada cincin fokus yang memiliki kontras memadai.

- **Gunakan `cn()` di komponen design system:** Pastikan `className` eksternal selalu ditempatkan sebagai argumen terakhir `cn(variants(...), className)` agar kustomisasi pemanggil tetap menang.
- **Sertakan `Dialog.Title` dan `Dialog.Description`:** Radix UI otomatis menghubungkannya ke `aria-labelledby` dan `aria-describedby`.
- **Verifikasi kontras token warna:** Pastikan warna teks normal memenuhi minimal `4.5:1` terhadap warna latar di `@theme`.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menggunakan `<div onClick={...}>` sebagai tombol pemilih slot atau penutup modal menghilangkan dukungan keyboard (`Enter`/`Space`), role semantik untuk pembaca layar, dan atribut `disabled`.

### 1. Menggabungkan class Tailwind dengan template literal mentah

```tsx
// Pseudo-code, tidak untuk dijalankan
<button className={`px-4 py-2 ${props.className}`} /> // px-2 di props bisa kalah oleh urutan CSS!
```

**Akibatnya:** Kustomisasi spacing atau warna dari pemanggil gagal bekerja secara acak. **Perbaikannya:**

```tsx
// Kode benar: twMerge menyelesaikan konflik class deterministik
<button className={cn('px-4 py-2', props.className)} />
```

### 2. Membuat `<div>` klik tanpa semantik tombol maupun roving tabindex

```tsx
// Pseudo-code, tidak untuk dijalankan
<div onClick={() => selectSlot(slot)}>{slot.label}</div>
```

**Akibatnya:** Tidak dapat dijangkau tombol `Tab` maupun panah keyboard dan tidak terbaca sebagai kontrol pilihan oleh screen reader. **Perbaikannya:**

```tsx
// Kode benar: button semantik di dalam radiogroup dengan roving tabindex
<button type="button" role="radio" aria-checked={isSelected} tabIndex={isSelected ? 0 : -1}>
  {slot.label}
</button>
```

---

## Di dunia nyata

Tim produk SaaS modern jarang memakai komponen CSS-in-JS berat atau menulis ulang logika focus trap dari nol. Kombinasi **Tailwind CSS 4.3**, token `@theme`, `cva`/`tailwind-merge`, dan primitif **Radix UI** mempercepat pengembangan antrean maupun kalender jadwal AntreRapi sekaligus memenuhi audit aksesibilitas WCAG 2.2 AA.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Buat helper `getStatusBadgeClass` memakai `cva` dan `twMerge(clsx(...))` untuk status antrean (`waiting | checkedIn | cancelled`) (`solusi/latihan-1/`).
   - *Kriteria selesai:* Override `px-4 bg-emerald-200` menggantikan `px-2.5` dan `bg-green-100` dengan bersih di `pnpm test`.
2. **[Dasar]** Implementasikan fungsi `contrastRatio` dan `meetsWcagAaNormalText` berdasarkan relative luminance sRGB (`solusi/latihan-2/`).
   - *Kriteria selesai:* `#0f172a` di atas `#f8fafc` lulus (`> 15`), sedangkan `#cbd5e1` di atas `#ffffff` ditolak (`false`).
3. **[Menengah]** Bangun `RovingSlotGroup` dengan navigasi `ArrowRight`/`ArrowLeft` pada `role="radiogroup"` (`solusi/latihan-3/`).
   - *Kriteria selesai:* `tabIndex={0}` dan `document.activeElement` berpindah sesuai tombol panah dan wrap ke ujung grup.
4. **[Tantangan]** Implementasikan `CancelBookingDialog` berbasis `@radix-ui/react-dialog` lengkap dengan penutupan `Escape` dan pengumuman `role="status"` (`solusi/latihan-4/`).
   - *Kriteria selesai:* Dialog terbuka dengan `role="dialog"`, tertutup saat `Escape`, dan menampilkan status pembatalan saat dikonfirmasi.

---

## Ringkasan

- Gunakan **Tailwind CSS 4.3** (`@theme`) bersama **`cn()` (`clsx` + `twMerge`)** dan **`cva`** untuk design system bebas konflik class.
- Gunakan komponen headless **Radix UI** (`@radix-ui/react-dialog`) agar modal memenuhi focus trap, penutupan `Escape`, pengembalian fokus ke pemicu, dan relasi ARIA WCAG 2.2 AA.
- Terapkan **roving tabindex** (`ArrowRight`/`ArrowLeft`/`ArrowUp`/`ArrowDown`/`Home`/`End`) pada toolbar atau kelompok slot agar navigasi keyboard cepat dan intuitif.
- Pastikan seluruh kontrol interaktif memiliki indikator `:focus-visible` yang jelas serta rasio kontras teks normal minimal `4.5:1`.

---

## Referensi resmi

- [Tailwind CSS v4 Documentation (`@theme`)](https://tailwindcss.com/docs/theme)
- [Radix UI Dialog Primitives](https://www.radix-ui.com/primitives/docs/components/dialog)
- [W3C ARIA Authoring Practices · Roving Tabindex](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/#kbd_roving_tabindex)
- [WCAG 2.2 Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M2):

- [ ] Token `@theme` Tailwind CSS 4.3, `cn()`, dan komponen headless Radix Dialog terpasang pada modal konfirmasi/reschedule.
- [ ] Pemilih slot jadwal mendukung navigasi keyboard panah/Home/End (roving tabindex) dan lulus kontras WCAG 2.2 AA (`>= 4.5:1`).

---

← [09 · Integrasi API, caching & anti-corruption layer](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [11 · Real-time UI: SSE, WebSocket & backpressure](../11-realtime-ui-sse-websocket-dan-backpressure/README.md) →
