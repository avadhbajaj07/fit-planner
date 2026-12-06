"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { translate, type LanguageCode, type Translate } from "./messages";

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  localName: string;
  flag: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "en", name: "English", localName: "English", flag: "🇬🇧" },
  { code: "pt-PT", name: "Portuguese (Portugal)", localName: "Português (Portugal)", flag: "🇵🇹" },
  { code: "de", name: "German", localName: "Deutsch", flag: "🇩🇪" },
  { code: "fr", name: "French", localName: "Français", flag: "🇫🇷" },
  { code: "it", name: "Italian", localName: "Italiano", flag: "🇮🇹" }
];

interface LanguageContextType {
  currentLanguage: LanguageOption;
  t: Translate;
  setLanguage: (lang: LanguageOption) => void;
  isLanguageModalOpen: boolean;
  setIsLanguageModalOpen: (open: boolean) => void;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const LANG_STORAGE_KEY = "fit_planner_lang";

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [currentLanguage, setCurrentLanguage] = useState<LanguageOption>(SUPPORTED_LANGUAGES[0]);
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved) {
      const found = SUPPORTED_LANGUAGES.find((l) => l.code === (saved === "pt" ? "pt-PT" : saved));
      if (found) setCurrentLanguage(found);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = currentLanguage.code;
  }, [currentLanguage.code]);

  const setLanguage = (lang: LanguageOption) => {
    setCurrentLanguage(lang);
    localStorage.setItem(LANG_STORAGE_KEY, lang.code);
    setIsLanguageModalOpen(false);
  };

  const t = useCallback<Translate>(
    (message, ...values) => translate(currentLanguage.code, message, ...values),
    [currentLanguage.code],
  );

  return (
    <LanguageContext.Provider
      value={{
        currentLanguage,
        t,
        setLanguage,
        isLanguageModalOpen,
        setIsLanguageModalOpen
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
