// The functions of `Math` that the language leaves to each browser to approximate, made
// of plus, minus, times, divide and square root alone, which every browser rounds the same.
// Two browsers of different makes then stay in one state. A page for two installs these
// before anything else runs. The formulas and constants are those of Sun's fdlibm, and the
// results are within a unit or two in the last place of the browser's own.

const HALF_PI_HIGH = 1.57079632673412561417;
const HALF_PI_LOW = 6.07710050650619224932e-11;
const FAR = 1e5; // past this, whole turns are taken off first
const TURN = Math.PI * 2;

function sineNear(x, rest) {
  const z = x * x;
  const v = z * x;
  const r = 8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06
    + z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10)));
  return x - ((z * (0.5 * rest - v * r) - rest) + v * 1.66666666666666324348e-01);
}

function cosineNear(x, rest) {
  const z = x * x;
  const r = z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05
    + z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11)))));
  const half = 0.5 * z;
  const w = 1 - half;
  return w + (((1 - w) - half) + (z * r - x * rest));
}

/** The sine of x plus `quarters` quarter turns. */
function wave(x, quarters) {
  if (!(Math.abs(x) < Infinity)) return NaN;
  const near = Math.abs(x) > FAR ? x % TURN : x;
  const n = Math.round(near / (Math.PI / 2));
  const whole = near - n * HALF_PI_HIGH;
  const low = n * HALF_PI_LOW;
  const angle = whole - low;
  const rest = (whole - angle) - low;
  switch ((n + quarters) & 3) {
    case 0: return sineNear(angle, rest);
    case 1: return cosineNear(angle, rest);
    case 2: return -sineNear(angle, rest);
    default: return -cosineNear(angle, rest);
  }
}

export const sin = (x) => (x === 0 ? x : wave(x, 0));
export const cos = (x) => wave(x, 1);

const ATAN_HIGH = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800];
const ATAN_LOW = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];

export function atan(value) {
  if (value !== value || value === 0) return value;
  let x = Math.abs(value);
  let part = -1;
  if (x >= 39 / 16) {
    part = 3;
    x = -1 / x;
  } else if (x >= 19 / 16) {
    part = 2;
    x = (x - 1.5) / (1 + 1.5 * x);
  } else if (x >= 11 / 16) {
    part = 1;
    x = (x - 1) / (x + 1);
  } else if (x >= 7 / 16) {
    part = 0;
    x = (2 * x - 1) / (2 + x);
  }
  const z = x * x;
  const w = z * z;
  const s1 = z * (3.33333333333329318027e-01 + w * (1.42857142725034663711e-01 + w * (9.09088713343650656196e-02
    + w * (6.66107313738753120669e-02 + w * (4.97687799461593236017e-02 + w * 1.62858201153657823623e-02)))));
  const s2 = w * (-1.99999999998764832476e-01 + w * (-1.11111104054623557880e-01 + w * (-7.69187620504482999495e-02
    + w * (-5.83357013379057348645e-02 + w * -3.65315727442169155270e-02))));
  const angle = part < 0 ? x - x * (s1 + s2) : ATAN_HIGH[part] - ((x * (s1 + s2) - ATAN_LOW[part]) - x);
  return value < 0 ? -angle : angle;
}

export function atan2(y, x) {
  if (x !== x || y !== y) return NaN;
  const behind = x < 0 || Object.is(x, -0);
  const below = y < 0 || Object.is(y, -0);
  let angle;
  if (y === 0) angle = behind ? Math.PI : 0;
  else if (x === 0) angle = Math.PI / 2;
  else if (Math.abs(x) === Infinity) angle = (Math.abs(y) === Infinity ? Math.PI / 4 : 0) * (behind ? 3 : 1) + (behind && Math.abs(y) !== Infinity ? Math.PI : 0);
  else {
    const slope = atan(Math.abs(y / x));
    angle = behind ? Math.PI - (slope - 1.2246467991473531772e-16) : slope;
  }
  return below ? -angle : angle;
}

export const acos = (x) => 2 * atan2(Math.sqrt(1 - x), Math.sqrt(1 + x));
export const asin = (x) => atan2(x, Math.sqrt((1 - x) * (1 + x)));
export const tan = (x) => sin(x) / cos(x);

/** Two to a whole power, by doubling or halving, which loses nothing. */
function twoTo(power) {
  let value = 1;
  const factor = power < 0 ? 0.5 : 2;
  for (let left = Math.abs(power); left > 0; left -= 1) value *= factor;
  return value;
}

const LN2_HIGH = 6.93147180369123816490e-01;
const LN2_LOW = 1.90821492927058770002e-10;

export function exp(x) {
  if (x !== x) return NaN;
  if (x > 709.78) return Infinity;
  if (x < -745.13) return 0;
  const power = Math.round(x / Math.LN2);
  const high = x - power * LN2_HIGH;
  const low = power * LN2_LOW;
  const r = high - low;
  const t = r * r;
  const c = r - t * (1.66666666666666019037e-01 + t * (-2.77777777770155933842e-03 + t * (6.61375632143793436117e-05
    + t * (-1.65339022054652515390e-06 + t * 4.13813679705723846039e-08))));
  return (1 - ((low - (r * c) / (2 - c)) - high)) * twoTo(power);
}

export function log(x) {
  if (!(x > 0)) return x === 0 ? -Infinity : NaN;
  if (x === Infinity) return x;
  let m = x;
  let power = 0;
  for (; m > Math.SQRT2; m /= 2) power += 1;
  for (; m < Math.SQRT1_2; m *= 2) power -= 1;
  const f = m - 1;
  const s = f / (2 + f);
  const z = s * s;
  const w = z * z;
  const t1 = w * (3.999999999940941908e-01 + w * (2.222219843214978396e-01 + w * 1.531383769920937332e-01));
  const t2 = z * (6.666666666666735130e-01 + w * (2.857142874366239149e-01 + w * (1.818357216161805012e-01
    + w * 1.479819860511658591e-01)));
  const half = 0.5 * f * f;
  return power * LN2_HIGH - ((half - (s * (half + t1 + t2) + power * LN2_LOW)) - f);
}

export function pow(base, power) {
  if (Number.isInteger(power) && Math.abs(power) <= 64) {
    let value = 1;
    for (let left = Math.abs(power); left > 0; left -= 1) value *= base;
    return power < 0 ? 1 / value : value;
  }
  if (base === 0) return power > 0 ? 0 : Infinity;
  if (base < 0) return Number.isInteger(power) ? (power % 2 ? -1 : 1) * exp(power * log(-base)) : NaN;
  return exp(power * log(base));
}

export function hypot(...values) {
  if (values.length === 2) return Math.sqrt(values[0] * values[0] + values[1] * values[1]);
  let sum = 0;
  for (const value of values) sum += value * value;
  return Math.sqrt(sum);
}

const EXACT = Object.freeze({ sin, cos, tan, atan, atan2, asin, acos, exp, log, pow, hypot });

/** Put these in the place of the browser's own, for the whole page. */
export function installExactMath(target = Math) {
  Object.assign(target, EXACT);
}

/** Whether every one of them is in place. */
export const hasExactMath = (target = Math) => Object.keys(EXACT).every((name) => target[name] === EXACT[name]);

/** With the browser's own, two different browsers come apart within a tenth of a second. */
export function needExactMath(target = Math) {
  if (!hasExactMath(target)) throw new Error('A game for two needs the exact Math: see net/firstOfAll.js');
}
