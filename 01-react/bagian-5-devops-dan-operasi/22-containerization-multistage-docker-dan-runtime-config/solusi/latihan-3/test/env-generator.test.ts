// File: test/env-generator.test.ts
import { describe, expect, it } from 'vitest';
import { generateSafeEnvJs } from '../src/env-generator.ts';

describe('Latihan 3 — Generator env.js Aman', () => {
  it('mengonversi prefix ANTRERAPI_ menjadi camelCase dan meng-escape karakter JSON aman', () => {
    const out = generateSafeEnvJs({
      ANTRERAPI_APP_ENV: 'staging',
      ANTRERAPI_API_BASE_URL: "https://staging.antrerapi.test/'quote'",
      OTHER_ENV: 'ignored',
    });

    expect(out).toContain('"appEnv":"staging"');
    expect(out).toContain("https://staging.antrerapi.test/'quote'");
    expect(out).not.toContain('OTHER_ENV');
  });

  it('melempar error bila ada nama variabel rahasia', () => {
    expect(() =>
      generateSafeEnvJs({
        ANTRERAPI_DB_PASSWORD: 'rahasia',
      }),
    ).toThrow(/sensitif/i);
  });
});
