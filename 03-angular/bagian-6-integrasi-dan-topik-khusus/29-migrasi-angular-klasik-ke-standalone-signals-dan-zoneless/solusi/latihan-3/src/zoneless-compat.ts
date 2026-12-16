// File: src/zoneless-compat.ts
export interface ComponentProfile {
  readonly usesSignalsOrOnPush: boolean;
  readonly mutatesStateOutsideZone: boolean;
  readonly importsZoneJs: boolean;
}

export function evaluateZonelessCompatibility(
  profile: ComponentProfile
): boolean {
  return (
    profile.usesSignalsOrOnPush &&
    !profile.mutatesStateOutsideZone &&
    !profile.importsZoneJs
  );
}
