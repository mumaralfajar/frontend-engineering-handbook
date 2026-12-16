// File: src/fetcher-mapper.ts

export function mapLegacyDataFetcher(
  fetcher: 'getServerSideProps' | 'getStaticProps' | 'getStaticPaths'
): string {
  if (fetcher === 'getServerSideProps') return 'Async Server Component + Suspense';
  if (fetcher === 'getStaticProps') return 'Async Server Component + "use cache"';
  return 'generateStaticParams()';
}
