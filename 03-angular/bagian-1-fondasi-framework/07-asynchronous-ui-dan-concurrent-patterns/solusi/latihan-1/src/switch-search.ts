// File: src/switch-search.ts
import { type Observable, switchMap } from 'rxjs';

export function searchWithSwitchMap<T>(
  query$: Observable<string>,
  fetchFn: (q: string) => Observable<T>
): Observable<T> {
  return query$.pipe(switchMap((q) => fetchFn(q)));
}
