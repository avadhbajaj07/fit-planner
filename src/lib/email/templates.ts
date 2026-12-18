import { translate, type LanguageCode } from "@/lib/i18n/messages";

const HTML_ENTITIES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => HTML_ENTITIES[character]);
}

export function getWelcomePlanEmailHtml({
  athleteName,
  goal,
  split,
  daysPerWeek,
  dailyCalories,
  proteinGrams,
  dashboardUrl,
  locale = "en"
}: {
  athleteName?: string;
  goal: string;
  split: string;
  daysPerWeek: number;
  dailyCalories?: number;
  proteinGrams?: number;
  dashboardUrl: string;
  locale?: LanguageCode;
}) {
  const t = (message: string, ...values: unknown[]) => escapeHtml(translate(locale, message, ...values));
  const name = athleteName || translate(locale, "Athlete");
  const formattedGoal = translate(locale, goal.replace(/_/g, " "));
  const formattedSplit = translate(locale, split.replace(/_/g, " "));

  return `
<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <title>${t("Your Personalized Shape Radar Periodization Plan")}</title>
</head>
<body style="background-color: #07151D; color: #F4F9FA; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 30px 15px;">
  <div style="max-width: 580px; margin: 0 auto; background-color: #0E242C; border: 1px solid #28525B; border-radius: 20px; overflow: hidden;">
    <div style="padding: 30px; text-align: center; border-bottom: 1px solid #28525B;">
      <h1 style="color: #28DACC; font-size: 24px; margin: 0; letter-spacing: 2px;">SHAPE RADAR</h1>
      <p style="color: #A8C5CA; font-size: 13px; margin: 8px 0 0;">${t("CLINICAL PERIODIZATION & EUROPEAN NUTRITION")}</p>
    </div>
    
    <div style="padding: 30px;">
      <h2 style="font-size: 20px; color: #F4F9FA; margin-top: 0;">${t("Welcome, {0}", name)}</h2>
      <p style="color: #A8C5CA; font-size: 14px; line-height: 1.6;">
        ${t("Your scientific 12-week progressive overload plan is now generated and synchronized with your account.")}
      </p>

      <div style="background-color: #07151D; border: 1px solid #28525B; border-radius: 14px; padding: 20px; margin: 25px 0;">
        <h3 style="color: #28DACC; font-size: 14px; text-transform: uppercase; margin: 0 0 15px; letter-spacing: 1px;">${t("Training Blueprint")}</h3>
        <p style="margin: 6px 0; font-size: 13px; color: #F4F9FA;"><strong>${t("Primary Target:")}</strong> ${escapeHtml(formattedGoal)}</p>
        <p style="margin: 6px 0; font-size: 13px; color: #F4F9FA;"><strong>${t("Training Split:")}</strong> ${escapeHtml(formattedSplit)}</p>
        <p style="margin: 6px 0; font-size: 13px; color: #F4F9FA;"><strong>${t("Weekly Frequency:")}</strong> ${t("{0} days per week", daysPerWeek)}</p>
        ${dailyCalories ? `<p style="margin: 6px 0; font-size: 13px; color: #F4F9FA;"><strong>${t("Caloric Target:")}</strong> ${t("About {0} kcal per day", dailyCalories)}</p>` : ""}
        ${proteinGrams ? `<p style="margin: 6px 0; font-size: 13px; color: #F4F9FA;"><strong>${t("Optimal Protein:")}</strong> ${t("About {0} g per day", proteinGrams)}</p>` : ""}
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${escapeHtml(dashboardUrl)}" style="background-color: #28DACC; color: #07151D; font-weight: bold; font-size: 14px; text-decoration: none; padding: 14px 28px; border-radius: 12px; display: inline-block;">
          ${t("Open today's workout")} &rarr;
        </a>
      </div>

      <p style="color: #A8C5CA; font-size: 12px; line-height: 1.5; border-top: 1px solid #28525B; padding-top: 20px; margin-top: 30px;">
        ${t("Double Progression Notice: Shape Radar automatically increments your loads when rep ceilings are achieved with clean form. You can adjust exercises in the mobile app.")}
      </p>
    </div>
  </div>
</body>
</html>
  `;
}

