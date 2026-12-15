// File: test/migration.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { resolveLegacyEnvVar } from '../src/migration/compat-bridge.tsx';
import { scanLegacyReactCode } from '../src/migration/legacy-scanner.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 29 — Migrasi Codebase React Legacy ke Vite 8 & React 19', () => {
  it('mendeteksi 6 pola breaking legacy dan mengklasifikasikan prioritasnya', () => {
    const sample = `
      const api = process.env.REACT_APP_API_URL;
      ReactDOM.render(<App />, root);
      const C = forwardRef((p, r) => <div ref={r} />);
      C.defaultProps = { x: 1 };
      C.propTypes = { x: PropTypes.number };
      const wrapper = shallow(<C />);
    `;
    const tasks = scanLegacyReactCode(sample);
    expect(tasks.length).toBe(6);
    expect(tasks[0]?.priority).toBe('P0-BLOCKER');
  });

  it('memprioritaskan ANTRERAPI_* di atas REACT_APP_* dan meneruskan ref sebagai prop', async () => {
    expect(
      resolveLegacyEnvVar(
        { ANTRERAPI_API_URL: 'https://new.antrerapi.test', REACT_APP_API_URL: 'https://old.antrerapi.test' },
        'API_URL',
      ),
    ).toBe('https://new.antrerapi.test');

    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByTestId('task-count').textContent).toBe('Temuan Migrasi: 4');
    await user.click(screen.getByRole('button', { name: /pindai kode modern/i }));
    expect(screen.getByTestId('task-count').textContent).toBe('Temuan Migrasi: 0');
  });
});
