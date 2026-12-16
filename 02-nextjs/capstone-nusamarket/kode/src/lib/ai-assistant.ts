// File: src/lib/ai-assistant.ts
import { z } from 'zod';

export const AssistantBlockSchema = z.discriminatedUnion('type', [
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
]);

export type AssistantBlock = z.infer<typeof AssistantBlockSchema>;

export function sanitizeAiMarkdown(raw: string): string {
  return raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:javascript|vbscript|data):/gi, '');
}

const AI_CATALOG = [
  { id: 'nm-01', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000 },
  { id: 'nm-02', name: 'Tenun Ikat Sikka', priceIdr: 420000 },
];

export function searchCatalogAssistantTool(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return AI_CATALOG;
  return AI_CATALOG.filter((item) => item.name.toLowerCase().includes(q));
}