export function getSubscriptionReceiptEmailHtml({
  athleteEmail,
  planTitle,
  amountFormatted,
  currentPeriodEnd,
  dashboardUrl,
  locale = "en"
}: {
  athleteEmail: string;
  planTitle: string;
  amountFormatted: string;
  currentPeriodEnd: string;
  dashboardUrl: string;
  locale?: LanguageCode;
}) {
  const t = (message: string, ...values: unknown[]) => escapeHtml(translate(locale, message, ...values));
  return `
<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <title>${t("Your Shape Radar Membership Confirmation")}</title>
</head>
<body style="background-color: #07151D; color: #F4F9FA; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 30px 15px;">
  <div style="max-width: 580px; margin: 0 auto; background-color: #0E242C; border: 1px solid #28525B; border-radius: 20px; overflow: hidden;">
    <div style="padding: 30px; text-align: center; border-bottom: 1px solid #28525B;">
      <h1 style="color: #28DACC; font-size: 24px; margin: 0; letter-spacing: 2px;">SHAPE RADAR</h1>
      <p style="color: #A8C5CA; font-size: 13px; margin: 8px 0 0;">${t("MEMBERSHIP RECEIPT & GUARANTEE TERMS")}</p>
    </div>
    
    <div style="padding: 30px;">
      <h2 style="font-size: 18px; color: #F4F9FA; margin-top: 0;">${t("Payment Confirmation")}</h2>
      <p style="color: #A8C5CA; font-size: 14px; line-height: 1.6;">
        ${t("Thank you for choosing Shape Radar. Your PRO access has been unlocked across all devices.")}
      </p>

      <div style="background-color: #07151D; border: 1px solid #28525B; border-radius: 14px; padding: 20px; margin: 20px 0;">
        <p style="margin: 6px 0; font-size: 13px; color: #F4F9FA;"><strong>${t("Plan:")}</strong> ${escapeHtml(planTitle)}</p>
        <p style="margin: 6px 0; font-size: 13px; color: #F4F9FA;"><strong>${t("Account:")}</strong> ${escapeHtml(athleteEmail)}</p>
        <p style="margin: 6px 0; font-size: 13px; color: #F4F9FA;"><strong>${t("Amount Paid:")}</strong> ${escapeHtml(amountFormatted)}</p>
        <p style="margin: 6px 0; font-size: 13px; color: #F4F9FA;"><strong>${t("Current Period Through:")}</strong> ${escapeHtml(currentPeriodEnd)}</p>
      </div>

      <div style="background-color: #102831; border: 1px solid #28DACC/30; border-radius: 14px; padding: 15px; margin: 20px 0;">
        <h4 style="color: #28DACC; margin: 0 0 6px; font-size: 13px;">${t("30-Day 100% Money-Back Guarantee")}</h4>
        <p style="color: #A8C5CA; font-size: 12px; margin: 0; line-height: 1.5;">
          ${t("If for any reason Shape Radar does not elevate your training, contact support@shaperadar.app within 30 days for an immediate 100% refund.")}
        </p>
      </div>

      <div style="text-align: center; margin: 25px 0;">
        <a href="${escapeHtml(dashboardUrl)}" style="background-color: #28DACC; color: #07151D; font-weight: bold; font-size: 14px; text-decoration: none; padding: 12px 24px; border-radius: 10px; display: inline-block;">
          ${t("Go to your dashboard")} &rarr;
        </a>
      </div>
    </div>
  </div>
</body>
</html>
  `;
}

