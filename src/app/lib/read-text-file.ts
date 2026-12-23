const MAX_BYTES = 1024 * 1024;

/** Returns null when the file is too large or is not plain text. */
export async function readTextFile(file: Blob): Promise<string | null> {
  if (file.size > MAX_BYTES) return null;
  const bytes = await file.arrayBuffer();
  const text = decode(bytes);
  return text.includes("\0") ? null : text.trim();
}

function decode(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Old Russian text files are usually in this encoding.
    return new TextDecoder("windows-1251").decode(bytes);
  }
}
