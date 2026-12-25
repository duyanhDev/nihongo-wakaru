/** JSON call to the backend through the same-origin /api proxy. Throws an Error with the server's Vietnamese message. */
export async function api<T = void>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => undefined); // PUT/DELETE answer with an empty body
  if (!res.ok) throw new Error(Array.isArray(data?.message) ? data.message[0] : data?.message ?? `Lỗi ${res.status}`);
  return data as T;
}

export const getJson = <T,>(url: string) => api<T>('GET', url);
