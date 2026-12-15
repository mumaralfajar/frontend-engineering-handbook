// File: src/routes/booking-wizard-page.tsx
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { capstoneKeys } from '../api/capstone-query-keys.ts';
import { useTenantState } from '../context/tenant-context.tsx';
import {
  defaultCreateBookingSubmitter,
  formatCustomerPhone,
  formatRupiah,
  SERVICE_CATALOG,
  type BookingItem,
  type CreateBookingSubmitter,
  type ProblemDetails,
} from '../domain/antrerapi-data.ts';
import {
  bookingFormSchema,
  calculateBookingTotal,
  type BookingFormValues,
} from '../schemas/booking-form-schema.ts';

interface BookingWizardPageProps {
  submitter?: CreateBookingSubmitter;
}

export function BookingWizardPage({
  submitter = defaultCreateBookingSubmitter,
}: BookingWizardPageProps) {
  const queryClient = useQueryClient();
  const { tenantSlug, tenant, role } = useTenantState();
  const [step, setStep] = useState<1 | 2>(1);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [conflictProblem, setConflictProblem] = useState<ProblemDetails | null>(null);
  const [createdMessage, setCreatedMessage] = useState<string | null>(null);
  const [focusSummaryNonce, setFocusSummaryNonce] = useState(0);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const {
    register,
    control,
    trigger,
    handleSubmit,
    watch,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    mode: 'onSubmit',
    defaultValues: {
      serviceId: 'svc-potong-cuci',
      addons: [{ name: 'Vitamin Rambut', priceRupiah: 35000 }],
      dpRupiah: 50000,
      customerName: '',
      customerPhone: '',
      slotLabel: '10:00',
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'addons' });
  const watchedServiceId = watch('serviceId');
  const watchedAddons = watch('addons');
  const totalRupiah = calculateBookingTotal(watchedServiceId, watchedAddons);

  const errorList: Array<{ name: string; message: string }> = [];
  if (errors.serviceId?.message) {
    errorList.push({ name: 'serviceId', message: errors.serviceId.message });
  }
  if (Array.isArray(errors.addons)) {
    errors.addons.forEach((err, i) => {
      if (err?.name?.message) {
        errorList.push({ name: `addons.${i}.name`, message: err.name.message });
      }
      if (err?.priceRupiah?.message) {
        errorList.push({ name: `addons.${i}.priceRupiah`, message: err.priceRupiah.message });
      }
    });
  }
  if (errors.dpRupiah?.message) {
    errorList.push({ name: 'dpRupiah', message: errors.dpRupiah.message });
  }
  if (errors.customerName?.message) {
    errorList.push({ name: 'customerName', message: errors.customerName.message });
  }
  if (errors.customerPhone?.message) {
    errorList.push({ name: 'customerPhone', message: errors.customerPhone.message });
  }
  if (errors.slotLabel?.message) {
    errorList.push({ name: 'slotLabel', message: errors.slotLabel.message });
  }

  useEffect(() => {
    if (focusSummaryNonce > 0 && errorList.length > 0) {
      errorSummaryRef.current?.focus();
    }
  }, [focusSummaryNonce, errorList.length]);

  async function goToStep2() {
    const valid = await trigger(['serviceId', 'addons', 'dpRupiah']);
    if (valid) {
      setStep(2);
      return;
    }
    setFocusSummaryNonce((n) => n + 1);
  }

  const onValidSubmit = handleSubmit(
    async (values) => {
      setConflictProblem(null);
      setCreatedMessage(null);

      const total = calculateBookingTotal(values.serviceId, values.addons);
      const res = await submitter({
        tenantSlug,
        idempotencyKey,
        slotLabel: values.slotLabel,
        customerName: values.customerName,
        totalRupiah: total,
        dpRupiah: values.dpRupiah,
      });

      setIdempotencyKey(crypto.randomUUID());
      if (!res.ok) {
        setConflictProblem(res.problem);
        return;
      }

      const newBooking: BookingItem = {
        id: res.bookingCode,
        tenantSlug,
        customerName: values.customerName,
        customerPhone: values.customerPhone,
        serviceName:
          SERVICE_CATALOG.find((svc) => svc.id === values.serviceId)?.name ?? 'Layanan',
        staffName: tenant.staffList[0] ?? 'Staf',
        status: 'MENUNGGU',
        totalRupiah: total,
        dpRupiah: values.dpRupiah,
        startIsoUtc: new Date().toISOString(),
      };
      queryClient.setQueryData<readonly BookingItem[]>(
        capstoneKeys.bookings(tenantSlug),
        (prev = []) => [...prev, newBooking],
      );

      setCreatedMessage(
        `Booking ${res.bookingCode} untuk ${values.customerName} (${formatCustomerPhone(
          values.customerPhone,
          role,
        )}) pada slot ${res.slotLabel} (${tenant.timeZone}) tersimpan · Total ${formatRupiah(total)}.`,
      );
    },
    () => {
      setFocusSummaryNonce((n) => n + 1);
    },
  );

  return (
    <section className="panel" aria-labelledby="capstone-wizard-heading">
      <h2 id="capstone-wizard-heading">Buat booking baru — Langkah {step} dari 2</h2>

      {errorList.length > 0 ? (
        <div ref={errorSummaryRef} tabIndex={-1} role="alert" className="error-banner">
          <strong>Periksa {errorList.length} kesalahan:</strong>
          <ul>
            {errorList.map((err) => (
              <li key={err.name}>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setFocus(err.name as keyof BookingFormValues)}
                >
                  {err.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <form onSubmit={onValidSubmit} className="field-grid" noValidate>
        <div className="field-grid" hidden={step !== 1}>
          <div className="field-row">
            <label htmlFor="cap-service">Layanan utama</label>
            <select id="cap-service" {...register('serviceId')}>
              {SERVICE_CATALOG.map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.name} ({formatRupiah(svc.priceRupiah)})
                </option>
              ))}
            </select>
          </div>

          <fieldset className="field-grid">
            <legend>Layanan tambahan</legend>
            {fields.map((field, index) => (
              <div key={field.id} className="toolbar" style={{ marginBottom: 0 }}>
                <input
                  aria-label={`Nama tambahan #${index + 1}`}
                  {...register(`addons.${index}.name`)}
                />
                <input
                  type="number"
                  aria-label={`Harga tambahan #${index + 1}`}
                  {...register(`addons.${index}.priceRupiah`, { valueAsNumber: true })}
                />
                <button type="button" className="secondary" onClick={() => remove(index)}>
                  Hapus #{index + 1}
                </button>
              </div>
            ))}
            <div>
              <button
                type="button"
                className="secondary"
                onClick={() => append({ name: '', priceRupiah: 25000 })}
              >
                + Tambah layanan tambahan
              </button>
            </div>
          </fieldset>

          <div className="field-row">
            <label htmlFor="cap-dp">Uang muka / DP (Total {formatRupiah(totalRupiah)})</label>
            <input
              id="cap-dp"
              type="number"
              aria-invalid={Boolean(errors.dpRupiah)}
              aria-describedby={errors.dpRupiah ? 'cap-dp-error' : undefined}
              {...register('dpRupiah', { valueAsNumber: true })}
            />
            {errors.dpRupiah?.message ? (
              <span id="cap-dp-error" style={{ color: '#b91c1c', fontSize: '0.875rem' }}>
                {errors.dpRupiah.message}
              </span>
            ) : null}
          </div>

          <div>
            <button type="button" onClick={() => void goToStep2()}>
              Lanjut ke jadwal &amp; pelanggan
            </button>
          </div>
        </div>

        <div className="field-grid" hidden={step !== 2}>
          <div className="field-row">
            <label htmlFor="cap-customer-name">Nama pelanggan</label>
            <input
              id="cap-customer-name"
              aria-invalid={Boolean(errors.customerName)}
              aria-describedby={errors.customerName ? 'cap-customer-name-error' : undefined}
              {...register('customerName')}
            />
            {errors.customerName?.message ? (
              <span id="cap-customer-name-error" style={{ color: '#b91c1c', fontSize: '0.875rem' }}>
                {errors.customerName.message}
              </span>
            ) : null}
          </div>

          <div className="field-row">
            <label htmlFor="cap-customer-phone">Nomor telepon</label>
            <input
              id="cap-customer-phone"
              aria-invalid={Boolean(errors.customerPhone)}
              aria-describedby={errors.customerPhone ? 'cap-customer-phone-error' : undefined}
              {...register('customerPhone')}
            />
            {errors.customerPhone?.message ? (
              <span id="cap-customer-phone-error" style={{ color: '#b91c1c', fontSize: '0.875rem' }}>
                {errors.customerPhone.message}
              </span>
            ) : null}
          </div>

          <div className="field-row">
            <label htmlFor="cap-slot">Slot waktu ({tenant.timeZone})</label>
            <select id="cap-slot" {...register('slotLabel')}>
              <option value="10:00">10:00 (simulasi 409)</option>
              <option value="10:30">10:30</option>
              <option value="11:30">11:30</option>
            </select>
          </div>

          <div className="toolbar" style={{ marginBottom: 0 }}>
            <button type="button" className="secondary" onClick={() => setStep(1)}>
              Kembali
            </button>
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Mengirim...' : 'Simpan booking'}
            </button>
            <small>
              Idempotency-Key: <code>{idempotencyKey.slice(0, 8)}</code>
            </small>
          </div>
        </div>
      </form>

      {conflictProblem ? (
        <div className="error-banner" role="alert" style={{ marginTop: '1rem' }}>
          <strong>
            {conflictProblem.status} {conflictProblem.title}
          </strong>
          <p>{conflictProblem.detail}</p>
          <div className="toolbar" style={{ marginBottom: 0 }}>
            {conflictProblem.alternativeSlots?.map((alt) => (
              <button
                key={alt}
                type="button"
                className="secondary"
                onClick={() => setValue('slotLabel', alt)}
              >
                Pilih slot {alt}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {createdMessage ? (
        <div className="success-banner" role="status" style={{ marginTop: '1rem' }}>
          {createdMessage}
        </div>
      ) : null}
    </section>
  );
}
