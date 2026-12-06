"use client";

import React, { useEffect, useRef } from "react";
import { Check, X, Globe } from "lucide-react";
import { useLanguage, SUPPORTED_LANGUAGES, LanguageOption } from "@/lib/i18n/LanguageContext";

export function LanguageModal() {
  const { t, currentLanguage, setLanguage, isLanguageModalOpen, setIsLanguageModalOpen } =
    useLanguage();

  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (isLanguageModalOpen && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
    }
  }, [isLanguageModalOpen]);

  if (!isLanguageModalOpen) return null;

  return (
    <dialog
      ref={dialog}
      onClose={() => setIsLanguageModalOpen(false)}
      aria-label={t("Choose Language")}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-3xl border border-sr-line bg-sr-panel p-5 text-sr-ink shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-center justify-between pb-3 border-b border-white/10 light:border-gray-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-sr-accent/15 text-sr-accent flex items-center justify-center">
            <Globe size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-sr-ink">{t("Choose Language")}</h3>
            <p className="text-[10px] text-sr-muted">
              {t("Select your preferred interface language")}
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label={t("Close")}
          onClick={() => dialog.current?.close()}
          className="p-1.5 rounded-full hover:bg-white/10 light:hover:bg-gray-100 text-sr-muted hover:text-white light:hover:text-black transition-colors"
        >
          <X size={16} />
        </button>
      </div>

      <div className="py-3 space-y-1 max-h-[320px] overflow-y-auto no-scrollbar">
        {SUPPORTED_LANGUAGES.map((lang: LanguageOption) => {
          const isSelected = currentLanguage.code === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => {
                dialog.current?.close();
                setLanguage(lang);
              }}
              aria-pressed={isSelected}
              className={`w-full flex items-center justify-between p-2.5 rounded-2xl text-xs transition-all ${
                isSelected
                  ? "bg-sr-accent/15 text-sr-accent font-bold border border-sr-accent/40"
                  : "hover:bg-white/5 light:hover:bg-gray-100 text-[#E0E0E0] light:text-gray-700"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-base">{lang.flag}</span>
                <div className="text-left">
                  <span lang={lang.code} className="block font-semibold text-sr-ink">
                    {lang.localName}
                  </span>
                  <span className="block text-[10px] text-sr-muted">
                    {lang.name}
                  </span>
                </div>
              </div>
              {isSelected && (
                <div className="w-5 h-5 rounded-full bg-sr-brand text-white flex items-center justify-center font-bold">
                  <Check size={12} strokeWidth={3} />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </dialog>
  );
}
