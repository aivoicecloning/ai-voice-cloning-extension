import assert from "node:assert/strict";
import { signIn, start, until } from "./browser.mjs";

const TEXT = "Привет, это проверка перевода";
const TRANSLATION = "Hello, this is a translation check";

const { browser, worker, origin } = await start();
await signIn(worker);

/** Voices, languages and projects are real, and a recording gets ready when the test says so. */
async function open(view, width) {
  const page = await browser.newPage();
  await (await browser.newCDPSession(page)).send("Emulation.setDeviceMetricsOverride", {
    width, height: 900, deviceScaleFactor: 1, mobile: false,
  });
  await page.addInitScript(() => {
    const orders = (globalThis.orders = []);
    globalThis.recording = { status: "queued", translatedText: null };
    const createdAt = new Date().toISOString();
    const recordings = () =>
      orders.map(({ text }) => ({
        id: "1", textId: "text", voiceName: "Emma", text, language: "en", cost: text.length, usedFallback: false,
        errorCode: null, createdAt, ...globalThis.recording,
      }));
    const replies = {
      GET: () => ({ items: recordings(), total: orders.length }),
      POST: (order) => (orders.push(order), recordings()[0]),
    };
    const send = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = async (message) => {
      if (message.type === "start") return { ok: true, data: { locale: "en", draft: null } };
      if (message.type === "save-draft") return { ok: true, data: null };
      if (/^speech(\?|$)/.test(message.path)) return { ok: true, data: replies[message.method](message.body) };
      if (/^projects\/[^/]+\/texts\?/.test(message.path)) {
        const texts = orders.map(({ text }) => ({ id: "text", name: null, text, createdAt, recordings: recordings() }));
        return { ok: true, data: texts };
      }
      return send(message);
    };
  });
  await page.goto(`${origin}/${view}.html`);
  await page.getByRole("radio").first().waitFor({ state: "attached" });
  await page.getByRole("combobox", { name: "Speak in" }).getByRole("option", { name: "German" }).waitFor({ state: "attached" });
  return page;
}

const chooseVoice = (page, language, number = 0) =>
  page.getByRole("radio", { name: new RegExp(language) }).nth(number).check({ force: true });
const editorOf = (page) => page.getByRole("textbox", { name: "Text", exact: true });
const generate = (page) => page.getByRole("button", { name: "Generate speech" }).click();
const statusOf = (scope, text) => scope.getByRole("status").filter({ hasText: text });

async function speakTheLanguageOfTheVoice() {
  const page = await open("panel", 360);
  const speakIn = page.getByRole("combobox", { name: "Speak in" });
  assert.equal(await speakIn.locator("option:checked").textContent(), "Voice language");
  await chooseVoice(page, "English");
  assert.equal(await speakIn.inputValue(), "en");
  await speakIn.selectOption("de");
  await chooseVoice(page, "English", 1);
  assert.equal(await speakIn.inputValue(), "de");
  await chooseVoice(page, "Russian");
  assert.equal(await speakIn.inputValue(), "ru");
  await page.getByText("A text in another language will be translated").waitFor();
  // Nobody translates into Khmer.
  await chooseVoice(page, "Khmer");
  assert.equal(await speakIn.inputValue(), "km");
  await page.getByText("The text must be in the language of the voice").waitFor();

  await speakIn.selectOption("en");
  await chooseVoice(page, "English");
  await editorOf(page).fill(TEXT);
  await generate(page);
  await statusOf(page, "Waiting in line").first().waitFor();
  assert.deepEqual(await page.evaluate(() => globalThis.orders.map(({ text, language }) => ({ text, language }))), [
    { text: TEXT, language: null },
  ]);
  await page.close();
  console.log("ok  a voice speaks its own language until another one is chosen");
}

/** On a wide screen the translation is under the text, in the side panel only in the list. */
async function showTranslation(view, width) {
  const page = await open(view, width);
  await editorOf(page).fill(TEXT);
  await chooseVoice(page, "English");
  const button = page.locator("button[aria-busy]").filter({ visible: true });
  const { width: before } = await button.boundingBox();
  await generate(page);
  const busy = page.getByRole("button", { name: "Generating…" });
  await busy.waitFor();
  assert.equal(await busy.isDisabled(), true);
  assert.equal((await button.boundingBox()).width, before);

  await page.evaluate((translatedText) => Object.assign(globalThis.recording, { status: "running", translatedText }), TRANSLATION);
  await statusOf(page, "The voice is reading your text").waitFor();
  const row = page.getByRole("listitem").filter({ hasText: TRANSLATION });
  await statusOf(row, "Generating…").waitFor();
  const translation = page.getByRole("region", { name: "Translation" });
  assert.deepEqual(await translation.filter({ visible: true }).allTextContents(), view === "tab" ? [`Translation${TRANSLATION}`] : []);
  await page.screenshot({ path: `/results/${view}-running.png` });

  const place = await row.boundingBox();
  await page.evaluate(() => (globalThis.recording.status = "completed"));
  await row.getByRole("button", { name: "Play" }).waitFor();
  assert.deepEqual(await row.boundingBox(), place);
  await editorOf(page).fill("Another text");
  await translation.waitFor({ state: "detached" });
  await page.close();
  console.log(`ok  the ${view} shows the translation while the voice is still at work, and nothing jumps`);
}

async function moveCalmly(reducedMotion) {
  const page = await open("tab", 1300);
  await page.emulateMedia({ reducedMotion });
  await editorOf(page).fill(TEXT);
  await chooseVoice(page, "English");
  await generate(page);
  await page.getByRole("listitem").getByRole("status").waitFor();
  const turns = () => page.evaluate(() =>
    document.getAnimations().flatMap((animation) => {
      const { iterations, duration } = animation.effect.getComputedTiming();
      return iterations === Infinity ? [Number(duration)] : [];
    }));
  await until("the button, the bar and the row in the list move", async () => (await turns()).length === 3);
  assert.ok(Math.min(...(await turns())) >= 1000, `too fast: ${await turns()}`);
  await page.close();
  console.log(`ok  signs of work move calmly, reduced motion: ${reducedMotion}`);
}

await Promise.all([
  speakTheLanguageOfTheVoice(),
  showTranslation("tab", 1300),
  showTranslation("panel", 360),
  moveCalmly("reduce"),
  moveCalmly("no-preference"),
]);
await browser.close();
