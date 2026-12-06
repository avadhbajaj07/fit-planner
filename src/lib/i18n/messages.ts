import de from "./messages/de.json";
import fr from "./messages/fr.json";
import it from "./messages/it.json";
import ptPT from "./messages/pt-PT.json";

export const LANGUAGE_CODES = ["en", "pt-PT", "de", "fr", "it"] as const;
export type LanguageCode = (typeof LANGUAGE_CODES)[number];

export function isLanguageCode(value: unknown): value is LanguageCode {
  return LANGUAGE_CODES.some((code) => code === value);
}
export type Translate = (message: string | null | undefined, ...values: unknown[]) => string;

const dictionaries: Record<Exclude<LanguageCode, "en">, Record<string, string>> = {
  "pt-PT": ptPT,
  de,
  fr,
  it,
};

export function findTranslation(language: LanguageCode, message: string): string | undefined {
  const dictionary = language === "en" ? undefined : dictionaries[language];
  return dictionary && Object.hasOwn(dictionary, message) ? dictionary[message] : undefined;
}

export function translate(language: LanguageCode, message: string | null | undefined, ...values: unknown[]): string {
  if (!message) return "";

  const template = findTranslation(language, message) ?? message;
  return template.replace(/\{(\d+)\}/g, (token, index) => {
    const value = values[Number(index)];
    return value === undefined ? token : String(value);
  });
}
