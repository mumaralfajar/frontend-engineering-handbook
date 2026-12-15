// File: src/accordion.tsx
import { createContext, useCallback, useContext, useId, useMemo, useState, type ReactNode } from 'react';

interface AccordionContextValue {
  readonly openId: string | null;
  readonly toggleId: (id: string) => void;
}

interface AccordionItemContextValue {
  readonly value: string;
  readonly baseId: string;
}

const AccordionContext = createContext<AccordionContextValue | null>(null);
const ItemContext = createContext<AccordionItemContextValue | null>(null);

function useAccordionCtx(): AccordionContextValue {
  const ctx = useContext(AccordionContext);
  if (ctx === null) throw new Error('Subkomponen Accordion wajib di dalam <Accordion>.');
  return ctx;
}

function useItemCtx(): AccordionItemContextValue {
  const ctx = useContext(ItemContext);
  if (ctx === null) throw new Error('Trigger/Content wajib berada di dalam <Accordion.Item>.');
  return ctx;
}

function AccordionRoot({
  defaultOpenId = null,
  children,
}: {
  readonly defaultOpenId?: string | null | undefined;
  readonly children: ReactNode;
}) {
  const [openId, setOpenId] = useState<string | null>(defaultOpenId);
  const toggleId = useCallback((id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  }, []);
  const ctxValue = useMemo(() => ({ openId, toggleId }), [openId, toggleId]);

  return <AccordionContext value={ctxValue}>{children}</AccordionContext>;
}

function AccordionItem({ value, children }: { readonly value: string; readonly children: ReactNode }) {
  const baseId = useId();
  const itemValue = useMemo(() => ({ value, baseId }), [value, baseId]);

  return (
    <ItemContext value={itemValue}>
      <section>{children}</section>
    </ItemContext>
  );
}

function AccordionTrigger({ children }: { readonly children: ReactNode }) {
  const { openId, toggleId } = useAccordionCtx();
  const { value, baseId } = useItemCtx();
  const expanded = openId === value;

  return (
    <button
      type="button"
      id={`${baseId}-trigger`}
      aria-expanded={expanded}
      aria-controls={`${baseId}-content`}
      onClick={() => toggleId(value)}
    >
      {children}
    </button>
  );
}

function AccordionContent({ children }: { readonly children: ReactNode }) {
  const { openId } = useAccordionCtx();
  const { value, baseId } = useItemCtx();
  if (openId !== value) return null;

  return (
    <div id={`${baseId}-content`} role="region" aria-labelledby={`${baseId}-trigger`}>
      {children}
    </div>
  );
}

export const Accordion = Object.assign(AccordionRoot, {
  Item: AccordionItem,
  Trigger: AccordionTrigger,
  Content: AccordionContent,
});
