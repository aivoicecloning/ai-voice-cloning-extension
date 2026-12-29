import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { chromium } from "playwright-core";

export const SITE = "http://web";
/** Any website that people read. */
export const OTHER_SITE = "http://site:3000";
const DIST = "/results/dist";

export const pause = (ms) => new Promise((done) => setTimeout(done, ms));
export const xdo = (...args) => execFileSync("xdotool", args.map(String)).toString().trim();
export const screenshot = (name) => execFileSync("import", ["-window", "root", `/results/${name}.png`]);
export const sql = (query) =>
  execFileSync("psql", ["-h", "postgres", "-U", "voicecloning", "-qtAc", query], {
    env: { ...process.env, PGPASSWORD: "voicecloning" },
  }).toString().trim();

export async function until(what, check, ms = 15_000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    try {
      if ((last = await check())) return last;
    } catch (error) {
      last = error;
    }
    await pause(150);
  }
  screenshot("failure");
  throw new Error(`Timed out: ${what}. Last: ${last}`);
}

export async function start() {
  const browser = await chromium.launchPersistentContext("/tmp/profile", {
    executablePath: "/usr/bin/chromium",
    headless: false,
    viewport: null,
    ignoreDefaultArgs: ["--disable-extensions"],
    args: [
      `--disable-extensions-except=${DIST}`, `--load-extension=${DIST}`, "--no-sandbox", "--window-size=1400,900",
      "--window-position=0,0", "--lang=en-US", `--unsafely-treat-insecure-origin-as-secure=${SITE},${OTHER_SITE}`,
      "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream",
    ],
  });
  // Long enough for a loaded computer, short enough not to wait for nothing.
  browser.setDefaultTimeout(10_000);
  const worker = browser.serviceWorkers()[0] ?? (await browser.waitForEvent("serviceworker"));
  const isWelcome = (page) => page.url() === `${SITE}/welcome`;
  await until("the welcome page opens after the installation", () => browser.pages().some(isWelcome));
  await browser.pages().find(isWelcome).close();
  const errors = [];
  worker.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  return { browser, worker, errors, origin: `chrome-extension://${new URL(worker.url()).host}` };
}

/** Voices of the person come first, ready ones are in the other tab. */
export async function openReadyVoices(page) {
  await page.locator("[data-tab=ready]").click();
  await page.getByRole("radio").first().waitFor({ state: "attached" });
}

/** Google cannot be used in a test, so a guest with a real cookie becomes a signed-in user in the database. */
export async function signIn(worker) {
  // Scenarios run at the same time, and the newest guest must be their own.
  const lock = "/results/sign-in.lock";
  await until("the lock", () => (mkdirSync(lock), true));
  await worker.evaluate((site) => fetch(`${site}/api/session`, { method: "POST", credentials: "include" }), SITE);
  const id = sql(`SELECT "Id" FROM identity.users ORDER BY "CreatedAt" DESC LIMIT 1`);
  sql(`UPDATE identity.users SET "GoogleSubject"='e2e-${id}', "Email"='maria@example.com', "DisplayName"='Maria'
    WHERE "Id"='${id}'; INSERT INTO billing.wallets ("UserId","Balance") VALUES ('${id}', 3000)`);
  rmSync(lock, { recursive: true });
  return id;
}
