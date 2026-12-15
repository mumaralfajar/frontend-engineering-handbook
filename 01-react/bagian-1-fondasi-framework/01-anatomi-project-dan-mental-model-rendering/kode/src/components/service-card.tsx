// File: src/components/service-card.tsx
import { formatRupiah, type OutletService } from '../domain/booking.ts';

export interface ServiceCardProps {
  readonly service: OutletService;
}

export function ServiceCard({ service }: ServiceCardProps) {
  return (
    <li className="service-card" data-service-id={service.serviceId}>
      <h2>{service.name}</h2>
      <p>Durasi: {service.durationMinutes} menit</p>
      <p>Tarif: {formatRupiah(service.priceIdr)}</p>
      <p>Staf aktif: {service.activeStaffCount} orang</p>
    </li>
  );
}
