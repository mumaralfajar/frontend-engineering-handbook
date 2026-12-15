// File: src/lazy-detail-screen.tsx
import { useLoaderData, type LoaderFunctionArgs } from 'react-router';

const KNOWN_IDS = new Set(['SVC-1', 'SVC-2']);

export function loader({ params }: LoaderFunctionArgs): { readonly serviceId: string } {
  const id = params.serviceId ?? '';
  if (!KNOWN_IDS.has(id)) {
    throw new Response('Layanan tidak ditemukan', { status: 404, statusText: 'Not Found' });
  }
  return { serviceId: id };
}

export function Component() {
  const { serviceId } = useLoaderData<{ readonly serviceId: string }>();
  return <h1 data-testid="lazy-title">Layanan {serviceId}</h1>;
}
