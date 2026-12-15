# Modul 29 · Migrasi Codebase React Legacy (CRA/Webpack → Vite 8 & React 19)

**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami anatomi proyek Vite 8 (Modul 01), testing (Modul 15), serta Strangler Fig (Modul 21).

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menyusun rencana migrasi bertahap dari Create React App (`react-scripts`) atau Webpack lambat ke [Vite](../../../05-lampiran/glosarium.md#vite) 8 tanpa menghentikan rilis fitur.
2. Mengidentifikasi breaking changes React 17/18 → React 19 (`ReactDOM.render`, `defaultProps` pada function component, `PropTypes`, dan penyederhanaan `forwardRef` ke prop `ref` langsung).
3. Mengganti Redux/Axios/Enzyme lama secara inkremental per fitur.
4. Mengelola jembatan kompatibilitas sementara untuk environment variable `REACT_APP_*`.

---

## 1. Memindai & Memprioritaskan Pola Legacy

Migrasi codebase produksi tidak boleh dilakukan sebagai rewrite total. Pada [kode/src/migration/legacy-scanner.ts](kode/src/migration/legacy-scanner.ts), kode sumber lama dipindai dan dikelompokkan menjadi tiga tingkat prioritas:

```mermaid
flowchart LR
    A["Codebase CRA / React 17-18"] --> B["P0 Blocker: ReactDOM.render & REACT_APP_*"]
    B --> C["P1 Codemod: defaultProps & PropTypes"]
    C --> D["P2 Inkremental: forwardRef & Enzyme shallow"]
```

- **P0-BLOCKER:** `ReactDOM.render` (harus diganti ke `createRoot`) dan `process.env.REACT_APP_*`.
- **P1-CODEMOD:** `defaultProps` pada function component (dihapus di React 19; pindah ke parameter default ES6) dan `PropTypes` (dihapus di React 19; gunakan TypeScript strict).
- **P2-INCREMENTAL:** `forwardRef` (disederhanakan menjadi `ref` sebagai prop biasa) dan tes Enzyme `shallow` (ditulis ulang dengan Testing Library).

---

## 2. Jembatan Kompatibilitas Saat Transisi

Pada [kode/src/migration/compat-bridge.tsx](kode/src/migration/compat-bridge.tsx):

- `resolveLegacyEnvVar` membaca prefix baru `ANTRERAPI_*` lebih dulu lalu fallback ke `REACT_APP_*` selama masa transisi.
- `LegacyInputBridge` memperlihatkan bagaimana komponen React 19 menerima `ref?: Ref<HTMLInputElement>` langsung tanpa `forwardRef`.

> [!IMPORTANT]
> **Di production:** Jangan menggabungkan migrasi bundler (CRA → Vite 8) dan upgrade mayor React (17 → 19) dalam satu PR raksasa. Pisahkan menjadi fase bundler lebih dulu (build tetap berjalan di React 18), baru upgrade ke React 19 setelah seluruh tes hijau.

> [!WARNING]
> **Jebakan:** Mengandalkan `vite-plugin-commonjs` atau polyfill `global` / `process` secara permanen hanya menyembunyikan utang teknis; tetapkan batas waktu penghapusan di backlog migrasi.

---

## 3. Latihan Praktik

1. **Pemindai Blocker CRA ke Vite** — Implementasikan detektor `process.env.REACT_APP_` dan `ReactDOM.render`.  
   *Kriteria selesai:* Kedua pola terdeteksi sebagai blocker P0. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Refactor `forwardRef` ke `ref`-as-prop React 19** — Buat komponen input yang menerima `ref` langsung sebagai prop.  
   *Kriteria selesai:* Komponen lulus typecheck React 19 strict tanpa `forwardRef`. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Adapter Inkremental Axios/Redux ke TanStack Query** — Tulis wrapper yang membuka `.data` dan melempar error pada status non-2xx.  
   *Kriteria selesai:* Status `500` melempar error agar TanStack Query dapat menangani retry. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Deteksi Tes Enzyme Legacy** — Buat pemindai berkas tes yang masih mengimpor `enzyme`.  
   *Kriteria selesai:* Berkas Enzyme terdeteksi sementara tes Testing Library lolos. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [x] Seluruh kode Capstone AntreRapi bebas pola legacy React 17/18 (`ReactDOM.render`, `forwardRef`, `defaultProps`) dan terverifikasi pada React 19.3 + Vite 8.

---

## Rangkuman

- Pindahkan bundler ke Vite 8 dan upgrade ke React 19 secara bertahap dengan memprioritaskan `P0-BLOCKER` lebih dulu.
- Manfaatkan prop `ref` langsung di React 19 untuk menyederhanakan API komponen UI.

---

## Referensi

- [React 19 Upgrade Guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide)
- [Vite — Migrating from Create React App](https://vite.dev/guide/)

---

← [Modul 28 · Canvas, Data Visualization & Rich Interactive Editor](../28-canvas-data-visualization-dan-rich-interactive-editor/README.md) · [Modul 30 · Headless UI Architecture & Publishing Design System](../30-headless-ui-architecture-dan-publishing-design-system/README.md) →
