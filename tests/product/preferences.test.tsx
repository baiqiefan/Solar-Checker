import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { translator } from '../../src/lib/i18n'

afterEach(() => vi.unstubAllGlobals())

describe('display preferences', () => {
  it.each([
    ['en', 'Know Your Real', 'Dark mode'],
    ['zh', '算一算，你家用太阳能', '深色模式'],
    ['ms', 'Ketahui penjimatan', 'Mod gelap'],
  ])('restores %s without needing network access', (language, heading, themeLabel) => {
    vi.stubGlobal('window', { localStorage: { getItem: (key: string) => key.endsWith(':language') ? language : 'dark' } })
    const html = renderToStaticMarkup(<App />)
    expect(html).toContain(heading)
    expect(html).toContain('aria-label="' + themeLabel + '" aria-pressed="true"')
    expect(html).toContain('Bahasa Melayu')
    expect(html).toContain('中文')
  })

  it('works in English if preference storage is blocked', () => {
    vi.stubGlobal('window', { get localStorage() { throw new Error('Storage unavailable') } })
    expect(renderToStaticMarkup(<App />)).toContain('Check My Solar Savings')
  })

  it('preserves interpolated values and only expands explicit placeholders', () => {
    const t = translator('zh')
    expect(t('{value}', { value: 'Example Solar $& {name}' })).toBe('Example Solar $& {name}')
    expect(t('不存在的字段')).toBe('不存在的字段')
  })
})
