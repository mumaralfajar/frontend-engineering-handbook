// File: src/ai/tool-call-schema.ts
import { z } from 'zod';

export const checkSlotsToolSchema = z.object({
  tool: z.literal('check_slots'),
  tenantSlug: z.string().min(1),
  dateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const proposeBookingToolSchema = z.object({
  tool: z.literal('propose_booking'),
  tenantSlug: z.string().min(1),
  slotId: z.string().min(1),
  serviceName: z.string().min(1),
});

export const aiToolProposalSchema = z.discriminatedUnion('tool', [
  checkSlotsToolSchema,
  proposeBookingToolSchema,
]);

export type AiToolProposal = z.infer<typeof aiToolProposalSchema>;

export function parseAiToolProposal(raw: unknown): AiToolProposal | null {
  const parsed = aiToolProposalSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
