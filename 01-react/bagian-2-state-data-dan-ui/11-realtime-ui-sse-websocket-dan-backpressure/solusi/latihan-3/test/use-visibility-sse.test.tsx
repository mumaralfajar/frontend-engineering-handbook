// File: test/use-visibility-sse.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useVisibilitySse } from '../src/use-visibility-sse.ts';

afterEach(() => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: 'visible',
  });
  cleanup();
});

function StreamProbe({ openStream }: { openStream: () => { close: () => void } }) {
  const status = useVisibilitySse(openStream);
  return <p data-testid="probe">{status}</p>;
}

describe('Latihan 3 · useVisibilitySse', () => {
  it('menutup koneksi saat tab hidden dan membuka ulang saat visible', async () => {
    const closeSpy = vi.fn();
    const openSpy = vi.fn(() => ({ close: closeSpy }));

    render(<StreamProbe openStream={openSpy} />);
    expect(screen.getByTestId('probe').textContent).toBe('active');
    expect(openSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(screen.getByTestId('probe').textContent).toBe('paused');
    expect(closeSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'visible',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(screen.getByTestId('probe').textContent).toBe('active');
    expect(openSpy).toHaveBeenCalledTimes(2);
  });
});
