import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openReadyVoices, OTHER_SITE, pause, signIn, SITE, sql, start, until } from "./browser.mjs";

/** Orders and the page of the card are replaced, everything between them is real: tabs, the panel, the account. */
const { browser, worker, origin } = await start();
const termsVersion = readFileSync("/results/legal-version", "utf8");
const CARD = `${OTHER_SITE}/about?card`;
const RETURN = `${SITE}/app?order=1`;

await worker.evaluate((card) => {
  globalThis.orders = [];
  globalThis.failures = [];
  globalThis.state = "pending";
  const send = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const path = String(url).split("/api/")[1];
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status });
    if (path === "session" && globalThis.isGuest) return json(null);
    if (path === "session/google") {
      globalThis.isGuest = false;
      return send(url.replace("/google", ""), { credentials: "include" });
    }
    if (path === "region") return json({ country: globalThis.country ?? null });
    if (path === "billing/packages") {
      return json([
        { id: "start-month", tokens: 50_000, months: 1, price: 5.99, currency: "USD", prices: { USD: 5.99, EUR: 5.69, RUB: 600 }, acceptsPromo: false, limits: { trainings: 1 } },
        { id: "start-year", tokens: 50_000, months: 12, price: 49.99, currency: "USD", prices: { USD: 49.99, EUR: 46.99, RUB: 5500 }, acceptsPromo: true, limits: { trainings: 1 } },
        { id: "studio-month", tokens: 700_000, months: 1, price: 39.99, currency: "USD", prices: { USD: 39.99, EUR: 36.99, RUB: 4390 }, acceptsPromo: true, limits: { trainings: 3 } },
        { id: "studio-year", tokens: 700_000, months: 12, price: 335.92, currency: "USD", prices: { USD: 335.92, EUR: 329.99, RUB: 39_990 }, acceptsPromo: true, limits: { trainings: 3 } },
        { id: "payg", tokens: 1_000_000, months: 0, price: 69.99, currency: "USD", prices: { USD: 69.99, EUR: 64.99, RUB: 7690 }, acceptsPromo: false, limits: { trainings: 3 } },
      ]);
    }
    if (path === "billing/orders") {
      globalThis.orders.push(JSON.parse(options.body));
      await globalThis.isAnswered;
      const failure = globalThis.failures.shift();
      return failure ? json({ code: failure.code }, failure.status) : json({ orderId: "1", url: card });
    }
    if (path === "billing/orders/1") return json({ state: globalThis.state, tokens: 1_000_000 });
    return send(url, options);
  };
}, CARD);
const setState = (state) => worker.evaluate((state) => (globalThis.state = state), state);
/** The payment system takes its time, until it is let to answer. */
const holdAnswer = () =>
  worker.evaluate(() => {
    globalThis.isAnswered = new Promise((done) => (globalThis.answer = done));
  });
const answer = () => worker.evaluate(() => globalThis.answer());
const countOrders = () => worker.evaluate(() => globalThis.orders.length);
const cardPage = () => browser.pages().find((page) => page.url() === CARD);
async function assertNothingOpens() {
  await pause(700);
  assert.equal(!!cardPage(), false);
}
const isActive = (page) => page.evaluate(() => document.visibilityState === "visible");
const step = (name) => console.log(`ok  ${name}`);

const user = await signIn(worker);
sql(`UPDATE billing.wallets SET "Balance"=5 WHERE "UserId"='${user}'`);

