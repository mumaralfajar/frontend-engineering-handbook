// File: src/qa-to-e2e.ts
export function mapManualCheckToAssertion(check: 'status-404' | 'no-console-error' | 'proxy-header'): string {
  switch (check) {
    case 'status-404':
      return 'expect(response?.status()).toBe(404)';
    case 'no-console-error':
      return 'expect(consoleErrors).toEqual([])';
    case 'proxy-header':
      return "expect(response?.headers()['x-nusamarket-proxy']).toBe('active')";
  }
}
