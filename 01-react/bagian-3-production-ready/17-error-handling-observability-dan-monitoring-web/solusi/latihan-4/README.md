<!-- File: README.md -->
# Solusi Latihan 4 · RUM Core Web Vitals & Batching

Latihan ini mengklasifikasikan metrik `LCP`, `INP`, dan `CLS` sesuai ambang resmi Google Web Vitals serta mengelompokkannya ke batch sebelum dikirim ke collector OTLP.

## Kenapa solusi ini dibuat seperti ini

1. **Threshold standar:** Menyamakan evaluasi `good` / `needs-improvement` / `poor` di seluruh tim agar alert SLO konsisten.
2. **Batching telemetry:** Mengumpulkan sampel metrik dan mengirimnya sekaligus mengurangi jumlah request HTTP latar belakang.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
