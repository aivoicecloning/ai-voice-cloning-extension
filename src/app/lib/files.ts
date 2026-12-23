import { fromBase64 } from "@/shared/base64";
import type { FileData } from "@/shared/protocol";
import { ask } from "./worker";

const MAX_FILES = 20;
const urls = new Map<string, Promise<string>>();

/** Loads audio through the worker and returns an address for a player. The latest files are kept. */
export function loadFile(path: string): Promise<string> {
  const known = urls.get(path);
  if (known) return known;

  const url = ask<FileData>({ type: "file", path }).then(({ base64, type }) =>
    URL.createObjectURL(fromBase64(base64, type)),
  );
  urls.set(path, url);
  url.catch(() => urls.delete(path));
  if (urls.size > MAX_FILES) {
    const [oldest, oldUrl] = urls.entries().next().value!;
    urls.delete(oldest);
    void oldUrl.then(URL.revokeObjectURL, () => {});
  }
  return url;
}

export async function download(path: string, name: string) {
  const link = document.createElement("a");
  link.href = await loadFile(path);
  link.download = name;
  link.click();
}
