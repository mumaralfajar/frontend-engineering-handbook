// File: src/dal-bridge.ts
export function extractDalIdsFromLegacyProps(props: {
  initialProducts?: readonly { id: string }[];
}): readonly string[] {
  return (props.initialProducts ?? []).map((p) => p.id);
}
