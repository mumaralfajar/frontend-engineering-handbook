// File: src/tool-preview.ts
import { z } from 'zod';

const ToolSchema = z.object({
  tool: z.enum(['check_slots', 'reschedule_booking']),
  bookingId: z.string().min(3),
  requiresUserConfirmation: z.literal(true),
});

export type SafeToolAction = z.infer<typeof ToolSchema>;

export function validateToolPreview(raw: unknown): SafeToolAction | null {
  const res = ToolSchema.safeParse(raw);
  return res.success ? res.data : null;
}
