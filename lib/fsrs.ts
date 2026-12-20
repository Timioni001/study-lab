// FSRS-5, the free spaced repetition scheduler (Ye et al.). It models two numbers per card:
// stability S (days until recall drops to 90%) and difficulty D (1 to 10).
// Pure functions, no dependencies, so it runs in the browser and in tests.

export const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const DECAY = -0.5;
const FACTOR = 19 / 81;
export const DEFAULT_RETENTION = 0.9;
export const MAX_INTERVAL = 36500;

/** FSRS rating: 1 again, 2 hard, 3 good, 4 easy. */
export type Rating = 1 | 2 | 3 | 4;

const clampD = (d: number) => Math.min(10, Math.max(1, d));

/** Chance of recall t days after the last review. */
export function retrievability(t: number, s: number): number {
  return Math.pow(1 + (FACTOR * Math.max(0, t)) / s, DECAY);
}

/** Days until recall falls to the target retention. */
export function intervalFor(s: number, retention = DEFAULT_RETENTION): number {
  const r = Math.min(0.99, Math.max(0.7, retention));
  const days = (s / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);
  return Math.min(MAX_INTERVAL, Math.max(1, Math.round(days)));
}

export const initStability = (g: Rating) => Math.max(0.1, W[g - 1]);
export const initDifficulty = (g: Rating) => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1);

export function nextDifficulty(d: number, g: Rating): number {
  const dd = d + (-W[6] * (g - 3)) * (10 - d) / 9;
  return clampD(W[7] * initDifficulty(4) + (1 - W[7]) * dd);
}

/** Stability after a successful recall at retrievability r. */
export function recallStability(d: number, s: number, r: number, g: Rating): number {
  const hard = g === 2 ? W[15] : 1;
  const easy = g === 4 ? W[16] : 1;
  return s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy);
}

/** Stability after a lapse. Never higher than before. */
export function forgetStability(d: number, s: number, r: number): number {
  return Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
}

/** Stability after another answer on the same day (learning and relearning steps). */
export function shortTermStability(s: number, g: Rating): number {
  return Math.max(0.1, s * Math.exp(W[17] * (g - 3 + W[18])));
}
