import { timingSafeEqual } from "node:crypto";
import type { BillingPeriodicity } from "./types";
import type { LanguageCode } from "@/lib/i18n/messages";

export interface EupagoConfig {
  apiKey: string;
  baseUrl: string;
  isSandbox: boolean;
  oauthConfigured: boolean;
  webhookV2Configured: boolean;
  allowWebhookV1Trigger: boolean;
  cardOverride: "enabled" | "disabled";
  recurringOverride: "enabled" | "disabled";
  liveEnabled: boolean;
  isConfigured: boolean;
}

export interface EupagoCreationResponse {
  transactionStatus?: string;
  transactionID?: string;
  statusSubs?: string;
  subscriptionID?: string;
  referenceSubs?: string;
  reference?: string | number;
  redirectUrl?: string;
  status?: string;
  message?: string;
  sucesso?: boolean;
  estado?: number;
  resposta?: string;
  referencia?: string | number;
  entidade?: string | number;
  code?: string;
  text?: string;
}

export type EupagoNormalizedState =
  | "paid"
  | "pending"
  | "expired"
  | "cancelled"
  | "failed"
  | "not_found"
  | "unknown";

export interface EupagoReferenceInfoResult {
  sucesso: boolean;
  estado?: number;
  resposta?: string;
  referencia?: string;
  entidade?: string;
  identificador?: string;
  estadoReferencia?: string;
  normalizedStatus: EupagoNormalizedState;
  dataCriacao?: string;
  horaCriacao?: string;
  arquivada?: boolean;
  rawSanitized: Record<string, unknown>;
}

export interface EupagoVerifiedTransaction {
  trid: string;
  reference: string;
  amount: number;
  paidAt: string;
  status: string;
  service?: string;
}

export interface EupagoChannelDiagnostics {
  configured: boolean;
  mode: "production" | "sandbox";
  baseUrl: string;
  apiKeyPresent: boolean;
  apiKeyValid: boolean;
  apiKeyError?: string;
  methods: {
    multibanco: { enabled: boolean; reason: string };
    mbway: { enabled: boolean; reason: string };
    cardOneTime: { enabled: boolean; code?: string; reason: string };
    recurringSubscription: { enabled: boolean; code?: string; reason: string };
  };
  optionalCredentials: {
    oauthConfigured: boolean;
    webhookV2Configured: boolean;
    webhookV1TriggerAllowed: boolean;
    channelName?: string;
    channelWebhookVersion?: string;
    channelWebhookUrl?: string;
  };
  checkedAt: string;
}

export function normalizeBaseUrl(rawUrl?: string, apiKey?: string, mode?: string): string {
  const candidate = rawUrl?.trim().replace(/\/+$/, "");
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "https:" && (parsed.hostname === "eupago.pt" || parsed.hostname.endsWith(".eupago.pt"))) {
        return parsed.origin;
      }
    } catch {
      // ignore invalid URL and fall back safely
    }
  }
  if (mode === "sandbox" || apiKey?.trim().startsWith("demo")) {
    return "https://sandbox.eupago.pt";
  }
  return "https://clientes.eupago.pt";
}

