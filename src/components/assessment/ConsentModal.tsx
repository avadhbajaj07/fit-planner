"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import React, { useState } from "react";
import { Shield, Check, AlertCircle } from "lucide-react";

interface ConsentModalProps {
  isOpen: boolean;
  onConsent: () => void;
  onCancel: () => void;
}

export const ConsentModal: React.FC<ConsentModalProps> = ({
  isOpen,
  onConsent,
  onCancel
}) => {
  const { t } = useLanguage();
  const [agreedMedical, setAgreedMedical] = useState(false);
  const [agreedDataProcessing, setAgreedDataProcessing] = useState(false);

  if (!isOpen) return null;

  const canProceed = agreedMedical && agreedDataProcessing;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-md bg-sr-panel border border-sr-line rounded-3xl p-6 shadow-2xl relative">
        <div className="w-12 h-12 rounded-2xl bg-sr-raised border border-sr-accent/30 flex items-center justify-center text-sr-accent mb-4">
          <Shield size={24} />
        </div>

        <h3 className="text-xl font-bold text-sr-ink">
          {t("Health Data & Medical Consent")}
        </h3>
        <p className="text-sm text-sr-muted mt-2 leading-relaxed">
          {t("To adapt your workout programme to your injuries, physical restrictions or dietary needs, Shape Radar processes sensitive health data under the GDPR and the Swiss FADP.")}
        </p>

        <div className="mt-5 space-y-3.5">
          {/* Checkbox 1: Medical disclaimer */}
          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-sr-raised border border-sr-line cursor-pointer hover:border-sr-accent/40 transition-colors">
            <input
              type="checkbox"
              checked={agreedMedical}
              onChange={(e) => setAgreedMedical(e.target.checked)}
              className="sr-only"
            />
            <div
              className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors mt-0.5 ${
                agreedMedical
                  ? "bg-sr-brand border-sr-accent text-white"
                  : "border-sr-line bg-sr-canvas"
              }`}
            >
              {agreedMedical && <Check size={14} className="stroke-[3]" />}
            </div>
            <div className="text-xs text-sr-ink leading-snug">
              <span className="font-semibold text-sr-ink">{t("Medical Disclaimer:")}</span>{" "}{t("I understand that Shape Radar provides personalised fitness guidance and does not provide medical advice. I will consult a doctor before starting a new exercise routine.")}
            </div>
          </label>

          {/* Checkbox 2: Sensitive Data Processing Consent */}
          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-sr-raised border border-sr-line cursor-pointer hover:border-sr-accent/40 transition-colors">
            <input
              type="checkbox"
              checked={agreedDataProcessing}
              onChange={(e) => setAgreedDataProcessing(e.target.checked)}
              className="sr-only"
            />
            <div
              className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors mt-0.5 ${
                agreedDataProcessing
                  ? "bg-sr-brand border-sr-accent text-white"
                  : "border-sr-line bg-sr-canvas"
              }`}
            >
              {agreedDataProcessing && <Check size={14} className="stroke-[3]" />}
            </div>
            <div className="text-xs text-sr-ink leading-snug">
              <span className="font-semibold text-sr-ink">{t("Sensitive Health Data Consent (v1.2):")}</span> {" " + t("I explicitly consent to the encrypted storage of my injury and restriction history solely to tailor workout recommendations. I can withdraw my consent at any time in my profile settings.") + " "}
            </div>
          </label>
        </div>

        {/* Legal & version note */}
        <div className="mt-4 flex items-center gap-1.5 text-[11px] text-sr-muted">
          <AlertCircle size={13} className="text-sr-accent" />
          <span>{t("Recorded under Consent Protocol v1.2 with client timestamp.")}</span>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-3 rounded-2xl bg-sr-canvas border border-sr-line text-sm text-sr-muted font-medium hover:text-sr-ink transition-colors"
          >
            {t("Decline")}
          </button>
          <button
            type="button"
            disabled={!canProceed}
            onClick={onConsent}
            className={`flex-1 py-3 rounded-2xl text-sm font-semibold transition-all ${
              canProceed
                ? "bg-sr-brand text-white shadow-[0_0_20px_rgba(255,48,56,0.3)] active:scale-[0.98]"
                : "bg-sr-line/40 text-sr-muted/40 cursor-not-allowed"
            }`}
          >
            {t("Accept & Continue")}
          </button>
        </div>
      </div>
    </div>
  );
};
