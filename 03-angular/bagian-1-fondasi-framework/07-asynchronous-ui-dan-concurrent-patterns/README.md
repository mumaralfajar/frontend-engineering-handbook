<!-- kerangka:stub -->
# Modul 07 · Asynchronous UI & concurrent patterns

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi framework · **Estimasi:** ±4 jam · **Status:** Belum ditulis (Fase 2)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 2 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- RxJS inti: Observable vs Promise, Cold vs Hot Observable, Subject & BehaviorSubject
- Flattening operators penentu kebenaran UI: switchMap, exhaustMap, concatMap, mergeMap
- Memory-safe subscription dengan AsyncPipe, takeUntilDestroyed(), dan RxJS ↔ Signals interop (toSignal, toObservable)
- Legacy Bridge: manual Subscription.unsubscribe() di ngOnDestroy dan Subject takeUntil

---

← [06 · Forms & validasi kompleks](../06-forms-dan-validasi-kompleks/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [08 · Client state & state machine](../../bagian-2-state-data-dan-ui/08-client-state-dan-state-machine/README.md) →
