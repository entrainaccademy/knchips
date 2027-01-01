/** Sends JSON to the API from the browser. Throws an Error with a message fit to show. */
export async function apiSend(method: "POST" | "PATCH", path: string, body?: unknown) {
  await apiJson(method, path, body);
}

/** Like apiSend, but also parses and returns the JSON response body. */
export async function apiJson<T = unknown>(method: "GET" | "POST" | "PATCH" | "PUT", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "The server isn't responding. Try again shortly.");
  return data as T;
}

export const messageOf = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong");
