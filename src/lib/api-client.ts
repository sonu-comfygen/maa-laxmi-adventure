/** Browser fetch helper. Throws ApiFailure with a user-readable message and per-field errors. */
export class ApiFailure extends Error {
  constructor(message: string, public status: number, public code = 'error', public fields: Record<string, string> = {}) { super(message); }
}
export async function call<T>(url: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  const isForm = init.body instanceof FormData;
  try {
    res = await fetch(url, { method: init.method ?? (init.body === undefined ? 'GET' : 'POST'), signal: init.signal, headers: init.body === undefined || isForm ? undefined : { 'content-type': 'application/json' }, body: init.body === undefined ? undefined : isForm ? (init.body as FormData) : JSON.stringify(init.body) });
  } catch (e) { if ((e as Error).name === 'AbortError') throw e; throw new ApiFailure('No connection. Check your internet and try again.', 0, 'network'); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiFailure(data?.error?.message ?? 'Something went wrong. Please try again.', res.status, data?.error?.code, data?.error?.fields);
  return data as T;
}
