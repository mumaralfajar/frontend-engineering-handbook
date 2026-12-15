<!-- File: README.md -->
# Solusi Latihan 3 · Propagasi Header W3C `traceparent`

Latihan ini membangkitkan header `traceparent` berformat W3C Trace Context (`00-<traceId>-<spanId>-01`) dan menyuntikkannya ke request API lewat MSW 3.

## Kenapa solusi ini dibuat seperti ini

1. **Korelasi end-to-end:** Menyertakan `traceparent` menghubungkan klik pengguna di browser langsung ke span API backend di Grafana Tempo / OpenTelemetry Collector.
2. **Validasi format standar:** Pola 32 hex `traceId` dan 16 hex `spanId` memastikan collector backend tidak menolak header.

## Cara menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
