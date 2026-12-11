# Solusi Latihan 1 · Konfigurasi Peta Rute Ketat (`as const` + `satisfies`)

## Mengapa solusi ini dirancang demikian

Memberi anotasi tipe `: Record<string, RouteConfig>` secara langsung pada literal objek menyebabkan TypeScript **melebar (`widen`)** tipe kunci menjadi `string` umum sehingga autocomplete `'home'` atau `'checkout'` hilang. Mengombinasikan `as const` dengan `satisfies Record<string, RouteConfig>` memvalidasi setiap nilai sesuai kontrak `RouteConfig` pada saat compile sekaligus mempertahankan kunci literal sempit dan properti `readonly`.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
