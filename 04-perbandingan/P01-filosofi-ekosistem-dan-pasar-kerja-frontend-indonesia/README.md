# P01 · Filosofi, Ekosistem & Pasar Kerja Frontend Indonesia

**Bagian:** 04 · Perbandingan Lintas Framework  
**Level:** Menengah–Lanjut  
**Estimasi:** ±3 jam  
**Prasyarat:** Telah menyelesaikan minimal Bagian II pada dua track framework di handbook ini.

> **Ringkasan singkat:** Membedah perbedaan filosofi dasar antara React 19 + Vite 8 (library UI fleksibel), Next.js 16 App Router (full-stack meta-framework), dan Angular 22 (platform batteries-included), beserta realitas pasar kerja frontend Indonesia, komposisi tim, siklus upgrade mayor, dan total biaya kepemilikan jangka panjang.

---

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. Membedakan arsitektur dan tanggung jawab bawaan dari library UI (React), meta-framework full-stack (Next.js), dan platform enterprise batteries-included (Angular).
2. Memetakan kecenderungan adopsi ketiga ekosistem tersebut pada sektor industri Indonesia (startup SaaS, e-commerce, perbankan, dan korporasi).
3. Mengevaluasi biaya onboarding developer serta risiko siklus upgrade mayor antar-versi (React 19, Next.js 16, Angular 22).

---

## Analisis & perbandingan

```mermaid
flowchart LR
    A["Kebutuhan Produk"] --> B["React 19 + Vite 8 (Library UI + Pilih Sendiri Ekosistem)"]
    A --> C["Next.js 16 App Router (Full-Stack BFF + SSR + Cache)"]
    A --> D["Angular 22 (DI, Router, Forms, Signals, CLI Terintegrasi)"]
```

| Dimensi | React 19 + Vite 8 | Next.js 16 App Router | Angular 22 (Signals / Zoneless) |
|---|---|---|---|
| **Filosofi inti** | Library rendering UI; tim bebas memilih router, state, dan form library. | Meta-framework full-stack opiniated berbasis [RSC](../../05-lampiran/glosarium.md#rsc) dan konvensi file. | Platform lengkap dengan DI, Router, Reactive/Signal Forms, dan CLI resmi. |
| **Kurva belajar awal** | Rendah untuk dasar JSX, menengah saat memilih & merangkai ekosistem. | Menengah–tinggi karena batas eksekusi Server vs Client & caching. | Menengah di awal karena konsep DI, Signals/RxJS, dan konvensi CLI. |
| **Sektor dominan di Indonesia** | Startup SaaS, dashboard B2B, produk internal, tim lintas-stack. | E-commerce, media/editorial, SaaS publik yang mengejar SEO. | Perbankan, fintech teregulasi, BUMN, sistem enterprise multi-squad. |
| **Ketersediaan talenta** | Sangat tinggi (paling banyak di pasar kerja Indonesia). | Tinggi, terutama developer React yang naik ke full-stack. | Sedang, namun sangat dicari oleh bank dan korporasi besar. |
| **Siklus rilis & migrasi** | Rilis lambat namun stabil; library pihak ketiga yang sering berubah. | Rilis cepat; fitur baru sering menggeser pola caching/proxy. | Rilis mayor terjadwal tiap 6 bulan dengan schematic `ng update` otomatis. |

> [!IMPORTANT]
> **Di production:** Kebebasan React memilih library sering berubah menjadi beban pemeliharaan lima tahun kemudian ketika router atau state manager pilihan tim berhenti dirawat, sedangkan Angular dan Next.js menyatukan pembaruan inti melalui satu tim pengelola resmi.

> [!WARNING]
> **Jebakan:** Memilih Next.js hanya karena "lebih populer" untuk dashboard internal di belakang login justru menambah kompleksitas server Node.js/BFF dan risiko [Hydration mismatch](../../05-lampiran/glosarium.md#hydration-mismatch) tanpa memperoleh manfaat SEO apa pun.

---

## Di dunia nyata

Ketiga proyek capstone handbook ini mencerminkan posisi alamiah masing-masing teknologi:
- **AntreRapi (React 19 + Vite 8):** Aplikasi konsol reservasi SaaS di belakang autentikasi yang membutuhkan interaktivitas kalender tinggi dan bebas kebutuhan SEO publik.
- **NusaMarket (Next.js 16):** Platform e-commerce dan majalah editorial publik yang menuntut HTML instan untuk mesin pencari, URL kanonikal, serta BFF aman untuk checkout.
- **FinCore Portal (Angular 22):** Portal core banking internal dengan aturan pemisahan tugas (`BR-01`), standar form ketat (`BR-02`), dan puluhan squad paralel yang membutuhkan konsistensi arsitektur jangka panjang.

---

## Latihan refleksi

1. Sebuah tim beranggotakan 4 developer React diminta membangun sistem admin gudang internal yang sepenuhnya berada di belakang login SSO. Mengapa React + Vite 8 lebih hemat kompleksitas dibanding Next.js 16?
2. Mengapa bank besar di Indonesia sering tetap memilih Angular 22 meskipun jumlah pelamar React di pasar lebih banyak?
3. Evaluasi risiko upgrade 3 tahun ke depan antara stack React yang merangkai 8 library terpisah vs Angular 22 yang memakai paket `@angular/*` seragam.

---

## Bacaan lanjutan

- [React Docs: Thinking in React](https://react.dev/learn/thinking-in-react)
- [Next.js Docs: App Router Architecture](https://nextjs.org/docs/app)
- [Angular Docs: Overview & Philosophy](https://angular.dev/overview)

---

**Navigasi:** [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P02 · Rosetta Stone: Pola UI & Kode →](../P02-rosetta-stone-pola-ui-dan-kode-di-tiga-framework/README.md)
