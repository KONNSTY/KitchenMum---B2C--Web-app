import enAdditional from "./en-additional.json";
import en from "./en.json";
import id from "./id.json";
import ja from "./ja.json";
import zh from "./zh-CN.json";
import fr from "./fr.json";
import es from "./es.json";

export const languages = {
  en: ["🇺🇸", "English"],
  de: ["🇩🇪", "Deutsch"],
  id: ["🇮🇩", "Bahasa Indonesia"],
  ja: ["🇯🇵", "日本語"],
  "zh-CN": ["🇨🇳", "简体中文"],
  fr: ["🇫🇷", "Français"],
  es: ["🇪🇸", "Español"],
} as const;
export type Language = keyof typeof languages;
export const languageCookie = "km-language";
export function languageOf(value?: string): Language {
  return value && Object.hasOwn(languages, value) ? value as Language : "de";
}

const dictionaries: Record<Language, Record<string, string>> = { de: {}, en: { ...enAdditional, ...en }, id, ja, "zh-CN": zh, fr, es };
export function translator(language: Language) {
  const messages = dictionaries[language];
  return (source: string) => {
    const key = source.trim().replace(/\s+/g, " ");
    return Object.hasOwn(messages, key) ? messages[key] : source;
  };
}
