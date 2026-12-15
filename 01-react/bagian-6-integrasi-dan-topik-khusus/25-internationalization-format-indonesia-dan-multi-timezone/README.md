# Modul 25 · Internationalization (i18n), Format Indonesia & Multi-Timezone

**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami React state, testing Vitest, serta arsitektur multi-tenant AntreRapi dari Bagian I–V.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menerapkan [i18n](../../../05-lampiran/glosarium.md#i18n) untuk bahasa Indonesia (`id`) dan Inggris (`en`) dengan lazy loading namespace kamus serta pluralization via `Intl.PluralRules`.
2. Memformat nominal mata uang IDR bebas floating-point drift menggunakan aritmetika integer dan `Intl.NumberFormat('id-ID')`.
3. Mengonversi timestamp UTC secara deterministik ke zona waktu Indonesia (`Asia/Jakarta` WIB, `Asia/Makassar` WITA, `Asia/Jayapura` WIT) tanpa bergantung pada zona waktu OS.
4. Mengganti penggabungan string manual `"Rp " + angka` dan kamus JSON monolitik di kode legacy.

---

## 1. Lazy Loading Namespace & Pluralization

Memuat seluruh kamus terjemahan di bundle utama memperlambat waktu muat awal. Pada [kode/src/i18n/dictionaries.ts](kode/src/i18n/dictionaries.ts), kamus dipecah per locale (`id`, `en`) dan per namespace (`common`, `booking`) sehingga hanya namespace yang dibutuhkan halaman aktif yang dimuat.

```mermaid
flowchart LR
    A["Locale Aktif (id / en)"] --> B["loadNamespace(locale, 'common')"]
    A --> C["loadNamespace(locale, 'booking')"]
    B --> D["Intl.PluralRules & formatMessage()"]
    C --> D
```

Untuk bahasa yang mendukung bentuk singular/plural berbeda (seperti `en`), gunakan `Intl.PluralRules(locale).select(count)` agar pemetaan kunci `*_one` dan `*_other` tetap akurat. Selain itu, siapkan atribut `dir={getLocaleDirection(locale)}` (`ltr` atau `rtl`) pada kontainer akar bila kelak mendukung locale RTL.

---

## 2. Format Uang IDR Bebas Floating-Point & Multi-Timezone WIB/WITA/WIT

AntreRapi melayani klinik di seluruh Indonesia. Dua bug paling umum saat ekspansi nasional adalah selisih pembulatan desimal pada harga dan jam kunjungan yang bergeser karena memakai waktu lokal browser.

Pada [kode/src/i18n/format-indonesia.ts](kode/src/i18n/format-indonesia.ts):

- **Nominal IDR Integer (`formatIdrFromRupiah`):** Menolak angka non-integer (`150.5`) agar total biaya layanan selalu dihitung sebagai bilangan bulat Rupiah (`bigint | number`), lalu diformat memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.
- **Konversi WIB/WITA/WIT Deterministik (`formatOutletDateTime`):** Selalu meneruskan `timeZone` IANA eksplisit (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) ke `Intl.DateTimeFormat` dan menampilkan label zona (`WIB`, `WITA`, `WIT`) di samping jam.

> [!IMPORTANT]
> **Di production:** Jangan pernah mengandalkan `new Date(iso).toLocaleTimeString()` tanpa parameter `timeZone` eksplisit. Di runner CI (umumnya UTC) maupun laptop staf yang sedang bepergian ke zona waktu lain, jam outlet akan bergeser dan memicu salah jadwal pasien.

> [!WARNING]
> **Jebakan:** Menggabungkan string `"Rp " + total.toLocaleString()` tanpa locale `'id-ID'` akan menghasilkan pemisah koma (`Rp 150,000`) pada browser dengan pengaturan bahasa Inggris.

---

## 3. Jembatan Legacy: Dari String Manual & Kamus Raksasa

Kode React lama kerap mencampur teks UI literal, menggabung `"Rp " + angka`, serta mengimpor satu berkas `translations.json` berukuran ratusan kilobyte sekaligus. Langkah migrasi aman:

1. Bungkus pemformatan harga lama ke helper terpusat seperti `migrateLegacyPriceString` yang membulatkan dan memformat ulang via `Intl.NumberFormat('id-ID')`.
2. Pecah kamus terjemahan per domain fitur (`common`, `booking`, `billing`) dengan dynamic import agar ukuran chunk awal tetap di bawah anggaran CI.

---

## 4. Latihan Praktik

1. **Formatter IDR Bebas Floating-Point** — Implementasikan fungsi penjumlahan dan pemformatan Rupiah yang menolak angka desimal dan negatif.  
   *Kriteria selesai:* Input pecahan atau negatif melempar `RangeError`, sedangkan integer diformat sebagai `Rp`. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Konverter Deterministik WIB/WITA/WIT** — Buat fungsi yang mengonversi `2026-12-16T02:30:00.000Z` menjadi `09.30 WIB`, `10.30 WITA`, dan `11.30 WIT`.  
   *Kriteria selesai:* Hasil identik di mesin UTC maupun lokal. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Lazy Namespace Loader & `Intl.PluralRules`** — Tulis loader per locale yang hanya memanggil dynamic loader bahasa terpilih serta membedakan `1 slot` vs `4 slots`.  
   *Kriteria selesai:* Loader bahasa lain tidak dipanggil dan bentuk plural tepat. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Adapter Migrasi String Harga Legacy** — Refactor helper harga lama menjadi output `Intl.NumberFormat('id-ID')`.  
   *Kriteria selesai:* Output mengandung `Rp` dan pemisah titik ribuan. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [x] Switch bahasa ID/EN dan konversi zona waktu lintas WIB/WITA/WIT yang deterministik diintegrasikan ke [Capstone AntreRapi Milestone M5](../../capstone-saas-booking-console/README.md).

---

## Rangkuman

- Gunakan `Intl.NumberFormat('id-ID')` dengan nominal integer untuk menghindari drift floating-point dan salah pemisah ribuan.
- Selalu tentukan `timeZone` IANA eksplisit (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`) saat memformat jadwal AntreRapi.
- Muat kamus i18n secara lazy per namespace dan manfaatkan `Intl.PluralRules` untuk aturan jamak lintas bahasa.

---

## Referensi

- [MDN — `Intl.DateTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)
- [MDN — `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)
- [MDN — `Intl.PluralRules`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules)

---

← [Modul 24 · Hosting, CDN Caching & PWA Offline-First](../../bagian-5-devops-dan-operasi/24-hosting-cdn-caching-dan-pwa-offline-first/README.md) · [Modul 26 · Integrasi AI/LLM di Frontend (Streaming, RAG UI & MCP)](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) →
