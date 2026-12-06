"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n/LanguageContext";

interface LegalAcceptanceProps {
  termsAccepted: boolean;
  privacyAcknowledged: boolean;
  onTermsChange: (checked: boolean) => void;
  onPrivacyChange: (checked: boolean) => void;
}

export function LegalAcceptance({ termsAccepted, privacyAcknowledged, onTermsChange, onPrivacyChange }: LegalAcceptanceProps) {
  const { t } = useLanguage();

  return (
    <fieldset className="space-y-3 rounded-2xl border border-sr-line bg-sr-panel p-4 text-xs text-sr-ink">
      <legend className="sr-only">{t("Legal acceptance")}</legend>
      <div className="flex items-start gap-3">
        <input id="accept-terms" type="checkbox" required checked={termsAccepted} onChange={(event) => onTermsChange(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-sr-accent" />
        <label htmlFor="accept-terms">
          {t("I have read and accept the")} {" "}
          <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-sr-accent underline underline-offset-2">{t("Terms and Conditions")}</Link>.
        </label>
      </div>
      <div className="flex items-start gap-3">
        <input id="acknowledge-privacy" type="checkbox" required checked={privacyAcknowledged} onChange={(event) => onPrivacyChange(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-sr-accent" />
        <label htmlFor="acknowledge-privacy">
          {t("I have read the")} {" "}
          <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-sr-accent underline underline-offset-2">{t("Privacy Policy")}</Link>.
        </label>
      </div>
    </fieldset>
  );
}
