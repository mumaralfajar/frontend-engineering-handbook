// File: src/pii-redactor.ts
export function redactNikInLog(message: string): string {
  return message.replace(/\b(\d{4})\d{8}(\d{4})\b/g, '$1********$2');
}
