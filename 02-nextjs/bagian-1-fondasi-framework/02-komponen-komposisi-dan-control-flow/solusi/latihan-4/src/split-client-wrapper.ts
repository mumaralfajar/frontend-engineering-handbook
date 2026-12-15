// File: src/split-client-wrapper.ts
export interface PageShellPlan {
  readonly serverParts: readonly string[];
  readonly clientIslands: readonly string[];
}

export function splitMonolithicClientPage(sections: readonly { name: string; interactive: boolean }[]): PageShellPlan {
  return {
    serverParts: sections.filter((s) => !s.interactive).map((s) => s.name),
    clientIslands: sections.filter((s) => s.interactive).map((s) => s.name),
  };
}
