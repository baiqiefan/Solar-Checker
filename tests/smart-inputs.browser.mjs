// Run with Node 24 after npm run build. CHROME_PATH can point to a Chromium executable.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { preview } from 'vite'

// This function runs inside a temporary same-origin browser test page.
async function checkForm() {
  const frame = document.querySelector('iframe')
  const doc = () => frame.contentDocument
  const input = name => doc().getElementById(name)
  const button = label => [...doc().querySelectorAll('button, a')].find(el => el.textContent.trim() === label && el.getClientRects().length)
  const has = text => doc().body?.innerText.includes(text)
  async function waitFor(check, description) {
    for (let i = 0; i < 250; i++) {
      if (check()) return
      await new Promise(resolve => setTimeout(resolve, 20))
    }
    throw Error(description)
  }
  async function press(label) {
    await waitFor(() => button(label), 'Missing control: ' + label)
    button(label).click()
  }
  function setValue(el, value) {
    const win = frame.contentWindow
    const select = el.tagName === 'SELECT'
    const prototype = select ? win.HTMLSelectElement.prototype : win.HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(el, value)
    el.dispatchEvent(new win.Event(select ? 'change' : 'input', { bubbles: true }))
  }
  async function review() {
    await waitFor(() => doc().querySelector('.calc-review'), 'Expected calculator review')
  }

  await waitFor(() => input('month0'), 'Calculator failed to open under the Pages base path')
  setValue(input('month0'), '600')
  setValue(input('month1'), '760')
  await press('Fill Missing Months Using Average')
  await press('Cancel')
  if (input('month2').value) throw Error('Cancelled estimation modified a blank month')
  await press('Fill Missing Months Using Average')
  await press('Fill blank months')
  await waitFor(() => has('2 actual · 10 estimated'), 'Source counts after estimation')
  setValue(input('month2'), '701')
  await press('Undo average fill')
  if (input('month2').value !== '701' || input('month3').value !== '') throw Error('Undo lost a user edit')
  await press('Try Example Data')
  await press('Cancel')
  if (input('month0').value !== '600') throw Error('Cancelled example replaced existing inputs')
  await press('Try Example Data')
  await press('Load synthetic example')
  await review()
  await waitFor(() => has('12 synthetic'), 'Missing synthetic source label')
  const session = () => JSON.parse(frame.contentWindow.sessionStorage.getItem('solar-checker:calculator:v1'))
  const before = JSON.stringify(session().values)
  setValue(doc().querySelector('.language-control select'), 'zh')
  const previousTheme = doc().documentElement.dataset.theme
  doc().querySelector('.theme-control').click()
  await waitFor(() => doc().documentElement.lang.startsWith('zh') && doc().documentElement.dataset.theme !== previousTheme, 'Language or theme did not switch')
  const theme = doc().documentElement.dataset.theme
  const previousDocument = doc()
  frame.contentWindow.location.reload()
  await waitFor(() => doc() !== previousDocument && input('calc-stage-heading') && doc().documentElement.lang.startsWith('zh'), 'Reload lost preferences')
  await review()
  if (theme !== doc().documentElement.dataset.theme || session().step !== 4 || before !== JSON.stringify(session().values)) {
    throw Error('Reload changed the editable example, step or theme')
  }
  setValue(doc().querySelector('.language-control select'), 'ms')
  await waitFor(() => doc().documentElement.lang.startsWith('ms'), 'Malay language selection')
  setValue(doc().querySelector('.language-control select'), 'en')
  await press('Back')
  await waitFor(() => input('azimuthDeg'), 'Roof inputs did not open')
  doc().querySelector('[data-point="2"]').click()
  await waitFor(() => input('azimuthDeg')?.value === '90', 'East must set a 90 degree bearing')
  setValue(input('azimuthDeg'), '112.5')
  await waitFor(() => doc().querySelector('[data-bearing="112.5"]'), 'Compass must follow a custom angle')
  await press('30°')
  setValue(input('tiltDeg'), '77.5')
  await waitFor(() => doc().querySelector('[data-tilt="77.5"]') && doc().querySelector('[type=range]').value === '77.5', 'Tilt controls out of sync')
  await press('Clear Example & Start My Own Analysis')
  await press('Clear and start again')
  await waitFor(() => input('month0')?.value === '' && session().step === 1, 'Clear must open a fresh calculator')
  const town = doc().querySelector('[role=combobox]')
  town.focus()
  setValue(town, 'Raub')
  await new Promise(resolve => setTimeout(resolve, 50))
  if (doc().activeElement !== town || town.getAttribute('aria-expanded') !== 'true') throw Error('Clearing the form stole focus from the town search')
}

const route = '/Solar-Checker/__test-smart-inputs'
const body = `<!doctype html><html><head><title>Solar-Checker browser regression</title></head><body>
  <output id="status"></output><iframe title="Calculator test" src="/Solar-Checker/#calculator"></iframe>
  <script type="module">try { await (${checkForm.toString()})(); document.querySelector('output').dataset.result = 'passed' }
  catch (error) { document.querySelector('output').textContent = error.message }</script></body></html>`
const chrome = process.env.CHROME_PATH || ({
  win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
}[process.platform] ?? 'google-chrome')
const profile = await mkdtemp(path.join(tmpdir(), 'solar-smart-inputs-'))
let server
try {
  server = await preview({
    base: '/Solar-Checker/', logLevel: 'silent', preview: { host: '127.0.0.1', port: 0 },
    plugins: [{ name: 'browser-test-page', configurePreviewServer(instance) {
      instance.middlewares.use((req, res, next) => {
        if (req.url !== route) return next()
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.end(body)
      })
    } }],
  })
  const { port } = server.httpServer.address()
  const { stdout } = await promisify(execFile)(chrome, ['--headless', '--disable-gpu', '--no-first-run',
    '--disable-extensions', '--disable-background-networking', '--user-data-dir=' + profile, '--dump-dom',
    '--virtual-time-budget=30000', 'http://127.0.0.1:' + port + route], { windowsHide: true, timeout: 60000 })
  assert.match(stdout, /<output id="status" data-result="passed">/, stdout.match(/<output[^>]*>(.*?)<\/output>/s)?.[1] || 'No browser test result')
  console.log('Passed browser regression for estimates, overwrite confirmation, persistence, three languages, theme, compass, tilt and clearing.')
} finally {
  if (server) await server.close()
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
}
