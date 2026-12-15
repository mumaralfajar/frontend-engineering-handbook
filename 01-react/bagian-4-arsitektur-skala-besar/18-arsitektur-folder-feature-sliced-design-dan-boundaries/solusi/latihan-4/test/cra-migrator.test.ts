// File: test/cra-migrator.test.ts
import { describe, expect, it } from 'vitest';
import { planCraToFsdMigration } from '../src/cra-migrator.ts';

describe('Latihan 4 · planCraToFsdMigration', () => {
  it('memetakan folder flat CRA ke target layer FSD yang tepat', () => {
    const plan = planCraToFsdMigration([
      'src/utils/currency.ts',
      'src/components/BookingRow.tsx',
      'src/hooks/useCheckin.ts',
    ]);
    expect(plan).toEqual([
      { from: 'src/utils/currency.ts', to: 'src/shared/lib/currency.ts' },
      { from: 'src/components/BookingRow.tsx', to: 'src/entities/booking/ui/BookingRow.tsx' },
      { from: 'src/hooks/useCheckin.ts', to: 'src/features/checkin-booking/model/useCheckin.ts' },
    ]);
  });
});
