// File: src/components/security-console.tsx
import { type ReactNode, useState } from 'react';
import {
  type AuthSubject,
  canPerformAction,
  type SecurityAction,
  type TenantResource,
  type TenantRole,
} from '../security/access-policy.ts';
import { maskBalance, maskNik, maskPhone } from '../security/pdp-masking.ts';
import { sanitizeCustomerNoteHtml } from '../security/xss-sanitizer.ts';

function CanPerform({
  subject,
  action,
  resource,
  fallback = null,
  children,
}: {
  subject: AuthSubject;
  action: SecurityAction;
  resource: TenantResource;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  return canPerformAction(subject, action, resource) ? <>{children}</> : <>{fallback}</>;
}

const SAMPLE_DIRTY_NOTE =
  '<p>Pelanggan sensitif <strong>alergi parfum</strong>.</p><img src=x onerror=alert(1)><script>alert(1)</script>';

export function SecurityConsole() {
  const [role, setRole] = useState<TenantRole>('STAFF');
  const [noteInput, setNoteInput] = useState(SAMPLE_DIRTY_NOTE);
  const subject: AuthSubject = {
    role,
    tenantSlug: 'salon-melati.antrerapi.test',
  };
  const resource: TenantResource = {
    tenantSlug: 'salon-melati.antrerapi.test',
  };

  const cleanHtml = sanitizeCustomerNoteHtml(noteInput);

  return (
    <div className="app-shell">
      <section className="panel" aria-labelledby="rbac-heading">
        <h2 id="rbac-heading">1. RBAC / ABAC &amp; Privasi UU PDP (BR-05)</h2>
        <div className="toolbar">
          <label htmlFor="m14-role">Role operator:</label>
          <select
            id="m14-role"
            value={role}
            onChange={(e) => setRole(e.target.value as TenantRole)}
          >
            <option value="STAFF">STAFF</option>
            <option value="ADMIN">ADMIN</option>
            <option value="OWNER">OWNER</option>
          </select>
        </div>

        <p>
          NIK: <strong data-testid="masked-nik">{maskNik('3171021508950001', role)}</strong> ·
          Telepon: <strong data-testid="masked-phone">{maskPhone('081234568901', role)}</strong> ·
          Omzet: <strong data-testid="masked-balance">{maskBalance(12500000, role)}</strong>
        </p>

        <CanPerform
          subject={subject}
          action="MANAGE_BILLING"
          resource={resource}
          fallback={<p role="status">Tombol penagihan disembunyikan untuk role {role}.</p>}
        >
          <button type="button">Kelola Penagihan Outlet (Khusus OWNER)</button>
        </CanPerform>
      </section>

      <section className="panel" aria-labelledby="xss-heading">
        <h2 id="xss-heading">2. Sanitasi DOMPurify untuk Catatan Pelanggan</h2>
        <label htmlFor="m14-note">HTML catatan pelanggan:</label>
        <input
          id="m14-note"
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          style={{ width: '100%', marginTop: '0.5rem', marginBottom: '0.75rem' }}
        />
        <div data-testid="sanitized-note-preview" dangerouslySetInnerHTML={{ __html: cleanHtml }} />
      </section>
    </div>
  );
}
