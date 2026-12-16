// File: src/dynamic-validators.ts
export interface FieldMeta {
  readonly key: string;
  readonly required?: boolean;
  readonly min?: number;
}

export function buildDynamicFieldValidators(
  meta: FieldMeta,
  value: unknown
): string[] {
  const errors: string[] = [];
  if (meta.required && (value === null || value === undefined || value === '')) {
    errors.push(`${meta.key} wajib diisi.`);
  }
  if (typeof meta.min === 'number' && typeof value === 'number' && value < meta.min) {
    errors.push(`${meta.key} minimal ${meta.min}.`);
  }
  return errors;
}
