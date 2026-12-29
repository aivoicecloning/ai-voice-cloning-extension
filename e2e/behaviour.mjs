import assert from "node:assert/strict";
import { openReadyVoices, OTHER_SITE, pause, screenshot, signIn, SITE, sql, start, until, xdo } from "./browser.mjs";

const { browser, worker, errors, origin } = await start();
const contexts = (type) =>
  worker.evaluate(async (t) => (await chrome.runtime.getContexts({ contextTypes: [t] })).length, type);
const panels = () => contexts("SIDE_PANEL");
const appTab = () => browser.pages().find((page) => page.url().startsWith(`${origin}/tab.html`));
const pressIcon = () => xdo("key", "--clearmodifiers", "alt+shift+v");
const step = (name) => console.log(`ok  ${name}`);

const page = browser.pages()[0];
await page.goto(`${OTHER_SITE}/about`);
await page.locator("main p").first().waitFor();

// --- The tab
pressIcon();
const tab = await until("the icon opens a tab", appTab);
await openReadyVoices(tab);
step("the icon opens the service in a tab, voices are loaded through the worker");

await tab.getByRole("textbox", { name: "Text" }).fill("Draft that must survive");
await pause(600);
pressIcon();
await until("the icon closes the tab", () => !appTab());
step("the second press closes the tab");

await pause(600);
pressIcon();
pressIcon();
await until("an impatient double press opens the tab", appTab);
await pause(1000);
assert.equal(await contexts("TAB"), 1);
pressIcon();
await until("the icon closes the tab after a double press", () => !appTab());
await pause(600);
step("a double press opens exactly one tab");

// --- A real session with the Lax cookie of the website
const user = await signIn(worker);

pressIcon();
const again = await until("the tab opens again", appTab);
assert.equal(await again.getByRole("textbox", { name: "Text" }).inputValue(), "Draft that must survive");
await again.getByRole("button", { name: "Default Project", exact: true }).waitFor();
step("the session is shared with the website, the draft is restored, the project is Default");

await again.getByRole("button", { name: "New project" }).click();
await again.getByLabel("Project name").fill("Podcast & 100%s");
await again.keyboard.press("Enter");
await again.getByRole("button", { name: "Podcast & 100%s", exact: true }).waitFor();
const menuProjects = await until("the menu knows the project", async () => {
  const { projects } = await worker.evaluate(() => chrome.storage.local.get("projects"));
  return projects?.length === 2 && projects;
});
assert.equal(menuProjects[0].name, "Default Project");
step("a project is created and appears in the menu after Default");

// --- Speech
// What was typed before stays in the project where it was typed.
const draftProject = sql(`SELECT p."Name" FROM speech.project_texts t JOIN speech.projects p ON p."Id"=t."ProjectId"
  WHERE t."Text"='Draft that must survive' AND p."UserId"='${user}'`);
assert.equal(draftProject, "Default");
await again.getByRole("textbox", { name: "Text", exact: true }).fill("Draft that must survive");
await openReadyVoices(again);
await again.getByRole("radio").first().check({ force: true });
await again.getByRole("button", { name: "Speak in" }).click();
await again.getByRole("option", { name: "German" }).waitFor();
// Voices speak it, but there is no translator for it.
assert.equal(await again.getByRole("option", { name: "Khmer" }).count(), 0);
await again.keyboard.press("Escape");
await again.getByRole("button", { name: "Generate speech" }).click();
await again.getByText("Ready to play").waitFor({ timeout: 30_000 });
await again.getByRole("button", { name: "Play", exact: true }).first().click();
await again.getByRole("button", { name: "Pause" }).first().waitFor();
const tokens = again.locator("header p").first();
await tokens.getByText("Costs 23 tokens").waitFor();
await until("the tokens are taken", async () => (await tokens.innerText()).includes("2,977 left"));
await again.locator("header").getByRole("button", { name: "Language", exact: true }).click();
await again.getByRole("option", { name: "Deutsch" }).click();
await again.getByRole("button", { name: "Sprache" }).or(again.getByRole("heading", { name: "Stimme" })).first().waitFor();
await again.locator("header").getByRole("button", { name: "Sprache" }).click();
await again.getByRole("option", { name: "English" }).click();
await again.getByRole("heading", { name: "Voice" }).waitFor();
const pricing = again.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: "Pricing" });
assert.equal(await pricing.getAttribute("href"), `${SITE}/pricing`);
await again.screenshot({ path: "/results/tab.png" });
await again.getByRole("region", { name: "Your recordings" }).getByRole("listitem").waitFor();
step("speech is generated and played, the text appears in the project with its recording");

