// File: src/app/libs/federation/util/native-federation.manifest.ts
export interface NativeFederationRemoteEntry {
  readonly remoteName: string;
  readonly exposedModule: string;
  readonly remoteEntryUrl: string;
}

export const FINCORE_NATIVE_FEDERATION_MANIFEST: readonly NativeFederationRemoteEntry[] = [
  {
    remoteName: 'reportsRemote',
    exposedModule: './ReportsSummaryRoute',
    remoteEntryUrl: '/remotes/reports/remoteEntry.json',
  },
];
