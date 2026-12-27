import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { interpolate } from './interpolate';
import { pickLanguage } from './pickLanguage';
import { strings } from './strings';
import type { Language, StringKey } from './strings';

const STORAGE_KEY = 'agrisense_language';

type LanguageContextValue = {
  lang: Language;
  // The user picks a language: remembered on this phone
  setLang: (lang: Language) => void;
  // The language saved on the account: only used until the user picks one
  setAccountLang: (lang: Language) => void;
  t: (key: StringKey) => string;
  // Same as t(), but fills {placeholders}: tf('archiveFieldBody', { name: 'Field 5' })
  tf: (key: StringKey, vars: Record<string, string | number>) => string;
  isUrdu: boolean;
  isRTL: boolean;
  textAlign: 'left' | 'right';
  rowDirection: 'row' | 'row-reverse';
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [chosen, setChosen] = useState<Language | null>(null);
  const [accountLang, setAccountLang] = useState<Language | null>(null);
  const lang = pickLanguage(chosen, accountLang);
  const [ready, setReady] = useState(false);

  // Restore the language the user chose last time
  useEffect(() => {
    let cancelled = false;
    SecureStore.getItemAsync(STORAGE_KEY)
      .then((saved) => {
        if (!cancelled && (saved === 'en' || saved === 'ur')) setChosen(saved);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setLang = useCallback((next: Language) => {
    setChosen(next);
    SecureStore.setItemAsync(STORAGE_KEY, next).catch(() => {});
  }, []);

  const t = useCallback((key: StringKey): string => strings[lang][key], [lang]);

  const tf = useCallback(
    (key: StringKey, vars: Record<string, string | number>): string =>
      interpolate(strings[lang][key], vars),
    [lang]
  );

  const value = useMemo<LanguageContextValue>(() => {
    const rtl = lang === 'ur';
    return {
      lang,
      setLang,
      setAccountLang,
      t,
      tf,
      isUrdu: rtl,
      isRTL: rtl,
      textAlign: rtl ? 'right' : 'left',
      rowDirection: rtl ? 'row-reverse' : 'row',
    };
  }, [lang, setLang, t, tf]);

  // Wait for the saved language so the app does not flash in the wrong language
  if (!ready) return null;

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