// --- The side panel
await again.getByRole("button", { name: "Move to the side panel" }).click();
await until("the panel opens", async () => (await panels()) === 1);
await until("the tab closes", () => !appTab());
step("the button moves the service from the tab to the side panel");
await pause(1500);
screenshot("panel");

xdo("mousemove", 400, 500);
pressIcon();
await until("the icon closes the panel", async () => (await panels()) === 0);
pressIcon();
await until("the icon opens the panel", async () => (await panels()) === 1);
assert.equal(appTab(), undefined);
step("the icon now closes and opens the side panel");

// --- The menu of a page
async function chooseInMenu(...keys) {
  await page.bringToFront();
  const box = await page.evaluate(() => {
    const paragraph = document.querySelector("main p");
    getSelection().selectAllChildren(paragraph);
    const { x, y } = paragraph.getBoundingClientRect();
    return { x: window.screenX + x + 30, y: window.screenY + window.outerHeight - window.innerHeight + y + 12 };
  });
  xdo("mousemove", Math.round(box.x), Math.round(box.y), "click", 3);
  await pause(700);
  for (const key of keys) {
    xdo("key", key);
    await pause(350);
  }
}
const selected = await page.evaluate(() => document.querySelector("main p").innerText.trim());

await chooseInMenu("Up");
screenshot("menu");
xdo("key", "Escape");
await pause(300);
// The extension stands between the search items and "Inspect", which is the last one.
const texts = () => Number(sql(`SELECT count(*) FROM speech.project_texts t JOIN speech.projects p ON p."Id"=t."ProjectId" WHERE p."UserId"='${user}'`));
const before = texts();
await chooseInMenu("Up", "Up", "Right");
screenshot("submenu");
xdo("key", "Return");
await until("the text is saved", () => texts() === before + 1);
assert.equal(sql(`SELECT t."Text" FROM speech.project_texts t JOIN speech.projects p ON p."Id"=t."ProjectId"
  WHERE p."IsDefault" AND p."UserId"='${user}' ORDER BY t."CreatedAt" DESC LIMIT 1`), selected);
await pause(500);
screenshot("toast");
assert.equal(appTab(), undefined);
step("the menu sends the selected text to Default, nothing is opened");

await chooseInMenu("Up", "Up", "Right", "Up");
xdo("key", "Return");
await pause(800);
screenshot("name-form");
xdo("type", "Articles");
xdo("key", "Return");
await until("a new project with the text", () =>
  sql(`SELECT count(*) FROM speech.project_texts t JOIN speech.projects p ON p."Id"=t."ProjectId" WHERE p."Name"='Articles' AND p."UserId"='${user}'`) === "1");
step("a new project is created from the menu and gets the text");

// --- Saved texts. Playwright does not see side panels, so the page of the panel is opened in a tab.
await chooseInMenu("Up", "Up", "Right");
xdo("key", "Return");
await until("the second text is saved", () => texts() === before + 3);
const jobs = () => Number(sql(`SELECT count(*) FROM speech.jobs WHERE "UserId"='${user}'`));
const jobsBefore = jobs();
const recordingsOf = (words) =>
  sql(`SELECT string_agg(j."Id"::text, ',' ORDER BY j."Id") FROM speech.jobs j JOIN speech.project_texts t ON t."Id"=j."TextId"
    WHERE t."Text"='${words}' AND j."UserId"='${user}' AND j."Status"='Completed'`).split(",").filter(Boolean);
