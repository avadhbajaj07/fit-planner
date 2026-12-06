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
