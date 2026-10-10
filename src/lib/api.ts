import { config } from './config';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function apiGet<T>(
  path: string,
  params?: Record<string, string | number>,
): Promise<T> {
  const url = new URL(path.replace(/^\//, ''), config.apiUrl);
  if (params) for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));

  const res = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new ApiError(res.status, `GET ${url.pathname} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

export function imageUri(path: string): string {
  return path.startsWith('http') ? path : config.imageUrl + path.replace(/^\//, '');
}
