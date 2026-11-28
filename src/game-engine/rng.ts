/** Gerador pseudoaleatório determinístico (mulberry32). Estado = um inteiro de 32 bits. */
export interface Rng {
  state: number;
}

export function createRng(seed: number): Rng {
  return { state: seed >>> 0 };
}

/** Número em [0, 1). Avança o estado. */
export function nextFloat(rng: Rng): number {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Inteiro em [min, max] (inclusive). */
export function nextInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(nextFloat(rng) * (max - min + 1));
}

/** Aproximação de normal (soma de 3 uniformes), média 0, desvio ~1. */
export function nextGaussian(rng: Rng): number {
  return (nextFloat(rng) + nextFloat(rng) + nextFloat(rng) - 1.5) * 2;
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(nextFloat(rng) * items.length)]!;
}
