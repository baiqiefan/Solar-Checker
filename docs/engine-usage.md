# Using the engine from the website

```ts
import { runEngine } from '../engine/run'
import { adaptSimResult } from './solarAnalysis'

const url = new URL('https://solar-checker-five.vercel.app/api/solar')
url.search = new URLSearchParams({
  lat: String(input.lat), lon: String(input.lon),
  tilt: String(input.tiltDeg), azimuth: String(input.azimuthDeg),
}).toString()
const response = await fetch(url)
if (!response.ok) throw new Error('Solar data is unavailable')

const { result, supplement } = runEngine(input, await response.json())
return adaptSimResult(result, supplement)
```

- `input` is a `SimInput` (src/lib/types.ts). `monthlyKwh` needs 12 values, January to December.
- A first request for a location can take 8 to 35 seconds. Show a loading message.
- `runEngine` takes about a second. Run it once per form submission, not on every key press.
- It throws a readable error for bad input, and for homes outside Peninsular Malaysia.
- `null` means "cannot be worked out". Show it as unavailable, never as 0.
- The service only accepts calls from https://baiqiefan.github.io. Use `vercel dev` locally.

## One thing to check in the dashboard
`adaptSimResult` shows "Unavailable" instead of "No payback" while any constant is pending.
A few always are, so a system that never pays back shows "Unavailable". The engine already
returns `null` savings when it cannot work out an answer, so known savings with a `null`
payback means it does not pay back within the modeled years.
