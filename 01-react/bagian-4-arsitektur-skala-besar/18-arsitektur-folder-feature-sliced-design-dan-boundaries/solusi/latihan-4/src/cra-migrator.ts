// File: src/cra-migrator.ts
export function planCraToFsdMigration(flatFiles: readonly string[]) {
  return flatFiles.map((file) => {
    const base = file.split('/').pop() ?? file;
    if (file.startsWith('src/utils/')) {
      return { from: file, to: `src/shared/lib/${base}` };
    }
    if (file.includes('BookingRow')) {
      return { from: file, to: `src/entities/booking/ui/${base}` };
    }
    if (file.startsWith('src/hooks/')) {
      return { from: file, to: `src/features/checkin-booking/model/${base}` };
    }
    return { from: file, to: `src/widgets/queue-board/ui/${base}` };
  });
}
