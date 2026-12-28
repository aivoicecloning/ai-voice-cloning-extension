import type { Session, Voice } from "@/lib/api";

type Access = Pick<Session, "isGuest" | "isAdmin" | "trainingIncluded" | "activeTrainingVoiceIds">;

export function canOpenTraining(session: Access | null, voice: Pick<Voice, "id" | "isPreset">): boolean {
  if (!session || session.isGuest || voice.isPreset) return false;
  return session.isAdmin || !!session.trainingIncluded || !!session.activeTrainingVoiceIds?.includes(voice.id);
}
