// File: src/pages-to-app-bridge.ts
export interface LegacyGsspResult<T> {
  readonly props: T;
}

export async function unwrapLegacyGssp<T>(
  getServerSideProps: () => Promise<LegacyGsspResult<T>>,
): Promise<T> {
  const result = await getServerSideProps();
  return result.props;
}
