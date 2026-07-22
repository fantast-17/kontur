export function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value))
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1)
}

export function clamp100(value: number): number {
  return clamp(value, 0, 100)
}

/** Deterministic-ish RNG with optional seed mutation via state.rngSeed */
export function createRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0x100000000
  }
}

export function roll(chance: number, rng: () => number): boolean {
  return rng() < clamp01(chance)
}

export function pick<T>(items: T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)]!
}

export function uid(prefix: string, rng: () => number): string {
  return `${prefix}_${Math.floor(rng() * 1e9).toString(36)}`
}

export function avg(nums: number[]): number {
  if (nums.length === 0) return 0
  return nums.reduce((a, b) => a + b, 0) / nums.length
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by)
}
