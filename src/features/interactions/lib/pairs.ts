export interface Pair<T> {
  a: T;
  b: T;
  key: string;
}

/** Order-independent key for two ids: pairKey("b","a") === pairKey("a","b"). */
export function pairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
}

/**
 * Every unordered pair of distinct items (n·(n-1)/2). Items with duplicate ids
 * are collapsed so a medication is never paired with itself.
 */
export function generatePairs<T extends { id: string }>(items: readonly T[]): Pair<T>[] {
  const unique = [...new Map(items.map((item) => [item.id, item])).values()];
  const pairs: Pair<T>[] = [];
  for (let i = 0; i < unique.length; i += 1) {
    for (let j = i + 1; j < unique.length; j += 1) {
      const a = unique[i];
      const b = unique[j];
      if (a && b) pairs.push({ a, b, key: pairKey(a.id, b.id) });
    }
  }
  return pairs;
}

export function pairCount(n: number): number {
  return n < 2 ? 0 : (n * (n - 1)) / 2;
}
