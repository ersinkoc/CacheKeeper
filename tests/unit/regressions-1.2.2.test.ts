/**
 * Regression tests for defects fixed after 1.2.1.
 * Each block reproduces a bug that existed in 1.2.1.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createCache } from '../../src/core/cache'

describe('regressions (1.2.1)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('ttl 0', () => {
    it('setTTL(key, 0) removes the expiry like set(key, value, { ttl: 0 })', () => {
      const cache = createCache<number>({ checkInterval: 0 })
      cache.set('a', 1, { ttl: 100 })
      expect(cache.setTTL('a', 0)).toBe(true)
      expect(cache.getTTL('a')).toBeUndefined()
      vi.advanceTimersByTime(1000)
      expect(cache.get('a')).toBe(1)
      cache.destroy()
    })

    it('touch() does not expire an entry whose ttl is 0 or negative', () => {
      const cache = createCache<number>({ checkInterval: 0 })
      cache.set('n', 1, { ttl: -5 })
      cache.touch('n')
      expect(cache.get('n')).toBe(1)
      cache.destroy()
    })
  })

  describe('maxMemory', () => {
    it('restore() keeps the most recently used entries within maxMemory', () => {
      const source = createCache<string>({ checkInterval: 0 })
      for (let i = 0; i < 10; i++) {
        source.set(`k${i}`, 'x'.repeat(50)) // 100 bytes each
        vi.advanceTimersByTime(1)
      }
      const target = createCache<string>({ checkInterval: 0, maxMemory: 300 })
      target.restore(source.dump())
      expect(target.keys().sort()).toEqual(['k7', 'k8', 'k9'])
    })

    it('loading from storage respects maxMemory', () => {
      const writer = createCache<string>({ checkInterval: 0, storage: 'local', storageKey: 'mem' })
      for (let i = 0; i < 10; i++) writer.set(`k${i}`, 'x'.repeat(50))
      const reader = createCache<string>({
        checkInterval: 0,
        storage: 'local',
        storageKey: 'mem',
        maxMemory: 300,
      })
      expect(reader.memoryUsage).toBeLessThanOrEqual(300)
      expect(reader.size).toBe(3)
    })
  })

  describe('expired and destroyed caches', () => {
    it('setTTL() and touch() do not revive an expired entry that was not pruned yet', () => {
      const cache = createCache<number>({ checkInterval: 0 })
      cache.set('e', 1, { ttl: 100 })
      cache.set('t', 1, { ttl: 100 })
      vi.advanceTimersByTime(100)
      expect(cache.setTTL('e', 60_000)).toBe(false)
      expect(cache.touch('t')).toBe(false)
      expect(cache.keys()).toEqual([])
      cache.destroy()
    })

    it('mutating methods throw after destroy(), like set() and delete()', () => {
      const cache = createCache<number>({ checkInterval: 0 })
      cache.destroy()
      expect(() => cache.setTTL('a', 1)).toThrow('Cache has been destroyed')
      expect(() => cache.touch('a')).toThrow('Cache has been destroyed')
      expect(() => cache.addTags('a', ['t'])).toThrow('Cache has been destroyed')
      expect(() => cache.invalidateByTag('t')).toThrow('Cache has been destroyed')
      expect(() => cache.prune()).toThrow('Cache has been destroyed')
      expect(() => cache.resize(5)).toThrow('Cache has been destroyed')
    })
  })
})
