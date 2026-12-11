// File: src/async-state-machine.ts
export type AsyncState<TData, TError = string> =
  | { readonly status: 'idle' }
  | { readonly status: 'loading'; readonly attempt: number; readonly previousData?: TData }
  | { readonly status: 'success'; readonly data: TData; readonly updatedAtIso: string }
  | { readonly status: 'error'; readonly message: TError; readonly retryable: boolean };

export type AsyncEvent<TData, TError = string> =
  | { readonly type: 'FETCH_START' }
  | { readonly type: 'FETCH_SUCCESS'; readonly data: TData; readonly updatedAtIso: string }
  | { readonly type: 'FETCH_ERROR'; readonly message: TError; readonly retryable: boolean }
  | { readonly type: 'RESET' };

export function assertNever(value: never): never {
  throw new Error(`State atau event tidak tertangani: ${JSON.stringify(value)}`);
}

export function transitionAsyncState<TData, TError = string>(
  state: AsyncState<TData, TError>,
  event: AsyncEvent<TData, TError>,
): AsyncState<TData, TError> {
  switch (event.type) {
    case 'FETCH_START': {
      const nextAttempt = state.status === 'loading' ? state.attempt + 1 : 1;
      if (state.status === 'success') {
        return { status: 'loading', attempt: nextAttempt, previousData: state.data };
      }
      if (state.status === 'loading' && state.previousData !== undefined) {
        return { status: 'loading', attempt: nextAttempt, previousData: state.previousData };
      }
      return { status: 'loading', attempt: nextAttempt };
    }
    case 'FETCH_SUCCESS':
      return {
        status: 'success',
        data: event.data,
        updatedAtIso: event.updatedAtIso,
      };
    case 'FETCH_ERROR':
      return {
        status: 'error',
        message: event.message,
        retryable: event.retryable,
      };
    case 'RESET':
      return { status: 'idle' };
    default:
      return assertNever(event);
  }
}

export function describeAsyncState<TData>(state: AsyncState<TData>): string {
  switch (state.status) {
    case 'idle':
      return 'Menunggu inisiasi pengguna';
    case 'loading':
      return state.previousData !== undefined
        ? `Memuat ulang (percobaan #${state.attempt}) dengan data lama tersaji`
        : `Memuat data awal (percobaan #${state.attempt})`;
    case 'success':
      return `Tersinkron pada ${state.updatedAtIso}`;
    case 'error':
      return state.retryable
        ? `Gagal sementara: ${state.message} (boleh coba lagi)`
        : `Gagal permanen: ${state.message}`;
    default:
      return assertNever(state);
  }
}
