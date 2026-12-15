// File: src/app/(editorial)/articles/[slug]/page.tsx
import { notFound } from 'next/navigation';

const ARTICLES: Readonly<Record<string, { title: string; body: string }>> = {
  'panduan-seduh': {
    title: 'Panduan Seduh Kopi Arabika Gayo',
    body: 'Gunakan rasio 1:15 dengan air bersuhu 92°C.',
  },
};

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = ARTICLES[slug];
  if (!article) {
    notFound();
  }

  return (
    <article>
      <h1>{article.title}</h1>
      <p>{article.body}</p>
    </article>
  );
}
