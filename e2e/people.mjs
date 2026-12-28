import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { signIn, SITE, start, until } from "./browser.mjs";

const { browser, worker, origin } = await start();

/** A guest types a text and presses the button. After signing in it is voiced and becomes a text of the project. */
async function signInToGenerate() {
  const page = await browser.newPage();
  // The window of Google is replaced.
  await page.exposeFunction("signInWithGoogle", () => signIn(worker));
  await page.addInitScript(() => {
    const send = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = async (message) => {
      if (message.type !== "sign-in") return send(message);
      await globalThis.signInWithGoogle();
      return send({ type: "api", method: "GET", path: "session" });
    };
  });
  await page.goto(`${origin}/panel.html`);
  await page.getByRole("radio").first().check({ force: true });
  await page.getByRole("textbox", { name: "Text", exact: true }).fill("Typed by a guest");
  assert.equal(await page.getByRole("navigation").count(), 0);
  // There is no project to save it in.
  assert.equal(await page.getByRole("button", { name: "Save", exact: true }).count(), 0);
  await page.getByRole("button", { name: "Generate speech" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Google" }).click();
  await page.getByText("Ready to play").waitFor({ timeout: 30_000 });
  const list = page.getByRole("navigation", { name: "Projects" });
  await list.locator('[aria-current="true"]', { hasText: "Typed by a guest" }).waitFor();
  assert.equal(await page.getByRole("textbox", { name: "Text", exact: true }).inputValue(), "Typed by a guest");
  await page.getByRole("region", { name: "Your recordings" }).getByRole("listitem").waitFor();
  await page.getByRole("region", { name: "Text", exact: true }).locator("summary").click();
  await page.getByText("Open a text file").waitFor();
  assert.equal(await page.getByRole("button", { name: "Save", exact: true }).count(), 0);
  await page.close();
  console.log("ok  a text of a guest is voiced after signing in and is kept in the project");
}

/** The panel at its usual width. */
async function openPanel() {
  const page = await browser.newPage();
  await (await browser.newCDPSession(page)).send("Emulation.setDeviceMetricsOverride", {
    width: 360, height: 800, deviceScaleFactor: 1, mobile: false,
  });
  await page.goto(`${origin}/panel.html`);
  return page;
}

/** Opens the list of projects and texts in a narrow window, and names what is opened. */
const menuOf = (page) => page.getByRole("button", { name: /^Project: / });

async function manageProjects() {
  const page = await openPanel();
  const menu = menuOf(page);
  await menu.click();
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Podcast");
  await page.keyboard.press("Escape");
  await page.getByLabel("Project name").waitFor({ state: "detached" });
  assert.equal(await menu.getAttribute("aria-expanded"), "true");
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Podcast");
  await page.screenshot({ path: "/results/panel-new-project.png" });
  await page.keyboard.press("Enter");
  await until("the menu has done its work", async () => (await menu.getAttribute("aria-expanded")) === "false");
  await menu.filter({ hasText: "Podcast" }).click();
  await page.screenshot({ path: "/results/panel-menu.png" });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  await page.getByRole("button", { name: "Podcast", exact: true }).hover();
  await page.getByRole("button", { name: "Rename: Podcast" }).click();
  await page.getByRole("textbox", { name: "Rename: Podcast" }).fill("Lectures");
  await page.screenshot({ path: "/results/panel-rename.png" });
  assert.equal(await page.getByRole("dialog").count(), 0);
  await page.keyboard.press("Enter");
  await menu.filter({ hasText: "Lectures" }).waitFor();
  await page.getByRole("button", { name: "Lectures", exact: true }).hover();
  await page.getByRole("button", { name: "Delete project: Lectures" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete project" }).click();
  await menu.filter({ hasText: "Default Project" }).waitFor();
  await page.close();
  console.log("ok  projects are created, renamed and deleted from the menu of the panel");
}

/** Every project unfolds its texts inside the menu, which closes when there is nothing more to choose. */
async function chooseInMenu() {
  const page = await openPanel();
  const menu = menuOf(page);
  const list = page.getByRole("navigation", { name: "Projects" });
  const search = list.getByRole("searchbox");
  const texts = list.getByRole("listitem").getByRole("checkbox");
  const editor = page.getByRole("textbox", { name: "Text", exact: true });
  const isOpened = async (isOpen) => assert.equal(await menu.getAttribute("aria-expanded"), String(isOpen));

  assert.equal(await texts.count(), 0);
  await menu.click();
  await list.getByRole("button", { name: "Book", exact: true }).click();
  await list.getByRole("button", { name: "Chapter", exact: true }).waitFor();
  await isOpened(true);
  const startOf = async (row) => (await row.boundingBox()).x;
  const shift = (await startOf(texts.first())) - (await startOf(list.getByRole("button", { name: "Book", exact: true })));
  assert.ok(shift >= 24, `texts do not stand under the name of their project: ${shift}`);
  await list.getByRole("button", { name: "Chapter", exact: true }).click();
  await menu.filter({ hasText: "Book" }).filter({ hasText: "Chapter" }).waitFor();
  await isOpened(false);
  assert.equal(await editor.inputValue(), "Chapter");

  await menu.click();
  await list.getByRole("button", { name: "New text: Book" }).click();
  await isOpened(false);
  await editor.fill("Second chapter");
  await menu.click();
  await list.getByRole("button", { name: "Chapter", exact: true }).click();
  await until("the typed text is not lost", async () => (await editor.inputValue()) === "Chapter");

  await menu.click();
  await list.getByRole("checkbox", { name: "Chapter", exact: true }).check();
  await list.getByRole("checkbox", { name: "Second chapter" }).check();
  await page.screenshot({ path: "/results/panel-menu-ticked.png" });
  await list.getByRole("button", { name: "Clear selection" }).click();
  await isOpened(true);
  await list.getByRole("checkbox", { name: "Chapter", exact: true }).check();
  await list.getByRole("checkbox", { name: "Second chapter" }).check();
  await page.locator("header").click({ position: { x: 5, y: 5 } });
  await isOpened(false);
  await menu.filter({ hasText: "Selected: 2" }).click();

  await list.getByRole("button", { name: "Delete selected texts" }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await isOpened(true);
  await list.getByRole("button", { name: "Merge" }).click();
  await until("the texts are merged", async () => (await editor.inputValue()) === "Chapter\n\nSecond chapter");
  await isOpened(true);

  await search.fill("of default");
  await list.getByRole("button", { name: "A text of Default", exact: true }).waitFor();
  assert.equal(await list.getByRole("button", { name: "Book", exact: true }).count(), 0);
  await page.keyboard.press("Escape");
  await isOpened(false);
  assert.ok(await menu.evaluate((e) => e === document.activeElement));
  await menu.click();
  assert.equal(await search.inputValue(), "");
  await page.close();
  console.log("ok  the menu of the panel unfolds projects, opens and ticks texts, and searches them");
}

/** The tab shows all projects next to the studio. */
async function openProjects() {
  await worker.evaluate(async (site) => {
    const send = async (path, body) => {
      const headers = { "Content-Type": "application/json" };
      return (await fetch(`${site}/api/${path}`, { method: "POST", headers, body: JSON.stringify(body) })).json();
    };
    const [standard] = await (await fetch(`${site}/api/projects`)).json();
    await send(`projects/${standard.id}/texts`, { text: "A text of Default" });
    const book = await send("projects", { name: "Book" });
    await send(`projects/${book.id}/texts`, { text: "Chapter" });
  }, SITE);
  const page = await browser.newPage();
  await page.goto(`${origin}/tab.html`);
  const list = page.getByRole("navigation", { name: "Projects" });
  const isMarked = (name) => async () => {
    const marked = await list.locator("ul > li > div:first-child").evaluateAll((rows) =>
      rows.filter((row) => getComputedStyle(row).backgroundColor !== "rgba(0, 0, 0, 0)").map((row) => row.textContent));
    assert.deepEqual(marked, [name]);
    return true;
  };
  await list.getByRole("button", { name: "A text of Default", exact: true }).click();
  await until("Default Project has a background", isMarked("Default Project"));
  await list.getByRole("button", { name: "Texts of the project “Book”" }).click();
  await list.getByRole("button", { name: "Chapter", exact: true }).click();
  await until("the other project has it instead", isMarked("Book"));
  await page.screenshot({ path: "/results/tab-projects.png" });
  const texts = list.getByRole("listitem").getByRole("checkbox");
  assert.equal(await texts.count(), 2);
  await page.reload();
  await until("both projects are expanded again", async () => (await texts.count()) === 2);
  await list.getByRole("button", { name: "Texts of the project “Default Project”" }).click();
  await until("the triangle collapses a project", async () => (await texts.count()) === 1);
  await page.close();
  console.log("ok  only the project of the opened text has a background, only the triangle collapses a project");
}

/** A tone as a WAV file: 8,000 samples a second, 8 bits each. */
function tone(seconds) {
  const length = 8000 * seconds;
  const header = Buffer.alloc(44);
  header.write("RIFF");
  header.writeUInt32LE(36 + length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(8000, 24);
  header.writeUInt32LE(8000, 28);
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write("data", 36);
  header.writeUInt32LE(length, 40);
  return Buffer.concat([header, Uint8Array.from({ length }, (_, index) => 128 + 60 * Math.sin(index / 3))]);
}

/** A file is chosen right in the menu, becomes a voice and speaks. */
async function uploadVoice() {
  const page = await openPanel();
  const voices = page.getByRole("region", { name: "Voice", exact: true });
  const openMenu = () => voices.locator("summary").click();
  const dialog = page.getByRole("dialog", { name: "Add a voice" });
  const save = dialog.getByRole("button", { name: "Save the voice" });
  const fileName = "Interview_with_my_grandmother_about_the_old_town_and_the_market_by_the_river_part_two";
  /** On the disk: Playwright sends a large file from memory for too long when the computer is busy. */
  const file = (content) => {
    const path = `/tmp/${fileName}.wav`;
    writeFileSync(path, content);
    return path;
  };

  await openMenu();
  await page.screenshot({ path: "/results/panel-voice-menu.png" });
  const chooser = page.waitForEvent("filechooser");
  await voices.getByText("Upload a voice sample").click();
  await (await chooser).setFiles(file(Buffer.alloc(20 * 1024 * 1024 + 1)));
  await dialog.getByRole("alert").getByText("larger than 20 MB").waitFor();
  assert.equal(await voices.locator("details[open]").count(), 0);
  assert.equal(await save.isDisabled(), true);

  await dialog.locator("input[type=file]").setInputFiles(file(tone(6)));
  await dialog.getByRole("alert").waitFor({ state: "hidden" });
  assert.equal(await dialog.getByLabel("Voice name").inputValue(), fileName.slice(0, 60));
  assert.ok(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth), "a long name of a file widens the window");
  await page.screenshot({ path: "/results/panel-new-voice.png" });
  await save.click();
  await dialog.getByRole("checkbox", { name: "my own voice" }).and(page.locator(":invalid")).check();
  await save.click();
  await dialog.waitFor({ state: "detached" });
  assert.equal(await voices.getByRole("radio", { name: /^Interview_with/ }).isChecked(), true);

  await page.getByRole("textbox", { name: "Text", exact: true }).fill("Spoken with the uploaded voice");
  await page.getByRole("button", { name: "Generate speech" }).click();
  await page.getByText("Ready to play").waitFor({ timeout: 30_000 });
  const recordings = page.getByRole("region", { name: "Your recordings" }).getByRole("listitem");
  await recordings.filter({ hasText: "Interview_with" }).filter({ hasText: "Spoken with the uploaded voice" }).waitFor();

  await openMenu();
  await voices.getByRole("button", { name: "Record a voice" }).click();
  await dialog.getByRole("button", { name: "Start recording" }).waitFor();
  assert.equal(await dialog.getByLabel("Voice name").inputValue(), "");
  await page.close();
  console.log("ok  a voice is uploaded from the menu of the voices, only with the permission, and speaks");
}

/** The name is changed in its place, also among the found recordings. */
async function renameRecording() {
  const page = await openPanel();
  const recordings = page.getByRole("region", { name: "Your recordings" });
  const row = recordings.getByRole("listitem").first();
  const field = recordings.getByRole("textbox", { name: /^Rename: / });
  const rename = async (name) => {
    await row.hover();
    await row.getByRole("button", { name: /^Rename: / }).click();
    await field.fill(name);
  };
  await row.scrollIntoViewIfNeeded();
  const { height } = await row.boundingBox();
  await rename("The best take");
  assert.equal((await row.boundingBox()).height, height);
  await page.screenshot({ path: "/results/panel-rename-recording.png" });
  assert.ok(await page.evaluate(() => {
    const content = document.querySelector("header").parentElement;
    return content.scrollWidth <= content.clientWidth;
  }), "a long name of a voice widens the panel");
  assert.equal(await page.getByRole("dialog").count(), 0);
  await recordings.getByRole("heading").click();
  await row.getByText("The best take", { exact: true }).waitFor();

  const search = recordings.getByRole("searchbox");
  await search.fill("no such name");
  await recordings.getByText("Nothing found").waitFor();
  await search.fill("BEST take");
  await rename("The best take of all");
  await page.keyboard.press("Enter");
  await row.getByText("The best take of all", { exact: true }).waitFor();
  await search.fill("");
  await row.getByText("The best take of all", { exact: true }).waitFor();
  await page.screenshot({ path: "/results/panel-recordings.png" });

  // A name that could not be saved stays in its field.
  await page.evaluate(() => {
    const send = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = async (message) => {
      if (message.method !== "PUT") return send(message);
      chrome.runtime.sendMessage = send;
      return { ok: false, code: "network" };
    };
  });
  await rename("Kept in the field");
  await page.keyboard.press("Enter");
  await row.getByRole("alert").waitFor();
  assert.equal(await field.inputValue(), "Kept in the field");
  await field.press("Enter");
  await row.getByText("Kept in the field", { exact: true }).waitFor();
  await page.close();
  console.log("ok  a recording gets a name of its own without any window, and is found by it");
}

/** People who signed in with Telegram have no email, and the list of voices must still follow the account. */
async function changeAccount() {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    const send = chrome.runtime.sendMessage.bind(chrome.runtime);
    globalThis.person = "Maria";
    chrome.runtime.sendMessage = async (message) => {
      const { person } = globalThis;
      if (message.path === "session") {
        const session = { isGuest: false, email: null, displayName: person, balance: 3000, maxCharacters: 5000 };
        return { ok: true, data: person && session };
      }
      if (message.path === "voices") {
        return { ok: true, data: person ? [{ id: person, name: `Voice of ${person}`, language: "en", isPreset: false }] : [] };
      }
      return send(message);
    };
  });
  await page.goto(`${origin}/panel.html`);
  for (const [person, previous] of [["Maria"], ["Ivan", "Maria"], [null, "Ivan"]]) {
    await page.evaluate((person) => (globalThis.person = person), person);
    await worker.evaluate(() => chrome.runtime.sendMessage({ type: "changed" }));
    if (person) await page.getByText(`Voice of ${person}`).waitFor();
    if (previous) await page.getByText(`Voice of ${previous}`).waitFor({ state: "detached" });
  }
  await page.close();
  console.log("ok  voices follow an account without an email, and disappear after signing out");
}

/** The permission is given in the account menu, stays after closing, and does not pass to the next person. */
async function allowPartnerService() {
  const open = async () => {
    const page = await browser.newPage();
    await page.goto(`${origin}/panel.html`);
    await page.getByRole("radio").first().check({ force: true });
    await page.getByRole("textbox", { name: "Text" }).fill("Fast please");
    await page.locator('summary[aria-label="Account"]').click();
    return page;
  };
  const consent = (page) => page.getByRole("checkbox", { name: "Make it faster" });
  let page = await open();
  assert.equal(await consent(page).isChecked(), false);
  await consent(page).check();
  await page.close();
  page = await open();
  assert.equal(await consent(page).isChecked(), true);
  await page.keyboard.press("Escape");
  const sent = page.evaluate(() => new Promise((done) => {
    const send = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = (message) => {
      if (message.path === "speech" && message.method === "POST") done(message.body.allowExternal);
      return send(message);
    };
  }));
  await page.getByRole("button", { name: "Generate speech" }).last().click();
  assert.equal(await sent, true);
  await page.getByText("Ready to play").waitFor({ timeout: 30_000 });
  await page.evaluate(() => localStorage.setItem("external-allowed-by", "somebody@example.com"));
  await page.close();
  page = await open();
  assert.equal(await consent(page).isChecked(), false);
  await page.getByText("Contacts").click();
  await page.getByRole("link", { name: "@" }).waitFor();
  assert.match(await page.getByRole("link", { name: "Rate us" }).getAttribute("href"), /webstore.*\/[a-p]{32}\/reviews$/);
  await page.getByRole("link", { name: "Rate us" }).locator("svg").nth(3).hover();
  await page.setViewportSize({ width: 400, height: 870 }).catch(() => {});
  await page.screenshot({ path: "/results/contacts.png" });
  await page.close();
  console.log("ok  the permission for the partner service belongs to the person, contacts and stars are at the bottom");
}

await signInToGenerate();
await browser.clearCookies();
await signIn(worker);
await changeAccount();
await manageProjects();
await openProjects();
await chooseInMenu();
await uploadVoice();
await renameRecording();
await allowPartnerService();
await browser.close();
