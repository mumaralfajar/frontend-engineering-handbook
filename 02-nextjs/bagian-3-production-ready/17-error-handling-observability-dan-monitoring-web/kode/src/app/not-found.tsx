// File: src/app/not-found.tsx
import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <main>
      <h1>404 — Halaman Tidak Ditemukan</h1>
      <Link href="/">Kembali ke Beranda</Link>
    </main>
  );
}
