# Solusi Latihan 2 · Inspeksi Pohon `ReactElement` (`inspect-element-tree.ts`)

## Mengapa pendekatannya seperti ini?

1. **JSX adalah objek deskriptif, bukan DOM asli:** Memeriksa `node.type`, `node.key`, dan `node.props.children` memperlihatkan bahwa tag HTML bertipe `string` (`'section'`, `'h1'`), sedangkan komponen React bertipe referensi fungsi (`CustomBadge`) sebelum Fiber reconciliation membuat node DOM nyata.
2. **Penanganan `ReactNode` lengkap:** Node primitif (`string`, `number`, `boolean`, `null`, `undefined`) tidak membentuk objek `ReactElement` (`isValidElement(node) === false`), sedangkan array hasil `.map()` ditelusuri lewat `.flatMap(...)`.

## Menjalankan verifikasi

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
