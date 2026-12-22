"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { languageCookie, languageOf, languages, translator, type Language } from "@/lib/i18n";

const LanguageContext = createContext<{
  language: Language;
  changeLanguage: (language: Language) => void;
  t: ReturnType<typeof translator>;
} | null>(null);

export function LanguageProvider({ initial, children }: { initial: Language; children: ReactNode }) {
  const router = useRouter();
  const [language, setLanguage] = useState(initial);
  const value = useMemo(() => ({
    language,
    t: translator(language),
    changeLanguage(next: Language) {
      document.cookie = `${languageCookie}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
      document.documentElement.lang = next;
      setLanguage(next);
      router.refresh();
    },
  }), [language, router]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("LanguageProvider missing");
  return context;
}

export function LanguageSelect() {
  const { language, changeLanguage, t } = useLanguage();
  const [flag, name] = languages[language];
  return (
    <label className="language-select" title={name}>
      <span aria-hidden="true">{flag}</span>
      <span aria-hidden="true">{name}</span>
      <ChevronDown aria-hidden="true" size={14} />
      <select aria-label={t("Sprache")} value={language}
        onChange={(event) => changeLanguage(languageOf(event.target.value))}>
        {Object.entries(languages).map(([code, [icon, label]]) => (
          <option key={code} value={code} lang={code}>{icon} {label}</option>
        ))}
      </select>
    </label>
  );
}
