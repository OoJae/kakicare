/**
 * FNV-1a 32-bit — deterministic canned-data selection for mocks.
 * Same input always yields the same output; different inputs exercise
 * different canned entries. Never Math.random() in a mock.
 */
export function fnv1a(data: Buffer): number {
  let hash = 0x811c9dc5;
  for (const byte of data) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}