export function getEupagoConfig(): EupagoConfig {
  const apiKey = process.env.EUPAGO_API_KEY?.trim() || "";
  const mode = process.env.EUPAGO_MODE?.trim();
  const baseUrl = normalizeBaseUrl(process.env.EUPAGO_BASE_URL, apiKey, mode);
  const isSandbox = baseUrl.includes("sandbox.") || mode === "sandbox";
  const oauthConfigured = Boolean(
    process.env.EUPAGO_OAUTH_CLIENT_ID?.trim() && process.env.EUPAGO_OAUTH_CLIENT_SECRET?.trim()
  );
  const webhookKey = process.env.EUPAGO_WEBHOOK_KEY?.trim() || "";
  const hasNaWebhookMarker = webhookKey.toUpperCase() === "NA";
  const webhookV2Configured = Boolean(webhookKey) && !hasNaWebhookMarker;
  const allowWebhookV1Trigger = process.env.EUPAGO_ALLOW_WEBHOOK_V1_TRIGGER === "true";

  const parseToggle = (raw?: string): "enabled" | "disabled" => {
    return raw === "true" ? "enabled" : "disabled";
  };

  const liveEnabled = process.env.EUPAGO_LIVE_ENABLED !== "false";
  const sandboxBlockedInProd = isSandbox && (process.env.APP_ENV === "production" || process.env.NODE_ENV === "production");
  const isConfigured = Boolean(apiKey) && liveEnabled && !sandboxBlockedInProd && !hasNaWebhookMarker;

  return {
    apiKey,
    baseUrl,
    isSandbox,
    oauthConfigured,
    webhookV2Configured,
    allowWebhookV1Trigger,
    cardOverride: parseToggle(process.env.EUPAGO_CARD_ENABLED),
    recurringOverride: parseToggle(process.env.EUPAGO_RECURRING_ENABLED),
    liveEnabled,
    isConfigured
  };
}

export function safeProviderUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && (url.hostname === "eupago.pt" || url.hostname.endsWith(".eupago.pt"))) {
      return url.href;
    }
  } catch {
    return null;
  }
  return null;
}

export function normalizePortuguesePhone(input?: string | null): string | null {
  if (!input) return null;
  const digits = input.replace(/\D/g, "");
  const normalized = digits.startsWith("351") && digits.length === 12 ? digits.slice(3) : digits;
  return /^9\d{8}$/.test(normalized) ? normalized : null;
}

export function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export function normalizeReferenceStatus(
  rawStatus?: unknown,
  estado?: number,
  arquivada?: boolean
): EupagoNormalizedState {
  const status = String(rawStatus ?? "").trim().toLowerCase();
  if (status === "paga" || status === "paid" || status === "transferida" || status === "em processamento" || status === "liquidada") {
    return "paid";
  }
  if (status === "pendente" || status === "por pagar" || status === "pending") {
    return "pending";
  }
  if (status === "expirada" || status === "expired" || status === "arquivada" || arquivada === true) {
    return "expired";
  }
  if (status === "cancelada" || status === "canceled" || status === "cancelled" || status === "anulada") {
    return "cancelled";
  }
  if (status === "erro" || status === "error" || status === "recusada") {
    return "failed";
  }
  if (estado === -8 || estado === -11 || status.startsWith("inexistente")) {
    return "not_found";
  }
  return "unknown";
}

function eupagoErrorMessage(data: EupagoCreationResponse, fallback: string): string {
  const code = data.code ? String(data.code) : "";
  const detail = data.text || data.resposta || data.message || "";
  if (code === "INVALID_SERVICE" || data.estado === -7) {
    return "This payment method or recurring billing service is not yet activated on the ShapeRadar Eupago channel.";
  }
  if (code === "BAD_REQUEST" && !detail.includes("phone")) {
    return "Eupago could not initiate this payment method on the current channel (BAD_REQUEST). Please use MB WAY or Multibanco, or verify channel activation.";
  }
  return detail || `${fallback}${code ? ` (${code})` : ""}`;
}

