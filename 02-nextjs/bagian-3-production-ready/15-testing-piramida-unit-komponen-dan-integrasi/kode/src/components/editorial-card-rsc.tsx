// File: src/components/editorial-card-rsc.tsx
export async function EditorialCardRsc({ slug }: { slug: string }) {
  const title = slug === 'jejak-kopi-gayo' ? 'Jejak Kopi Arabika Gayo' : 'Artikel Kurasi';
  return (
    <article data-testid="editorial-rsc-card">
      <h2>{title}</h2>
    </article>
  );
}
