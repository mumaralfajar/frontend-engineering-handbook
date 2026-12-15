// File: src/design-tokens.ts
import { cva } from 'class-variance-authority';

export function createDesignTokenCss(tokens: Record<string, string>): string {
  const lines = Object.entries(tokens).map(([key, val]) => `  --${key}: ${val};`);
  return `:root {\n${lines.join('\n')}\n}`;
}

export const buttonVariants = cva('rounded font-medium', {
  variants: {
    intent: {
      primary: 'bg-slate-900 text-white',
      secondary: 'bg-slate-200 text-slate-900',
    },
  },
  defaultVariants: { intent: 'primary' },
});