export async function postEupagoJson<T = EupagoCreationResponse>(
  path: string,
  body: Record<string, unknown>,
  options: { headerAuth?: boolean; bearerToken?: string } = { headerAuth: true }
): Promise<{ ok: boolean; httpStatus: number; data: T }> {
  const cfg = getEupagoConfig();
  if (!cfg.apiKey && !options.bearerToken) {
    throw new Error("EUPAGO_API_KEY is not configured.");
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json"
  };

  if (options.bearerToken) {
    headers.Authorization = `Bearer ${options.bearerToken}`;
  } else if (options.headerAuth !== false) {
    headers.Authorization = `ApiKey ${cfg.apiKey}`;
  }

  const response = await fetch(`${cfg.baseUrl}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15000)
  });

  const data = (await response.json().catch(() => ({}))) as T;
  return { ok: response.ok, httpStatus: response.status, data };
}

export async function createMultibancoPayment(params: {
  identifier: string;
  amount: number;
  deadlineDate: string;
  startDate?: string;
  customerEmail?: string;
}) {
  const cfg = getEupagoConfig();
  const { ok, data } = await postEupagoJson<EupagoCreationResponse>(
    "/clientes/rest_api/multibanco/create",
    {
      chave: cfg.apiKey,
      valor: Number(params.amount.toFixed(2)),
      id: params.identifier,
      data_inicio: params.startDate || new Date().toISOString().slice(0, 10),
      data_fim: params.deadlineDate,
      per_dup: 0,
      failOver: "0",
      ...(params.customerEmail ? { email: params.customerEmail } : {})
    },
    { headerAuth: false }
  );

  if (!ok || data.sucesso === false || (typeof data.estado === "number" && data.estado !== 0)) {
    throw new Error(eupagoErrorMessage(data, "Eupago rejected Multibanco creation."));
  }

  const reference = String(data.referencia ?? data.reference ?? "").trim();
  const entity = String(data.entidade ?? "").trim();
  if (!reference || !entity) {
    throw new Error("Eupago did not return a valid Multibanco entity and reference.");
  }

  return { reference, entity, raw: data };
}

export async function createMbwayPayment(params: {
  identifier: string;
  amount: number;
  phone: string;
  customerEmail?: string;
}) {
  const phone = normalizePortuguesePhone(params.phone);
  if (!phone) {
    throw new Error("Enter a valid 9-digit Portuguese phone number linked to MB WAY (9XXXXXXXX).");
  }

  const { ok, data } = await postEupagoJson<EupagoCreationResponse>("/api/v1.02/mbway/create", {
    payment: {
      identifier: params.identifier,
      amount: { value: Number(params.amount.toFixed(2)), currency: "EUR" },
      customerPhone: phone,
      countryCode: "+351"
    },
    customer: {
      notify: true,
      ...(params.customerEmail ? { email: params.customerEmail } : {}),
      failOver: "0"
    }
  });

  if (!ok || data.transactionStatus === "Rejected") {
    throw new Error(eupagoErrorMessage(data, "Eupago rejected the MB WAY request."));
  }

  const reference = String(data.reference ?? data.referencia ?? "").trim();
  if (!reference) {
    throw new Error("Eupago did not return an MB WAY reference.");
  }

  return {
    reference,
    transactionId: data.transactionID || null,
    raw: data
  };
}

function resolveEupagoLang(locale?: LanguageCode): "PT" | "ES" | "EN" {
  const code = String(locale ?? "en").toLowerCase();
  if (code.startsWith("pt")) return "PT";
  if (code.startsWith("es")) return "ES";
  return "EN";
}

export async function createCreditCardPayment(params: {
  identifier: string;
  amount: number;
  successUrl: string;
  failUrl: string;
  backUrl: string;
  locale?: LanguageCode;
  customerEmail: string;
}) {
  const lang = resolveEupagoLang(params.locale);
  const { ok, data } = await postEupagoJson<EupagoCreationResponse>("/api/v1.02/creditcard/create", {
    payment: {
      identifier: params.identifier,
      amount: { value: Number(params.amount.toFixed(2)), currency: "EUR" },
      successUrl: params.successUrl,
      failUrl: params.failUrl,
      backUrl: params.backUrl,
      lang,
      minutesFormUp: 1440
    },
    customer: {
      notify: true,
      email: params.customerEmail
    }
  });

  if (!ok || data.transactionStatus === "Rejected") {
    const err = new Error(eupagoErrorMessage(data, "Eupago rejected Credit Card checkout.")) as Error & { code?: string };
    err.code = data.code;
    throw err;
  }

  const checkoutUrl = safeProviderUrl(data.redirectUrl);
  const reference = String(data.reference ?? "").trim();
  if (!checkoutUrl || !reference) {
    throw new Error("Eupago did not provide a valid secure Credit Card checkout URL.");
  }

  return {
    reference,
    transactionId: data.transactionID || null,
    checkoutUrl,
    raw: data
  };
}

export async function createCreditCardSubscriptionAuthorization(params: {
  identifier: string;
  amount: number;
  periodicity: BillingPeriodicity;
  successUrl: string;
  failUrl: string;
  backUrl: string;
  customerEmail: string;
}) {
  const now = new Date();
  const startDate = now.toISOString().slice(0, 10);
  const limit = new Date(now);
  limit.setFullYear(limit.getFullYear() + 5);
  const collectionDay = Math.min(28, now.getUTCDate());

  const { ok, data } = await postEupagoJson<EupagoCreationResponse>("/api/v1.02/creditcard/subscription", {
    payment: {
      identifier: params.identifier,
      amount: { value: Number(params.amount.toFixed(2)), currency: "EUR" },
      subscription: {
        date: startDate,
        autoProcess: "1",
        collectionDay,
        periodicity: params.periodicity,
        limitDate: limit.toISOString().slice(0, 10),
        customer: {
          notify: true,
          email: params.customerEmail
        }
      },
      successUrl: params.successUrl,
      failUrl: params.failUrl,
      backUrl: params.backUrl
    },
    customer: {
      notify: true,
      email: params.customerEmail
    }
  });

  if (!ok || data.transactionStatus === "Rejected") {
    const err = new Error(eupagoErrorMessage(data, "Eupago rejected recurring subscription authorization.")) as Error & { code?: string };
    err.code = data.code;
    throw err;
  }

  const checkoutUrl = safeProviderUrl(data.redirectUrl);
  const subscriptionId = String(data.subscriptionID ?? "").trim();
  const referenceSubs = String(data.referenceSubs ?? data.reference ?? "").trim();
  if (!checkoutUrl || !subscriptionId || !referenceSubs) {
    throw new Error("Eupago did not provide valid recurring subscription authorization details.");
  }

  return {
    subscriptionId,
    reference: referenceSubs,
    checkoutUrl,
    statusSubs: data.statusSubs || "Pending",
    raw: data
  };
}

export async function chargeCreditCardMitRenewal(params: {
  recurrentId: string;
  identifier: string;
  amount: number;
  successUrl: string;
  failUrl: string;
  backUrl: string;
  customerEmail: string;
  locale?: LanguageCode;
}) {
  const lang = resolveEupagoLang(params.locale);
  const { ok, data } = await postEupagoJson<EupagoCreationResponse>(
    `/api/v1.02/creditcard/payment/${encodeURIComponent(params.recurrentId)}`,
    {
      payment: {
        identifier: params.identifier,
        amount: { value: Number(params.amount.toFixed(2)), currency: "EUR" },
        successUrl: params.successUrl,
        failUrl: params.failUrl,
        backUrl: params.backUrl,
        lang
      },
      customer: {
        notify: true,
        email: params.customerEmail
      }
    }
  );

  if (!ok || data.transactionStatus === "Rejected") {
    const err = new Error(eupagoErrorMessage(data, "Recurring card charge failed.")) as Error & { code?: string };
    err.code = data.code;
    throw err;
  }

  return {
    transactionId: data.transactionID || null,
    reference: String(data.reference ?? "").trim(),
    paid: String(data.status ?? "").toLowerCase() === "paid",
    message: data.message || "",
    raw: data
  };
}

export async function verifyReferenceViaApiKey(params: {
  reference: string;
  entity?: string | null;
}): Promise<EupagoReferenceInfoResult> {
  const cfg = getEupagoConfig();
  const payload: Record<string, unknown> = {
    chave: cfg.apiKey,
    referencia: params.reference
  };
  if (params.entity) {
    payload.entidade = params.entity;
  }

  const { data } = await postEupagoJson<Record<string, unknown>>(
    "/clientes/rest_api/multibanco/info",
    payload,
    { headerAuth: false }
  );

  const estado = typeof data.estado === "number" ? data.estado : undefined;
  const arquivada = typeof data.arquivada === "boolean" ? data.arquivada : undefined;
  const estadoReferencia = typeof data.estado_referencia === "string"
    ? data.estado_referencia
    : typeof data.estado === "string"
    ? data.estado
    : undefined;

  const normalizedStatus = normalizeReferenceStatus(estadoReferencia, estado, arquivada);

  return {
    sucesso: Boolean(data.sucesso),
    estado,
    resposta: typeof data.resposta === "string" ? data.resposta : undefined,
    referencia: data.referencia !== undefined ? String(data.referencia) : undefined,
    entidade: data.entidade !== undefined ? String(data.entidade) : undefined,
    identificador: typeof data.identificador === "string" ? data.identificador : undefined,
    estadoReferencia,
    normalizedStatus,
    dataCriacao: typeof data.data_criacao === "string" ? data.data_criacao : undefined,
    horaCriacao: typeof data.hora_criacao === "string" ? data.hora_criacao : undefined,
    arquivada,
    rawSanitized: {
      sucesso: data.sucesso ?? null,
      estado: data.estado ?? null,
      resposta: data.resposta ?? null,
      estado_referencia: data.estado_referencia ?? null,
      referencia: data.referencia ?? null,
      entidade: data.entidade ?? null,
      identificador: data.identificador ?? null,
      arquivada: data.arquivada ?? null,
      data_criacao: data.data_criacao ?? null
    }
  };
}

export async function getEupagoOAuthToken(): Promise<string | null> {
  const cfg = getEupagoConfig();
  if (!cfg.oauthConfigured) return null;

  const response = await fetch(`${cfg.baseUrl}/api/auth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      client_id: process.env.EUPAGO_OAUTH_CLIENT_ID?.trim(),
      client_secret: process.env.EUPAGO_OAUTH_CLIENT_SECRET?.trim(),
      grant_type: "client_credentials"
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000)
  });

  if (!response.ok) return null;
  const data = (await response.json().catch(() => ({}))) as { access_token?: unknown };
  return typeof data.access_token === "string" && data.access_token ? data.access_token : null;
}

