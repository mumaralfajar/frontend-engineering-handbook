// File: src/status-badge.ts

export function resolveStatusBadge(
  status: 'ACTIVE' | 'FROZEN' | 'PENDING'
): string {
  switch (status) {
    case 'ACTIVE':
      return 'Aktif';
    case 'FROZEN':
      return 'Terblokir';
    case 'PENDING':
      return 'Menunggu';
  }
}
