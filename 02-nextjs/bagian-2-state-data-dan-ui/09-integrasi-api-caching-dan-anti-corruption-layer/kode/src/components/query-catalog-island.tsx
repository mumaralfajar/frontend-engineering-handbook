// File: src/components/query-catalog-island.tsx
'use client';

import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { PublicCatalogItem } from '../server/upstream-acl';

function CatalogListInner({
  initialData,
}: {
  initialData: readonly PublicCatalogItem[];
}) {
  const { data } = useQuery({
    queryKey: ['nusamarket-catalog'],
    queryFn: async () => {
      const res = await fetch('/api/v1/catalog');
      const json = (await res.json()) as { items: PublicCatalogItem[] };
      return json.items;
    },
    initialData: [...initialData],
    staleTime: 60_000,
  });

  return (
    <ul data-testid="acl-catalog-list">
      {data.map((item) => (
        <li key={item.id}>
          {item.name} — Rp {item.priceIdr.toLocaleString('id-ID')}
        </li>
      ))}
    </ul>
  );
}

export function QueryCatalogIsland({
  initialData,
}: {
  initialData: readonly PublicCatalogItem[];
}) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <CatalogListInner initialData={initialData} />
    </QueryClientProvider>
  );
}
