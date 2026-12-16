// File: test/feature-schematic.test.ts
import { describe, expect, it } from 'vitest';
import { generateFeatureSchematicFiles } from '../src/feature-schematic';

describe('M30 Latihan 1 · Generator Schematic Fitur', () => {
  it('menghasilkan 3 berkas standar komponen, service, dan spec', () => {
    const files = generateFeatureSchematicFiles('kyc-audit');
    expect(files).toEqual([
      'src/app/features/kyc-audit/kyc-audit.component.ts',
      'src/app/features/kyc-audit/kyc-audit.service.ts',
      'src/app/features/kyc-audit/kyc-audit.component.spec.ts',
    ]);
  });
});
