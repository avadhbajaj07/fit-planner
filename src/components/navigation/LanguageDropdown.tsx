"use client";

import Image from "next/image";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { SUPPORTED_LANGUAGES, useLanguage } from "@/lib/i18n/LanguageContext";
import type { LanguageCode } from "@/lib/i18n/messages";

const countryByLanguage: Record<LanguageCode, string> = {
  en: "gb",
  "pt-PT": "pt",
  de: "de",
  fr: "fr",
  it: "it",
};

function Flag({ language }: { language: LanguageCode }) {
  return (
    <Image
      src={`/images/flags/${countryByLanguage[language]}.png`}
      alt=""
      width={27}
      height={18}
      unoptimized
      className="h-[18px] w-[27px] shrink-0 rounded-[4px] object-contain ring-1 ring-black/10"
    />
  );
}

export function LanguageDropdown() {
  const { currentLanguage, setLanguage, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdown = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const optionsId = useId();

  useEffect(() => {
    if (!isOpen) return;

    function closeOnOutsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !dropdown.current?.contains(event.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePress);
  }, [isOpen]);

  return (
    <div
      ref={dropdown}
      className="sm:relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !isOpen) return;
        event.stopPropagation();
        setIsOpen(false);
        trigger.current?.focus();
      }}
    >
      <button
        ref={trigger}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={t("Choose Language")}
        aria-controls={optionsId}
        aria-expanded={isOpen}
        className="group inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-sr-line bg-sr-panel px-2.5 text-sm font-semibold text-sr-ink shadow-sm transition-colors hover:border-sr-accent/65 hover:bg-sr-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sr-accent aria-expanded:border-sr-accent/75 aria-expanded:bg-sr-accent/10 sm:gap-2.5 sm:px-3"
      >
        <Flag language={currentLanguage.code} />
        <span aria-hidden="true" className="hidden min-[380px]:inline sm:hidden">
          {currentLanguage.code.split("-")[0].toUpperCase()}
        </span>
        <span lang={currentLanguage.code} className="hidden sm:inline">
          {currentLanguage.localName}
        </span>
        <ChevronDown size={14} aria-hidden="true" className="text-sr-muted transition-transform group-aria-expanded:rotate-180" />
      </button>

      <div
        id={optionsId}
        role="group"
        aria-label={t("Choose Language")}
        hidden={!isOpen}
        className="absolute right-4 top-full z-10 mt-2 max-h-[calc(100dvh-5rem)] w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-sr-line bg-sr-panel p-2 shadow-xl sm:right-0 sm:mt-3.5"
      >
        {SUPPORTED_LANGUAGES.map((language) => {
          const selected = currentLanguage.code === language.code;

          return (
            <button
              key={language.code}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setLanguage(language);
                trigger.current?.focus();
                setIsOpen(false);
              }}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-sr-ink transition-colors hover:bg-sr-raised focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sr-accent aria-pressed:bg-sr-accent/10 aria-pressed:font-bold aria-pressed:text-sr-accent"
            >
              <Flag language={language.code} />
              <span lang={language.code} className="flex-1">{language.localName}</span>
              {selected && <Check size={16} className="shrink-0" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
