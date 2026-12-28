import { SITE_URL } from "./config";
import { ApiError, type ApiCall } from "./protocol";

type Call = Pick<ApiCall, "method" | "path"> & { body?: object | FormData | undefined };

/** The session cookie is shared with the website, so a person who has signed in there is signed in here as well. */
export async function send({ method, path, body }: Call): Promise<Response> {
  const isJson = body !== undefined && !(body instanceof FormData);
  let response: Response;
  try {
    response = await fetch(`${SITE_URL}/api/${path}`, {
      method,
      credentials: "include",
      headers: isJson ? { "Content-Type": "application/json" } : undefined,
      body: isJson ? JSON.stringify(body) : body,
    });
  } catch {
    throw new ApiError("network");
  }
  if (response.ok) return response;
  if (response.status === 429) throw new ApiError("rate_limited");
  const problem = await response.json().catch(() => null);
  throw new ApiError(problem?.code ?? "unknown");
}