export async function fetchVerifiedEupagoTransaction(trid: string): Promise<EupagoVerifiedTransaction | null> {
  const cfg = getEupagoConfig();
  if (!cfg.isConfigured || !cfg.oauthConfigured || !/^\d{1,30}$/.test(trid)) return null;

  const token = await getEupagoOAuthToken();
  if (!token) return null;

  const response = await fetch(`${cfg.baseUrl}/api/management/v1.02/transactions/${encodeURIComponent(trid)}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) return null;

  const data = await response.json().catch(() => null);
  const info = data?.transactionInfo;
  const statusUpper = String(info?.status ?? "").toUpperCase();
  if (
    data?.transactionStatus !== "Success" ||
    !info ||
    !["PAGA", "PAID", "TRANSFERIDA", "EM PROCESSAMENTO"].includes(statusUpper)
  ) {
    return null;
  }

  return {
    trid: String(info.trid),
    reference: String(info.reference),
    amount: Number(info.amount),
    paidAt: typeof info.bookingDate === "string" ? info.bookingDate : new Date().toISOString(),
    status: String(info.status),
    service: typeof info.service === "string" ? info.service : undefined
  };
}

export async function revokeEupagoSubscriptionOAuth(transactionId: string): Promise<{ revoked: boolean; reason?: string }> {
  const cfg = getEupagoConfig();
  if (!cfg.oauthConfigured) {
    return {
      revoked: false,
      reason: "OAuth credentials are not configured; subscription was canceled locally in ShapeRadar."
    };
  }
  const token = await getEupagoOAuthToken();
  if (!token) {
    return { revoked: false, reason: "Could not obtain Eupago OAuth bearer token." };
  }

  const response = await fetch(
    `${cfg.baseUrl}/api/management/v1.02/subscriptions/revoke/${encodeURIComponent(transactionId)}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000)
    }
  );
  const body = (await response.json().catch(() => ({}))) as { transactionStatus?: string; message?: string };
  if (response.ok && body.transactionStatus === "Success") {
    return { revoked: true };
  }
  return { revoked: false, reason: body.message || `HTTP ${response.status}` };
}

