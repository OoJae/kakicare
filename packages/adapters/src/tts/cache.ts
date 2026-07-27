/**
 * Minimal LRU with entry-count AND byte-size bounds (no deps). Map insertion
 * order: refresh on get via delete+set; evict oldest first.
 */
export class LruCache<V> {
  private readonly map = new Map<string, V>();
  private bytes = 0;

  constructor(
    private readonly maxEntries: number,
    private readonly maxBytes: number,
    private readonly sizeOf: (value: V) => number,
  ) {}

  get(key: string): V | undefined {
    const value = this.map.get(key);
    if (value === undefined) return undefined;
    this.map.delete(key);
    this.map.set(key, value); // refresh recency
    return value;
  }

  set(key: string, value: V): void {
    const existing = this.map.get(key);
    if (existing !== undefined) {
      this.bytes -= this.sizeOf(existing);
      this.map.delete(key);
    }
    this.map.set(key, value);
    this.bytes += this.sizeOf(value);
    while (
      (this.map.size > this.maxEntries || this.bytes > this.maxBytes) &&
      this.map.size > 1
    ) {
      const oldest = this.map.keys().next().value as string;
      const evicted = this.map.get(oldest)!;
      this.bytes -= this.sizeOf(evicted);
      this.map.delete(oldest);
    }
  }

  get size(): number {
    return this.map.size;
  }
}
