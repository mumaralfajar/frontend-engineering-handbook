# Modul 27 · React 19 Compiler & Fine-Grained Optimization

**Level:** Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami model rendering React (Modul 03 & 12) serta dasar memoization.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan cara kerja build-time auto-memoization pada [React Compiler](../../../05-lampiran/glosarium.md#react-compiler) beserta prasyarat [Rules of React](../../../05-lampiran/glosarium.md#rules-of-react).
2. Mengaudit komponen yang berhasil di-compile versus komponen yang mengalami bailout akibat mutasi terselubung atau ketidakmurnian render.
3. Menghapus boilerplate `useMemo` dan `useCallback` yang tidak diperlukan sambil menjaga batas identitas referensi yang memang disengaja.
4. Merencanakan adopsi React Compiler secara bertahap pada codebase legacy yang penuh optimasi manual.

---

## 1. Cara Kerja React Compiler & Rules of React

[React Compiler](../../../05-lampiran/glosarium.md#react-compiler) menganalisis AST komponen dan hook saat build-time lalu menyisipkan cache memoization berbutir halus (fine-grained — per ekspresi dan JSX, bukan hanya seluruh komponen). Agar analisis statisnya aman, komponen wajib mematuhi [Rules of React](../../../05-lampiran/glosarium.md#rules-of-react):

```mermaid
flowchart LR
    A["Komponen React 19"] --> B{"Patuh Rules of React?"}
    B -->|"Ya"| C["Auto-memoize halus saat build"]
    B -->|"Tidak (mutasi / impure)"| D["Compiler Bailout (skip optimasi)"]
```

Auditor pada [kode/src/compiler/rules-of-react-audit.ts](kode/src/compiler/rules-of-react-audit.ts) memeriksa empat penyebab bailout paling umum:

1. **Ketidakmurnian render:** Memanggil `Math.random()` atau `Date.now()` langsung di badan render.
2. **Mutasi props/state:** Memanggil `.push()`, `.sort()`, atau `.splice()` langsung pada array `props`.
3. **Akses `ref.current` saat render:** Membaca atau mengubah `ref.current` sebelum fase commit.
4. **Conditional Hook:** Memanggil `useState`/`useEffect` di dalam blok `if`.

---

## 2. Menghapus Boilerplate `useMemo` & `useCallback` Secara Aman

Pada komponen [kode/src/components/queue-summary.tsx](kode/src/components/queue-summary.tsx), penyaringan dan pengurutan salinan `[...visible].sort(...)` ditulis langsung sebagai kode JavaScript biasa tanpa `useMemo` maupun `useCallback`. Compiler otomatis menjaga stabilitas referensi nilai dan elemen JSX ketika `items` dan `selectedStatus` tidak berubah.

> [!IMPORTANT]
> **Di production:** Aktifkan plugin ESLint `eslint-plugin-react-hooks` versi React 19 / Compiler di CI agar pelanggaran Rules of React tertangkap sebagai error sebelum kode masuk ke `main`.

> [!WARNING]
> **Jebakan:** Menyalin `props.items.sort()` tanpa `[...props.items]` langsung memutasi array milik parent, yang bukan hanya memicu bailout React Compiler tetapi juga menimbulkan bug tampilan tersembunyi.

---

## 3. Jembatan Legacy: Adopsi Bertahap pada Codebase Penuh `useMemo`

Codebase lama umumnya memiliki ratusan `useMemo` dan `useCallback` manual dengan daftar dependency yang kadang tidak lengkap. Langkah migrasi aman:

1. Jalankan auditor statis pada direktori fitur target untuk membersihkan mutasi props dan `ref.current` saat render.
2. Aktifkan React Compiler terlebih dahulu pada modul baru atau modul yang sudah bersih, lalu hapus `useMemo`/`useCallback` boilerplate setelah terverifikasi oleh [React DevTools Profiler](../../../05-lampiran/glosarium.md#react-devtools-profiler).

---

## 4. Latihan Praktik

1. **Detektor Ketidakmurnian Render** — Tulis fungsi pemindai yang melaporkan `IMPURE_CALL` dan `PROP_MUTATION` pada kode sumber komponen.  
   *Kriteria selesai:* Mutasi `props.list.sort()` dan `Date.now()` terdeteksi akurat. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Nilai Turunan Murni Tanpa `useMemo`** — Implementasikan `selectActiveSlotIds` tanpa memutasi array input.  
   *Kriteria selesai:* Array sumber tetap utuh setelah pemanggilan fungsi. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Isolasi Mutasi Ref ke Effect / Event** — Buat guard yang melempar error bila counter ref diubah di fase render.  
   *Kriteria selesai:* Mutasi pada `inCommitPhase = false` ditolak. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Audit Boilerplate `useMemo`/`useCallback`** — Buat helper untuk menghitung pemakaian `useMemo` dan `useCallback` pada modul legacy.  
   *Kriteria selesai:* Jumlah kemunculan hook memo manual terhitung tepat. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [x] Audit kesiapan React Compiler bersih tanpa pelanggaran Rules of React serta bundle akhir Capstone bersih dari warning build pada [Capstone AntreRapi Milestone M5](../../capstone-saas-booking-console/README.md).

---

## Rangkuman

- React 19 Compiler mengotomatiskan memoization di level ekspresi selama komponen mematuhi Rules of React.
- Hindari mutasi langsung `props`, `Math.random()`/`Date.now()` saat render, dan pembacaan `ref.current` di luar event/effect.

---

## Referensi

- [React Docs — React Compiler](https://react.dev/learn/react-compiler)
- [React Docs — Rules of React](https://react.dev/reference/rules)

---

← [Modul 26 · Integrasi AI/LLM di Frontend (Streaming, RAG UI & MCP)](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) · [Modul 28 · Canvas, Data Visualization & Rich Interactive Editor](../28-canvas-data-visualization-dan-rich-interactive-editor/README.md) →
