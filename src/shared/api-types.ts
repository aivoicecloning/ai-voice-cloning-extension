export type Session = {
  isGuest: boolean;
  email: string | null;
  displayName: string | null;
  balance: number;
  maxCharacters: number;
  isAdmin: boolean;
  /** The plan includes voice training. */
  trainingIncluded?: boolean;
  activeTrainingVoiceIds?: string[];
  /** Samples and texts may go to a partner service when our own servers fail. */
  allowExternal?: boolean;
  subscription: Subscription | null;
};

export type Subscription = {
  packageId: string;
  monthlyTokens: number;
  tokensLeft: number;
  /** When the tokens become full again without another payment. */
  refillsAt: string | null;
  paidUntil: string;
  isCanceled: boolean;
};

export type Voice = { id: string; name: string; language: string; isPreset: boolean; isTrained?: boolean };

/** How the voice learns from a long recording. */
export type VoiceTraining = {
  /** The person may start one now. */
  isAllowed: boolean;
  unavailableCode?: string | null;
  latest: {
    status: "queued" | "running" | "completed" | "failed" | "cancelled";
    errorCode: string | null;
    createdAt: string;
  } | null;
};

export type NewVoice = {
  name: string;
  language: string;
  recording: File;
  consentConfirmed: boolean;
};

export type Project = { id: string; name: string; isDefault: boolean };

export type RecordingStatus = "queued" | "running" | "completed" | "failed";

/** A text of a project. It can be voiced many times. */
export type SavedText = {
  id: string;
  /** Missing until the person names the text. */
  name: string | null;
  text: string;
  createdAt: string;
  /** The oldest goes first. */
  recordings: { id: string; voiceName: string; language: string; status: RecordingStatus }[];
};

/** How to voice several saved texts at once. Those that already have recordings get one more. */
export type VoiceOrder = { textIds: string[]; voiceId: string; language: string | null };

export type Recording = {
  id: string;
  projectId: string;
  textId: string;
  /** Missing until the person names the recording. */
  name: string | null;
  /** What the text is called now. */
  title: string;
  /** Counts the recordings of the text in this language. */
  number: number;
  voiceName: string;
  text: string;
  translatedText: string | null;
  language: string;
  status: RecordingStatus;
  cost: number;
  usedFallback: boolean;
  errorCode: string | null;
  createdAt: string;
};

export type TokenPackage = {
  id: string;
  /** Every month for a subscription. */
  tokens: number;
  /** For how many months one payment pays, 0 for a single purchase. */
  months: number;
  price: number;
  /** The main currency, in which the price is. */
  currency: string;
  /** By currency. An answer kept from before an update of the server does not have it. */
  prices?: Partial<Record<string, number>>;
  acceptsPromo: boolean;
  /** An older server does not have it. */
  limits?: { trainings: number };
};

export type NewOrder = {
  packageId: string;
  /** The main one when missing. */
  currency?: string;
  promoCode?: string;
  /** Where the payment system leads after the payment. */
  returnPath: string;
  /** Only when the account has no email address or has one that the payment system refuses. */
  email: string | undefined;
  locale: string;
  /** Which documents the buyer has agreed to. */
  termsVersion: string;
  /** The words next to the ticked box, for the confirmation by email. */
  agreement: string;
};

/** "refused" means that the last attempt to pay has failed. */
export type Order = { state: "pending" | "paid" | "refused"; tokens: number };

export type NewRecording = {
  voiceId: string;
  text: string;
  language: string | null;
  /** The default project when missing. */
  projectId: string | undefined;
  /** The saved text to voice, which gets the new words. When missing, a text with the same words is found or added. */
  textId: string | undefined;
};
