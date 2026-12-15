// File: src/sse-resume.ts
export function encodeSseEvent(id: number, event: string, data: Record<string, unknown>): string {
  return `id: ${id}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export function resumeEventsAfter<T extends { readonly id: number }>(
  events: readonly T[],
  lastEventIdHeader: string | null,
): readonly T[] {
  const lastId = lastEventIdHeader ? Number.parseInt(lastEventIdHeader, 10) : 0;
  if (!Number.isFinite(lastId) || lastId <= 0) return events;
  return events.filter((ev) => ev.id > lastId);
}
