"use client";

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
          Health Data & Medical Consent
        </h3>
        <p className="text-sm text-sr-muted mt-2 leading-relaxed">
          In order to adapt your workout program to any previous injuries, physical restrictions, or dietary needs, FIT Planner processes sensitive health data under GDPR & Swiss FADP standards.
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
                  ? "bg-sr-accent border-sr-accent text-sr-canvas"
                  : "border-sr-line bg-sr-canvas"
              }`}
            >
              {agreedMedical && <Check size={14} className="stroke-[3]" />}
            </div>
            <div className="text-xs text-sr-ink leading-snug">
              <span className="font-semibold text-white">Medical Disclaimer:</span> I understand FIT Planner provides personalized fitness guidance and is <span className="text-[#FFB020]">not medical advice</span>. I will consult a doctor prior to beginning any new exercise routine.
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
                  ? "bg-sr-accent border-sr-accent text-sr-canvas"
                  : "border-sr-line bg-sr-canvas"
              }`}
            >
              {agreedDataProcessing && <Check size={14} className="stroke-[3]" />}
            </div>
            <div className="text-xs text-sr-ink leading-snug">
              <span className="font-semibold text-white">Sensitive Health Data Consent (v1.2):</span> I explicitly consent to the encrypted storage of my injury and restriction history solely to calibrate safe workout recommendations. I can withdraw this at any time in Profile settings.
            </div>
          </label>
        </div>

        {/* Legal & version note */}
        <div className="mt-4 flex items-center gap-1.5 text-[11px] text-sr-muted">
          <AlertCircle size={13} className="text-sr-accent" />
          <span>Recorded under Consent Protocol v1.2 with client timestamp.</span>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-3 rounded-2xl bg-sr-canvas border border-sr-line text-sm text-sr-muted font-medium hover:text-sr-ink transition-colors"
          >
            Decline
          </button>
          <button
            type="button"
            disabled={!canProceed}
            onClick={onConsent}
            className={`flex-1 py-3 rounded-2xl text-sm font-semibold transition-all ${
              canProceed
                ? "bg-sr-accent text-sr-canvas shadow-[0_0_20px_rgba(40,218,204,0.3)] active:scale-[0.98]"
                : "bg-sr-line/40 text-sr-muted/40 cursor-not-allowed"
            }`}
          >
            Accept & Continue
          </button>
        </div>
      </div>
    </div>
  );
};
