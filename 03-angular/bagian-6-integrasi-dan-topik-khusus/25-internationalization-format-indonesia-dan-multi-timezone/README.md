# Modul 25 · Internationalization (i18n), Format Indonesia & Multi-Timezone

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian VI:** Integrasi & Topik Khusus  
**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai Angular Signals, ControlValueAccessor, dan aturan integer rupiah (`BR-02`) dari Modul 01–06.

> **Ringkasan singkat:** Merancang strategi [i18n](../../../05-lampiran/glosarium.md#i18n) untuk aplikasi enterprise Indonesia dengan membandingkan `@angular/localize` (compile-time) dan Transloco (runtime switch), mengonfigurasi `LOCALE_ID: 'id-ID'` beserta `registerLocaleData`, memformat mata uang IDR dan tiga zona waktu nasional (`WIB`, `WITA`, `WIT`) secara konsisten, serta membangun input nominal rupiah berbasis [ControlValueAccessor](../../../05-lampiran/glosarium.md#control-value-accessor) dan [Signal](../../../05-lampiran/glosarium.md#signal) yang tetap menyimpan angka integer (`BR-02`).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memilih strategi [i18n](../../../05-lampiran/glosarium.md#i18n) secara tepat antara `@angular/localize` (bundle terkompilasi per bahasa tanpa overhead runtime) dan Transloco (pergantian bahasa dinamis di runtime tanpa reload).
2. Mengaktifkan `LOCALE_ID: 'id-ID'` dan `registerLocaleData(localeId)` agar `CurrencyPipe` serta `DatePipe` memakai format lokal Indonesia secara default.
3. Mengonversi timestamp UTC (ISO-8601) dari backend ke zona waktu cabang `WIB` (`Asia/Jakarta`), `WITA` (`Asia/Makassar`), dan `WIT` (`Asia/Jayapura`) memakai `Intl.DateTimeFormat`.
4. Membangun komponen input rupiah dengan [ControlValueAccessor](../../../05-lampiran/glosarium.md#control-value-accessor) yang menampilkan pemisah ribuan titik (`.`) di UI sambil menjaga model nilai tetap integer murni (`BR-02`).

---

## Konsep

### 1. `@angular/localize` vs Transloco

```mermaid
flowchart LR
    A["Kebutuhan Multi-Bahasa"] --> B{"Ganti Bahasa Tanpa Reload?"}
    B -->|"Tidak (Portal Internal / Build Terpisah)"| C["@angular/localize (Compile-Time, Zero Runtime Overhead)"]
    B -->|"Ya (Preferensi User Dinamis / Tenant)"| D["Transloco (Runtime JSON Lazy-Load per Scope)"]
```

- **`@angular/localize`:** Mengganti teks terjemahan pada fase kompilasi AOT sehingga setiap bahasa menghasilkan bundel statis terpisah yang sangat ringan, cocok untuk aplikasi dengan pemilihan bahasa di level domain atau sub-path (`/id/`, `/en/`).
- **Transloco:** Memuat kamus JSON secara dinamis saat runtime melalui `provideTransloco`, cocok ketika teller cabang atau nasabah dapat berpindah bahasa secara instan di satu sesi SPA tanpa memuat ulang halaman.

### 2. Format Indonesia (`id-ID`), Multi-Timezone & Input Rupiah (`BR-02`)

1. **Data tetap UTC dan integer:** Server menyimpan nominal dalam integer rupiah (`BR-02`, tanpa float) dan waktu dalam UTC ISO-8601. Konversi ke `Rp1.500.000` maupun `WIB`/`WITA`/`WIT` hanya dilakukan di lapisan presentasi.
2. **Pemisahan tampilan vs nilai CVA:** Saat pengguna mengetik `1.500.000`, `RupiahInputComponent` menyingkirkan seluruh karakter non-digit menjadi integer `1500000` sebelum memanggil `onChange(value)` sehingga validasi batas transfer tetap akurat.

### Legacy Bridge Note

Aplikasi AngularJS/Angular lama sering memakai `ng2-translate` atau mengimpor library `Moment.js` beserta seluruh file locale-nya ke dalam bundel utama (menambah ratusan kilobyte). Di Angular 22, cukup daftarkan `@angular/common/locales/id` untuk pipe bawaan serta manfaatkan API standar browser `Intl.NumberFormat` dan `Intl.DateTimeFormat` tanpa library pihak ketiga tambahan.

---

## Di dunia nyata

Pada sistem perbankan nasional seperti FinCore dengan kantor cabang dari Sabang sampai Merauke, kesalahan zona waktu atau pemisah desimal/ribuan berdampak langsung pada rekonsiliasi audit:
- **Kesalahan separator:** Format `en-US` menafsirkan `10.500` sebagai `10,5`, sedangkan format `id-ID` menafsirkannya sebagai sepuluh ribu lima ratus rupiah.
- **Audit trail cabang:** Mutasi yang terjadi pukul `16:30 UTC` harus tampil sebagai `23:30 WIB` di Jakarta, `00:30 WITA` (hari berikutnya) di Makassar, dan `01:30 WIT` di Jayapura sesuai `branchTimezone`.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan `formatRupiahSafe` dan `parseRupiahInteger` yang menolak angka pecahan/negatif (`BR-02`).
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun `formatBranchTimestamp` untuk mengonversi string UTC ISO-8601 ke `WIB`, `WITA`, atau `WIT`.
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang `selectI18nStrategy` untuk memilih `@angular/localize` vs Transloco berdasarkan kebutuhan runtime switching dan jumlah bahasa.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan `resolveLocaleNumberSeparator` guna memetakan pemisah ribuan dan desimal untuk `id-ID` dan `en-US`.

---

## Bacaan lanjutan

- [Angular Docs: Internationalization (i18n)](https://angular.dev/guide/i18n)
- [MDN: Intl.DateTimeFormat & Intl.NumberFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl)

---

## Checkpoint capstone

- [ ] `LOCALE_ID: 'id-ID'`, input rupiah CVA aman `BR-02`, serta tampilan multi-timezone cabang `WIB`/`WITA`/`WIT` terpasang di [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 24: Hosting, CDN Caching & PWA](../../bagian-5-devops-dan-operasi/24-hosting-cdn-caching-dan-pwa-offline-first/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Modul 26: Integrasi AI/LLM, RAG UI & MCP →](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) · [Silabus](../../../SILABUS.md)
