// File: src/rag-citations.ts
export interface RagCitationItem {
  readonly docId: string;
  readonly title: string;
  readonly score: number;
}

export function validateRagCitations(items: readonly RagCitationItem[]): boolean {
  return (
    items.length > 0 &&
    items.every(
      (item) =>
        item.docId.trim().length > 0 &&
        item.title.trim().length > 0 &&
        item.score >= 0 &&
        item.score <= 1
    )
  );
}
