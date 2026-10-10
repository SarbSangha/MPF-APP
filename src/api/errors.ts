export type ApiErrorKind =
  /** No connection, DNS failure, connection reset */
  | 'network'
  /** Request exceeded the client timeout */
  | 'timeout'
  /** Cancelled by the caller (e.g. TanStack Query unmount) */
  | 'aborted'
  /** Server answered with a non-2xx status */
  | 'http'
  /** Body was not valid JSON */
  | 'parse'
  /** JSON did not match the Zod schema */
  | 'validation'
  /** Resource does not exist (or is hidden by a business rule) */
  | 'not-found';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly path: string;
  readonly details?: unknown;

  constructor(args: {
    kind: ApiErrorKind;
    path: string;
    message: string;
    status?: number;
    details?: unknown;
  }) {
    super(args.message);
    this.name = 'ApiError';
    this.kind = args.kind;
    this.path = args.path;
    this.status = args.status;
    this.details = args.details;
  }

  /** Worth retrying automatically: transient network or server trouble. */
  get isRetryable(): boolean {
    if (this.kind === 'network' || this.kind === 'timeout') return true;
    return this.kind === 'http' && (this.status === 429 || (this.status ?? 0) >= 500);
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
