// File: test/error-redactor.test.ts
import { describe, expect, it } from 'vitest';
import { redactErrorEvent } from '../src/error-redactor.ts';

describe('Latihan 2 · redactErrorEvent', () => {
  it('menyensor NIK, telepon, email, dan header Authorization sebelum dikirim ke telemetry', () => {
    const out = redactErrorEvent({
      message: 'Error NIK 3171000000000001 WA 081234568901 email budi@antrerapi.test Bearer abc.def',
      tenantSlug: 'salon-melati.antrerapi.test',
      authorizationHeader: 'Bearer rahasia',
    });

    expect(out.message).toBe(
      'Error NIK [NIK-DISENSOR] WA [TELEPON-DISENSOR] email [EMAIL-DISENSOR] Bearer [TOKEN-DISENSOR]',
    );
    expect(out.authorizationHeader).toBe('[DISENSOR]');
  });
});