export async function fetchEupagoChannelInfoOAuth(): Promise<{
  channelName?: string;
  webhookVersion?: string;
  webhookUrl?: string;
  webhookEncryptKeySet?: boolean;
} | null> {
  const cfg = getEupagoConfig();
  if (!cfg.oauthConfigured) return null;
  const token = await getEupagoOAuthToken();
  if (!token) return null;

  const { ok, data } = await postEupagoJson<{
    transactionStatus?: string;
    channelInfo?: {
      name?: string;
      webhookVersion?: string;
      webhookUrl?: string;
      webhookEncryptKey?: string;
    };
  }>(
    "/api/management/v1.02/channels/configuration/info",
    { channelApiKey: cfg.apiKey },
    { bearerToken: token }
  );

  if (!ok || data.transactionStatus !== "Success" || !data.channelInfo) return null;
  const key = (data.channelInfo.webhookEncryptKey || "").trim();
  return {
    channelName: data.channelInfo.name,
    webhookVersion: data.channelInfo.webhookVersion,
    webhookUrl: data.channelInfo.webhookUrl,
    webhookEncryptKeySet: Boolean(key) && key.toUpperCase() !== "NA"
  };
}

let cachedDiagnostics: { expiresAt: number; data: EupagoChannelDiagnostics } | null = null;

