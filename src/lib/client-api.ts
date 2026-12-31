/** Sends JSON to the API from the browser. Throws an Error with a message fit to show. */
export async function apiSend(method: "POST" | "PATCH", path: string, body?: unknown) {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection.");
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error ?? "The server isn't responding. Try again shortly.");
  }
}

export const messageOf = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong");
