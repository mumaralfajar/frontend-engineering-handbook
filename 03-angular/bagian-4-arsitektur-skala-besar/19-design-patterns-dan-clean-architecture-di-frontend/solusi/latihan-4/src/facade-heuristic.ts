// File: src/facade-heuristic.ts
export function shouldIntroduceFacade(
  orchestratedServicesCount: number,
  sharedAcrossMultipleRoutes: boolean
): boolean {
  return orchestratedServicesCount >= 2 || sharedAcrossMultipleRoutes;
}
