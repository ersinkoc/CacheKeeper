/**
 * Regression tests for defects fixed after 1.3.2.
 * Each block reproduces a bug that existed in 1.3.2.
 */
import { describe, it, expect, vi } from 'vitest'
import { createCache } from '../../src/core/cache'
import { tieredPlugin } from '../../src/plugins/tiered'

const tiered = (l1MaxSize: number) =>
  createCache<string>({
    maxSize: l1MaxSize,
    checkInterval: 0,
    plugins: [
      tieredPlugin<string>({
        l1: { storage: 'memory', maxSize: l1MaxSize },
        l2: { storage: 'memory', maxSize: 100 },
      }),
    ],
  })

describe('regressions (1.3.2)', () => {
  describe('tieredPlugin keeps L2 in step with L1 invalidation', () => {
    it('clear() also empties L2', () => {
      const cache = tiered(10)
      cache.set('a', 'A')
      cache.clear()
      expect(cache.get('a')).toBeUndefined()
      cache.destroy()
    })

    it('a value promoted from L2 keeps its tags', () => {
      const cache = tiered(1)
      cache.set('a', 'A', { tags: ['t'] })
      cache.set('b', 'B') // evicts 'a' from L1
      expect(cache.get('a')).toBe('A') // promoted from L2
      expect(cache.getKeysByTag('t')).toEqual(['a'])
      expect(cache.invalidateByTag('t')).toBe(1)
      expect(cache.get('a')).toBeUndefined()
      cache.destroy()
    })
  })

  describe('maxSize must be at least 1', () => {
    it('createCache() rejects NaN, 0 and negative maxSize', () => {
      for (const maxSize of [NaN, 0, -1]) {
        expect(() => createCache({ maxSize, checkInterval: 0 })).toThrow(
          'maxSize must be at least 1'
        )
      }
    })

    it('resize(NaN) throws and keeps the entries', () => {
      const cache = createCache<number>({ maxSize: 3, checkInterval: 0 })
      cache.set('a', 1)
      cache.set('b', 2)
      expect(() => cache.resize(NaN)).toThrow('maxSize must be at least 1')
      expect(cache.size).toBe(2)
      cache.destroy()
    })
  })

  describe('checkInterval outside the timer range', () => {
    const prunesIn = (checkInterval: number, ms: number) => {
      vi.useFakeTimers()
      try {
        const cache = createCache<number>({ checkInterval, ttl: 1000 })
        const prune = vi.spyOn(cache, 'prune')
        vi.advanceTimersByTime(ms)
        cache.destroy()
        return prune.mock.calls.length
      } finally {
        vi.useRealTimers()
      }
    }

    it('an interval above 2^31 - 1 ms no longer prunes every millisecond', () => {
      expect(prunesIn(30 * 24 * 3600 * 1000, 1000)).toBe(0)
      expect(prunesIn(Infinity, 1000)).toBe(0)
    })

    it('such an interval is capped at the longest timer delay', () => {
      expect(prunesIn(Infinity, 2_147_483_647)).toBe(1)
    })

    it('NaN and negative intervals are rejected, 0 still disables pruning', () => {
      expect(() => createCache({ checkInterval: Number.NaN })).toThrow(
        'checkInterval must be a number of milliseconds >= 0 (0 disables pruning)'
      )
      expect(() => createCache({ checkInterval: -1 })).toThrow('checkInterval must be')
      expect(prunesIn(0, 10_000)).toBe(0)
      expect(prunesIn(60_000, 60_000)).toBe(1)
    })
  })
})
