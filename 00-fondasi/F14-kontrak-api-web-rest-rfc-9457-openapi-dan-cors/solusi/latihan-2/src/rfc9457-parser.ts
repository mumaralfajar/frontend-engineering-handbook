// File: src/rfc9457-parser.ts
export interface UiErrorReport {
  readonly bannerMessage: string;
  readonly status: number;
  readonly type: string;
  readonly fieldErrors: Readonly<Record<string, string>>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function mapResponseToUiError(res: Response): Promise<UiErrorReport> {
  const rawBody = await res.text();
  const contentType = res.headers.get('content-type') ?? '';

  if (/application\/(?:problem\+)?json/i.test(contentType) && rawBody.trim().length > 0) {
    try {
      const parsed: unknown = JSON.parse(rawBody);
      if (isPlainObject(parsed) && typeof parsed.title === 'string') {
        const status = Number.isInteger(parsed.status) ? Number(parsed.status) : res.status;
        const type =
          typeof parsed.type === 'string' && parsed.type.trim().length > 0
            ? parsed.type
            : 'about:blank';
        const bannerMessage =
          typeof parsed.detail === 'string' && parsed.detail.trim().length > 0
            ? parsed.detail
            : parsed.title;

        const fieldErrors: Record<string, string> = {};
        if (Array.isArray(parsed.errors)) {
          for (const entry of parsed.errors) {
            if (
              isPlainObject(entry) &&
              typeof entry.field === 'string' &&
              entry.field.trim().length > 0 &&
              entry.field !== '__proto__' &&
              entry.field !== 'constructor' &&
              entry.field !== 'prototype' &&
              typeof entry.message === 'string' &&
              !Object.hasOwn(fieldErrors, entry.field)
            ) {
              fieldErrors[entry.field] = entry.message;
            }
          }
        }
        return { bannerMessage, status, type, fieldErrors };
      }
    } catch {
      // Lanjut ke fallback standar bila body rusak
    }
  }

  return {
    bannerMessage: `Permintaan gagal dengan status HTTP ${res.status}.`,
    status: res.status,
    type: 'about:blank',
    fieldErrors: {},
  };
}
