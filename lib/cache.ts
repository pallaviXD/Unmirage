import { createHash } from "node:crypto";
import { normalise } from "./gate";
import type { Point } from "./schema";

const MAX_CACHE_ENTRIES = 500;
const cache = new Map<string, Point[]>();

export function hashRequest(text: string): string {
  return createHash("sha256").update(normalise(text)).digest("hex");
}

export function getCachedPoints(text: string): Point[] | undefined {
  const key = hashRequest(text);
  const hit = cache.get(key);
  if (!hit) return undefined;
  // Refresh LRU order
  cache.delete(key);
  cache.set(key, hit);
  return hit;
}

export function setCachedPoints(text: string, points: Point[]): void {
  const key = hashRequest(text);
  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, points);
}

export function clearCache(): void {
  cache.clear();
}

export function getCacheStats(): { entries: number; maxEntries: number } {
  return {
    entries: cache.size,
    maxEntries: MAX_CACHE_ENTRIES,
  };
}
