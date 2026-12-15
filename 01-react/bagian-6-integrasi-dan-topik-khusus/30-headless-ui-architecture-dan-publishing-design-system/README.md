# Modul 30 · Headless UI Architecture & Publishing Design System

**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai aksesibilitas WCAG 2.2 AA (Modul 10 & 11) dan monorepo tooling (Modul 20).

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Merancang API komponen [Headless UI](../../../05-lampiran/glosarium.md#headless-ui) yang mendukung mode controlled dan uncontrolled secara konsisten melalui `useControllableState`.
2. Menerapkan pola polimorfik `Slot` (`asChild`) serta atribut `data-state` dan navigasi keyboard [roving tabindex](../../../05-lampiran/glosarium.md#roving-tabindex) yang aksesibel.
3. Mengonfigurasi `package.json` paket design system ESM siap tree-shaking (`"sideEffects": false`, `exports` dengan `types` dan `import`, serta `peerDependencies` React).
4. Memigrasikan komponen UI kaku yang dipenuhi prop boolean dan prop `as` rentan error tipe.

---

## 1. Controlled vs Uncontrolled State & Polimorfisme `Slot`

Komponen UI yang dapat dipakai ulang oleh banyak tim harus mendukung pemakaian sederhana (`defaultValue`) maupun kontrol penuh dari form/router (`value` + `onChange`).

```mermaid
flowchart LR
    A["SlotPicker (Headless)"] --> B["useControllableState (value / defaultValue)"]
    A --> C["Slot asChild (merge className + onClick + ARIA)"]
    A --> D["Roving Tabindex + data-state='selected|idle'"]
```

Pada [kode/src/headless/slot.tsx](kode/src/headless/slot.tsx) dan [kode/src/headless/slot-picker.tsx](kode/src/headless/slot-picker.tsx):

- `useControllableState` menjaga satu sumber kebenaran state agar komponen tidak pernah memicu warning pergantian controlled/uncontrolled.
- `Slot` (`asChild`) menggabungkan `className` serta handler `onClick` ke elemen anak tanpa menambah elemen pembungkus ekstra di DOM.

---

## 2. Mengemas & Mempublikasikan Design System ESM

Pada [kode/src/publishing/exports-audit.ts](kode/src/publishing/exports-audit.ts), validator memeriksa empat syarat paket `@antrerapi/ui` sebelum dipublikasikan:

1. `"type": "module"` agar native ESM di Node dan Vite 8 berjalan bersih.
2. `"sideEffects": false` agar bundler melakukan tree-shaking komponen yang tidak diimpor.
3. `exports["."]` menyertakan `"types"` terlebih dahulu sebelum `"import"`.
4. `react` dan `react-dom` dideklarasikan di `peerDependencies`, bukan `dependencies`.

> [!IMPORTANT]
> **Di production:** Selalu letakkan kondisi `"types"` di urutan paling atas pada setiap entri `exports` di `package.json` agar TypeScript `moduleResolution: "bundler"` selalu menemukan berkas `.d.ts` paket Anda.

> [!WARNING]
> **Jebakan:** Menaruh `react` di `dependencies` paket UI alih-alih `peerDependencies` dapat menyebabkan dua salinan React terbundel sekaligus di aplikasi konsumen dan mematahkan Rules of Hooks.

---

## 3. Jembatan Legacy: Dari Prop Boolean Kaku ke Headless Primitives

Komponen legacy sering memiliki puluhan prop seperti `isPrimary`, `isLarge`, `as="a"` yang sulit dirawat. Refactor secara bertahap dengan mengekstrak perilaku keyboard dan state ke hook/primitif headless lalu membiarkan konsumen menata tampilan via `data-state` dan `asChild`.

---

## 4. Latihan Praktik

1. **`useToggleState` Controlled vs Uncontrolled** — Implementasikan hook toggle yang mendukung `open`, `defaultOpen`, dan `onOpenChange`.  
   *Kriteria selesai:* Mode uncontrolled mengelola state internal sambil tetap memanggil `onOpenChange`. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Primitif Polimorfik `Slot` (`asChild`)** — Buat komponen `AsChildSlot` yang menggabungkan `className` dan atribut ARIA ke elemen anak.  
   *Kriteria selesai:* Tidak ada elemen DOM wrapper tambahan dan kedua `className` tergabung. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Navigasi Keyboard Roving Tabindex** — Tulis fungsi `computeNextRovingIndex` untuk `ArrowLeft`, `ArrowRight`, `Home`, dan `End`.  
   *Kriteria selesai:* Navigasi berputar mulus di kedua ujung daftar. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Gate Konfigurasi Publishing ESM** — Implementasikan fungsi pemeriksa `type`, `sideEffects`, dan `exports` pada `package.json`.  
   *Kriteria selesai:* Paket CommonJS atau tanpa `sideEffects: false` ditolak. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [x] Pola komponen UI aksesibel, strict TypeScript, dan kesiapan publishing design system terverifikasi pada [Capstone AntreRapi Milestone M1–M5](../../capstone-saas-booking-console/README.md).

---

## Rangkuman

- Gunakan `useControllableState`, `Slot` (`asChild`), `data-state`, dan roving tabindex untuk membangun komponen design system yang fleksibel serta aksesibel.
- Pastikan konfigurasi `package.json` memakai ESM, `"sideEffects": false`, `exports` (`types` + `import`), dan `peerDependencies` React.

---

## Referensi

- [Radix UI — Composition (`asChild`)](https://www.radix-ui.com/primitives/docs/guides/composition)
- [Node.js Docs — Package `exports`](https://nodejs.org/api/packages.html#exports)

---

← [Modul 29 · Migrasi Codebase React Legacy ke Vite 8 & React 19](../29-migrasi-codebase-react-legacy-ke-vite-dan-react-19/README.md) · [Capstone · SaaS Booking Console (AntreRapi)](../../capstone-saas-booking-console/README.md) →
