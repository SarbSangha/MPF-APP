import { isApiError } from '@/api/errors';

/** Translation key for a user-facing message about any error. */
export type ErrorMessageKey =
  'errors.network' | 'errors.timeout' | 'errors.server' | 'errors.notFound' | 'errors.unexpected';

export function errorMessageKey(error: unknown): ErrorMessageKey {
  if (!isApiError(error)) return 'errors.unexpected';
  switch (error.kind) {
    case 'network':
      return 'errors.network';
    case 'timeout':
      return 'errors.timeout';
    case 'not-found':
      return 'errors.notFound';
    case 'http':
      return (error.status ?? 0) >= 500 ? 'errors.server' : 'errors.unexpected';
    default:
      return 'errors.unexpected';
  }
}