const panel = await browser.newPage();
// Wide enough to keep the list in sight. How it opens in a narrow window is checked in people.mjs.
await (await browser.newCDPSession(panel)).send("Emulation.setDeviceMetricsOverride", {
  width: 1200, height: 800, deviceScaleFactor: 1, mobile: false,
});
await panel.goto(`${origin}/panel.html`);
await panel.getByRole("button", { name: "Default Project", exact: true }).click();
const list = panel.getByRole("navigation", { name: "Projects" });
await list.getByRole("button", { name: "Texts of the project “Podcast & 100%s”" }).click();
const ticks = list.getByRole("listitem").getByRole("checkbox");
const editor = panel.getByRole("textbox", { name: "Text", exact: true });
const recordings = panel.getByRole("region", { name: "Your recordings" }).getByRole("listitem");
const openMenu = () => panel.getByRole("region", { name: "Text", exact: true }).locator("summary").click();
const saveButton = panel.getByRole("region", { name: "Text", exact: true }).getByRole("button", { name: "Save", exact: true });
const save = async () => {
  await saveButton.click();
  await saveButton.waitFor({ state: "hidden" });
};
const mergeAll = async () => {
  await ticks.first().check();
  await list.getByRole("checkbox", { name: "Select all" }).check();
  assert.deepEqual(await Promise.all((await ticks.all()).map((box) => box.isChecked())), Array(await ticks.count()).fill(true));
  await list.getByRole("button", { name: "Merge" }).click();
  await until("one text is left", async () => (await ticks.count()) === 1);
};
await until("the typed text and both sent ones are in the list", async () => (await ticks.count()) === 3);
assert.equal(await list.getByRole("toolbar").count(), 0);
await mergeAll();
await until("the merged text is opened", async () => (await editor.inputValue()) === `Draft that must survive\n\n${selected}\n\n${selected}`);
assert.equal(await saveButton.count(), 0);
await editor.fill("Changed by hand");
await save();
await list.getByRole("button", { name: "Changed by hand", exact: true }).waitFor();
step("all texts are ticked at once, merged and edited");

await chooseInMenu("Up", "Up", "Right");
xdo("key", "Return");
await until("one more text is saved", () => texts() === before + 2);
assert.equal(jobs(), jobsBefore);
await panel.bringToFront();
await openReadyVoices(panel);
await panel.getByRole("radio").first().check({ force: true });
assert.equal(await panel.getByRole("button", { name: "Voice all" }).count(), 0);
await until("the new text is in the list", async () => (await ticks.count()) === 2);
await ticks.first().check();
await list.getByRole("checkbox", { name: "Select all" }).check();
await panel.getByRole("button", { name: "Voice selected (2)" }).click();
await until("both texts are voiced", () => recordingsOf("Changed by hand").length === 1 && recordingsOf(selected).length === 1, 30_000);
assert.equal(jobs(), jobsBefore + 2);
await until("both recordings are below", async () => (await recordings.count()) === 2);
// The list has only texts: a recording is shown in one place.
assert.equal(await list.getByRole("listitem").filter({ hasText: "Default Project" }).getByRole("listitem").count(), 2);
step("nothing is voiced until the person presses the button, which voices all ticked texts");

