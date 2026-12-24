import type { TokenPackage } from "@/lib/api";

export type Period = "month" | "year";

/** A subscription has a price for a month, for a year or both. A single purchase has one price. */
export type Plan = { name: string; month?: TokenPackage; year?: TokenPackage; once?: TokenPackage };

/** The currency is missing when it is the main one. */
export type Choice = { packageId: string; currency?: Currency; promoCode?: string };

const CURRENCIES = ["USD", "EUR", "RUB"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Those that everything can be paid in. */
export const findCurrencies = (packages: TokenPackage[]): Currency[] =>
  CURRENCIES.filter((currency) => packages.every(({ prices }) => prices?.[currency] !== undefined));

/** The same packages with the prices in the currency, or as they are if it has none. */
export const inCurrency = (packages: TokenPackage[], currency: Currency | undefined): TokenPackage[] =>
  packages.map((one) => {
    const price = currency && one.prices?.[currency];
    return price ? { ...one, price, currency } : one;
  });

/** "studio-year" is the plan "studio" paid once a year. */
export const planNameOf = (packageId: string) => packageId.replace(/-(month|year)$/, "");

/** Anything else is a single purchase. */
export const isSubscription = (packageId: string) => /-(month|year)$/.test(packageId);

const periodOf = ({ months }: TokenPackage) => (months === 0 ? "once" : months === 12 ? "year" : "month");

export function groupPlans(packages: TokenPackage[]): Plan[] {
  const plans = new Map<string, Plan>();
  for (const offer of packages) {
    const name = planNameOf(offer.id);
    plans.set(name, { ...(plans.get(name) ?? { name }), [periodOf(offer)]: offer });
  }
  return [...plans.values()];
}

export const offerOf = (plan: Plan, period: Period): TokenPackage =>
  (plan.once ?? plan[period] ?? plan.month ?? plan.year)!;

/** A year is shown as so much a month, in rubles as what is paid at once. */
export const describePrice = ({ price, currency, months }: TokenPackage) =>
  months === 12 && currency === "RUB"
    ? ({ amount: price, per: "perYear" } as const)
    : ({ amount: price / Math.max(months, 1), per: months > 0 ? ("perMonth" as const) : undefined });

const pricePerToken = ({ price, tokens, months }: TokenPackage) => price / (tokens * Math.max(months, 1));

/** The one with the cheapest tokens. */
export const findBestValue = (plans: Plan[], period: Period) =>
  plans.toSorted((a, b) => pricePerToken(offerOf(a, period)) - pricePerToken(offerOf(b, period)))[0]?.name;

/** How much cheaper a year is than twelve months: 0.3 for 30%. The smallest one, so that nobody is promised more. */
export function findYearDiscount(plans: Plan[]): number {
  const discounts = plans.flatMap(({ month, year }) =>
    month && year ? [Math.round((1 - year.price / (month.price * 12)) * 100) / 100] : [],
  );
  return discounts.length > 0 ? Math.max(0, Math.min(...discounts)) : 0;
}
