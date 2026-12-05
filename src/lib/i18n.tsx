import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { shellMessages } from './locales/shell'
import { calculatorMessages } from './locales/calculator'
import { documentMessages } from './locales/document'
import { quoteMessages } from './locales/quote'
import { smartInputMessages } from './locales/smartInputs'

export type Language = 'en' | 'zh' | 'ms'
type Theme = 'light' | 'dark'
export type Translate = (message: string, values?: Record<string, string | number>) => string
export const locales = { en: 'en-MY', zh: 'zh-Hans-MY', ms: 'ms-MY' } as const
const messages: Record<string, readonly [string, string]> = Object.assign(Object.create(null), shellMessages, calculatorMessages, documentMessages, quoteMessages, smartInputMessages)
const languageKey = 'solar-checker:language'
const themeKey = 'solar-checker:theme'
const darkQuery = '(prefers-color-scheme: dark)'

export function translator(language: Language): Translate {
  return (message, values) => {
    const text = language === 'en' ? message : messages[message]?.[language === 'zh' ? 0 : 1] ?? message
    if (!values) return text
    return text.replace(/\{(\w+)\}/g, (token, key: string) => Object.hasOwn(values, key) ? String(values[key]) : token)
  }
}

function read(key: string) {
  try { return window.localStorage.getItem(key) } catch { return null }
}
function save(key: string, value: string) {
  try { window.localStorage.setItem(key, value) } catch { /* The current tab can still use its selection. */ }
}
function initialLanguage(): Language {
  const saved = read(languageKey)
  return saved === 'ms' || saved === 'zh' ? saved : 'en'
}
function initialOverride(): Theme | null {
  const saved = read(themeKey)
  return saved === 'light' || saved === 'dark' ? saved : null
}
function systemDark() {
  return typeof window !== 'undefined' && !!window.matchMedia?.(darkQuery).matches
}

interface Preferences {
  language: Language
  locale: string
  theme: Theme
  setLanguage: (language: Language) => void
  toggleTheme: () => void
  t: Translate
}
const PreferencesContext = createContext<Preferences>({
  language: 'en', locale: locales.en, theme: 'light', setLanguage: () => {}, toggleTheme: () => {}, t: translator('en'),
})

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState(initialLanguage)
  const [override, setOverride] = useState(initialOverride)
  const [dark, setDark] = useState(systemDark)
  const theme = override ?? (dark ? 'dark' : 'light')
  const t = useMemo(() => translator(language), [language])
  useEffect(() => {
    const media = window.matchMedia?.(darkQuery)
    const update = () => setDark(!!media?.matches)
    update()
    media?.addEventListener('change', update)
    return () => media?.removeEventListener('change', update)
  }, [])
  useLayoutEffect(() => {
    document.documentElement.lang = locales[language]
    document.documentElement.dataset.theme = theme
    document.title = 'Solar-Checker | ' + t('Household Solar Planner')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#10221c' : '#fbfaf5')
  }, [language, theme, t])
  function setLanguage(next: Language) {
    setLanguageState(next)
    save(languageKey, next)
  }
  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setOverride(next)
    save(themeKey, next)
  }
  return <PreferencesContext.Provider value={{ language, locale: locales[language], theme, setLanguage, toggleTheme, t }}>{children}</PreferencesContext.Provider>
}

export const useI18n = () => useContext(PreferencesContext)
