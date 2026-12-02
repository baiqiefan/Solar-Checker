import { useRef, useState } from 'react'
import { MapPin, Menu, Sun, X } from 'lucide-react'

const links = [
  { hash: '#calculator', text: 'Solar Calculator' },
  { hash: '#quote-checker', text: 'Quote Checker' },
  { hash: '#how-it-works', text: 'How It Works' },
]

export default function SiteHeader({ route }: { route: string }) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)

  function closeMenu() {
    setOpen(false)
    toggle.current?.focus()
  }

  return (
    <header className="site-header" onKeyDown={event => {
      if (open && event.key === 'Escape') closeMenu()
    }}>
      <div className="wrap header-row">
        <a className="brand" href="#home" aria-label="Solar-Checker home" onClick={() => setOpen(false)}>
          <span className="brand-icon"><Sun size={24} strokeWidth={2} aria-hidden="true" /></span>
          Solar-Checker
        </a>
        <button className="menu-button" type="button" ref={toggle}
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-controls="site-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <nav id="site-navigation" aria-label="Main navigation" className={open ? 'site-nav is-open' : 'site-nav'}>
          {links.map(({ hash, text }) => (
            <a key={hash} href={hash} onClick={() => setOpen(false)}
              aria-current={route === hash || (route.startsWith('#quote-') && hash === '#quote-checker') || (route === '#results' && hash === '#calculator') ? 'location' : undefined}>
              {text}
            </a>
          ))}
        </nav>
        <span className="header-location"><MapPin size={16} aria-hidden="true" /> Malaysia</span>
      </div>
    </header>
  )
}
