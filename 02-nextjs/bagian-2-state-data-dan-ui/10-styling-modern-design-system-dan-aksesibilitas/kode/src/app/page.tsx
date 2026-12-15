// File: src/app/page.tsx
import { PromoDialog } from '../components/promo-dialog';
import { ThemeToggle } from '../components/theme-toggle';
import { Button } from '../components/ui/button';

export default function HomePage() {
  return (
    <main id="main-content" className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-bold">NusaMarket · Design System & Aksesibilitas (M10)</h1>
      <div className="mt-4 flex gap-3">
        <Button variant="primary">Jelajahi Katalog</Button>
        <ThemeToggle />
        <PromoDialog />
      </div>
      <p aria-live="polite" className="mt-4 text-sm">
        Status sistem siap menerima interaksi keyboard dan screen reader.
      </p>
    </main>
  );
}