// --- Several recordings of one text, and a merge that keeps them all
await list.getByRole("button", { name: selected.slice(0, 80), exact: true }).click();
await until("the text is opened", async () => (await editor.inputValue()) === selected);
await panel.getByRole("radio").nth(1).check({ force: true });
await panel.getByRole("button", { name: "Generate speech" }).click();
await until("the text has two recordings", () => recordingsOf(selected).length === 2, 30_000);
await until("only recordings of the opened text are below", async () => (await recordings.count()) === 2);
const kept = [...recordingsOf("Changed by hand"), ...recordingsOf(selected)].sort();
// The first text stays opened: it becomes the merged one, so nothing but its recordings changes.
await list.getByRole("button", { name: "Changed by hand", exact: true }).click();
await until("only its recording is below", async () => (await recordings.count()) === 1);
await mergeAll();
assert.deepEqual(recordingsOf(`Changed by hand\n\n${selected}`), kept);
await until("the text keeps three recordings", async () => (await recordings.count()) === 3);
const endings = await recordings.locator("bdi + span").allTextContents();
assert.equal(new Set(endings).size, 3);
assert.ok(endings.every((ending) => /^-[a-z]{2}-\d$/.test(ending)), endings.join());
assert.match(await recordings.first().locator("bdi").textContent(), /^Changed by hand/);
await list.getByRole("button", { name: "New text: Default Project" }).click();
await until("nothing is opened", async () => (await editor.inputValue()) === "");
await until("all recordings are below", async () => (await recordings.count()) === 3);
await panel.screenshot({ path: "/results/merged.png" });
step("a text is voiced several times, and merging keeps every recording");

const search = panel.getByRole("searchbox", { name: "Search: Your recordings" });
await search.fill("jAMES");
await until("the recording is found by its voice", async () => (await recordings.count()) === 1);
await search.fill("no such words");
await panel.getByText("Nothing found").waitFor();
await search.fill("");
await until("all recordings are back", async () => (await recordings.count()) === 3);
step("recordings are searched");

// --- What was typed is not lost
await list.getByRole("button", { name: "New text: Default Project" }).click();
await until("the editor is empty", async () => (await editor.inputValue()) === "");
await editor.fill("Typed and not saved");
await ticks.first().waitFor();
await list.locator("label + button").filter({ hasText: "Changed by hand" }).click();
await list.getByRole("button", { name: "Typed and not saved", exact: true }).click();
await until("the typed text is opened", async () => (await editor.inputValue()) === "Typed and not saved");
await editor.fill("Typed, changed and closed");
await pause(500);
await panel.reload();
await until("the draft of a saved text is restored", async () => (await editor.inputValue()) === "Typed, changed and closed");
await save();
await list.getByRole("button", { name: "Typed, changed and closed", exact: true }).waitFor();
assert.equal(await ticks.count(), 2);
step("typed text is saved when another one is opened, and belongs to the same text after a restart");

// Words typed before the server has answered.
await panel.exposeFunction("typeMore", () => editor.fill("Typed while it was being saved"));
await panel.evaluate(() => {
  const send = chrome.runtime.sendMessage.bind(chrome.runtime);
  chrome.runtime.sendMessage = async (message) => {
    const reply = await send(message);
    if (message.method === "PUT") {
      chrome.runtime.sendMessage = send;
      await globalThis.typeMore();
    }
    return reply;
  };
});
await editor.fill("Typed, changed and saved");
await saveButton.click();
await list.getByRole("button", { name: "Typed, changed and saved", exact: true }).waitFor();
assert.equal(await editor.inputValue(), "Typed while it was being saved");
await editor.fill("Typed, changed and closed");
await save();
await list.getByRole("button", { name: "Typed, changed and closed", exact: true }).waitFor();
assert.equal(await ticks.count(), 2);
step("words typed while the text is being saved stay, and the button offers to save them too");

await openMenu();
const [chooser] = await Promise.all([panel.waitForEvent("filechooser"), panel.getByText("Open a text file").click()]);
await chooser.setFiles({ name: "note.txt", mimeType: "text/plain", buffer: Buffer.from("From a file") });
await until("the file is in the editor", async () => (await editor.inputValue()) === "From a file");
assert.equal(await panel.locator("section details[open]").count(), 0);
step("a file is opened from the menu next to the text");

