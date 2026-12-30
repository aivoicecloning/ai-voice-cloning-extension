import assert from "node:assert/strict";
import { signIn, SITE, start, until } from "./browser.mjs";

const { browser, worker, origin } = await start();
const step = (name) => console.log(`ok  ${name}`);

/** The answers in `replies` take the place of those of the website, everything else is real. */
async function open(view, replies = {}) {
  const page = await browser.newPage();
  await page.addInitScript((replies) => {
    globalThis.replies = replies;
    globalThis.voices = [];
    const send = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = async (message) => {
      if (message.type === "sign-in" && globalThis.answerOfGoogle) {
        const answer = globalThis.answerOfGoogle;
        if (answer.ok) globalThis.replies["GET session"] = answer.data;
        return answer;
      }
      const key = `${message.method} ${message.path}`;
      if (key in globalThis.replies) return { ok: true, data: globalThis.replies[key] };
      if (key === "POST voices") globalThis.voices.push({ ...message.body, type: message.file.type, size: message.file.base64.length });
      const reply = await send(message);
      if (key === "GET session" && reply.data) Object.assign(reply.data, globalThis.replies.session);
      return reply;
    };
  }, replies);
  await page.goto(`${origin}/${view}.html`);
  await page.locator("[data-tab=own]").click();
  return page;
}

async function openMenu(page) {
  await page.locator("[aria-label=Account]").first().click();
}

async function signInFromRussia() {
  const page = await open("tab", { "GET region": { country: "RU" } });
  await openMenu(page);
  const menu = page.locator("details[open]");
  const google = menu.getByRole("button", { name: "Sign in with Google" });
  const telegram = menu.getByRole("link", { name: "Sign in with Telegram" });
  assert.equal(await telegram.getAttribute("href"), `${SITE}/settings`);
  await until("Google waits for the agreement", () => google.isDisabled());
  await menu.getByRole("checkbox", { name: /processing of my personal data/ }).check();
  assert.equal(await google.isEnabled(), true);
  await page.screenshot({ path: "/results/sign-in.png" });
  await page.close();
  step("in Russia the agreement comes before signing in, and Telegram leads to the website");
}

