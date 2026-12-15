# Solusi Latihan 4 · `AbortController` + React 19 Ref Cleanup (`service-detail-panel.tsx`)

## Mengapa pendekatannya seperti ini?

1. **Pembatalan request usang lewat `AbortController`:** Saat `serviceId` berpindah cepat dari `SVC-1` ke `SVC-2`, fungsi cleanup `useEffect` langsung memanggil `controller.abort()` sehingga respons jaringan `SVC-1` yang datang belakangan tidak pernah menimpa tampilan `SVC-2`.
2. **React 19 ref callback cleanup untuk `ResizeObserver`:** Mengembalikan fungsi `() => observer.disconnect()` langsung dari callback `ref` menghilangkan kebutuhan `useRef` + `useEffect` terpisah untuk observasi elemen DOM.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