// --- A row of the list: its buttons appear under the mouse
const row = list.getByRole("listitem").filter({ has: panel.getByRole("checkbox", { name: "Typed, changed and closed" }) }).last();
await editor.hover();
const rename = row.getByRole("button", { name: "Rename: Typed, changed and closed" });
const widthOfActions = () => rename.evaluate((button) => button.parentElement.offsetWidth);
assert.equal(await widthOfActions(), 0);
await row.hover();
assert.notEqual(await widthOfActions(), 0);
const { height } = await row.boundingBox();
await rename.click();
const name = list.getByRole("textbox", { name: "Rename: Typed, changed and closed" });
assert.equal(await name.inputValue(), "Typed, changed and closed");
assert.equal((await row.boundingBox()).height, height);
assert.equal(await panel.getByRole("dialog").count(), 0);
await name.fill("Forgotten");
await name.press("Escape");
await name.waitFor({ state: "detached" });
await rename.click();
await name.fill("Notes");
// Leaving the field is enough.
await editor.click();
await list.getByRole("button", { name: "Notes", exact: true }).waitFor();
assert.equal(sql(`SELECT t."Text" FROM speech.project_texts t JOIN speech.projects p ON p."Id"=t."ProjectId"
  WHERE t."Name"='Notes' AND p."UserId"='${user}'`), "Typed, changed and closed");
await list.getByRole("button", { name: "Notes", exact: true }).hover();
await panel.screenshot({ path: "/results/row.png" });
await list.getByRole("button", { name: "Delete the text: Notes" }).click();
await panel.getByRole("dialog").getByText("Notes").waitFor();
await panel.getByRole("dialog").getByRole("button", { name: "Delete the text" }).click();
await until("one text is left", async () => (await ticks.count()) === 1);
await list.getByRole("button", { name: "New text: Default Project" }).click();
await until("the recordings are below", async () => (await recordings.count()) === 3);
step("a text gets a name of its own, which does not change its words, and is deleted from its row");

await ticks.first().check();
await list.getByRole("button", { name: "Delete selected texts" }).click();
await panel.getByRole("dialog").getByRole("button", { name: "Delete selected texts" }).click();
await until("recordings disappear with their text", async () => (await recordings.count()) === 0);
await panel.close();
step("ticked texts are deleted after a question");

// --- Changes made on the website
await page.goto(SITE + "/app");
// Next to the open panel the website is narrow, so its projects are in a menu.
await page.locator('main summary[aria-label^="Project:"]').click();
await page.getByRole("button", { name: "New project" }).click();
await page.getByLabel("Project name").fill("From the website");
await page.keyboard.press("Enter");
await until("the menu follows the website", async () => {
  const { projects } = await worker.evaluate(() => chrome.storage.local.get("projects"));
  return projects.some(({ name }) => name === "From the website");
});
await page.screenshot({ path: "/results/website-app.png" });
step("a project created on the website appears in the menu");

// --- Back to the tab
// Playwright does not see side panels, so the button is pressed where it is drawn in a window of this size.
xdo("mousemove", 1251, 146, "click", 1);
await until("the tab opens", appTab);
await until("the panel closes", async () => (await panels()) === 0);
await page.bringToFront();
pressIcon();
await until("the icon closes the tab", () => !appTab());
step("the button of the panel returns to the tab, and the icon works with the tab again");

assert.deepEqual(errors, []);

// --- The end
await pause(600);
pressIcon();
const last = await until("the tab opens for the last time", appTab);
await last.getByRole("button", { name: "Language", exact: true }).click();
await last.getByRole("option", { name: "Русский" }).click();
await until("the menu speaks Russian", async () => (await worker.evaluate(() => chrome.storage.local.get("locale"))).locale === "ru");
await pause(300);
await worker.evaluate(() => void chrome.management.uninstallSelf());
const farewell = await until("a page asks why the extension was removed", () =>
  browser.pages().find((one) => one.url() === `${SITE}/ru/uninstall`),
);
await farewell.getByRole("textbox").fill("Проверка: больше не нужно");
await farewell.locator("main button[type=submit]").click();
await farewell.locator("main").getByRole("status").waitFor();
assert.equal(sql(`SELECT count(*) FROM support.uninstall_feedback WHERE "Text"='Проверка: больше не нужно' AND "Locale"='ru'`), "1");
step("after the removal the website asks for the reason in the language of the extension and saves it");

await browser.close();
console.log("All steps passed");
