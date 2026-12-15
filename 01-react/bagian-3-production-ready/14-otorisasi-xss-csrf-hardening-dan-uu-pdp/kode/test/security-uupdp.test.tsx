// File: test/security-uupdp.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { SecurityConsole } from '../src/components/security-console.tsx';
import { canPerformAction, getVisibleMenuItems } from '../src/security/access-policy.ts';
import { createCsrfHeaders, readCookieValue } from '../src/security/csrf-client.ts';
import { maskBalance, maskNik, maskPhone, redactAuditPayload } from '../src/security/pdp-masking.ts';
import { buildStrictCspHeader, sanitizeCustomerNoteHtml } from '../src/security/xss-sanitizer.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 14 · RBAC/ABAC, XSS/CSP/CSRF & UU PDP', () => {
  it('menolak akses lintas tenant bahkan untuk OWNER (BR-01) dan memfilter menu per role', () => {
    expect(
      canPerformAction(
        { role: 'OWNER', tenantSlug: 'salon-melati.antrerapi.test' },
        'MANAGE_BILLING',
        { tenantSlug: 'klinik-sehat.antrerapi.test' },
      ),
    ).toBe(false);

    const staffMenu = getVisibleMenuItems(
      { role: 'STAFF', tenantSlug: 'salon-melati.antrerapi.test' },
      { tenantSlug: 'salon-melati.antrerapi.test' },
    );
    expect(staffMenu.map((m) => m.id)).toEqual(['queue']);
  });

  it('membersihkan payload XSS memakai DOMPurify di DOM, menyusun CSP Trusted Types, dan menolak injeksi nonce', () => {
    const clean = sanitizeCustomerNoteHtml(
      '<p>Aman <strong>sekali</strong></p><img src=x onerror=alert(1)><script>alert(1)</script>',
    );
    expect(clean).toContain('<strong>sekali</strong>');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onerror');

    const csp = buildStrictCspHeader({
      nonce: 'nonce-abc12345',
      apiOrigin: 'https://api.antrerapi.test',
    });
    expect(csp).toContain("'nonce-nonce-abc12345'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('trusted-types dompurify');
    expect(csp).toContain("require-trusted-types-for 'script'");

    expect(() =>
      buildStrictCspHeader({
        nonce: 'bad; script-src *',
        apiOrigin: 'https://api.antrerapi.test',
      }),
    ).toThrow();

    expect(readCookieValue('XSRF-TOKEN=%E0%A4%A', 'XSRF-TOKEN')).toBeNull();
    expect(() => createCsrfHeaders('XSRF-TOKEN=   ')).toThrow();
    expect(createCsrfHeaders('session=ok; XSRF-TOKEN=csrf-xyz-123')).toEqual({
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'csrf-xyz-123',
    });
  });

  it('me-mask NIK, telepon, saldo & log audit sesuai UU PDP (BR-05) serta me-render aman', async () => {
    const user = userEvent.setup();
    expect(maskNik('3171000000000001', 'STAFF')).toBe('3171********0001');
    expect(maskNik('31710001', 'STAFF')).toBe('****');
    expect(maskPhone('081234568901', 'STAFF')).toBe('0812-****-8901');
    expect(maskPhone('08125678', 'STAFF')).toBe('****');
    expect(maskBalance(12500000, 'STAFF')).toBe('Rp ***.***');
    expect(
      redactAuditPayload({
        bookingId: 'AR-101',
        tenantSlug: 'salon-melati.antrerapi.test',
        nik: '3171000000000001',
        phone: '081234568901',
      }),
    ).toEqual({
      bookingId: 'AR-101',
      tenantSlug: 'salon-melati.antrerapi.test',
      nikMasked: '3171********0001',
      phoneMasked: '0812-****-8901',
    });

    render(<SecurityConsole />);
    expect(screen.getByTestId('masked-nik').textContent).toBe('3171********0001');
    expect(screen.getByRole('status').textContent).toContain('403');
    const preview = screen.getByTestId('sanitized-note-preview');
    expect(preview.innerHTML).not.toContain('<script');
    expect(preview.innerHTML).not.toContain('onerror');

    await user.selectOptions(screen.getByLabelText('Role operator:'), 'OWNER');
    expect(screen.getByRole('button', { name: 'Kelola Penagihan Outlet (Khusus OWNER)' })).toBeTruthy();
    expect(screen.getByTestId('masked-nik').textContent).toBe('3171000000000001');
  });
});
