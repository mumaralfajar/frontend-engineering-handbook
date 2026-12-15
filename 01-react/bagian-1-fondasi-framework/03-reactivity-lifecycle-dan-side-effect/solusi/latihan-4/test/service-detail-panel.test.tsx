// File: test/service-detail-panel.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { ServiceDetailPanel } from '../src/service-detail-panel.tsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('ServiceDetailPanel membatalkan fetch lama dengan AbortController dan memutus ResizeObserver lewat ref cleanup React 19', async () => {
  const abortedUrls: string[] = [];
  const fetchMock = vi.fn<typeof fetch>((input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    return new Promise((resolve) => {
      init?.signal?.addEventListener('abort', () => {
        abortedUrls.push(url);
      });
      if (url.endsWith('/SVC-2')) {
        resolve(new Response(JSON.stringify({ name: 'Hair Spa Premium' }), { status: 200 }));
      }
    });
  });
  vi.stubGlobal('fetch', fetchMock);

  const onDisconnect = vi.fn();
  const { rerender, unmount } = render(
    <ServiceDetailPanel serviceId="SVC-1" onObserverDisconnect={onDisconnect} />,
  );

  rerender(<ServiceDetailPanel serviceId="SVC-2" onObserverDisconnect={onDisconnect} />);

  await waitFor(() => {
    expect(screen.getByTestId('service-title').textContent).toBe('Hair Spa Premium');
  });
  expect(abortedUrls).toEqual(['/api/services/SVC-1']);

  unmount();
  expect(onDisconnect).toHaveBeenCalledTimes(1);
});
