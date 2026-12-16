// File: src/lib/generative-ui.ts
import { z } from 'zod';

export const GenerativeBlockSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('text'),
    markdown: z.string().min(1).max(2000),
  }),
  z.object({
    type: z.literal('product_card'),
    id: z.string().min(1),
    name: z.string().min(1),
    priceIdr: z.number().int().positive(),
  }),
  z.object({
    type: z.literal('comparison_table'),
    title: z.string().min(1),
    rows: z.array(
      z.object({
        name: z.string().min(1),
        priceIdr: z.number().int().positive(),
      })
    ),
  }),
]);

export type GenerativeBlock = z.infer<typeof GenerativeBlockSchema>;

export function parseGenerativeUiBlock(input: unknown): GenerativeBlock {
  return GenerativeBlockSchema.parse(input);
}

export function sanitizeAiMarkdown(raw: string): string {
  return raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:javascript|vbscript|data):/gi, '');
}
