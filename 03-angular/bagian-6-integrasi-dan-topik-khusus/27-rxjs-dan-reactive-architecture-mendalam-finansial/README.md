<!-- kerangka:stub -->
# Modul 27 · RxJS & Reactive Architecture mendalam untuk finansial

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian VI:** Integrasi & topik khusus · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 7)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 7 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Arsitektur reaktif tingkat lanjut untuk ticker kurs, order book, dan antrean mutasi FinCore
- Kombinasi operator multi-stream (combineLatest, withLatestFrom, scan, shareReplay(1)) tanpa glitch/race condition
- Sinergi murni Signals (synchronous derived UI) vs RxJS (asynchronous event orchestration)
- Legacy Bridge: nested .subscribe() ("callback hell RxJS") dan memory leak tanpa shareReplay refCount

---

← [26 · Integrasi AI/LLM di frontend (streaming, RAG UI & MCP)](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) · [Bagian VI](../README.md) · [Silabus](../../../SILABUS.md) · [28 · Dynamic Forms, approval workflow UI & enterprise data grid](../28-dynamic-forms-approval-workflow-dan-enterprise-data-grid/README.md) →
