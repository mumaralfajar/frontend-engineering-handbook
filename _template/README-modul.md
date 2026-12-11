<!-- status:draft -->
<!--
  TEMPLATE MODUL
  - Salin isi file ini ke README.md modul, menggantikan kerangka (hapus baris <!-- kerangka:stub -\->).
  - Hapus semua komentar panduan seperti ini sebelum modul dianggap selesai.
  - Urutan bagian level ## tidak diubah. Bagian yang tidak relevan boleh dihapus, tetapi jangan menambah bagian ## baru.
  - Aturan lengkap ada di PANDUAN-PENULISAN.md. Level mengikuti aturan di PANDUAN bagian 3.
  - Salin judul modul, baris metadata, dan baris navigasi (← … →) dari kerangka yang dibuat generator, jangan menyusunnya sendiri:
    path-nya sudah benar, termasuk untuk modul pertama/terakhir sebuah bagian. Tambahkan field Level dan hapus field Status di baris metadata itu.
  - Modul Fondasi/Perbandingan: judul "# FNN · Judul" / "# PNN · Judul", metadata "**Bagian:** 00 · Fondasi bersama"
    (atau "04 · Perbandingan") tanpa Track, dan semua tautan ../../../ menjadi ../../ (SILABUS, infra, _template).
-->
# Modul NN · Judul Modul

> **Track:** Nama Track (Bahasa/Runtime) · **Bagian X:** Nama Bagian · **Level:** Pemula | Menengah | Lanjut · **Estimasi:** ±N jam
>
> **Prasyarat:** [Modul NN-1 · Judul](../NN-1-slug/README.md), service opsional dari [infra](../../../infra/README.md) (bila perlu)

<!-- Satu atau dua kalimat: apa yang akan dibangun/dipahami di modul ini dan kenapa itu penting. -->

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

<!-- 3–6 butir, diawali kata kerja yang bisa diukur: menjelaskan, membedakan, membuat, mengonfigurasi, menguji, men-debug. Hindari "memahami" dan "mengetahui". -->

1. Menjelaskan ...
2. Membuat ...
3. Menguji ...

## Konsep

<!--
  - Buka dengan masalah nyata yang diselesaikan topik ini (sebaiknya dari domain capstone track).
  - Jelaskan KENAPA sebelum BAGAIMANA.
  - Pecah menjadi subbagian ### per konsep. Setiap konsep diikuti contoh kecil.
  - Pakai diagram Mermaid bila alur/struktur lebih mudah dipahami secara visual (JANGAN memakai tag HTML <br> di dalam Mermaid).
  - Definisikan istilah baru saat pertama kali muncul (dan tambahkan ke glosarium).
  - Untuk modul framework (01–30), sertakan subbagian/catatan "Legacy Bridge" untuk membantu membaca codebase enterprise lama.
-->

### Masalah yang diselesaikan

### Konsep 1

```mermaid
flowchart LR
    A["Browser"] --> B["Komponen"]
```

### Legacy Bridge Note

## Praktik

<!--
  - Langkah demi langkah, bernomor, dari project kosong sampai hasil akhir.
  - Setiap langkah: apa yang dilakukan, kode/perintah, lalu hasil yang diharapkan.
  - Code block yang menampilkan isi berkas diawali path file: // File: src/... (blok perintah terminal dan keluaran tanpa path).
  - Perintah terminal untuk PowerShell.
  - Kode lengkap ada di ./kode dan harus lulus build + test + uji.ps1.
-->

### Langkah 1 · Menyiapkan project

```powershell
# perintah
```

### Langkah 2 · ...

### Menjalankan dan menguji

```powershell
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
...
```

## Konvensi & best practice production

<!--
  Apa yang dilakukan tim profesional, dan kenapa. Sebutkan konvensi resmi framework/komunitas.
  Wajib ada minimal satu callout "Di production".
-->

> [!IMPORTANT]
> **Di production:** ...

## Kesalahan umum (anti-pattern)

<!--
  2–5 kesalahan nyata. Format setiap kesalahan: kode salah → akibatnya → kode benar.
  Wajib ada minimal satu callout "Jebakan".
  Ganti penanda bahasa code block sesuai isi: typescript/tsx/html/css/powershell.
-->

### 1. Judul kesalahan

```typescript
// File: src/... (salah)
// Pseudo-code, tidak untuk dijalankan
```

Akibatnya: ...

```typescript
// File: src/... (benar)
```

> [!WARNING]
> **Jebakan:** ...

## Di dunia nyata

<!--
  Konteks industri track ini.
  - 01-react: SaaS operasional, dashboard interaktif, booking console.
  - 02-nextjs: consumer e-commerce, editorial/SEO-critical, BFF web.
  - 03-angular: perbankan, BUMN, portal enterprise berregulasi ketat.
  Boleh menyebut pola umum di industri, jangan mengklaim detail internal perusahaan tertentu.
-->

## Latihan

<!--
  3–6 latihan berjenjang. Setiap latihan punya kriteria selesai yang bisa dicek sendiri.
  Solusi di ./solusi/latihan-N dengan README yang menjelaskan alasannya.
-->

1. **[Dasar]** ...
   - *Kriteria selesai:* ...
2. **[Menengah]** ...
   - *Kriteria selesai:* ...
3. **[Tantangan]** ...
   - *Kriteria selesai:* ...

## Ringkasan

<!-- 4–8 butir poin terpenting. Pembaca yang hanya membaca bagian ini harus tahu inti modul. -->

- ...

## Referensi resmi

<!-- Dokumentasi resmi lebih dulu. Semua klaim faktual (versi, perilaku default, lisensi) harus punya sumber di sini. -->

- [Judul dokumentasi](https://...)

## Checkpoint capstone

<!--
  Berlaku untuk seluruh modul track (Bagian I–VI). Apa yang ditambahkan ke capstone setelah modul ini, beserta kriteria selesainya.
  Rujuk milestone di README capstone track. Hapus bagian ini untuk 00-fondasi dan 04-perbandingan.
-->

Terapkan modul ini ke [capstone](../../capstone-xxx/README.md):

- [ ] ...

---

← [NN-1 · Judul sebelumnya](../NN-1-slug/README.md) · [Bagian X](../README.md) · [Silabus](../../../SILABUS.md) · [NN+1 · Judul berikutnya](../NN+1-slug/README.md) →
