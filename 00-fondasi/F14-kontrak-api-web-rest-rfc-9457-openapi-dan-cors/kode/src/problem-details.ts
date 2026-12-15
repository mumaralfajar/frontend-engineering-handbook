// File: src/problem-details.ts
export interface FieldViolation {
  readonly field: string;
  readonly message: string;
}

export interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail?: string;
  readonly instance?: string;
  readonly errors?: readonly FieldViolation[];
}

export class ProblemDetailsError extends Error {
  readonly problem: ProblemDetails;

  constructor(problem: ProblemDetails) {
    super(problem.detail ?? `${problem.title} (HTTP ${problem.status})`);
    this.name = 'ProblemDetailsError';
    this.problem = problem;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFieldViolation(item: unknown): item is FieldViolation {
  return (
    isPlainObject(item) &&
    typeof item.field === 'string' &&
    item.field.trim().length > 0 &&
    typeof item.message === 'string'
  );
}

export function isProblemDetails(value: unknown): value is ProblemDetails {
  if (!isPlainObject(value)) return false;
  if (typeof value.title !== 'string' || typeof value.status !== 'number') return false;
  if (value.type !== undefined && typeof value.type !== 'string') return false;
  if (value.detail !== undefined && typeof value.detail !== 'string') return false;
  if (value.instance !== undefined && typeof value.instance !== 'string') return false;
  if (value.errors !== undefined && (!Array.isArray(value.errors) || !value.errors.every(isFieldViolation))) {
    return false;
  }
  return Number.isInteger(value.status) && value.status >= 100 && value.status <= 599;
}

export async function parseErrorResponse(res: Response): Promise<ProblemDetailsError> {
  const contentType = res.headers.get('content-type') ?? '';
  const bodyText = await res.text();

  if (/application\/(?:problem\+)?json/i.test(contentType) && bodyText.trim().length > 0) {
    try {
      const parsed: unknown = JSON.parse(bodyText);
      if (isProblemDetails(parsed)) {
        const normalized: ProblemDetails = {
          type: typeof parsed.type === 'string' && parsed.type.length > 0 ? parsed.type : 'about:blank',
          title: parsed.title,
          status: parsed.status,
          ...(parsed.detail !== undefined ? { detail: parsed.detail } : {}),
          ...(parsed.instance !== undefined ? { instance: parsed.instance } : {}),
          ...(parsed.errors !== undefined ? { errors: parsed.errors } : {}),
        };
        return new ProblemDetailsError(normalized);
      }
    } catch {
      // Abaikan kegagalan parsing JSON dan lanjut ke fallback aman RFC 9457
    }
  }

  return new ProblemDetailsError({
    type: 'about:blank',
    title: res.statusText || `HTTP ${res.status}`,
    status: res.status,
    detail: `Server membalas HTTP ${res.status} tanpa payload Problem Details valid.`,
  });
}
