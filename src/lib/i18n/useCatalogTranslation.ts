"use client";

import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "./LanguageContext";
import { findTranslation, type LanguageCode } from "./messages";

type Catalog = "recipes" | "exercises";

export function useCatalogTranslation(catalog: Catalog) {
  const { currentLanguage } = useLanguage();
  const language = currentLanguage.code;
  const [dictionary, setDictionary] = useState<{
    language: LanguageCode;
    messages: Record<string, string>;
  }>();

  useEffect(() => {
    if (language === "en") return;
    const request = new AbortController();

    fetch(`/data/locales/${catalog}/${language}.json`, { signal: request.signal })
      .then(async (response) => {
        if (response.ok) {
          const messages = await response.json();
          if (!request.signal.aborted) setDictionary({ language, messages });
        }
      })
      .catch(() => {
        // Keep the original catalog readable if the translated file is unavailable.
      });

    return () => request.abort();
  }, [catalog, language]);

  return useCallback(
    (text: string): string => {
      const localTranslation = findTranslation(language, text);
      if (localTranslation !== undefined) return localTranslation;
      if (dictionary?.language === language && Object.hasOwn(dictionary.messages, text)) {
        return dictionary.messages[text];
      }
      return text;
    },
    [dictionary, language],
  );
}
