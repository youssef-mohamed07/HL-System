const API_URL = process.env.NEXT_PUBLIC_ADMIN_API_URL ?? 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { accessToken?: string } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (options.accessToken) {
    headers.set('Authorization', `Bearer ${options.accessToken}`);
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const body = (await res.json()) as {
    success: boolean;
    data?: T;
    error?: { code: string; message: string };
  };

  if (!res.ok || !body.success) {
    throw new ApiError(
      res.status,
      body.error?.code ?? 'INTERNAL_ERROR',
      body.error?.message ?? 'Request failed',
    );
  }

  return body.data as T;
}
