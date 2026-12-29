import type {
  NewOrder,
  NewRecording,
  NewVoice,
  Order,
  Project,
  Recording,
  SavedText,
  Session,
  TokenPackage,
  Voice,
  VoiceTraining,
  VoiceOrder,
} from "@/shared/api-types";
import { toBase64 } from "@/shared/base64";
import { send } from "@/shared/http";
import { withFullNames } from "@/shared/projects";
import type { ApiCall } from "@/shared/protocol";
import { ask } from "./worker";

export * from "@/shared/api-types";
export { ApiError } from "@/shared/protocol";

const request = <T>(method: ApiCall["method"], path: string, body?: object, file?: ApiCall["file"]) =>
  ask<T>({ type: "api", method, path, body, file });

/** Recordings of one text, or of a project. Those of a project can be searched by their names, words and voices. */
export type RecordingFilter = { projectId: string; textId?: string | undefined; search?: string };

/** How long a name may be: of a project or a text, and of a recording, which has more to tell. */
export const NAME_LENGTH = 60;
export const RECORDING_NAME_LENGTH = 100;

type TextKey = Pick<SavedText, "id" | "text">;

export const api = {
  getSession: () => request<Session | null>("GET", "session"),
  signIn: (canChooseAccount: boolean) => ask<Session>({ type: "sign-in", canChooseAccount }),
  signOut: () => request<null>("DELETE", "session"),
  deleteAccount: () => request<null>("DELETE", "session/account"),
  /** Whether samples and texts may go to a partner service when our own servers fail. */
  allowExternal: (isAllowed: boolean) => request<Session>("PUT", "session/external-consent", { isAllowed }),

  /** What voices speak. */
  getLanguages: () => request<string[]>("GET", "languages"),
  /** What a text can be translated into. */
  getTranslationLanguages: () => request<string[]>("GET", "languages/translation"),
  getVoices: () => request<Voice[]>("GET", "voices"),
  createVoice: async ({ recording, ...voice }: NewVoice) =>
    request<Voice>("POST", "voices", voice, {
      name: recording.name,
      type: recording.type,
      base64: await toBase64(recording),
    }),
  deleteVoice: (id: string) => request<null>("DELETE", `voices/${id}`),
  getTraining: (voiceId: string) => request<VoiceTraining>("GET", `voices/${voiceId}/training`),
  /**
   * Only with the consent of the speaker. The file is too large for a message to the worker, and Chrome stops a worker
   * whose request takes longer than half a minute, so this is the only thing sent from the page itself.
   */
  trainVoice: (voiceId: string, recording: File, consentConfirmed: boolean) => {
    const form = new FormData();
    form.set("recording", recording);
    form.set("consentConfirmed", String(consentConfirmed));
    return send({ method: "POST", path: `voices/${voiceId}/training`, body: form });
  },
  stopTraining: (voiceId: string) => request<null>("DELETE", `voices/${voiceId}/training`),
  samplePath: (id: string) => `voices/${id}/sample`,

  getProjects: async () => withFullNames(await request<Project[]>("GET", "projects")),
  createProject: (name: string) => request<Project>("POST", "projects", { name }),
  renameProject: (id: string, name: string) => request<Project>("PUT", `projects/${id}`, { name }),
  deleteProject: (id: string) => request<null>("DELETE", `projects/${id}`),
  getSavedTexts: (projectId: string) => request<SavedText[]>("GET", `projects/${projectId}/texts?all=true`),
  addText: (projectId: string, text: string) => request<TextKey>("POST", `projects/${projectId}/texts`, { text }),
  changeSavedText: (projectId: string, id: string, text: string) =>
    request<TextKey>("PUT", `projects/${projectId}/texts/${id}`, { text }),
  renameSavedText: (projectId: string, id: string, name: string) =>
    request<TextKey>("PUT", `projects/${projectId}/texts/${id}/name`, { name }),
  deleteSavedText: (projectId: string, id: string) => request<null>("DELETE", `projects/${projectId}/texts/${id}`),
  mergeSavedTexts: (projectId: string, textIds: string[]) =>
    request<TextKey>("POST", `projects/${projectId}/texts/merge`, { textIds }),
  voiceSavedTexts: (projectId: string, order: VoiceOrder) =>
    request<Recording[]>("POST", `projects/${projectId}/texts/voice`, { ...order, again: true }),

  getRecordings: (take: number, { projectId, textId, search }: RecordingFilter) => {
    const query = new URLSearchParams({ take: String(take) });
    if (textId) query.set("textId", textId);
    else query.set("projectId", projectId);
    if (search) query.set("search", search);
    return request<{ items: Recording[]; total: number }>("GET", `speech?${query}`);
  },
  createRecording: (recording: NewRecording) => request<Recording>("POST", "speech", recording),
  renameRecording: (id: string, name: string) => request<Recording>("PUT", `speech/${id}/name`, { name }),
  deleteRecording: (id: string) => request<null>("DELETE", `speech/${id}`),
  audioPath: (id: string) => `speech/${id}/audio`,

  /** Two letters, or null when it is not known. */
  getRegion: () => request<{ country: string | null }>("GET", "region"),

  getPackages: () => request<TokenPackage[]>("GET", "billing/packages"),
  createOrder: (order: NewOrder) => request<{ orderId: string; url: string }>("POST", "billing/orders", order),
  getOrder: (id: string) => request<Order>("GET", `billing/orders/${id}`),
  /** Stops the payments. The tokens stay until the end of the paid time. */
  cancelSubscription: () => request<null>("DELETE", "billing/subscription"),
};