export function getBillingLifecycleEmailHtml({
  athleteEmail,
  heading,
  summary,
  planTitle,
  effectiveDate,
  ctaLabel,
  ctaUrl,
  locale = "en"
}: {
  athleteEmail: string;
  heading: string;
  summary: string;
  planTitle: string;
  effectiveDate: string;
  ctaLabel: string;
  ctaUrl: string;
  locale?: LanguageCode;
}) {
  const t = (message: string, ...values: unknown[]) => escapeHtml(translate(locale, message, ...values));
  return `
<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(heading)}</title>
</head>
<body style="background-color: #07151D; color: #F4F9FA; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 30px 15px;">
  <div style="max-width: 580px; margin: 0 auto; background-color: #0E242C; border: 1px solid #28525B; border-radius: 20px; overflow: hidden;">
    <div style="padding: 30px; text-align: center; border-bottom: 1px solid #28525B;">
      <h1 style="color: #28DACC; font-size: 24px; margin: 0; letter-spacing: 2px;">SHAPE RADAR</h1>
      <p style="color: #A8C5CA; font-size: 13px; margin: 8px 0 0;">${t("MEMBERSHIP BILLING NOTICE")}</p>
    </div>
    <div style="padding: 30px;">
      <h2 style="font-size: 18px; color: #F4F9FA; margin-top: 0;">${escapeHtml(heading)}</h2>
      <p style="color: #A8C5CA; font-size: 14px; line-height: 1.6;">${escapeHtml(summary)}</p>
      <div style="background-color: #07151D; border: 1px solid #28525B; border-radius: 14px; padding: 20px; margin: 20px 0;">
        <p style="margin: 6px 0; font-size: 13px; color: #F4F9FA;"><strong>${t("Plan:")}</strong> ${escapeHtml(planTitle)}</p>
        <p style="margin: 6px 0; font-size: 13px; color: #F4F9FA;"><strong>${t("Account:")}</strong> ${escapeHtml(athleteEmail)}</p>
        <p style="margin: 6px 0; font-size: 13px; color: #F4F9FA;"><strong>${t("Effective Date:")}</strong> ${escapeHtml(effectiveDate)}</p>
      </div>
      <div style="text-align: center; margin: 25px 0;">
        <a href="${escapeHtml(ctaUrl)}" style="background-color: #28DACC; color: #07151D; font-weight: bold; font-size: 14px; text-decoration: none; padding: 12px 24px; border-radius: 10px; display: inline-block;">
          ${escapeHtml(ctaLabel)} &rarr;
        </a>
      </div>
    </div>
  </div>
</body>
</html>
  `;
}

