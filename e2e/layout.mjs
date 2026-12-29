import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { openReadyVoices, signIn, SITE, start, until } from "./browser.mjs";

/** The narrowest side panel and a usual one, a tab from small to full. */
const PAGES = { panel: [320, 400, 700], tab: [400, 768, 1024, 1400] };
/** Each page is checked by a run of its own. */
const view = process.argv[2];
const widths = PAGES[view];
/** From this width the projects stand next to the studio. */
const WIDE = 1024;

const { browser, worker, origin } = await start();
await signIn(worker);
const textId = await worker.evaluate(async (site) => {
  const load = async (path) => (await fetch(`${site}/api/${path}`)).json();
  const send = async (path, body) => {
    const headers = { "Content-Type": "application/json" };
    return (await fetch(`${site}/api/${path}`, { method: "POST", headers, body: JSON.stringify(body) })).json();
  };
  const [{ id: projectId }] = await load("projects");
  let saved;
  for (const text of ["The first text from a website. ".repeat(20), "The second one", "The third one"]) {
    saved = await send(`projects/${projectId}/texts`, { text });
  }
  // A voice speaks its own language, so a text in another one would have to be translated first.
  const { id: voiceId } = (await load("voices")).find(({ language }) => language === "en");
  for (let number = 0; number < 2; number++) {
    await send("speech", { voiceId, text: saved.text, language: null, projectId, textId: saved.id });
  }
  return saved.id;
}, SITE);
await until("the third text has two recordings", () =>
  worker.evaluate(async ([site, textId]) => {
    const { items } = await (await fetch(`${site}/api/speech?take=10&textId=${textId}`)).json();
    return items.filter(({ status }) => status === "completed").length === 2;
  }, [SITE, textId]), 60_000);
const locales = readdirSync("/results/dist/messages").map((file) => file.replace(".json", ""));
const problems = [];

/** Loading a page is slow, so all languages are switched on the same one. */
async function open() {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    const send = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = async (message) => {
      // The language is a setting of the extension, and other pages must keep theirs.
      if (message.type === "save-locale") return { ok: true, data: null };
      const reply = await send(message);
      if (message.type === "start") reply.data = { locale: "en", draft: null };
      if (message.path === "session" && globalThis.isGuest) reply.data = null;
      return reply;
    };
  });
  page.on("pageerror", (error) => problems.push(`${view}: ${error.message}`));
  await page.goto(`${origin}/${view}.html`);
  await openReadyVoices(page);
  // Everything that can be done with texts is on the screen: two can be ticked, the third one has unsaved changes.
  await page.locator("nav li input[type=checkbox]").nth(2).waitFor();
  await page.locator("nav li li label + button").nth(2).click();
  await page.waitForFunction(() => document.querySelector("textarea").value === "The third one");
  await page.locator("textarea").fill("Changed ".repeat(620));
  await page.locator("section[aria-labelledby=recordings-title] li").nth(1).waitFor();
  const cdp = await browser.newCDPSession(page);
  return {
    page,
    setWidth: (width) =>
      cdp.send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false }),
  };
}

/** Presses the buttons of the list itself, only faster than a person: what is measured here is the layout. */
async function setLocale(page, locale) {
  await page.evaluate(() => {
    const trigger = document.querySelector("header [aria-haspopup='listbox']");
    // In the side panel the choice lies in the menu of the account, the only summary of the header.
    if (trigger.offsetParent === null) document.querySelector("header summary")?.click();
    trigger.click();
  });
  await page.waitForFunction((code) => {
    const option = document.querySelector(`[role="option"][data-value="${code}"]`);
    if (option) option.click();
    return document.documentElement.lang === code;
  }, locale);
  await page.evaluate(() => document.fonts.ready);
}

const setTicks = (page, isTicked) =>
  page.evaluate(async (isTicked) => {
    for (const index of [0, 1]) {
      const box = document.querySelectorAll("nav li input[type=checkbox]")[index];
      if (box.checked !== isTicked) box.click();
      await new Promise((done) => setTimeout(done));
    }
  }, isTicked);

