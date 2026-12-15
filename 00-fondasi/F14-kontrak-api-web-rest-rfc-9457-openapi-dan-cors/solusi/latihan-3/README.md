# Solusi Latihan 3 · Anti-Corruption Layer & Konversi UTC → WIB/WITA/WIT

## Mengapa solusi ini dirancang demikian

Menggunakan properti wire snake_case dari API eksternal langsung di dalam puluhan komponen UI membuat seluruh tampilan ikut retak tiap kali backend menamai ulang field JSON atau mengirim waktu UTC mentah. Memasang fungsi mapper Anti-Corruption Layer di batas jaringan menerjemahkan `raw: unknown` secara aman ke model camelCase bersih lengkap dengan nominal integer Rupiah terformat dan waktu zona WIB/WITA/WIT.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