function wrapAuthEmailShell({
  locale,
  pageTitle,
  badgeText,
  bodyHtml,
  footerNote
}: {
  locale: LanguageCode;
  pageTitle: string;
  badgeText: string;
  bodyHtml: string;
  footerNote: string;
}) {
  return `
<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(pageTitle)}</title>
</head>
<body style="background-color: #0d0d10; color: #f5f5f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 32px 16px;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 580px; margin: 0 auto; background-color: #17171a; border: 1px solid #2e2e36; border-radius: 22px; overflow: hidden;">
    <tr>
      <td style="padding: 28px 32px 24px; text-align: center; background: linear-gradient(135deg, #2b0a10 0%, #17171a 70%); border-bottom: 1px solid #2e2e36;">
        <div style="display: inline-block; padding: 5px 12px; border-radius: 999px; background-color: rgba(209,30,45,0.16); border: 1px solid rgba(255,133,138,0.35); color: #ff858a; font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; margin-bottom: 12px;">
          ${escapeHtml(badgeText)}
        </div>
        <h1 style="margin: 0; font-size: 26px; font-weight: 800; letter-spacing: 2.5px; color: #ffffff;">
          SHAPE <span style="color: #ff3038;">RADAR</span>
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding: 32px;">
        ${bodyHtml}
        <p style="margin: 28px 0 0; padding-top: 20px; border-top: 1px solid #2e2e36; font-size: 12px; line-height: 1.6; color: #8c8c96;">
          ${escapeHtml(footerNote)}
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding: 16px 32px; background-color: #121215; border-top: 1px solid #24242b; text-align: center; font-size: 11px; color: #70707a;">
        Shape Radar &middot; Personalized Gym Training &amp; Nutrition &middot; shaperadar.com
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

export function getAccountWelcomeEmailHtml({
  athleteName,
  email,
  actionUrl,
  requiresVerification = false,
  locale = "en"
}: {
  athleteName?: string;
  email: string;
  actionUrl: string;
  requiresVerification?: boolean;
  locale?: LanguageCode;
}) {
  const safeName = escapeHtml(athleteName?.trim() || email.split("@")[0] || "Athlete");
  const safeEmail = escapeHtml(email);
  const safeUrl = escapeHtml(actionUrl);

  const heading = requiresVerification
    ? `Welcome to Shape Radar, ${safeName}!`
    : `Your Shape Radar account is ready, ${safeName}!`;
  const intro = requiresVerification
    ? "Your account has been created. Confirm your email address below to activate your profile and unlock your personalized gym split and Mifflin-St Jeor nutrition plan."
    : "Thanks for joining Shape Radar. Your personalized training and nutrition workspace is active and ready whenever you are.";
  const ctaLabel = requiresVerification ? "Confirm Email & Activate Account" : "Open My Dashboard";

  const bodyHtml = `
    <h2 style="margin: 0 0 12px; font-size: 22px; line-height: 1.3; color: #ffffff;">${heading}</h2>
    <p style="margin: 0 0 22px; font-size: 14px; line-height: 1.65; color: #c5c5ce;">${intro}</p>

    <div style="background-color: #202026; border: 1px solid #30303a; border-radius: 16px; padding: 18px 20px; margin: 0 0 26px;">
      <p style="margin: 0 0 10px; font-size: 11px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: #ff858a;">
        Your 3-Step Launch Checklist
      </p>
      <p style="margin: 6px 0; font-size: 13px; color: #f5f5f5;"><strong style="color: #ff3038;">1.</strong> Complete your gym assessment &amp; weekly frequency</p>
      <p style="margin: 6px 0; font-size: 13px; color: #f5f5f5;"><strong style="color: #ff3038;">2.</strong> Review your structured workout split &amp; daily meal plan</p>
      <p style="margin: 6px 0; font-size: 13px; color: #f5f5f5;"><strong style="color: #ff3038;">3.</strong> Track lifts, meals &amp; body progress in one place</p>
      <p style="margin: 12px 0 0; font-size: 12px; color: #9c9ca6;">Registered email: <strong style="color: #ffffff;">${safeEmail}</strong></p>
    </div>

    <div style="text-align: center; margin: 28px 0;">
      <a href="${safeUrl}" style="display: inline-block; background-color: #d11e2d; color: #ffffff; font-weight: 700; font-size: 14px; text-decoration: none; padding: 14px 30px; border-radius: 12px; box-shadow: 0 6px 20px rgba(209,30,45,0.35);">
        ${ctaLabel} &rarr;
      </a>
    </div>

    <div style="background-color: #121216; border: 1px dashed #2e2e36; border-radius: 12px; padding: 12px 14px;">
      <p style="margin: 0 0 4px; font-size: 11px; color: #8c8c96;">If the button does not open, copy and paste this link:</p>
      <p style="margin: 0; font-size: 11px; color: #ff858a; word-break: break-all;">${safeUrl}</p>
    </div>
  `;

  return wrapAuthEmailShell({
    locale,
    pageTitle: requiresVerification ? "Confirm Your Shape Radar Account" : "Welcome to Shape Radar",
    badgeText: requiresVerification ? "Account Created · Verify Email" : "Welcome Athlete",
    bodyHtml,
    footerNote: "If you did not create a Shape Radar account, you can safely ignore this email."
  });
}

export function getPasswordResetEmailHtml({
  athleteName,
  resetUrl,
  expiresMinutes = 60,
  locale = "en"
}: {
  athleteName?: string;
  resetUrl: string;
  expiresMinutes?: number;
  locale?: LanguageCode;
}) {
  const safeName = escapeHtml(athleteName?.trim() || "Athlete");
  const safeUrl = escapeHtml(resetUrl);

  const bodyHtml = `
    <h2 style="margin: 0 0 12px; font-size: 22px; line-height: 1.3; color: #ffffff;">Reset Your Password</h2>
    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.65; color: #c5c5ce;">
      Hi ${safeName}, we received a request to set a new password for your Shape Radar account. Click the button below to create a new password.
    </p>

    <div style="background-color: #202026; border: 1px solid #30303a; border-radius: 16px; padding: 16px 20px; margin: 0 0 26px;">
      <p style="margin: 0; font-size: 13px; color: #f5f5f5;">
        <strong style="color: #ff858a;">Link validity:</strong> This one-time secure link expires in <strong>${expiresMinutes} minutes</strong> and can only be used once.
      </p>
    </div>

    <div style="text-align: center; margin: 28px 0;">
      <a href="${safeUrl}" style="display: inline-block; background-color: #d11e2d; color: #ffffff; font-weight: 700; font-size: 14px; text-decoration: none; padding: 14px 32px; border-radius: 12px; box-shadow: 0 6px 20px rgba(209,30,45,0.35);">
        Reset Password &rarr;
      </a>
    </div>

    <div style="background-color: #121216; border: 1px dashed #2e2e36; border-radius: 12px; padding: 12px 14px;">
      <p style="margin: 0 0 4px; font-size: 11px; color: #8c8c96;">Or copy and paste this secure link into your browser:</p>
      <p style="margin: 0; font-size: 11px; color: #ff858a; word-break: break-all;">${safeUrl}</p>
    </div>
  `;

  return wrapAuthEmailShell({
    locale,
    pageTitle: "Reset Your Shape Radar Password",
    badgeText: "Security Request",
    bodyHtml,
    footerNote: "Did not request a password reset? You can safely ignore this message — your current password will stay unchanged."
  });
}
