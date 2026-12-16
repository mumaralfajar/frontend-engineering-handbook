// File: src/error-severity.ts
export type ErrorSeverity = 'WARN' | 'ERROR' | 'FATAL';

export function classifyErrorSeverity(
  httpStatus?: number,
  isUnhandledException = false
): ErrorSeverity {
  if (isUnhandledException || (httpStatus !== undefined && httpStatus >= 500)) {
    return 'FATAL';
  }
  if (httpStatus !== undefined && httpStatus >= 400) {
    return 'WARN';
  }
  return 'ERROR';
}
