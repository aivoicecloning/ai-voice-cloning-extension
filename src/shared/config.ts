export const SITE_URL: string = import.meta.env.VITE_SITE_URL;
export const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "";
export const CONTACT_EMAIL: string = import.meta.env.VITE_CONTACT_EMAIL ?? "";

/** Mirrors the Billing and Speech settings of the backend. */
export const FREE_LIMITS = { signUpTokens: 300, characters: 5000 };