const tab = await browser.newPage();
await tab.goto(`${origin}/tab.html`);
await openReadyVoices(tab);
await tab.getByRole("radio").first().check({ force: true });
await tab.getByRole("textbox", { name: "Text", exact: true }).fill("Costs more than five tokens");
await tab.getByRole("button", { name: "Generate speech" }).click();
const paywall = tab.getByRole("dialog", { name: "Buy tokens" });
/** A subscription and a single purchase have different words on the button. */
const buy = paywall.getByRole("button", { name: /^(Subscribe|Buy)$/ });
await paywall.getByText("Best value").waitFor();
assert.equal(await tab.getByText("Not enough tokens").filter({ visible: true }).count(), 1);
await tab.screenshot({ path: "/results/paywall.png" });
assert.equal(await buy.innerText(), "Subscribe");
const agreement = paywall.getByRole("checkbox", { name: /14 days/ });
assert.equal(await agreement.isChecked(), false);
const words = (await agreement.evaluate((box) => box.closest("label").innerText)).trim();
await buy.click();
assert.equal(await agreement.evaluate((box) => box === document.activeElement && box.validationMessage), "Please confirm that you agree before paying.");
assert.equal(await countOrders(), 0);
await agreement.check();
step("nothing is ordered without the agreement to the terms");
await paywall.getByText("Pay as You Go").click();
assert.equal(await buy.innerText(), "Buy");
const preparing = tab.getByRole("dialog", { name: "Preparing payment for the selected plan…" });
const cancel = preparing.getByRole("button", { name: "Cancel" });
const place = await paywall.boundingBox();
await holdAnswer();
await buy.click();
await preparing.waitFor();
assert.equal(
  (await preparing.innerText()).replace(/\s+/g, " "),
  "Preparing payment for the selected plan… This usually takes a few seconds. Cancel",
);
assert.deepEqual(await paywall.boundingBox(), place);
await tab.screenshot({ path: "/results/preparing.png" });
const cancelPlace = await cancel.boundingBox();
await pause(600);
await cancel.click();
await answer();
await assertNothingOpens();
assert.equal(await preparing.count(), 0);
assert.equal(await buy.evaluate((button) => button === document.activeElement), true);
assert.deepEqual(await paywall.boundingBox(), place);
step("a click on Buy shows that the payment is being prepared, and after cancelling a late answer opens nothing");

const currency = paywall.locator("summary");
await currency.click();
await paywall.locator("[data-closes]").filter({ hasText: "RUB" }).click();
await paywall.getByText("₽7,690").waitFor();
await tab.screenshot({ path: "/results/rubles.png" });
await currency.click();
await tab.keyboard.press("Escape");
assert.equal(await paywall.count(), 1);
await currency.click();
await paywall.locator("[data-closes]").filter({ hasText: "USD" }).click();
await paywall.getByText("$69.99").waitFor();
await buy.focus();
step("the prices change with the currency, and Escape closes only the list");

await holdAnswer();
await tab.keyboard.down("Enter");
await preparing.waitFor();
await tab.keyboard.down("Enter"); // A held key is sent again and again, now to the button of the window.
await tab.keyboard.up("Enter");
await pause(300);
assert.equal(await preparing.count(), 1);
await cancel.press("Enter");
assert.equal(await preparing.count(), 0);
step("holding Enter on Buy does not cancel, pressing it once more does");

await holdAnswer();
// The first press of a double click opens the window, the second one meets its button.
await buy.evaluate((button, { x, y, width }) => {
  Object.assign(button.style, { position: "fixed", left: `${x}px`, top: `${y}px`, width: `${width}px`, zIndex: 1 });
}, cancelPlace);
await tab.mouse.dblclick(cancelPlace.x + cancelPlace.width / 2, cancelPlace.y + cancelPlace.height / 2);
await pause(500);
assert.equal(await preparing.count(), 1);
await answer();
let card = await until("the page of the card opens in a tab", cardPage);
await until("the page of the card is in front", () => isActive(card));
assert.equal(await tab.getByRole("dialog").count(), 0);
const order = { packageId: "payg", locale: "en", returnPath: "/app", termsVersion, agreement: words };
assert.deepEqual(await worker.evaluate(() => globalThis.orders), [order, order, order]);
step("without tokens the packages are shown, and the page of the card opens in a new tab, also after a double click");

await setState("paid");
sql(`UPDATE billing.wallets SET "Balance"=1000005 WHERE "UserId"='${user}'`);
await card.goto(RETURN).catch(() => {}); // The tab closes before the page has loaded.
await until("the tab of the payment closes", () => card.isClosed());
await until("the extension is in front again", () => isActive(tab));
await tab.getByRole("status").getByText("1,000,000 tokens").waitFor();
await tab.getByRole("button", { name: "1,000,005 left" }).waitFor();
assert.equal(await tab.getByText("Not enough tokens").count(), 0);
assert.equal(await tab.getByRole("textbox", { name: "Text", exact: true }).inputValue(), "Costs more than five tokens");
await tab.screenshot({ path: "/results/paid.png" });
await tab.getByRole("button", { name: "Generate speech" }).click();
await tab.getByText("Ready to play").waitFor({ timeout: 30_000 });
step("after the payment the person is back, sees the tokens and voices the same text");

await setState("pending");
await tab.getByRole("button", { name: /left$/ }).click();
await agreement.check();
await buy.click();
card = await until("the page of the card opens again", cardPage);
await card.close();
await tab.getByText("The payment was not completed.").waitFor();
await tab.getByRole("status").getByRole("button", { name: "Buy tokens" }).click();
await paywall.waitFor();
step("whoever closes the page of the card is told that nothing is paid, and can try again");

