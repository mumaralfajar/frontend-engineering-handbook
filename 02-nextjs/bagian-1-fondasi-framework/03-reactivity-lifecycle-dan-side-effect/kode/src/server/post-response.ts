// File: src/server/post-response.ts
export interface SearchAuditEvent {
  readonly category: string;
  readonly resultCount: number;
}

export function schedulePostResponseAudit(
  schedule: (fn: () => Promise<void> | void) => void,
  event: SearchAuditEvent,
  sink: (evt: SearchAuditEvent) => void,
): void {
  schedule(() => {
    sink(event);
  });
}
