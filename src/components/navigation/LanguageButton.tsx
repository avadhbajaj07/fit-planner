"use client";

import { Globe } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export function LanguageButton({ compact = false }: { compact?: boolean }) {
  const { currentLanguage, setIsLanguageModalOpen, t } = useLanguage();

  return (
    <button
      type="button"
      onClick={() => setIsLanguageModalOpen(true)}
      aria-label={t("Choose Language")}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-2 text-sm text-sr-muted hover:text-sr-ink"
    >
      <Globe size={17} aria-hidden="true" />
      {!compact && (
        <>
          <span aria-hidden="true" className="hidden min-[380px]:inline sm:hidden">
            {currentLanguage.code.split("-")[0].toUpperCase()}
          </span>
          <span lang={currentLanguage.code} className="hidden sm:inline">
            {currentLanguage.localName}
          </span>
        </>
      )}
    </button>
  );
}
