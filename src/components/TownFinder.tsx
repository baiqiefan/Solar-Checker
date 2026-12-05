import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { MapPin, Search } from 'lucide-react'
import { supportsCalculatorLocation, type CalculatorFormValues } from '../lib/calculatorForm'
import { matchedTown, searchTowns, townCoordinates, type Town } from '../lib/malaysiaTowns'
import { useI18n } from '../lib/i18n'

export default function TownFinder({ values, onChange }: { values: CalculatorFormValues; onChange: (v: CalculatorFormValues) => void }) {
  const { t } = useI18n()
  const id = useId()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const list = useRef<HTMLUListElement>(null)
  const results = searchTowns(query, t)
  const selected = matchedTown(values)
  const current = results[active]

  useEffect(() => {
    if (open && active >= 0) list.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  function choose(place: Town) {
    onChange({ ...values, ...townCoordinates(place) })
    setQuery('')
    setActive(-1)
    setOpen(false)
  }
  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') { setOpen(false); return }
    if (event.key === 'Enter' && open) {
      event.preventDefault()
      const place = current ?? (query.trim() && results.length === 1 ? results[0] : undefined)
      if (place) choose(place)
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      setActive(event.key === 'ArrowDown' ? Math.min(results.length - 1, active + 1)
        : active < 1 ? results.length - 1 : active - 1)
    }
  }
  return <div className="calc-full-width town-finder">
    <label htmlFor={id}>{t('Find a city or town')}</label>
    <div className="town-search">
      <Search size={18} aria-hidden="true" />
      <input id={id} type="text" role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open}
        aria-controls={id + '-list'} aria-activedescendant={open && current ? id + '-' + current.id : undefined} aria-describedby={id + '-hint'}
        value={query} placeholder={t('Search by town or state, e.g. Raub or Pahang')}
        onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={navigate}
        onChange={e => { setQuery(e.target.value); setOpen(true); setActive(-1) }} />
    </div>
    <div className="town-results" hidden={!open}>
      <ul id={id + '-list'} ref={list} role="listbox" aria-label={t('Matching towns')}>
        {results.map((place, index) => <li key={place.id} id={id + '-' + place.id} role="option"
          aria-selected={selected?.id === place.id} data-active={index === active}
          onMouseDown={e => e.preventDefault()} onClick={() => choose(place)}>
          <strong>{t(place.name)}</strong><span>{t(place.state)}</span>
          {!supportsCalculatorLocation(place.state) && <small>{t('Manual quote review only')}</small>}
        </li>)}
      </ul>
      {!results.length && <p role="status">{t('No matching town. You can enter the state and coordinates below.')}</p>}
    </div>
    <p id={id + '-hint'}>{t('Select a town for approximate centre coordinates, or enter your own below. No home address is needed.')}</p>
    {selected && <p className="selected-town" role="status"><MapPin size={16} aria-hidden="true" />{t('{town}, {state} · town centre', { town: t(selected.name), state: t(selected.state) })}</p>}
    {values.location && !supportsCalculatorLocation(values.location) && <p className="calc-error">{t('This model covers Peninsular Malaysia. You can still check a quotation manually.')}</p>}
    <small><a href={selected ? 'https://www.geonames.org/' + selected.id + '/' : 'https://www.geonames.org/export/'} target="_blank" rel="noreferrer">{t('Coordinate source: GeoNames')}</a></small>
  </div>
}
