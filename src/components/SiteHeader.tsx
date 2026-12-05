import { useRef, useState } from 'react'
import { ChevronDown, Languages, Menu, Moon, Sun, X } from 'lucide-react'
import { useI18n, type Language } from '../lib/i18n'

const links = [
  { hash: '#calculator', text: 'Solar Calculator' },
  { hash: '#quote-checker', text: 'Quote Checker' },
  { hash: '#how-it-works', text: 'How It Works' },
]

function section(route: string) {
  if (['#bill-import', '#results'].includes(route)) return '#calculator'
  if (route.startsWith('#quote-')) return '#quote-checker'
  return route
}

export default function SiteHeader({ route }: { route: string }) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const { language, theme, setLanguage, toggleTheme, t } = useI18n()

  return (
    <header className="site-header" onKeyDown={event => {
      if (open && event.key === 'Escape') {
        setOpen(false)
        toggle.current?.focus()
      }
    }}>
      <div className="wrap header-row">
        <a className="brand" href="#home" aria-label={t('Solar-Checker home')} onClick={() => setOpen(false)}>
          <span className="brand-icon"><Sun size={24} strokeWidth={2} aria-hidden="true" /></span>
          Solar-Checker
        </a>
        <div className="site-preferences">
          <label className="language-control">
            <Languages size={18} aria-hidden="true" />
            <span className="language-short" aria-hidden="true">
              {{ en: 'EN', zh: '中文', ms: 'BM' }[language]} <ChevronDown size={13} />
            </span>
            <select aria-label={t('Language')} value={language} onChange={event => setLanguage(event.target.value as Language)}>
              <option value="en" lang="en">English</option>
              <option value="zh" lang="zh-Hans">中文</option>
              <option value="ms" lang="ms">Bahasa Melayu</option>
            </select>
          </label>
          <button className="theme-control" type="button" title={t('Dark mode')} aria-label={t('Dark mode')}
            aria-pressed={theme === 'dark'} onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
          </button>
        </div>
        <button className="menu-button" type="button" ref={toggle}
          aria-label={t(open ? 'Close navigation' : 'Open navigation')}
          aria-controls="site-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <nav id="site-navigation" aria-label={t('Main navigation')} className={open ? 'site-nav is-open' : 'site-nav'}>
          {links.map(({ hash, text }) => (
            <a key={hash} href={hash} onClick={() => setOpen(false)} aria-current={section(route) === hash ? 'location' : undefined}>
              {t(text)}
            </a>
          ))}
        </nav>
      </div>
    </header>
  )
}
