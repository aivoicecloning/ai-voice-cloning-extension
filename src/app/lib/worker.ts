import { ApiError, type AppEvent, type AppRequest, type Reply } from "@/shared/protocol";

/** The only way out of the tab and the side panel: everything is done by the background worker. */
export async function ask<T>(request: AppRequest): Promise<T> {
  const reply: Reply = await chrome.runtime.sendMessage(request);
  if (!reply.ok) throw new ApiError(reply.code);
  return reply.data as T;
}

type EventOf<T extends AppEvent["type"]> = Extract<AppEvent, { type: T }>;

export function onAppEvent<T extends AppEvent["type"]>(type: T, listener: (event: EventOf<T>) => void): () => void {
  const onMessage = (event: AppEvent) => {
    if (event.type === type) listener(event as EventOf<T>);
  };
  chrome.runtime.onMessage.addListener(onMessage);
  return () => chrome.runtime.onMessage.removeListener(onMessage);
}
