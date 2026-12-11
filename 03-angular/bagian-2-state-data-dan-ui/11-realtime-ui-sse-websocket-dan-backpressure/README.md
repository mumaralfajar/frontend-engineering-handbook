<!-- kerangka:stub -->
# Modul 11 · Real-time UI: SSE, WebSocket & backpressure

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian II:** State, data & UI · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 3)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 3 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Stream real-time deklaratif dengan RxJS webSocket & Observable SSE dari EventSource
- Menangani backpressure trafik tinggi di FinCore (bufferTime, auditTime, sampleTime) sebelum update Signal
- Menggabungkan snapshot awal httpResource() dengan delta stream real-time ke SignalStore
- Legacy Bridge: manual WebSocket wrapper berbasis NgZone.run()

---

← [10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [12 · Performa rendering & pengalaman pengguna](../12-performa-rendering-dan-pengalaman-pengguna/README.md) →
