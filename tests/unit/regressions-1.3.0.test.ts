/**
 * Regression tests for defects fixed after 1.3.0.
 * Each block reproduces a bug that existed in 1.3.0.
 */
import { describe, it, expect } from 'vitest'
import { createCache } from '../../src/core/cache'

const isPromise = (value: unknown): boolean =>
  !!value && typeof (value as { then?: unknown }).then === 'function'

describe('regressions (1.3.0)', () => {
  describe('async getOrSet()/memoize() return a promise on a cache hit', () => {
    it('async factory: hit is a promise of the cached value', async () => {
      const cache = createCache<number>()
      await cache.getOrSet('a', async () => 1)
      const hit = cache.getOrSet('a', async () => 2)
      expect(isPromise(hit)).toBe(true)
      await expect(hit.then((v) => v + 1)).resolves.toBe(2)
      cache.destroy()
    })

    it('promise-returning (non-async) factory: hit after an async miss is a promise', async () => {
      const cache = createCache<number>()
      await cache.getOrSet('b', () => Promise.resolve(3))
      const hit = cache.getOrSet('b', () => Promise.resolve(4))
      expect(isPromise(hit)).toBe(true)
      await expect(hit).resolves.toBe(3)
      cache.destroy()
    })

    it('async memoized function: repeated call returns a promise and does not re-run', async () => {
      const cache = createCache<number>()
      let calls = 0
      const double = cache.memoize(async (x: number) => {
        calls++
        return x * 2
      })
      await expect(double(2)).resolves.toBe(4)
      const hit = double(2)
      expect(isPromise(hit)).toBe(true)
      await expect(hit).resolves.toBe(4)
      expect(calls).toBe(1)
      cache.destroy()
    })

    it('async factory over a value written with set(): hit is a promise', async () => {
      const cache = createCache<number>()
      cache.set('c', 7)
      const hit = cache.getOrSet('c', async () => 8)
      expect(isPromise(hit)).toBe(true)
      await expect(hit).resolves.toBe(7)
      cache.destroy()
    })

    it('control: a synchronous factory still returns the raw value on a hit', () => {
      const cache = createCache<number>()
      expect(cache.getOrSet('d', () => 5)).toBe(5)
      expect(cache.getOrSet('d', () => 6)).toBe(5)
      cache.destroy()
    })

    it('set() after an async miss makes a sync-factory hit synchronous again', async () => {
      const cache = createCache<number>()
      await cache.getOrSet('e', async () => 1)
      cache.set('e', 9)
      expect(cache.getOrSet('e', () => 10)).toBe(9)
      cache.delete('e')
      await cache.getOrSet('e', async () => 1)
      cache.clear()
      expect(cache.getOrSet('e', () => 11)).toBe(11)
      cache.destroy()
    })
  })
})
