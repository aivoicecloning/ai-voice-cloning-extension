import assert from "node:assert/strict";
import { OTHER_SITE, pause, signIn, SITE, sql, start, until } from "./browser.mjs";

/** Orders and the page of the card are replaced, everything between them is real: tabs, the panel, the account. */
const { browser, worker, origin } = await start();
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
    if (path === "billing/packages") {
      return json([
        { id: "start-month", tokens: 50_000, months: 1, price: 5.99, currency: "USD", acceptsPromo: false },
        { id: "start-year", tokens: 50_000, months: 12, price: 50.32, currency: "USD", acceptsPromo: true },
        { id: "studio-month", tokens: 700_000, months: 1, price: 39.99, currency: "USD", acceptsPromo: true },
        { id: "studio-year", tokens: 700_000, months: 12, price: 335.92, currency: "USD", acceptsPromo: true },
        { id: "payg", tokens: 1_000_000, months: 0, price: 69.99, currency: "USD", acceptsPromo: false },
      ]);
    }
    if (path === "billing/orders") {
      globalThis.orders.push(JSON.parse(options.body));
      const failure = globalThis.failures.shift();
      return failure ? json({ code: failure.code }, failure.status) : json({ orderId: "1", url: card });
    }
    if (path === "billing/orders/1") return json({ state: globalThis.state, tokens: 1_000_000 });
    return send(url, options);
  };
}, CARD);
const setState = (state) => worker.evaluate((state) => (globalThis.state = state), state);
const cardPage = () => browser.pages().find((page) => page.url() === CARD);
const isActive = (page) => page.evaluate(() => document.visibilityState === "visible");
const step = (name) => console.log(`ok  ${name}`);

const user = await signIn(worker);
sql(`UPDATE billing.wallets SET "Balance"=5 WHERE "UserId"='${user}'`);

const tab = await browser.newPage();
await tab.goto(`${origin}/tab.html`);
await tab.getByRole("radio").first().check({ force: true });
await tab.getByRole("textbox", { name: "Text", exact: true }).fill("Costs more than five tokens");
await tab.getByRole("button", { name: "Generate speech" }).click();
const paywall = tab.getByRole("dialog", { name: "Buy tokens" });
/** The button says what is going to be charged. */
const buy = paywall.getByRole("button", { name: /^Buy · / });
await paywall.getByText("Best value").waitFor();
assert.equal(await tab.getByText("Not enough tokens").filter({ visible: true }).count(), 1);
await tab.screenshot({ path: "/results/paywall.png" });
await paywall.getByText("Pay as You Go").click();
await buy.click();
let card = await until("the page of the card opens in a tab", cardPage);
await until("the page of the card is in front", () => isActive(card));
assert.equal(await paywall.count(), 0);
assert.deepEqual(await worker.evaluate(() => globalThis.orders), [{ packageId: "payg", locale: "en", returnPath: "/app" }]);
step("without tokens the packages are shown, and the page of the card opens in a new tab");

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
await buy.click();
await paywall.getByRole("alert").getByText("This promo code does not exist").waitFor();
assert.equal(await paywall.getByLabel("Promo code").inputValue(), "MINUS20");
await buy.click();
await paywall.getByRole("alert").getByText("This email address cannot be used for the payment. Enter another one.").waitFor();
const email = paywall.getByLabel("Email for the receipt");
const pay = paywall.getByRole("button", { name: "Buy", exact: true });
assert.equal(await email.inputValue(), sql(`SELECT "Email" FROM identity.users WHERE "Id"='${user}'`));
await tab.screenshot({ path: "/results/other-email.png" });
await email.fill("other@example.com");
await pay.click();
await paywall.getByRole("alert").getByText("temporarily unavailable").waitFor();
assert.equal(await email.inputValue(), "other@example.com");
await pay.click();
card = await until("the page of the card opens for the other address", cardPage);
assert.deepEqual(await worker.evaluate(() => globalThis.orders.at(-1)), {
  packageId: "studio-year",
  promoCode: "MINUS20",
  email: "other@example.com",
  locale: "en",
  returnPath: "/app",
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
await browser.close();
