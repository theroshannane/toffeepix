export type ErrorCode =
  | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "INVALID" | "INSUFFICIENT_CREDITS" | "TOO_MANY_JOBS"
  | "RATE_LIMITED" | "NO_MODEL" | "STORAGE_FULL" | "CONFLICT" | "NOT_CONFIGURED" | "UPSTREAM";

const STATUS: Record<ErrorCode, 400 | 401 | 402 | 403 | 404 | 409 | 429 | 502 | 503> = {
  UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404, INVALID: 400, INSUFFICIENT_CREDITS: 402, TOO_MANY_JOBS: 429,
  RATE_LIMITED: 429, NO_MODEL: 409, STORAGE_FULL: 503, CONFLICT: 409, NOT_CONFIGURED: 503, UPSTREAM: 502,
};

/** An error whose message is safe and useful to show to the person. */
export class AppError extends Error {
  readonly status: (typeof STATUS)[ErrorCode];
  constructor(readonly code: ErrorCode, message: string, readonly detail?: Record<string, unknown>) {
    super(message);
    this.status = STATUS[code];
  }
}
