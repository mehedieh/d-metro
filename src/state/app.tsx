import { getLocales } from 'expo-localization';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { bn, en, type Strings } from '@/i18n/strings';
import { dark, fonts, light, type Palette } from '@/theme/tokens';
import { useStore } from './store';
import type { Lang, Localized } from '@/core';
import { loc as locFn } from '@/core';

type Path<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : T[K] extends object ? Path<T[K], `${P}${K}.`> : never;
}[keyof T & string];
export type StringKey = Path<Strings>;

interface AppContext {
  lang: Lang;
  colors: Palette;
  isDark: boolean;
  font: { regular: string; medium: string; semibold: string; bold: string };
  t(key: StringKey, vars?: Record<string, string | number>): string;
  loc(text: Localized | undefined | null): string;
}

const Ctx = createContext<AppContext | null>(null);

function lookup(dict: Strings, key: string): string {
  const v = key.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), dict);
  return typeof v === 'string' ? v : key;
}

export function deviceLang(): Lang {
  try {
    return getLocales()[0]?.languageCode === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const storedLang = useStore((s) => s.lang);
  const themePref = useStore((s) => s.theme);
  const scheme = useColorScheme();
  const lang: Lang = storedLang ?? deviceLang();
  const isDark = themePref === 'system' ? scheme === 'dark' : themePref === 'dark';

  const value = useMemo<AppContext>(() => {
    const dict = lang === 'bn' ? bn : en;
    return {
      lang,
      isDark,
      colors: isDark ? dark : light,
      font: fonts[lang],
      t(key, vars) {
        let s = lookup(dict, key);
        if (s === key) s = lookup(en, key);
        if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
        return s;
      },
      loc: (text) => locFn(text, lang),
    };
  }, [lang, isDark]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppContext {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}
