/**
 * Least-recently-used cache with a fixed capacity.
 * - get(key): returns the value or undefined, and marks the key as most recently used.
 * - put(key, value): inserts or updates, marks the key as most recently used, and evicts the least recently
 *   used key when the cache would exceed its capacity.
 * - size: number of entries.
 * get and put should be O(1).
 */
export class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
  }

  get(key) {
    throw new Error('not implemented');
  }

  put(key, value) {
    throw new Error('not implemented');
  }

  get size() {
    throw new Error('not implemented');
  }
}
