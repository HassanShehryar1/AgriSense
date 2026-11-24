import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { strings } from './strings';
import type { Language, StringKey } from './strings';

type LanguageContextValue = {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: StringKey) => string;
  isUrdu: boolean;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Language>('en');

  const t = useCallback((key: StringKey): string => strings[lang][key], [lang]);

  const value = useMemo(
    () => ({ lang, setLang, t, isUrdu: lang === 'ur' }),
    [lang, t]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return ctx;
}