async function check({ page, setWidth }, locale) {
  /** Where the voices begin in a narrow window, without ticks and with them. */
  const tops = { false: new Set(), true: new Set() };
  await setLocale(page, locale);
  // With ticks the toolbar is below the list, and the main button has a longer name.
  for (const [width, isTicked] of widths.flatMap((width) => [[width, false], [width, true]])) {
    await setTicks(page, isTicked);
    await setWidth(width);
    const bad = await page.evaluate(async (isWide) => {
      const isClipped = (e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1;
      const clipped = [...document.querySelectorAll("button, button span")]
        .filter((e) => e.checkVisibility() && getComputedStyle(e).display !== "inline")
        .filter((e) => !e.closest(".sr-only") && !e.classList.contains("truncate") && isClipped(e))
        .map((e) => e.textContent);
      const content = document.querySelector("header").parentElement;
      if (content.scrollWidth > content.clientWidth) clipped.push("the content scrolls sideways");
      const { scrollWidth, scrollHeight } = document.documentElement;
      if (scrollWidth > innerWidth || scrollHeight > innerHeight) clipped.push("the page itself scrolls");
      const generate = [...document.querySelectorAll("button")].findLast((e) => e.checkVisibility() && !e.closest("footer, li"));
      const places = [];
      for (const top of [0, content.scrollHeight]) {
        content.scrollTo({ top, behavior: "instant" });
        await new Promise(requestAnimationFrame);
        const { top: y, bottom } = generate.getBoundingClientRect();
        places.push(y);
        if (!isWide && (content.contains(generate) || bottom > innerHeight)) clipped.push("the button is not below the content");
      }
      const hasScrolled = content.scrollTop > 0 || content.scrollHeight <= content.clientHeight;
      if (!hasScrolled || (!isWide && places[0] !== places[1])) clipped.push(`the button moves: ${places}`);
      content.scrollTo({ top: 0, behavior: "instant" });
      const card = document.querySelector("section:has(> [role=tabpanel])");
      const list = card.querySelector("input[type=radio]").closest(".overflow-y-auto");
      const { bottom } = list.getBoundingClientRect();
      const rows = [...list.children].filter((e) => e.getBoundingClientRect().bottom <= bottom).length;
      if (rows < 3) clipped.push(`${rows} rows of voices`);
      const filter = card.querySelector('[aria-haspopup="listbox"]');
      const words = filter.querySelector("span");
      // The narrowest panel is allowed to cut them.
      if (innerWidth > 320 && words.scrollWidth > words.clientWidth + 1)
        clipped.push(`the words of the filter are cut: ${words.scrollWidth} in ${words.clientWidth}`);
      for (const menu of document.querySelectorAll("main section details")) {
        menu.open = true;
        const { left, right } = menu.lastElementChild.getBoundingClientRect();
        if (left < 0 || right > content.clientWidth) clipped.push(`the menu of a card sticks out: ${left} ${right}`);
        menu.open = false;
      }
      const heightOfReady = card.offsetHeight;
      document.querySelector("[data-tab=own]").click();
      await new Promise((done) => setTimeout(done, 30));
      const own = document.querySelector("section:has(> [role=tabpanel])");
      if (isWide && own.offsetHeight !== heightOfReady) clipped.push(`the tabs have different heights: ${own.offsetHeight} ${heightOfReady}`);
      const edge = own.getBoundingClientRect();
      if ([...own.querySelectorAll(":not(.sr-only)")].some((e) => e.checkVisibility() && (e.getBoundingClientRect().right > edge.right + 1 || e.getBoundingClientRect().left < edge.left - 1)))
        clipped.push("something sticks out of the own voices");
      clipped.push(...[...own.querySelectorAll("button")].filter(isClipped).map((e) => `${e.textContent} in the own voices`));
      const area = own.querySelector("label[data-upload]").closest(".overflow-y-auto");
      if (area.scrollHeight > area.clientHeight) clipped.push(`the upload area is scrolled: ${area.scrollHeight} in ${area.clientHeight}`);
      document.querySelector("[data-tab=ready]").click();
      await new Promise((done) => setTimeout(done, 30));

      const counter = document.querySelector("#text-counter");
      const save = counter.nextElementSibling;
      const row = counter.parentElement;
      const place = row.getBoundingClientRect();
      const ends = [counter, save].flatMap((e) => [e.getBoundingClientRect().left, e.getBoundingClientRect().right]);
      if (Math.min(...ends) < place.left - 1 || Math.max(...ends) > place.right + 1) clipped.push("the save button does not fit");
      save.style.display = "none";
      if (row.offsetHeight !== place.height) clipped.push(`the text jumps when it can be saved: ${row.offsetHeight} ${place.height}`);
      save.style.display = "";
      if (isWide) {
        const nav = document.querySelector("main nav").getBoundingClientRect();
        const recordings = document.querySelector("section[aria-labelledby=recordings-title]");
        const gaps = [
          nav.top - document.querySelector("section:has(> [role=tabpanel])").getBoundingClientRect().top,
          recordings.getBoundingClientRect().bottom - nav.bottom,
        ];
        if (gaps.some((gap) => Math.abs(gap) > 1)) clipped.push(`the projects do not begin with the cards or end with the recordings: ${gaps}`);
        const startOf = (selector) => {
          const { left, right } = document.querySelector(selector).getBoundingClientRect();
          return document.dir === "rtl" ? nav.right - right : left - nav.left;
        };
        const shift = startOf("main nav ul li li input") - startOf("main nav ul button");
        if (shift < 24) clipped.push(`texts do not stand under the name of their project: ${shift}`);
      }
      return clipped;
    }, width >= WIDE);
    if (width < WIDE) {
      const top = await page.evaluate(() =>
        document.querySelector("[role=tablist]").getBoundingClientRect().top);
      if (tops[isTicked].add(top).size > 1) bad.push(`the projects change their height with the width: ${[...tops[isTicked]]}`);
      bad.push(...(await page.evaluate(checkMenu)));
    }
    const cut = await page.evaluate(() => {
      const label = document.querySelector("[role=toolbar] .truncate");
      return label !== null && label.scrollWidth > label.clientWidth && label.textContent;
    });
    if (cut) console.log(`note: ${locale} ${width}: "${cut}" is cut`);
    if (width < WIDE) {
      if (locale === "ru") await page.screenshot({ path: `/results/${locale}-${view}-${width}${isTicked ? "-ticked" : ""}-menu.png` });
      await page.evaluate(() => document.querySelector("main nav > button").click());
    }
    if (await page.evaluate(isHeaderTooLong)) bad.push("the header is too long");
    const name = `${locale}-${view}-${width}${isTicked ? "-ticked" : ""}`;
    if (bad.length > 0) problems.push(`${name}: ${bad.join(" | ")}`);
    if (locale === "ru" || (locale === "ar" && width >= 400 && width !== 768)) {
      await page.screenshot({ path: `/results/${name}.png` });
    }
  }
}

/** The longest words in the header are for those who have not signed in. */
async function checkGuest({ page, setWidth }) {
  await setLocale(page, "en");
  await page.evaluate(() => (globalThis.isGuest = true));
  await worker.evaluate(() => chrome.runtime.sendMessage({ type: "changed" }));
  await page.waitForFunction(() => document.querySelector("header p")?.textContent.includes("300 tokens after"));
  for (const locale of locales) {
    await setLocale(page, locale);
    for (const width of widths) {
      await setWidth(width);
      if (await page.evaluate(isHeaderTooLong)) problems.push(`${locale}-${width}: the header of a guest is too long`);
      if (locale === "ru") await page.screenshot({ path: `/results/ru-guest-${width}.png` });
    }
  }
}

/** Runs in the page of a narrow window and leaves the list of projects open. */
const checkMenu = async () => {
  document.querySelector("main nav > button").click();
  await new Promise(requestAnimationFrame);
  const menu = document.querySelector("main nav > [id]");
  const content = document.querySelector("header").parentElement;
  const { left, right, bottom } = menu.getBoundingClientRect();
  const problems = [...menu.querySelectorAll("button:not(.truncate)")]
    .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
    .map((e) => `${e.textContent} in the menu of projects`);
  // From right to left the scrollbar is on the left.
  const start = content.clientLeft;
  const isInside = left >= start && right <= start + content.clientWidth && content.scrollWidth <= content.clientWidth;
  if (!isInside) problems.push("the menu of projects sticks out");
  if (bottom > content.getBoundingClientRect().bottom) problems.push("the end of the menu of projects is not in sight");
  return problems;
};

/** Runs in the page. The links are cut off on purpose, the buttons are never squeezed. */
const isHeaderTooLong = () => {
  const bar = document.querySelector("header > div");
  const name = bar.querySelector("div > span");
  const isSqueezed = [...bar.querySelectorAll(":scope > button")].some((e) => e.offsetWidth < 40);
  return isSqueezed || bar.scrollWidth > bar.clientWidth || (name !== null && name.scrollWidth > name.clientWidth);
};

const queue = [...locales];
const opened = await Promise.all(Array.from({ length: 3 }, open));
await Promise.all(
  opened.map(async (page) => {
    for (let locale = queue.shift(); locale; locale = queue.shift()) await check(page, locale);
  }),
);
if (view === "tab") await checkGuest(opened[0]);
await browser.close();
assert.deepEqual(problems, []);
console.log(`ok  ${locales.length} languages fit in the ${view}`);
