// File: src/outlet-header.tsx
export interface OutletHeaderProps {
  readonly tenantSlug: string;
  readonly outletName: string;
  readonly depositMinimumIdr: number;
  readonly openAtUtc: string;
  readonly timeZone: 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';
}

const ZONE_MAP: Readonly<Record<OutletHeaderProps['timeZone'], string>> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

export function OutletHeader({
  tenantSlug,
  outletName,
  depositMinimumIdr,
  openAtUtc,
  timeZone,
}: OutletHeaderProps) {
  if (!/^[a-z0-9-]+$/.test(tenantSlug)) {
    throw new RangeError('Slug tenant tidak valid.');
  }
  if (!Number.isSafeInteger(depositMinimumIdr) || depositMinimumIdr < 0) {
    throw new RangeError('DP minimum wajib integer IDR non-negatif.');
  }

  const formattedDp = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(depositMinimumIdr);

  const parsedDate = new Date(openAtUtc);
  if (Number.isNaN(parsedDate.getTime())) {
    throw new RangeError(`Timestamp UTC tidak valid: ${openAtUtc}`);
  }

  const formattedTime = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(parsedDate);

  return (
    <header data-tenant-domain={`${tenantSlug}.antrerapi.test`}>
      <h1>{outletName}</h1>
      <p>
        Domain: {tenantSlug}.antrerapi.test · Buka: {formattedTime} {ZONE_MAP[timeZone]}
      </p>
      <p data-testid="dp-label">Uang muka minimal: {formattedDp}</p>
    </header>
  );
}
