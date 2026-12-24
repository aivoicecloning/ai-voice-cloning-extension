import { expect, test } from "vitest";
import { describePrice, findBestValue, findCurrencies, findYearDiscount, groupPlans, inCurrency, isSubscription, offerOf } from "./plans";

const offer = (id: string, tokens: number, months: number, price: number) => ({
  id, tokens, months, price, currency: "USD", acceptsPromo: false,
});
const plans = groupPlans([
  offer("start-month", 50_000, 1, 5.99),
  offer("start-year", 50_000, 12, 49.99),
  offer("studio-month", 700_000, 1, 39.99),
  offer("studio-year", 700_000, 12, 335.92),
  offer("payg", 1_000_000, 0, 69.99),
]);

test("packages become plans with a price for every period", () => {
  expect(plans.map(({ name }) => name)).toEqual(["start", "studio", "payg"]);
  expect(offerOf(plans[1]!, "month").id).toBe("studio-month");
  expect(offerOf(plans[1]!, "year").id).toBe("studio-year");
  expect(offerOf(plans[2]!, "year").id).toBe("payg");
});

test("a single purchase is not a subscription", () => {
  expect(["start-month", "studio-year", "payg"].map(isSubscription)).toEqual([true, true, false]);
});

test("a plan without a price for the period keeps the one it has", () => {
  expect(offerOf(groupPlans([offer("start-month", 1, 1, 1)])[0]!, "year").id).toBe("start-month");
});

test("the discount and the best value come from the prices", () => {
  expect(findYearDiscount(plans)).toBe(0.3);
  expect(findYearDiscount(plans.slice(2))).toBe(0);
  expect(findBestValue(plans, "month")).toBe("studio");
  expect(findBestValue(plans, "year")).toBe("studio");
});

test("everything is shown in the chosen currency", () => {
  const start = { ...offer("start-month", 50_000, 1, 5.99), prices: { USD: 5.99, EUR: 5.69, RUB: 600 } };
  const payg = { ...offer("payg", 1_000_000, 0, 69.99), prices: { USD: 69.99, EUR: 64.99 } };
  expect(findCurrencies([start])).toEqual(["USD", "EUR", "RUB"]);
  expect(findCurrencies([start, payg])).toEqual(["USD", "EUR"]);
  expect(findCurrencies([offer("payg", 1, 0, 1)])).toEqual([]);
  expect(inCurrency([start, payg], "EUR").map(({ price, currency }) => [price, currency])).toEqual([[5.69, "EUR"], [64.99, "EUR"]]);
  expect(inCurrency([start], undefined)).toEqual([start]);
});

test("a year costs so much a month, but in rubles the whole sum is shown", () => {
  const year = offer("studio-year", 700_000, 12, 39_990);
  expect(describePrice(year)).toEqual({ amount: 3332.5, per: "perMonth" });
  expect(describePrice({ ...year, currency: "RUB" })).toEqual({ amount: 39_990, per: "perYear" });
  expect(describePrice({ ...offer("studio-month", 1, 1, 4390), currency: "RUB" })).toEqual({ amount: 4390, per: "perMonth" });
  expect(describePrice({ ...offer("payg", 1, 0, 7690), currency: "RUB" })).toEqual({ amount: 7690, per: undefined });
});
