// File: src/cache-invalidation-policy.ts
export type InvalidationOrigin = 'server-action' | 'webhook';

export interface InvalidationPlan {
  readonly method: 'updateTag' | 'revalidateTag';
  readonly args: readonly [string] | readonly [string, 'max'];
}

export function planTagInvalidation(tag: string, origin: InvalidationOrigin): InvalidationPlan {
  if (origin === 'server-action') {
    return { method: 'updateTag', args: [tag] };
  }
  return { method: 'revalidateTag', args: [tag, 'max'] };
}
