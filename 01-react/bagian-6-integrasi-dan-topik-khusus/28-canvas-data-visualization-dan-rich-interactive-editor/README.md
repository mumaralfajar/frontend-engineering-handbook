# Modul 28 · Canvas, Data Visualization & Rich Interactive Editor

**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai `useRef`, performa rendering (Modul 12), serta aksesibilitas WCAG 2.2 AA.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengintegrasikan library non-React dan HTML5 Canvas 2D memakai ref callback cleanup React 19 tanpa kebocoran memori.
2. Menskalakan Canvas secara tajam pada layar HiDPI menggunakan `devicePixelRatio`.
3. Membangun engine drag-and-drop dan snap-to-grid 15 menit pada scheduler AntreRapi tanpa memicu re-render seluruh pohon komponen di setiap gerakan pointer.
4. Menyediakan alternatif kontrol keyboard penuh beserta pengumuman `aria-live` dan fallback teks untuk Canvas.

---

## 1. Integrasi HTML5 Canvas 2D & Ref Cleanup React 19

React 19 memungkinkan callback `ref` mengembalikan fungsi cleanup secara langsung, menggantikan kebutuhan memisahkan setup dan teardown di beberapa `useEffect`.

```mermaid
flowchart LR
    A["Komponen OccupancyCanvas"] -->|"ref callback (node)"| B["drawOccupancyChart(node, data, dpr)"]
    A -->|"return () => cleanup()"| C["Bersihkan observer / instance non-React"]
```

Pada [kode/src/canvas/queue-chart.ts](kode/src/canvas/queue-chart.ts) dan [kode/src/components/occupancy-canvas.tsx](kode/src/components/occupancy-canvas.tsx):

- Backing buffer `canvas.width` dan `canvas.height` dikalikan dengan `window.devicePixelRatio`, lalu konteks 2D diskalakan dengan `ctx.scale(dpr, dpr)` agar grafik tetap tajam di layar HiDPI.
- Elemen `<canvas>` dibungkus `<figure>` dengan `aria-label` dan `<figcaption>` agar data okupansi tetap terbaca oleh screen reader.

---

## 2. Scheduler Interaktif 60fps & Aksesibilitas Keyboard

Pada [kode/src/scheduler/slot-drag-engine.ts](kode/src/scheduler/slot-drag-engine.ts), posisi slot jadwal dihitung terhadap grid kelipatan 15 menit (`snapMinutesToGrid`) dalam rentang jam operasional klinik.

> [!IMPORTANT]
> **Di production:** Jangan memanggil `setState` pada seluruh daftar slot di setiap event `pointermove`. Hitung offset snap-to-grid secara imperatif atau pakai `requestAnimationFrame`, lalu commit perubahan ke state React saat `pointerup`.

> [!WARNING]
> **Jebakan:** Membuat jadwal drag-and-drop yang hanya merespons mouse akan memblokir pengguna keyboard dan gagal lolos audit WCAG 2.2 AA; selalu sertakan kontrol tombol panah (`ArrowUp`/`ArrowDown`) serta wilayah status `aria-live="polite"`.

---

## 3. Jembatan Legacy: Dari Wrapper Class `componentDidUpdate` ke Ref Cleanup

Aplikasi legacy kerap membungkus plugin jQuery atau grafik imperatif di dalam class component dengan `componentDidUpdate` manual. Dengan adapter `bindImperativeWidget`, inisialisasi dan pemanggilan `instance.destroy()` dapat dipindahkan langsung ke callback `ref` React 19.

---

## 4. Latihan Praktik

1. **Skala Backing Buffer Canvas HiDPI** — Implementasikan fungsi perhitungan ukuran backing buffer Canvas dengan batas minimal `devicePixelRatio = 1`.  
   *Kriteria selesai:* DPR `2` menggandakan dimensi piksel, DPR `< 1` dijaga tetap `1`. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Engine Snap-to-Grid 15 Menit** — Buat fungsi yang membulatkan pergeseran piksel drag ke kelipatan 15 menit terdekat.  
   *Kriteria selesai:* Offset positif dan negatif ter-snap akurat. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Reorder Slot Aksesibel via Keyboard** — Implementasikan pemindahan item array ke atas/bawah dengan penjagaan batas ujung.  
   *Kriteria selesai:* Pemindahan di indeks ujung tidak mengubah array. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Migrasi Wrapper Class ke Ref Cleanup React 19** — Tulis helper ref callback yang mengeksekusi `instance.destroy()` saat unmount.  
   *Kriteria selesai:* `destroy()` terpanggil tepat satu kali ketika cleanup dijalankan. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [x] Pola integrasi non-React terisolasi dengan cleanup ref bersih serta navigasi keyboard + `aria-live` terverifikasi di [Capstone AntreRapi Milestone M5](../../capstone-saas-booking-console/README.md).

---

## Rangkuman

- Gunakan ref callback dengan return cleanup React 19 untuk mengintegrasikan Canvas dan widget imperatif non-React.
- Sertakan dukungan HiDPI (`devicePixelRatio`), `<figcaption>`/`aria-label` untuk Canvas, serta kontrol keyboard + `aria-live` untuk scheduler interaktif.

---

## Referensi

- [React Docs — `ref` Callback Cleanup Functions](https://react.dev/reference/react-dom/components/common#ref-callback)
- [MDN — Canvas API & `devicePixelRatio`](https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio)

---

← [Modul 27 · React 19 Compiler & Fine-Grained Optimization](../27-react-19-compiler-dan-fine-grained-optimization/README.md) · [Modul 29 · Migrasi Codebase React Legacy ke Vite 8 & React 19](../29-migrasi-codebase-react-legacy-ke-vite-dan-react-19/README.md) →
