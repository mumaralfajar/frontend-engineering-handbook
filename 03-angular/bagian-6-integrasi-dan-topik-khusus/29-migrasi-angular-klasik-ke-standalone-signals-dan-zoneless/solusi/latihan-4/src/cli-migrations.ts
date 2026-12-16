// File: src/cli-migrations.ts
export function generateCliMigrationCommands(): readonly string[] {
  return [
    'ng generate @angular/core:standalone',
    'ng generate @angular/core:control-flow',
    'ng generate @angular/core:inject',
    'ng generate @angular/core:signal-input-migration',
  ];
}
