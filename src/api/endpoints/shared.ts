import { ApiError, isApiError } from '../errors';

/**
 * The backend answers 400 (not 404) for an unknown slug on projects/get, builder/get, etc.
 * Treat both as "not found" so screens can show a proper empty state.
 * TODO(backend #13): return 404 for unknown slugs.
 */
export async function orNotFound<T>(path: string, request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (
      isApiError(error) &&
      error.kind === 'http' &&
      (error.status === 400 || error.status === 404)
    ) {
      throw notFound(path);
    }
    throw error;
  }
}

export function notFound(path: string): ApiError {
  return new ApiError({ kind: 'not-found', path, message: `${path} was not found` });
}
