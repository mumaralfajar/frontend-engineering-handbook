// File: src/reactive-classifier.ts
export interface UseCaseProfile {
  readonly synchronousDerivedState: boolean;
  readonly needsCancellationOrTimeWindow: boolean;
}

export function classifyReactivePrimitive(
  profile: UseCaseProfile
): 'signal' | 'rxjs' {
  if (profile.needsCancellationOrTimeWindow) {
    return 'rxjs';
  }
  return profile.synchronousDerivedState ? 'signal' : 'rxjs';
}
