/** Class names shared by elements that must look the same. */
const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 font-medium transition-colors disabled:opacity-50";

export const primaryButton = `${button} bg-accent text-on-accent hover:bg-accent/85`;
export const dangerButton = `${button} bg-danger text-on-danger hover:bg-danger/85`;
export const secondaryButton = `${button} border border-line bg-surface hover:border-accent`;
export const iconButton =
  "inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-accent-soft hover:text-ink";
export const field =
  "min-h-11 w-full rounded-xl border border-line bg-surface px-3 transition-colors placeholder:text-muted hover:border-accent";
export const card = "rounded-2xl border border-line bg-surface";
export const dialogFrame = "m-auto max-h-[92dvh] rounded-3xl bg-surface p-6 text-ink sm:p-8";
