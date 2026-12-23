import assert from "node:assert/strict";
import { signIn, start } from "./browser.mjs";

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
  await page.getByRole("button", { name: "Generate speech" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Google" }).click();
  await page.getByText("Ready to play").waitFor({ timeout: 30_000 });
  const list = page.getByRole("navigation", { name: "Projects" });
  await list.locator('[aria-current="true"]', { hasText: "Typed by a guest" }).waitFor();
  await list.getByRole("button", { name: /^1\. / }).waitFor();
  assert.equal(await page.getByRole("textbox", { name: "Text", exact: true }).inputValue(), "Typed by a guest");
  assert.equal(await page.getByRole("region", { name: "Your recordings" }).getByRole("listitem").count(), 1);
  await page.locator('summary[aria-label="Menu"]').click();
  await page.getByText("Open a text file").waitFor();
  assert.equal(await page.getByRole("button", { name: "Save", exact: true }).count(), 0);
  await page.close();
  console.log("ok  a text of a guest is voiced after signing in and is kept in the project");
}

/** The panel at its usual width, used like a person does. */
async function manageProjects() {
  const page = await browser.newPage();
  await (await browser.newCDPSession(page)).send("Emulation.setDeviceMetricsOverride", {
    width: 360, height: 800, deviceScaleFactor: 1, mobile: false,
  });
  await page.goto(`${origin}/panel.html`);
  const menu = page.locator('main summary[aria-label^="Project:"]');
  await menu.click();
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Podcast");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await menu.filter({ hasText: "Podcast" }).click();
  await page.screenshot({ path: "/results/panel-menu.png" });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  await page.getByRole("button", { name: "Rename: Podcast" }).click();
  await page.getByLabel("Project name").fill("Lectures");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await menu.filter({ hasText: "Lectures" }).click();
  await page.getByRole("button", { name: "Delete project: Lectures" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete project" }).click();
  await menu.filter({ hasText: "Default Project" }).waitFor();
  await page.close();
  console.log("ok  projects are created, renamed and deleted from the menu of the panel");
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
await allowPartnerService();
await browser.close();
