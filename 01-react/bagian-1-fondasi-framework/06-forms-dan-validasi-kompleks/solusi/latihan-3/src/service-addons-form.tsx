// File: src/service-addons-form.tsx
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';

const BASE_PRICE_RUPIAH = 100000;

const addonsSchema = z
  .object({
    addons: z.array(
      z.object({
        name: z.string({ error: 'Nama layanan wajib diisi.' }).trim().min(2, {
          error: 'Minimal 2 karakter.',
        }),
        priceRupiah: z
          .number({ error: 'Harga wajib berupa angka.' })
          .int({ error: 'Harga wajib bilangan bulat.' })
          .min(10000, { error: 'Minimal Rp10.000.' }),
      }),
    ),
    dpRupiah: z
      .number({ error: 'DP wajib berupa angka.' })
      .int({ error: 'DP wajib bilangan bulat.' })
      .min(0, { error: 'DP tidak boleh negatif.' }),
  })
  .superRefine((val, ctx) => {
    const total =
      BASE_PRICE_RUPIAH +
      val.addons.reduce((acc, item) => acc + (Number.isFinite(item.priceRupiah) ? item.priceRupiah : 0), 0);
    if (val.dpRupiah > total) {
      ctx.addIssue({
        code: 'custom',
        path: ['dpRupiah'],
        message: 'DP tidak boleh melebihi total tagihan.',
      });
    }
  });

type AddonsFormValues = z.infer<typeof addonsSchema>;

function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function ServiceAddonsForm() {
  const [savedTotal, setSavedTotal] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<AddonsFormValues>({
    resolver: zodResolver(addonsSchema),
    defaultValues: {
      addons: [{ name: 'Creambath Mini', priceRupiah: 45000 }],
      dpRupiah: 50000,
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'addons' });
  const watchedAddons = watch('addons');
  const subtotal =
    BASE_PRICE_RUPIAH +
    watchedAddons.reduce((sum, a) => sum + (Number.isFinite(a.priceRupiah) ? a.priceRupiah : 0), 0);

  return (
    <form
      onSubmit={handleSubmit((data) => {
        const total = BASE_PRICE_RUPIAH + data.addons.reduce((s, a) => s + a.priceRupiah, 0);
        setSavedTotal(`${formatIdr(total)} (DP ${formatIdr(data.dpRupiah)})`);
      })}
      noValidate
    >
      <p>Subtotal: {formatIdr(subtotal)}</p>
      {fields.map((field, index) => (
        <div key={field.id}>
          <input aria-label={`Tambahan ${index + 1}`} {...register(`addons.${index}.name`)} />
          <input
            type="number"
            aria-label={`Harga ${index + 1}`}
            {...register(`addons.${index}.priceRupiah`, { valueAsNumber: true })}
          />
          <button type="button" onClick={() => remove(index)}>
            Hapus {index + 1}
          </button>
        </div>
      ))}

      <button type="button" onClick={() => append({ name: '', priceRupiah: 20000 })}>
        Tambah item
      </button>

      <div>
        <label htmlFor="dp-input">Uang muka (DP)</label>
        <input
          id="dp-input"
          type="number"
          {...register('dpRupiah', { valueAsNumber: true })}
        />
        {errors.dpRupiah?.message ? <span role="alert">{errors.dpRupiah.message}</span> : null}
      </div>

      <button type="submit">Hitung & simpan</button>
      {savedTotal ? <p role="status">{savedTotal}</p> : null}
    </form>
  );
}
