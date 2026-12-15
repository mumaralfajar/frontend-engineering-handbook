// File: src/route-group-map.ts
export function resolveUrlFromAppPath(appFilePath: string): string {
  const withoutGroups = appFilePath
    .split('/')
    .filter((seg) => !(seg.startsWith('(') && seg.endsWith(')')))
    .join('/');
  return withoutGroups.replace(/\/page\.tsx$/, '') || '/';
}
