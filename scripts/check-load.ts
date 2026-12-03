/**
 * Sanity check for the usage model, offline, against a saved KL solar year.
 *   npm run check:load
 */
import { hourCalendar } from '../src/engine/calendar'
import { matchHourly, selfConsumptionRatio } from '../src/engine/energy'
import { buildHourlyLoad } from '../src/engine/load/profile'
import solar from '../tests/fixtures/solar-kl.json'

const monthlyKwh = new Array<number>(12).fill(600)
const cal = hourCalendar(solar.weatherYear)
console.log(`KL ${solar.weatherYear}, 600 kWh/month, 6 h night air-con`)
console.log('preset          scenario  use 06-18   solar used at home: 3 kWp / 5 kWp / 8 kWp')
for (const occupancy of ['out_weekdays', 'work_from_home', 'home_all_day'] as const) {
  for (const scenario of ['low', 'mid', 'high'] as const) {
    const load = buildHourlyLoad({ monthlyKwh, occupancy, airconNightHours: 6, year: solar.weatherYear, scenario })
    const day = load.reduce((a, v, i) => a + (cal[i].hour >= 6 && cal[i].hour < 18 ? v : 0), 0) / 7200
    const ratios = [3, 5, 8].map((k) =>
      `${(100 * selfConsumptionRatio(matchHourly(load, solar.hourlyKwhPerKwp, k))).toFixed(0)}%`.padStart(4),
    )
    console.log(`${occupancy.padEnd(15)} ${scenario.padEnd(9)} ${(day * 100).toFixed(0)}%         ${ratios.join(' / ')}`)
  }
}
