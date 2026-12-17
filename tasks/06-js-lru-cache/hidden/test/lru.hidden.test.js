import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LRUCache } from '../src/lru.js';

test('evicts the least recently used', () => {
  const c = new LRUCache(2);
  c.put('a', 1); c.put('b', 2); c.put('c', 3);
  assert.equal(c.get('a'), undefined);
  assert.equal(c.size, 2);
});
test('get refreshes recency', () => {
  const c = new LRUCache(2);
  c.put('a', 1); c.put('b', 2); c.get('a'); c.put('c', 3);
  assert.equal(c.get('a'), 1);
  assert.equal(c.get('b'), undefined);
});
test('put on existing key updates and refreshes', () => {
  const c = new LRUCache(2);
  c.put('a', 1); c.put('b', 2); c.put('a', 10); c.put('c', 3);
  assert.equal(c.get('a'), 10);
  assert.equal(c.get('b'), undefined);
  assert.equal(c.size, 2);
});
test('capacity one', () => {
  const c = new LRUCache(1);
  c.put('a', 1); c.put('b', 2);
  assert.equal(c.get('a'), undefined);
  assert.equal(c.get('b'), 2);
});