await worker.evaluate(() => {
  globalThis.failures = [{ status: 400, code: "promo_refused" }, { status: 400, code: "email_refused" }, { status: 503, code: "service_unavailable" }];
});
await paywall.getByLabel("Promo code").fill("MINUS20");
await agreement.check();
await buy.click();
await paywall.getByRole("alert").getByText("This promo code does not exist").waitFor();
assert.equal(await paywall.getByLabel("Promo code").inputValue(), "MINUS20");
await buy.click();
await paywall.getByRole("alert").getByText("This email address cannot be used for the payment. Enter another one.").waitFor();
const email = paywall.getByLabel("Email for the receipt");
const pay = paywall.getByRole("button", { name: "Subscribe" });
assert.equal(await email.inputValue(), sql(`SELECT "Email" FROM identity.users WHERE "Id"='${user}'`));
await tab.screenshot({ path: "/results/other-email.png" });
await email.fill("other@example.com");
await pay.click();
await paywall.getByRole("alert").getByText("temporarily unavailable").waitFor();
assert.equal(await email.inputValue(), "other@example.com");
await holdAnswer();
await pay.click();
await preparing.waitFor();
await tab.keyboard.press("Escape");
await answer();
await assertNothingOpens();
assert.equal(await preparing.count(), 0);
assert.equal(await email.inputValue(), "other@example.com");
await pay.click();
card = await until("the page of the card opens for the other address", cardPage);
assert.deepEqual(await worker.evaluate(() => globalThis.orders.at(-1)), {
  packageId: "studio-year",
  promoCode: "MINUS20",
  email: "other@example.com",
  locale: "en",
  returnPath: "/app",
  termsVersion,
  agreement: words,
});
step("an address that the payment system refuses can be replaced, and it is not typed twice");

await tab.close();
await card.goto(RETURN);
await pause(1000);
assert.equal(card.isClosed(), false);
step("if the extension is closed meanwhile, the website stays open");

const stranger = await browser.newPage();
await stranger.goto(RETURN);
await pause(1000);
assert.equal(stranger.isClosed(), false);
step("a page that the extension has not opened cannot make it close tabs");

await card.close();
await worker.evaluate(() => {
  /** Google cannot be used in a test. Its window stays open until an account is chosen. */
  chrome.identity.launchWebAuthFlow = async ({ url }) => {
    await new Promise((done) => (globalThis.chooseAccount = done));
    globalThis.chooseAccount = undefined;
    const token = ["{}", JSON.stringify({ nonce: new URL(url).searchParams.get("nonce") }), ""].map(btoa).join(".");
    return `https://extension.test/#id_token=${token}`;
  };
});
const chooseAccount = () =>
  until("the window of Google", () => worker.evaluate(() => !!globalThis.chooseAccount && (globalThis.chooseAccount(), true)));
/** Somebody who has not signed in opens the packages and chooses one. */
async function buyAsGuest() {
  await worker.evaluate(() => {
    globalThis.isGuest = true;
  });
  const page = await browser.newPage();
  await page.goto(`${origin}/tab.html`);
  await page.getByTitle("Buy tokens").click();
  const packages = page.getByRole("dialog", { name: "Buy tokens" });
  const button = packages.getByRole("button", { name: "Subscribe" });
  await packages.getByText("Voice trainings per 30 days: 1").waitFor();
  assert.equal(await packages.getByText("Voice trainings per 30 days: 3").count(), 2);
  await packages.getByRole("checkbox", { name: /14 days/ }).check();
  await button.click();
  const signInFirst = page.getByRole("dialog", { name: "Sign in to buy tokens" });
  await signInFirst.getByRole("button", { name: "Sign in with Google" }).click();
  await pause(300);
  assert.equal(await page.getByRole("dialog").count(), 1);
  return { page, signInFirst };
}

const count = await countOrders();
const left = await buyAsGuest();
await left.signInFirst.getByRole("button", { name: "Close" }).click();
await chooseAccount();
await left.page.getByRole("button", { name: /left$/ }).waitFor();
await assertNothingOpens();
assert.equal(await countOrders(), count);
await left.page.close();
step("whoever closes the window while signing in has not ordered anything");

await holdAnswer();
const guest = await buyAsGuest();
await chooseAccount();
await guest.page.getByRole("dialog", { name: "Preparing payment" }).waitFor();
assert.equal(await countOrders(), count + 1);
await guest.page.close();
await answer();
await assertNothingOpens();
step("the payment is prepared only after signing in, and nothing opens when the extension is closed meanwhile");
await browser.close();
