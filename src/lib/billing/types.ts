import type { LanguageCode } from "@/lib/i18n/messages";

export type PaymentProviderType = "stripe" | "razorpay" | "eupago" | "sandbox" | "none";
export type EupagoPaymentMethod = "card" | "mbway" | "multibanco";
export type BillingMode = "one_time" | "recurring";
export type BillingPeriodicity = "Mensal" | "Anual";
export type TierMonths = 1 | 3 | 6 | 12;

export type CurrencyCode = "CHF" | "EUR" | "USD" | "INR";

export interface MembershipPlan {
  id: string;
  tierMonths: TierMonths;
  name: string;
  badge?: string;
  description: string;
  billingMode?: BillingMode;
  periodicity?: BillingPeriodicity;
  prices: Record<CurrencyCode, number | null>; // null if unconfigured
  featured?: boolean;
}

export interface CheckoutSessionParams {
  userId: string;
  userEmail: string;
  planId: string;
  tierMonths: TierMonths;
  billingMode?: BillingMode;
  periodicity?: BillingPeriodicity;
  currency: CurrencyCode;
  amount: number;
  originalAmount?: number;
  discountAmount?: number;
  couponCode?: string;
  paymentMethod?: EupagoPaymentMethod;
  phone?: string;
  idempotencyKey?: string;
  locale?: LanguageCode;
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutResult {
  status: "redirect" | "pending" | "setup_required" | "error";
  checkoutUrl?: string;
  orderId?: string;
  keyId?: string;
  purchaseId?: string;
  reference?: string;
  entity?: string;
  expiresAt?: string;
  billingMode?: BillingMode;
  amount?: number;
  originalAmount?: number;
  discountAmount?: number;
  couponCode?: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface CustomerPortalParams {
  userId: string;
  customerId: string;
  returnUrl: string;
}

export interface CustomerPortalResult {
  status: "redirect" | "setup_required" | "unsupported" | "error";
  portalUrl?: string;
  errorMessage?: string;
}

export interface WebhookEventPayload {
  rawBody: string;
  signature: string;
  headers: Record<string, string | string[] | undefined>;
}

export interface WebhookVerificationResult {
  verified: boolean;
  eventId?: string;
  eventType: string;
  locale?: LanguageCode;
  userId?: string;
  tierMonths?: TierMonths;
  status?: "active" | "past_due" | "canceled";
  error?: string;
}

export interface BillingProvider {
  name: PaymentProviderType;
  isConfigured(): boolean;
  createCheckoutSession(params: CheckoutSessionParams): Promise<CheckoutResult>;
  createCustomerPortal?(params: CustomerPortalParams): Promise<CustomerPortalResult>;
  verifyWebhook(payload: WebhookEventPayload): Promise<WebhookVerificationResult>;
}
