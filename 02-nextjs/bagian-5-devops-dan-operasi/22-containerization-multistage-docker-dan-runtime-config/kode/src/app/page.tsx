// File: src/app/page.tsx

export default function HomePage() {
  const publicOrigin =
    process.env.NEXT_PUBLIC_STOREFRONT_ORIGIN ?? 'https://nusamarket.test';

  return (
    <main>
      <h1>NusaMarket Container Runtime</h1>
      <p>Origin publik build-time: {publicOrigin}</p>
      <p>Health endpoint: /api/health</p>
    </main>
  );
}
