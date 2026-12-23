import { ApiError, type AppEvent, type AppRequest, type Reply } from "@/shared/protocol";

/** The only way out of the tab and the side panel: everything is done by the background worker. */
export async function ask<T>(request: AppRequest): Promise<T> {
  const reply: Reply = await chrome.runtime.sendMessage(request);
  if (!reply.ok) throw new ApiError(reply.code);
  return reply.data as T;
}

export function onAppEvent(type: AppEvent["type"], listener: () => void): () => void {
  const onMessage = (event: AppEvent) => {
    if (event.type === type) listener();
  };
  chrome.runtime.onMessage.addListener(onMessage);
  return () => chrome.runtime.onMessage.removeListener(onMessage);
}
