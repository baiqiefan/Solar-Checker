import { MapPin, Sun } from 'lucide-react'

export default function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-10">
        <a href="./" className="inline-flex items-center gap-2.5 rounded-sm text-xl font-bold tracking-tight">
          <span className="grid size-9 place-items-center rounded-lg bg-ink text-sun">
            <Sun size={23} aria-hidden="true" />
          </span>
          Solar-Checker
        </a>
        <span className="inline-flex items-center gap-1.5 text-sm text-muted">
          <MapPin size={16} aria-hidden="true" />
          Malaysia
        </span>
      </div>
    </header>
  )
}
