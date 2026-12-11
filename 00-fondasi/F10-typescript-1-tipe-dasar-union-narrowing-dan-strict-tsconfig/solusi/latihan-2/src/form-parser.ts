// File: src/form-parser.ts
export interface CustomerIntakeInput {
  readonly fullName: string;
  readonly email: string;
  readonly nik: string;
  readonly hasConsent: true;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isValidNik(value: unknown): value is string {
  return typeof value === 'string' && /^\d{16}$/.test(value);
}

export function isCustomerIntakeInput(value: unknown): value is CustomerIntakeInput {
  if (!isPlainObject(value)) return false;
  if (
    !Object.hasOwn(value, 'fullName') ||
    !Object.hasOwn(value, 'email') ||
    !Object.hasOwn(value, 'nik') ||
    !Object.hasOwn(value, 'hasConsent')
  ) {
    return false;
  }

  return (
    typeof value.fullName === 'string' &&
    value.fullName.trim().length >= 2 &&
    typeof value.email === 'string' &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email.trim()) &&
    isValidNik(value.nik) &&
    value.hasConsent === true
  );
}

export function parseCustomerIntake(raw: unknown): CustomerIntakeInput {
  if (!isCustomerIntakeInput(raw)) {
    throw new TypeError('Input formulir tidak valid: pastikan nama, email, NIK 16 digit, dan persetujuan terisi.');
  }
  return {
    fullName: raw.fullName.trim(),
    email: raw.email.trim().toLowerCase(),
    nik: raw.nik,
    hasConsent: true,
  };
}
