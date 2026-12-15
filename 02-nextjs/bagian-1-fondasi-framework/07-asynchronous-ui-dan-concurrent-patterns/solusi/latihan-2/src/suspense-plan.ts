// File: src/suspense-plan.ts
export interface SectionTiming {
  readonly id: string;
  readonly expectedMs: number;
}

export function identifySlowSuspenseSections(
  sections: readonly SectionTiming[],
  thresholdMs = 150,
): readonly string[] {
  return sections.filter((s) => s.expectedMs >= thresholdMs).map((s) => s.id);
}
