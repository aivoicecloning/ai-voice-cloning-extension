import { fromBase64, toBase64 } from "../shared/base64";
import { SITE_URL } from "../shared/config";
import { ApiError, type ApiCall, type FileData } from "../shared/protocol";

type Call = Omit<ApiCall, "type">;

function toForm(body: object, file: FileData): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(body)) form.set(name, String(value));
  form.set("recording", fromBase64(file.base64, file.type), file.name);
  return form;
}

/** The session cookie is shared with the website, so a person who has signed in there is signed in here as well. */
async function send({ method, path, body, file }: Call): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${SITE_URL}/api/${path}`, {
      method,
      credentials: "include",
      headers: body && !file ? { "Content-Type": "application/json" } : undefined,
      body: file ? toForm(body ?? {}, file) : body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError("network");
  }
  if (response.ok) return response;
  if (response.status === 429) throw new ApiError("rate_limited");
  const problem = await response.json().catch(() => null);
  throw new ApiError(problem?.code ?? "unknown");
}

export async function callApi<T>(call: Call): Promise<T> {
  const response = await send(call);
  return response.status === 204 ? (null as T) : response.json();
}

export async function loadFile(path: string): Promise<FileData> {
  const blob = await (await send({ method: "GET", path })).blob();
  return { name: path, type: blob.type, base64: await toBase64(blob) };
}
