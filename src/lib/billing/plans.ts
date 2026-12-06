import { MembershipPlan, CurrencyCode } from "./types";

// One-time fixed-term memberships (kept intact for backward compatibility & direct tests)
export const DEFAULT_MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: "plan_1_month",
    tierMonths: 1,
    name: "1-Month Plan",
    badge: "Monthly Starter",
    description: "Full access to dynamic workout programs, Focus Mode, and weekly progression logs.",
    billingMode: "one_time",
    prices: {
      CHF: 29.0,
      EUR: 29.0,
      USD: 32.0,
      INR: 1999.0
    },
    featured: false
  },
  {
    id: "plan_3_month",
    tierMonths: 3,
    name: "3-Month Plan",
    badge: "Most Popular",
    description: "12-week comprehensive athletic cycle. Double progression, recovery tracking, and upcoming nutrition modules.",
    billingMode: "one_time",
    prices: {
      CHF: 69.0,
      EUR: 69.0,
      USD: 79.0,
      INR: 4999.0
    },
    featured: true
  },
  {
    id: "plan_6_month",
    tierMonths: 6,
    name: "6-Month Plan",
    badge: "Best Value",
    description: "Complete habit transformation with periodized split updates and continuous injury-aware regressions.",
    billingMode: "one_time",
    prices: {
      CHF: 119.0,
      EUR: 119.0,
      USD: 129.0,
      INR: 7999.0
    },
    featured: false
  }
];

// 12-Month single purchase annual pass (completes €29 / €69 / €119 / €199 single-purchase tiers)
export const ANNUAL_ONE_TIME_PLAN: MembershipPlan = {
  id: "plan_12_month",
  tierMonths: 12,
  name: "12-Month Pass",
  badge: "Annual Pass",
  description: "Full-year non-recurring access to all training cycles, nutrition guidance, and progress logs.",
  billingMode: "one_time",
  prices: {
    CHF: 199.0,
    EUR: 199.0,
    USD: 219.0,
    INR: 12999.0
  },
  featured: false
};

export const ONE_TIME_CHECKOUT_PLANS: MembershipPlan[] = [
  ...DEFAULT_MEMBERSHIP_PLANS,
  ANNUAL_ONE_TIME_PLAN
];

// Recurring membership plans (Visa / Mastercard automated renewal via Eupago Credit Card Subscription)
export const RECURRING_MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: "plan_monthly_recurring",
    tierMonths: 1,
    name: "Monthly Membership",
    badge: "Auto-Renew Monthly",
    description: "Cancel anytime. Automatic monthly Visa/Mastercard billing with uninterrupted program progression.",
    billingMode: "recurring",
    periodicity: "Mensal",
    prices: {
      CHF: 29.0,
      EUR: 29.0,
      USD: 32.0,
      INR: 1999.0
    },
    featured: false
  },
  {
    id: "plan_yearly_recurring",
    tierMonths: 12,
    name: "Yearly Membership",
    badge: "Best Annual Value",
    description: "Full 12-month training & nutrition transformation. Save over 42% compared to monthly billing.",
    billingMode: "recurring",
    periodicity: "Anual",
    prices: {
      CHF: 199.0,
      EUR: 199.0,
      USD: 219.0,
      INR: 12999.0
    },
    featured: true
  }
];

export const ALL_MEMBERSHIP_PLANS: MembershipPlan[] = [
  ...DEFAULT_MEMBERSHIP_PLANS,
  ANNUAL_ONE_TIME_PLAN,
  ...RECURRING_MEMBERSHIP_PLANS
];

export function findMembershipPlan(planId: string): MembershipPlan | undefined {
  return ALL_MEMBERSHIP_PLANS.find((p) => p.id === planId);
}

export function formatPrice(amount: number | null, currency: CurrencyCode, locale = "en-US"): string {
  if (amount === null || isNaN(amount)) {
    return "Pricing not configured";
  }

  if (locale !== "en-US" && locale !== "en") {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: currency === "INR" ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  }

  const symbols: Record<CurrencyCode, string> = {
    CHF: "CHF ",
    EUR: "€",
    USD: "$",
    INR: "₹"
  };

  const symbol = symbols[currency] || "";
  const formatted = amount.toLocaleString("en-US", {
    minimumFractionDigits: currency === "INR" ? 0 : 2,
    maximumFractionDigits: 2
  });

  return `${symbol}${formatted}`;
}
