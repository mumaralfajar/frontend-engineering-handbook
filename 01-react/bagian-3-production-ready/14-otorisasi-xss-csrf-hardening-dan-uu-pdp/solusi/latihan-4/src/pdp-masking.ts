// File: src/pdp-masking.ts
export function maskNik(nik: string): string {
  const digits = nik.replace(/\D/g, '');
  if (digits.length < 12) {
    return '****';
  }
  return `${digits.slice(0, 4)}${'*'.repeat(digits.length - 8)}${digits.slice(-4)}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10) {
    return '****';
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

export function redactPiiForLog(record: {
  event: string;
  nik?: string;
  phone?: string;
}) {
  return {
    event: record.event,
    ...(record.nik ? { nik: maskNik(record.nik) } : {}),
    ...(record.phone ? { phone: maskPhone(record.phone) } : {}),
  };
}
