// File: test/cli-migrations.test.ts
import { describe, expect, it } from 'vitest';
import { generateCliMigrationCommands } from '../src/cli-migrations';

describe('M29 Latihan 4 · Urutan Schematic Migrasi CLI', () => {
  it('menyusun urutan schematic standalone -> control-flow -> inject -> signal-input', () => {
    const cmds = generateCliMigrationCommands();
    expect(cmds).toHaveLength(4);
    expect(cmds[0]).toContain('standalone');
    expect(cmds[3]).toContain('signal-input-migration');
  });
});
