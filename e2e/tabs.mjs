import assert from "node:assert/strict";
import { openReadyVoices, signIn, start, until } from "./browser.mjs";

const { browser, worker, origin } = await start();
await signIn(worker);

const own = { id: "11111111-1111-1111-1111-111111111111", name: "Grandmother", language: "en", isPreset: false };

/** One voice of the person is added to the real ones. */
async function open(view, width, theme = "light", locale) {
  const page = await browser.newPage();
  await page.emulateMedia({ colorScheme: theme });
  await (await browser.newCDPSession(page)).send("Emulation.setDeviceMetricsOverride", {
    width, height: 900, deviceScaleFactor: 1, mobile: false,
  });
  await page.addInitScript(([own, locale]) => {
    const send = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = async (message) => {
      const reply = await send(message);
      if (message.type === "start") reply.data = { locale: locale ?? "en", draft: null };
      if (message.path === "voices" && message.method === "GET") reply.data = [own, ...reply.data];
      return reply;
    };
  }, [own, locale]);
  await page.goto(`${origin}/${view}.html`);
  await page.getByRole("radio", { name: "Grandmother" }).waitFor({ state: "attached" });
  return page;
}

const tabOf = (page, id) => page.locator(`[data-tab=${id}]`);
const isOpen = async (page, id) => (await tabOf(page, id).getAttribute("aria-selected")) === "true";

async function separateVoices() {
  const page = await open("panel", 400);
  assert.equal(await isOpen(page, "own"), true);
  assert.equal(await page.getByRole("radio").count(), 1);
  await tabOf(page, "own").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await isOpen(page, "ready"), true);
  assert.equal(await page.getByRole("radio", { name: "Grandmother" }).count(), 0);

  const all = await page.getByRole("radio").count();
  const search = page.getByRole("searchbox", { name: "Search: Voice" });
  await search.fill("russian");
  const found = await page.getByRole("radio").count();
  assert.ok(found > 0 && found < all, `${found} of ${all}`);
  assert.equal(await page.getByRole("radio", { name: /Russian/ }).count(), found);
  await search.fill("no such voice");
  await page.getByText("Nothing found").waitFor();
  await page.close();
  console.log("ok  own voices and ready ones are in different tabs, a ready one is found by its language");
}

async function stopSample() {
  const page = await open("tab", 1280);
  await openReadyVoices(page);
  const play = page.getByRole("button", { name: /^Listen to |^Play / }).first();
  await play.click();
  const audio = await page.locator("[role=tabpanel] ~ audio").elementHandle();
  await until("the sample is heard", () => audio.evaluate((e) => e.currentTime > 0));
  await tabOf(page, "own").click();
  await until("the sample stops with its tab", () => audio.evaluate((e) => e.paused));
  await tabOf(page, "ready").click();
  await play.waitFor();
  assert.equal(await page.getByRole("button", { name: /^Stop / }).count(), 0);
  await page.close();
  console.log("ok  the sample of a voice stops when the other tab is opened, and can be played again");
}

async function dropSample() {
  const page = await open("panel", 400);
  const data = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(9_000)], "Dropped.wav", { type: "audio/wav" }));
    return data;
  });
  // On a voice, not on the empty place.
  await page.getByText("Grandmother").dispatchEvent("dragover", { dataTransfer: data });
  await page.getByText("Grandmother").dispatchEvent("drop", { dataTransfer: data });
  assert.equal(await page.getByRole("dialog").getByLabel("Voice name").inputValue(), "Dropped");
  await page.close();
  console.log("ok  a sample is dropped anywhere on the card of the voices");
}

async function collapseProjects() {
  const page = await open("tab", 1280);
  const topOf = async (part) => Math.round((await part.boundingBox()).y);
  const card = page.locator("section:has(> [role=tabpanel])");
  await card.waitFor();
  assert.equal(await topOf(page.getByRole("navigation", { name: "Projects" })), await topOf(card), "the panel is on the line of the cards");
  const toggle = page.getByRole("navigation", { name: "Projects" }).getByRole("button", { name: "Projects", exact: true });
  const search = page.getByRole("searchbox", { name: "Search", exact: true });
  const widthOf = async (selector) => Math.round((await page.locator(selector).boundingBox()).width);
  const measure = async () => [await widthOf("section:has(> [role=tabpanel])"), await widthOf("textarea")];
  await search.waitFor();
  const [voices, text] = await measure();
  await toggle.click();
  await search.waitFor({ state: "hidden" });
  const [voicesAfter, textAfter] = await measure();
  assert.ok(Math.abs(voicesAfter - voices) <= 1, `the voices: ${voices} ${voicesAfter}`);
  assert.equal(textAfter - text, 224);
  const panel = page.getByRole("navigation", { name: "Projects" });
  assert.equal(await topOf(panel), await topOf(card), "the button is on the line of the cards");
  for (const width of [1024, 1160, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const { x, width: size, height } = await panel.boundingBox();
    assert.deepEqual([size, height], [56, 56]);
    assert.ok(x >= 8, `at ${width} the button is ${x} from the edge of the window`);
    assert.equal(Math.round((await card.boundingBox()).x - x - size), 16, `at ${width} the button is next to the cards`);
    const text = await page.locator("section:has(textarea)").boundingBox();
    const [left, right] = [(await card.boundingBox()).x, await page.evaluate(() => document.querySelector("main").parentElement.clientWidth) - text.x - text.width];
    if (width >= 1280) assert.ok(Math.abs(left - right) <= 2, `at ${width} the cards are in the middle: ${left} ${right}`);
  }
  await page.reload();
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  await toggle.click();
  await search.waitFor();
  await page.close();
  console.log("ok  the projects collapse to a button next to the cards and give their place to the text, also after a reload");
}

async function takePictures() {
  for (const [view, width, theme] of [["tab", 1280, "light"], ["tab", 1280, "dark"], ["panel", 400, "light"], ["panel", 320, "dark"]]) {
    const page = await open(view, width, theme, "ru");
    await page.evaluate(() => document.fonts.ready);
    for (const id of ["own", "ready"]) {
      await tabOf(page, id).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `/results/tabs-${view}-${width}-${theme}-${id}.png` });
    }
    if (view === "tab" && theme === "light") {
      await page.locator("main nav button[aria-expanded]").first().click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: "/results/tabs-collapsed.png" });
      await page.locator("main nav button[aria-expanded]").first().click();
    }
    await page.close();
  }
}

await separateVoices();
await stopSample();
await dropSample();
await collapseProjects();
await takePictures();
await browser.close();