async function signInToSave() {
  const own = { id: "11111111-1111-1111-1111-111111111111", name: "Grandmother", language: "en", isPreset: false };
  const page = await open("panel", { "GET region": { country: "DE" }, "GET session": null, "POST voices": own });
  await page.evaluate(() => (globalThis.answerOfGoogle = { ok: false, code: "sign_in_required" }));
  await page.getByRole("button", { name: "Record your voice" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a voice" });
  await dialog.getByRole("button", { name: "Upload a file" }).click();
  await dialog.locator("input[type=file]").setInputFiles({ name: "Grandmother.wav", mimeType: "audio/wav", buffer: Buffer.alloc(9_000, 1) });
  await dialog.getByRole("checkbox").check();
  const save = dialog.getByRole("button", { name: "Save the voice" });
  await save.click();
  const signInFirst = page.getByRole("dialog", { name: "Sign in to add a voice" });
  const google = signInFirst.getByRole("button", { name: "Sign in with Google" });
  await google.click();
  await signInFirst.getByRole("alert").getByText("Please sign in first").waitFor();
  await signInFirst.getByRole("link", { name: "Sign in with Telegram" }).waitFor();
  await page.screenshot({ path: "/results/sign-in-to-save.png" });
  await signInFirst.getByRole("button", { name: "Close" }).click();
  await signInFirst.waitFor({ state: "detached" });
  assert.equal(await dialog.getByLabel("Name").inputValue(), "Grandmother");

  const person = { isGuest: false, email: "maria@example.com", displayName: "Maria", balance: 3000, maxCharacters: 5000 };
  await page.evaluate(([person, voice]) => {
    globalThis.answerOfGoogle = { ok: true, data: person };
    globalThis.replies["GET voices"] = [voice];
  }, [person, own]);
  await save.click();
  await google.click();
  await dialog.waitFor({ state: "detached" });
  await page.getByRole("radio", { name: /Grandmother/ }).waitFor({ state: "attached" });
  await page.close();
  step("saving a voice asks a guest to sign in and then saves by itself");
}

async function signInToRecord(view) {
  const page = await open(view, { "GET region": { country: "DE" }, "GET session": null });
  // Nobody is asked to sign in before they press something.
  await page.getByRole("button", { name: "Record your voice" }).waitFor();
  assert.equal(await page.locator("button:visible", { hasText: "Sign in with Google" }).count(), 0);
  await page.screenshot({ path: `/results/${view}-guest.png` });
  await page.getByRole("button", { name: "Record your voice" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a voice" });
  const begin = dialog.getByRole("button", { name: "Start recording" });
  await begin.click();
  const signInFirst = page.getByRole("dialog", { name: "Sign in to add a voice" });
  await signInFirst.waitFor();
  await page.screenshot({ path: `/results/${view}-sign-in-to-record.png` });
  const person = { isGuest: false, email: "maria@example.com", displayName: "Maria", balance: 3000, maxCharacters: 5000 };
  await page.evaluate((person) => (globalThis.answerOfGoogle = { ok: true, data: person }), person);
  await signInFirst.getByRole("button", { name: "Sign in with Google" }).click();
  await signInFirst.waitFor({ state: "detached" });
  // The microphone waits for another press.
  assert.equal(await dialog.locator("button.bg-record").count(), 0);
  await begin.click();
  await dialog.locator("button.bg-record").waitFor();
  await page.close();
  step(`in the ${view} a guest sees no request to sign in until the recording is started`);
}

async function recordVoice(view) {
  const page = await open(view, { "GET region": { country: "DE" } });
  await page.getByRole("button", { name: "Record your voice" }).click();
  const dialog = page.getByRole("dialog");
  assert.equal(await dialog.getByRole("checkbox").count(), 1);
  const volume = dialog.getByRole("slider", { name: "Microphone volume" });
  await volume.fill("4");
  await dialog.getByRole("button", { name: "Start recording" }).click();
  await dialog.getByText(/0:06 \//).waitFor();
  await dialog.locator("button.bg-record").click();
  const original = dialog.getByRole("button", { name: "Original" });
  const denoised = dialog.getByRole("button", { name: "Reduced noise" });
  await original.waitFor();
  assert.equal(await original.getAttribute("aria-pressed"), "true");
  await denoised.click();
  await dialog.getByText("Reducing background noise").waitFor({ state: "detached", timeout: 30_000 });
  assert.equal(await dialog.getByText("Couldn’t reduce the noise").count(), 0);
  assert.equal(await denoised.getAttribute("aria-pressed"), "true");
  const seconds = await until("the cleaned recording can be played", () =>
    dialog.locator("audio").evaluate((audio) => audio.duration));
  assert.ok(seconds > 5 && seconds < 9, `${seconds} seconds`);
  await dialog.getByLabel("Name").fill(`Quiet ${view}`);
  await dialog.getByRole("checkbox").check();
  await page.screenshot({ path: `/results/${view}-new-voice.png` });
  await dialog.getByRole("button", { name: "Save the voice" }).click();
  await page.getByRole("radio", { name: new RegExp(`Quiet ${view}`) }).waitFor({ state: "attached" });
  const [voice] = await page.evaluate(() => globalThis.voices);
  assert.equal(voice.type, "audio/wav");
  await page.reload();
  await page.locator("[data-tab=own]").click();
  await page.getByRole("button", { name: "Record your voice" }).click();
  assert.equal(await volume.inputValue(), "4");
  await page.close();
  step(`in the ${view} a voice is recorded louder, cleaned from noise and saved, and the volume is remembered`);
}

async function offerPlan() {
  const own = { id: "11111111-1111-1111-1111-111111111111", name: "Grandmother", language: "en", isPreset: false };
  const page = await open("panel", { session: { isAdmin: false, trainingIncluded: false }, "GET voices": [own] });
  await page.getByRole("button", { name: "Train the voice Grandmother" }).waitFor();
  await page.screenshot({ path: "/results/panel-own-voices.png" });
  await page.getByRole("button", { name: "Train the voice Grandmother" }).click();
  await page.getByRole("dialog", { name: "Buy tokens" }).waitFor();
  assert.equal(await page.getByRole("dialog", { name: "Voice training" }).count(), 0);
  await page.close();
  step("without a paid plan the training of a voice leads to the plans");
}

async function train() {
  const latest = (status, errorCode = null) => ({ status, errorCode, createdAt: new Date().toISOString() });
  const own = { id: "11111111-1111-1111-1111-111111111111", name: "Grandmother", language: "en", isPreset: false };
  const path = `voices/${own.id}/training`;
  const page = await open("panel", {
    session: { isAdmin: false, trainingIncluded: true },
    "GET voices": [own],
    [`GET ${path}`]: { isAllowed: true, latest: latest("failed", "not_enough_speech") },
  });
  await page.clock.install();
  await page.getByRole("button", { name: "Train the voice Grandmother" }).click();
  const dialog = page.getByRole("dialog", { name: "Voice training" });
  await dialog.getByRole("alert").getByText("at least 5 minutes").waitFor();
  const button = dialog.getByRole("button", { name: "Start training" });
  assert.equal(await button.isDisabled(), true);
  const file = { name: "book.mp3", mimeType: "audio/mpeg", buffer: Buffer.alloc(30 * 1024 * 1024, 1) };
  await dialog.locator("input[type=file]").setInputFiles(file);
  await dialog.getByRole("checkbox").check();
  await page.screenshot({ path: "/results/training.png" });

  // The test service trains nobody, but it says so only to those who have signed in: strangers get 401.
  const answer = page.waitForResponse((response) => response.url().endsWith(path));
  await button.click();
  assert.equal((await answer).status(), 503);
  await dialog.getByRole("alert").getByText("temporarily unavailable").waitFor();
  step("a long recording is sent from the page itself, with the account of the person");

  await page.route(`**/${path}`, (route) => route.fulfill({ status: 202, json: latest("queued") }));
  await page.evaluate(([path, state]) => (globalThis.replies[`GET ${path}`] = state), [path, { isAllowed: true, latest: latest("queued") }]);
  await dialog.locator("input[type=file]").setInputFiles(file);
  await button.click();
  await dialog.getByRole("status").getByText("is being trained").waitFor();
  await page.evaluate(([path, state, voice]) => {
    globalThis.replies[`GET ${path}`] = state;
    globalThis.replies["GET voices"] = [voice];
  }, [path, { isAllowed: true, latest: latest("completed") }, { ...own, isTrained: true }]);
  await page.clock.runFor(16_000);
  await dialog.getByRole("status").getByText("The voice is trained").waitFor();
  await dialog.getByRole("button", { name: "Close" }).click();
  await page.getByText("English · Trained").waitFor();
  await page.close();
  step("the training is followed until the voice is trained, and its failure is explained");
}

async function followLinks() {
  const paidUntil = new Date(Date.now() + 864e5).toISOString();
  const subscription = { packageId: "studio-month", monthlyTokens: 700_000, tokensLeft: 5, refillsAt: null, paidUntil, isCanceled: false };
  const page = await open("panel", { session: { isAdmin: true, subscription } });
  await openMenu(page);
  for (const [name, path] of [
    ["Manage subscription", "/account/subscriptions"], ["API keys · MCP", "/account/keys"],
    ["Account settings", "/settings"], ["Site statistics", "/admin"],
  ]) assert.equal(await page.getByRole("link", { name }).getAttribute("href"), SITE + path);
  await page.screenshot({ path: "/results/account-menu.png" });
  await page.close();
  step("the menu of the account leads to the subscription, the keys and the settings");
}

await signInFromRussia();
await signInToSave();
await signInToRecord("tab");
await signInToRecord("panel");
await signIn(worker);
await recordVoice("tab");
await recordVoice("panel");
await offerPlan();
await train();
await followLinks();
await browser.close();
