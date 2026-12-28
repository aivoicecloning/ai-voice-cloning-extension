import { fromBase64, toBase64 } from "../shared/base64";
import { send } from "../shared/http";
import type { ApiCall, FileData } from "../shared/protocol";

type Call = Omit<ApiCall, "type">;

function toForm(body: object, file: FileData): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(body)) form.set(name, String(value));
  form.set("recording", fromBase64(file.base64, file.type), file.name);
  return form;
}

export async function callApi<T>({ file, body, ...call }: Call): Promise<T> {
  const response = await send({ ...call, body: file ? toForm(body ?? {}, file) : body });
  return response.status === 204 ? (null as T) : response.json();
}

export async function loadFile(path: string): Promise<FileData> {
  const blob = await (await send({ method: "GET", path })).blob();
  return { name: path, type: blob.type, base64: await toBase64(blob) };
}
