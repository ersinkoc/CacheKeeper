/**
 * Regression tests for defects fixed after 1.2.0.
 * Each block reproduces a bug that existed in 1.2.0.
 */
import { describe, it, expect, vi } from 'vitest'
import { createCache } from '../../src/core/cache'

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => (resolve = res))
  return { promise, resolve }
}

describe('regressions (1.2.0)', () => {
  describe('getOrSet() result arriving after a newer write', () => {
    it('does not overwrite a value set while the factory was running', async () => {
      const cache = createCache<string>({ checkInterval: 0 })
      const gate = deferred<string>()
      const pending = cache.getOrSet('k', () => gate.promise)
      cache.set('k', 'newer')
      gate.resolve('older')
      await expect(pending).resolves.toBe('older')
      expect(cache.get('k')).toBe('newer')
      cache.destroy()
    })

    it('does not repopulate a key cleared while the factory was running', async () => {
      const cache = createCache<string>({ checkInterval: 0 })
      const gate = deferred<string>()
      const pending = cache.getOrSet('k', () => gate.promise)
      cache.clear()
      gate.resolve('older')
      await pending
      expect(cache.has('k')).toBe(false)
      cache.destroy()
    })

    it('starts a new factory after delete() instead of joining the outdated one', async () => {
      const cache = createCache<string>({ checkInterval: 0 })
      const gate = deferred<string>()
      void cache.getOrSet('k', () => gate.promise)
      cache.delete('k')
      const fresh = cache.getOrSet('k', async () => 'fresh')
      gate.resolve('older')
      await expect(fresh).resolves.toBe('fresh')
      expect(cache.get('k')).toBe('fresh')
      cache.destroy()
    })

    it('still stores an uncontested result', async () => {
      const cache = createCache<string>({ checkInterval: 0 })
      const gate = deferred<string>()
      const pending = cache.getOrSet('k', () => gate.promise)
      cache.set('other', 'x')
      gate.resolve('loaded')
      await pending
      expect(cache.get('k')).toBe('loaded')
      cache.destroy()
    })
  })

  describe('restore()', () => {
    it('keeps the most recently used entries within maxSize', () => {
      vi.useFakeTimers()
      try {
        const source = createCache<number>({ checkInterval: 0 })
        for (let i = 0; i < 10; i++) {
          source.set(`k${i}`, i)
          vi.advanceTimersByTime(1)
        }
        source.get('k0')

        const target = createCache<number>({ checkInterval: 0, maxSize: 3 })
        target.restore(source.dump())
        expect(target.keys().sort()).toEqual(['k0', 'k8', 'k9'])
      } finally {
        vi.useRealTimers()
      }
    })

    it('does not share entries between the cache and the dump', () => {
      const cache = createCache<number>({ checkInterval: 0 })
      cache.set('a', 1, { tags: ['t1'] })
      const snapshot = cache.dump()
      cache.addTags('a', ['t2'])
      expect(snapshot.entries[0]?.tags).toEqual(['t1'])

      const target = createCache<number>({ checkInterval: 0 })
      target.restore(snapshot)
      target.addTags('a', ['t3'])
      expect(snapshot.entries[0]?.tags).toEqual(['t1'])
    })
  })
})
