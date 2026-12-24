import { expect, test } from "vitest";
import { findBestValue, findYearDiscount, groupPlans, isSubscription, offerOf } from "./plans";

const offer = (id: string, tokens: number, months: number, price: number) => ({
  id, tokens, months, price, currency: "USD", acceptsPromo: false,
});
const plans = groupPlans([
  offer("start-month", 50_000, 1, 5.99),
  offer("start-year", 50_000, 12, 50.32),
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
