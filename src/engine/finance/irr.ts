// Split a double into high and low parts (Dekker's product error calculation).
function highPart(value: number): number {
  const shifted = (2 ** 27 + 1) * value
  return shifted - (shifted - value)
}

/** Compensated Horner evaluation distinguishes two nearby roots from a single tangent root. */
function evaluate(coefficients: number[], x: number) {
  let value = 0
  let correction = 0
  let magnitude = 0
  const xHigh = highPart(x)
  const xLow = x - xHigh
  for (let i = coefficients.length - 1; i >= 0; i--) {
    const high = highPart(value)
    const low = value - high
    const product = value * x
    const productError = ((high * xHigh - product) + high * xLow + low * xHigh) + low * xLow
    value = product + coefficients[i]
    const added = value - product
    const sumError = (product - (value - added)) + (coefficients[i] - added)
    correction = correction * x + productError + sumError
    magnitude = magnitude * x + Math.abs(coefficients[i])
  }
  return { value: value + correction, magnitude }
}

function bisect(c: number[], lo: number, hi: number, leftSign: number): number {
  let mid = (lo + hi) / 2
  while (mid > lo && mid < hi) {
    const sign = Math.sign(evaluate(c, mid).value)
    if (sign === 0) break
    if (sign === leftSign) lo = mid
    else hi = mid
    mid = (lo + hi) / 2
  }
  return mid
}

/** Distinct roots in (0, 1]. Between successive turning points the polynomial is monotone. */
function unitRoots(c: number[]): number[] {
  const changes = c.filter(a => a !== 0).map(Math.sign)
    .filter((sign, i, signs) => i > 0 && sign !== signs[i - 1]).length
  if (changes === 0) return []
  const turning = changes === 1 ? [] : unitRoots(c.slice(1).map((a, i) => a * (i + 1)))
  const roots: number[] = []
  let left = 0
  let leftSign = Math.sign(c.find(a => a !== 0)!)
  for (const right of [...turning.filter(x => x < 1), 1]) {
    const { value, magnitude } = evaluate(c, right)
    // A repeated root can touch zero at a turning point without changing sign.
    const tolerance = (c.length * Number.EPSILON) ** 2 * magnitude
    const sign = Math.abs(value) <= tolerance ? 0 : Math.sign(value)
    if (sign === 0) roots.push(right)
    else if (leftSign * sign < 0) roots.push(bisect(c, left, right, leftSign))
    left = right
    leftSign = sign
  }
  return roots
}

/** Solve NPV = 0 on both sides of 0% without imposing a rate ceiling. */
export function uniqueIrrPct(flows: readonly number[]): number | null {
  const largest = flows.reduce((max, cash) => Math.max(max, Math.abs(cash)), 0)
  if (largest === 0) return null
  // Power-of-two scaling preserves the coefficients' precision.
  const scale = 2 ** Math.min(1023, Math.floor(Math.log2(largest)))
  const c = flows.map(cash => cash / scale)
  // x = 1/(1+r) for gains. Reverse the polynomial to use x = 1+r for losses.
  const gains = unitRoots(c).map(x => (1 / x - 1) * 100)
  const losses = unitRoots(c.reverse()).filter(x => x < 1).map(x => (x - 1) * 100)
  const rates = [...gains, ...losses]
  return rates.length === 1 && Number.isFinite(rates[0]) ? rates[0] : null
}
