// File: src/app/articles/[slug]/page.tsx
import { notFound } from 'next/navigation';
import { getArticleBySlug } from '../../../server/catalog-dal';

export async function generateStaticParams() {
  return [{ slug: 'jejak-kopi-gayo' }];
}

export default async function EditorialArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) {
    notFound();
  }

  return (
    <article>
      <h1 data-testid="article-title">{article.title}</h1>
      <p>{article.excerpt}</p>
      <p>{article.body}</p>
    </article>
  );
}
