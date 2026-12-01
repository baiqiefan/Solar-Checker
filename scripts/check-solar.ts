/**
 * Sanity check: annual PV yield per kWp from PVGIS-ERA5 for four Malaysian cities.
 * Expected for the Klang Valley: roughly 1,100–1,500 kWh/kWp/year (see PROJECT.md).
 *
 *   npm run check:solar
 */
import { hourCalendar, monthlyTotals } from '../src/engine/calendar'
import { PVGIS_DEFAULTS, fetchPvgisSeries, type SolarSeries } from '../src/engine/solar/pvgis'

const CITIES = [
  { name: 'Kuala Lumpur', lat: 3.139, lon: 101.687 },
  { name: 'George Town', lat: 5.4141, lon: 100.3288 },
  { name: 'Johor Bahru', lat: 1.4927, lon: 103.7414 },
  { name: 'Kota Kinabalu', lat: 5.9804, lon: 116.0735 },
]
const TILT = 10
const SOUTH = 180
const SANITY = { min: 1100, max: 1500 }

const fmt = (x: number) => x.toFixed(0).padStart(5)

async function get(lat: number, lon: number, azimuthDeg: number, from: number, to: number) {
  return fetchPvgisSeries(
    { lat, lon, tiltDeg: TILT, azimuthDeg, startYear: from, endYear: to },
    (url) => fetch(url),
  )
}

/** Average MYT clock hour (0–23) of peak generation, over the year. */
function peakHourMyt(s: SolarSeries): number {
  const cal = hourCalendar(s.weatherYear)
  const byHour = new Array<number>(24).fill(0)
  s.hourlyKwhPerKwp.forEach((v, i) => (byHour[cal[i].hour] += v))
  return byHour.indexOf(Math.max(...byHour))
}

async function main() {
  const { representativeFrom: from, representativeTo: to } = PVGIS_DEFAULTS
  console.log(
    `PVGIS-ERA5, tilt ${TILT}°, facing south, loss ${PVGIS_DEFAULTS.lossPct}%, mounting ${PVGIS_DEFAULTS.mounting}, years ${from}–${to}\n`,
  )
  let failures = 0
  for (const c of CITIES) {
    const t0 = Date.now()
    const s = await get(c.lat, c.lon, SOUTH, from, to)
    const ms = Date.now() - t0
    const vals = s.years.map((y) => y.annualKwhPerKwp)
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length
    const ok = s.annualKwhPerKwp >= SANITY.min && s.annualKwhPerKwp <= SANITY.max
    if (!ok) failures++
    console.log(
      `${c.name.padEnd(14)} representative ${s.weatherYear}: ${fmt(s.annualKwhPerKwp)} kWh/kWp  ` +
        `(mean ${fmt(mean)}, min ${fmt(Math.min(...vals))}, max ${fmt(Math.max(...vals))})  ` +
        `peak hour ${peakHourMyt(s)}:00 MYT  ${ok ? 'OK' : 'OUT OF RANGE'}  [${ms} ms]`,
    )
    console.log(
      '               by year: ' + s.years.map((y) => `${y.year} ${y.annualKwhPerKwp.toFixed(0)}`).join(', '),
    )
    console.log(
      '               by month: ' +
        monthlyTotals(s.hourlyKwhPerKwp)
          .map((x) => x.toFixed(0))
          .join(' '),
    )
  }

  // Azimuth convention check. At 3°N a shallow tilt hides direction, so use a steep 40° tilt:
  // east-facing must produce mostly before 13:00 MYT, west-facing mostly after;
  // north-facing must beat south-facing in June (sun is north of KL) and lose in December.
  console.log('\nAzimuth convention check, Kuala Lumpur 2023, tilt 40°:')
  const out: Record<string, { am: number; pm: number; jun: number; dec: number }> = {}
  for (const [name, az] of [['north', 0], ['east', 90], ['south', 180], ['west', 270]] as const) {
    const s = await fetchPvgisSeries(
      { lat: 3.139, lon: 101.687, tiltDeg: 40, azimuthDeg: az, startYear: 2023, endYear: 2023 },
      (url) => fetch(url),
    )
    const cal = hourCalendar(2023)
    const r = { am: 0, pm: 0, jun: 0, dec: 0 }
    s.hourlyKwhPerKwp.forEach((v, i) => {
      if (cal[i].hour < 13) r.am += v
      else r.pm += v
      if (cal[i].month === 6) r.jun += v
      if (cal[i].month === 12) r.dec += v
    })
    out[name] = r
    console.log(
      `  facing ${name.padEnd(5)} (${String(az).padStart(3)}°): ${fmt(s.annualKwhPerKwp)} kWh/kWp, ` +
        `before 13:00 ${fmt(r.am)}, after ${fmt(r.pm)}, Jun ${fmt(r.jun)}, Dec ${fmt(r.dec)}`,
    )
  }
  const azOk =
    out.east.am > out.east.pm &&
    out.west.pm > out.west.am &&
    out.north.jun > out.south.jun &&
    out.south.dec > out.north.dec
  console.log(`  convention ${azOk ? 'OK' : 'WRONG'}`)
  if (!azOk) failures++

  if (failures) {
    console.error(`\n${failures} check(s) failed`)
    process.exitCode = 1
  }
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
