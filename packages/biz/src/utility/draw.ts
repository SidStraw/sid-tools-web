/** Fair random drawing from a pasted list of entrants. */

export type DrawMode = 'unique' | 'weighted' | 'raw';

/** Comparison key: full-width → half-width, case-folded, leading @ and spaces removed. */
export function nameKey(name: string): string {
  return name.normalize('NFKC').trim().replace(/^@+/, '').replace(/\s+/g, ' ').toLowerCase();
}

export interface Entrant {
  name: string;
  /** Number of tickets (lines) this person has in the pool. */
  tickets: number;
}

/**
 * Builds the pool. "unique" gives everyone one ticket, "weighted" one ticket
 * per line (e.g. per comment), "raw" keeps every line as a separate entrant.
 */
export function buildPool(text: string, mode: DrawMode): Entrant[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (mode === 'raw') return lines.map((name) => ({ name, tickets: 1 }));
  const byKey = new Map<string, Entrant>();
  for (const line of lines) {
    const key = nameKey(line);
    if (!key) continue;
    const found = byKey.get(key);
    if (found) found.tickets += mode === 'weighted' ? 1 : 0;
    else byKey.set(key, { name: line.replace(/^@+/, '').trim(), tickets: 1 });
  }
  return [...byKey.values()];
}

/** Returns a uniform integer in [0, max) from a 32-bit random source, without modulo bias. */
export function uniformInt(max: number, random32: () => number): number {
  if (!Number.isInteger(max) || max <= 0 || max > 2 ** 32) throw new RangeError(`Bad range ${max}`);
  const limit = 2 ** 32 - (2 ** 32 % max);
  for (;;) {
    const value = random32();
    if (value < limit) return value % max;
  }
}

/** crypto.getRandomValues as a 32-bit source. */
export function cryptoRandom32(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}

/**
 * Draws winners one by one; each winner leaves the pool with all their tickets,
 * so nobody wins twice.
 */
export function drawWinners(
  pool: readonly Entrant[],
  count: number,
  random32 = cryptoRandom32,
): Entrant[] {
  const remaining = [...pool];
  const winners: Entrant[] = [];
  while (winners.length < count && remaining.length) {
    const total = remaining.reduce((n, e) => n + e.tickets, 0);
    let ticket = uniformInt(total, random32);
    const index = remaining.findIndex((e) => (ticket -= e.tickets) < 0);
    winners.push(remaining.splice(index, 1)[0]!);
  }
  return winners;
}
