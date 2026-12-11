<!-- kerangka:stub -->
# Modul 09 · Integrasi API, caching & anti-corruption layer

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian II:** State, data & UI · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 3)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 3 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- HttpClient dengan FetchBackend (default v22) dan functional HttpInterceptorFn (base URL, retry, mapping RFC 9457)
- Data fetching deklaratif stabil di v22: resource(), rxResource(), dan httpResource() berbasis Signals
- Anti-Corruption Layer service untuk memetakan DTO backend core banking ke model domain FinCore
- Legacy Bridge: class-based HttpInterceptor, XMLHttpRequest backend, dan manual pipe(catchError) per komponen

---

← [08 · Client state & state machine](../08-client-state-dan-state-machine/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) →