export async function probeEupagoChannelStatus(forceRefresh = false): Promise<EupagoChannelDiagnostics> {
  const now = Date.now();
  if (!forceRefresh && cachedDiagnostics && cachedDiagnostics.expiresAt > now) {
    return cachedDiagnostics.data;
  }

  const cfg = getEupagoConfig();
  const baseDiag: EupagoChannelDiagnostics = {
    configured: cfg.isConfigured,
    mode: cfg.isSandbox ? "sandbox" : "production",
    baseUrl: cfg.baseUrl,
    apiKeyPresent: Boolean(cfg.apiKey),
    apiKeyValid: false,
    methods: {
      multibanco: { enabled: false, reason: "API key not configured." },
      mbway: { enabled: false, reason: "API key not configured." },
      cardOneTime: { enabled: cfg.cardOverride === "enabled", reason: "Not checked yet." },
      recurringSubscription: { enabled: cfg.recurringOverride === "enabled", reason: "Not checked yet." }
    },
    optionalCredentials: {
      oauthConfigured: cfg.oauthConfigured,
      webhookV2Configured: cfg.webhookV2Configured,
      webhookV1TriggerAllowed: cfg.allowWebhookV1Trigger
    },
    checkedAt: new Date().toISOString()
  };

  if (!cfg.isConfigured) {
    cachedDiagnostics = { expiresAt: now + 30_000, data: baseDiag };
    return baseDiag;
  }

  try {
    // 1. Read-only multibanco/info probe with non-existent ref verifies API key authenticity without creating a charge.
    const infoRes = await verifyReferenceViaApiKey({ reference: "000000000" });
    if (infoRes.estado === -10) {
      baseDiag.apiKeyValid = false;
      baseDiag.apiKeyError = infoRes.resposta || "Invalid Eupago API Key";
      baseDiag.methods.multibanco = { enabled: false, reason: "Invalid API Key." };
      baseDiag.methods.mbway = { enabled: false, reason: "Invalid API Key." };
      cachedDiagnostics = { expiresAt: now + 60_000, data: baseDiag };
      return baseDiag;
    }

    baseDiag.apiKeyValid = true;
    baseDiag.methods.multibanco = {
      enabled: true,
      reason: "Active on Eupago channel (reference info lookup verified)."
    };
    baseDiag.methods.mbway = {
      enabled: true,
      reason: "Supported with API Key header authentication."
    };
  } catch (err) {
    baseDiag.apiKeyError = err instanceof Error ? err.message : "Unable to reach Eupago API";
  }

  // 2. Recurring subscription capability check (unless explicitly forced)
  if (cfg.recurringOverride === "disabled") {
    baseDiag.methods.recurringSubscription = {
      enabled: false,
      code: "DISABLED_BY_ENV",
      reason: "Disabled via EUPAGO_RECURRING_ENABLED=false."
    };
  } else if (cfg.recurringOverride === "enabled") {
    baseDiag.methods.recurringSubscription = {
      enabled: true,
      reason: "Enabled via EUPAGO_RECURRING_ENABLED=true."
    };
  } else if (baseDiag.apiKeyValid) {
    try {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.shaperadar.com";
      const subProbe = await postEupagoJson<EupagoCreationResponse>("/api/v1.02/creditcard/subscription", {
        payment: {
          identifier: "diagnostic_probe_only",
          amount: { value: 29, currency: "EUR" },
          subscription: {
            date: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
            autoProcess: "1",
            collectionDay: 7,
            periodicity: "Mensal",
            limitDate: "2028-12-31",
            customer: { notify: false, email: "diagnostics@shaperadar.com" }
          },
          successUrl: `${appUrl}/membership/success`,
          failUrl: `${appUrl}/membership/failed`,
          backUrl: `${appUrl}/membership/cancelled`
        },
        customer: { notify: false, email: "diagnostics@shaperadar.com" }
      });

      if (subProbe.ok && subProbe.data.transactionStatus === "Success") {
        baseDiag.methods.recurringSubscription = {
          enabled: true,
          reason: "Active on Eupago channel."
        };
      } else {
        baseDiag.methods.recurringSubscription = {
          enabled: false,
          code: subProbe.data.code || `HTTP_${subProbe.httpStatus}`,
          reason: subProbe.data.text || "Recurring Credit Card service is not active on this channel."
        };
      }
    } catch {
      baseDiag.methods.recurringSubscription = {
        enabled: false,
        reason: "Could not verify recurring service availability."
      };
    }
  }

  // 3. One-time card capability status
  if (cfg.cardOverride === "disabled") {
    baseDiag.methods.cardOneTime = {
      enabled: false,
      code: "DISABLED_BY_ENV",
      reason: "Disabled via EUPAGO_CARD_ENABLED=false."
    };
  } else if (cfg.cardOverride === "enabled") {
    baseDiag.methods.cardOneTime = {
      enabled: true,
      reason: "Enabled via EUPAGO_CARD_ENABLED=true."
    };
  } else if (baseDiag.apiKeyValid) {
    try {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.shaperadar.com";
      const ccProbe = await postEupagoJson<EupagoCreationResponse>("/api/v1.02/creditcard/create", {
        payment: {
          identifier: "diagnostic_cc_probe",
          amount: { value: 29, currency: "EUR" },
          successUrl: `${appUrl}/membership/success`,
          failUrl: `${appUrl}/membership/failed`,
          backUrl: `${appUrl}/membership/cancelled`,
          lang: "EN",
          minutesFormUp: 1
        },
        customer: { notify: false, email: "diagnostics@shaperadar.com" }
      });
      if (ccProbe.ok && ccProbe.data.transactionStatus === "Success") {
        baseDiag.methods.cardOneTime = {
          enabled: true,
          reason: "Active on Eupago channel (hosted 3DS checkout available)."
        };
      } else {
        baseDiag.methods.cardOneTime = {
          enabled: false,
          code: ccProbe.data.code || `HTTP_${ccProbe.httpStatus}`,
          reason: ccProbe.data.text || "Credit Card service requires activation in Eupago backoffice."
        };
      }
    } catch {
      baseDiag.methods.cardOneTime = {
        enabled: false,
        reason: "Could not verify Credit Card checkout availability."
      };
    }
  }

  // 4. Optional OAuth channel metadata
  if (cfg.oauthConfigured) {
    const ch = await fetchEupagoChannelInfoOAuth().catch(() => null);
    if (ch) {
      baseDiag.optionalCredentials.channelName = ch.channelName;
      baseDiag.optionalCredentials.channelWebhookVersion = ch.webhookVersion;
      baseDiag.optionalCredentials.channelWebhookUrl = ch.webhookUrl;
    }
  }

  cachedDiagnostics = { expiresAt: now + 60_000, data: baseDiag };
  return baseDiag;
}
