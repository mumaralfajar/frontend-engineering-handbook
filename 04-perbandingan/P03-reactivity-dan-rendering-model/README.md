# P03 · Reactivity & Rendering Model (Fiber vs RSC vs Signals)

**Bagian:** 04 · Perbandingan Lintas Framework  
**Level:** Menengah–Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai rendering model pada minimal dua track framework.

> **Ringkasan singkat:** Membandingkan mesin rekonsiliasi top-down React [Fiber](../../05-lampiran/glosarium.md#fiber) (beserta React Compiler), model eksekusi server-client [RSC](../../05-lampiran/glosarium.md#rsc) di Next.js 16, dan graf reaktif [Signal](../../05-lampiran/glosarium.md#signal) granular pada mode [Zoneless](../../05-lampiran/glosarium.md#zoneless) Angular 22, termasuk dampaknya terhadap [Stale closure](../../05-lampiran/glosarium.md#stale-closure) dan metrik [INP](../../05-lampiran/glosarium.md#inp).

---

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. Menjelaskan perbedaan fundamental antara re-render subtree (React Fiber), eksekusi nol-bundel di server (RSC), dan pembaruan fine-grained berbasis graf dependensi (Angular Signals).
2. Menganalisis mengapa [Stale closure](../../05-lampiran/glosarium.md#stale-closure) sering muncul di React Hooks namun jarang terjadi pada pembacaan `signal()` di Angular.
3. Mengukur dan mengoptimalkan dampak strategi reaktivitas terhadap [INP](../../05-lampiran/glosarium.md#inp) pada tabel finansial dan form padat.

---

## Analisis & perbandingan

```mermaid
flowchart LR
    A["State Berubah"] --> B["React 19: Re-render Subtree + React Compiler Memo"]
    A --> C["Next.js 16: Router Refresh RSC + Client Island Re-render"]
    A --> D["Angular 22: Signal Graph Menandai View Terkait Saja (Zoneless)"]
```

| Aspek Reaktivitas | React 19 (Fiber + Compiler) | Next.js 16 (RSC + Client) | Angular 22 (Signals + Zoneless) |
|---|---|---|---|
| **Unit pembaruan** | Fungsi komponen di-eksekusi ulang dari state ke anak. | Server tree di-render di server; interaksi di Client Island. | Hanya binding template yang membaca `signal()` terkait. |
| **Risiko stale closure** | Ada bila array dependensi hook tidak lengkap/salah. | Sama pada bagian `"use client"`. | Minim karena `signal()` selalu membaca nilai terkini via getter. |
| **Optimasi otomatis** | React Compiler melakukan memoization otomatis saat build. | Mengurangi JS di browser karena RSC tidak di-hydrate. | [Change detection](../../05-lampiran/glosarium.md#change-detection) lokal tanpa `Zone.js`. |
| **Dampak pada INP tabel besar** | Butuh lokalisasi state ke baris atau virtualization. | Server pagination meringankan beban DOM client. | Update satu sel via Signal tidak memicu evaluasi komponen saudara. |

> [!IMPORTANT]
> **Di production:** Pada aplikasi ber-frekuensi pembaruan tinggi (ticker kurs atau live booking grid), memisahkan state yang sering berubah ke komponen daun (React) atau memakai `Signal` lokal per baris (Angular) menjaga [INP](../../05-lampiran/glosarium.md#inp) tetap di bawah 200 ms.

> [!WARNING]
> **Jebakan:** Mengandalkan mutasi objek di tempat (in-place mutation) tanpa membuat referensi baru akan memutus deteksi perubahan pada `Object.is` di React maupun kesetaraan default `signal()` di Angular.

---

## Di dunia nyata

Pada **AntreRapi** (React 19), filter pencarian menggunakan `useDeferredValue` agar pengetikan tetap responsif saat ratusan slot jadwal di-render ulang. Pada **NusaMarket** (Next.js 16), seluruh deskripsi editorial dan spesifikasi produk tetap di Server Component sehingga nol kilobyte dikirim ke browser. Pada **FinCore Portal** (Angular 22), ticker mutasi dan grid persetujuan membaca Signals secara granular dalam mode Zoneless tanpa memindai seluruh pohon aplikasi.

---

## Latihan refleksi

1. Mengapa memanggil `signal.set(sameValue)` di Angular tidak memicu pembaruan DOM meskipun tidak ada React Compiler?
2. Jelaskan bagaimana React 19 + React Compiler tetap aman jika sebuah komponen induk me-render ulang anak yang props-nya tidak berubah.
3. Kapan pembaruan UI di Next.js sebaiknya cukup memakai state Client Component ketimbang memicu `router.refresh()` ke RSC server?

---

## Bacaan lanjutan

- [React Docs: Render and Commit](https://react.dev/learn/render-and-commit)
- [Angular Docs: Zoneless Change Detection](https://angular.dev/guide/zoneless)
- [web.dev: Optimize Interaction to Next Paint (INP)](https://web.dev/articles/optimize-inp)

---

**Navigasi:** [← P02 · Rosetta Stone: Pola UI & Kode](../P02-rosetta-stone-pola-ui-dan-kode-di-tiga-framework/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P04 · Routing, Data Fetching & Caching →](../P04-routing-data-fetching-dan-caching/README.md)
