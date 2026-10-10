import { authToken } from '@/lib/auth-token';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';

import { createHttpClient } from './http';

/** The single HTTP client for the My Property Fact API. GET only during development. */
export const api = createHttpClient({
  baseUrl: env.apiUrl,
  getAuthToken: authToken.get,
  log: logger.debug,
});
