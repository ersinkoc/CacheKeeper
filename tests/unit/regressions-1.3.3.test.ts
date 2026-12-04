/**
 * Regression tests for defects fixed after 1.3.3.
 * Each block reproduces a bug that existed in 1.3.3.
 */
import { describe, it, expect, afterEach } from 'vitest'
import { createCache } from '../../src/core/cache'
import { tieredPlugin } from '../../src/plugins/tiered'

const tiered = (l1MaxSize: number, l2Storage: 'memory' | 'local' = 'memory') =>
  createCache<string>({
    maxSize: l1MaxSize,
    checkInterval: 0,
    plugins: [
      tieredPlugin<string>({
        l1: { storage: 'memory', maxSize: l1MaxSize },
        l2: { storage: l2Storage, maxSize: 100 },
      }),
    ],
  })

describe('regressions (1.3.3)', () => {
  describe('tieredPlugin: invalidateByTag() reaches entries that are only in L2', () => {
    afterEach(() => localStorage.clear())

    it('an entry evicted from L1', () => {
      const cache = tiered(1)
      cache.set('a', 'A', { tags: ['t'] })
      cache.set('b', 'B', { tags: ['u'] }) // evicts 'a' from L1, L2 keeps it
      expect(cache.invalidateByTag('t')).toBe(1)
      expect(cache.get('a')).toBeUndefined()
      expect(cache.get('b')).toBe('B')
      cache.destroy()
    })

    it('an entry persisted in L2 by an earlier session', () => {
      const first = tiered(10, 'local')
      first.set('p', 'P', { tags: ['t'] })
      first.set('q', 'Q', { tags: ['other'] })
      first.destroy() // keeps the persisted L2 entries

      const second = tiered(10, 'local')
      expect(second.invalidateByTag(['t'])).toBe(1)
      expect(second.get('p')).toBeUndefined()
      second.destroy()

      const third = tiered(10, 'local')
      expect(third.get('p')).toBeUndefined()
      expect(third.get('q')).toBe('Q')
      third.destroy()
    })
  })

  describe('tieredPlugin: addTags() / removeTags() also update the L2 copy', () => {
    afterEach(() => localStorage.clear())

    it('after the entry was evicted from L1', () => {
      const cache = tiered(1)
      cache.set('a', 'A', { tags: ['old'] })
      expect(cache.addTags('a', ['new'])).toBe(true)
      expect(cache.removeTags('a', ['old'])).toBe(true)
      cache.set('b', 'B') // evicts 'a' from L1, L2 keeps it
      expect(cache.invalidateByTag('old')).toBe(0)
      expect(cache.get('a')).toBe('A') // promoted back with the current tags
      expect(cache.getTags('a')).toEqual(['new'])
      expect(cache.invalidateByTag('new')).toBe(1)
      expect(cache.get('a')).toBeUndefined()
      expect(cache.addTags('missing', ['x'])).toBe(false)
      cache.destroy()
    })

    it('in persisted L2 storage', () => {
      const first = tiered(10, 'local')
      first.set('p', 'P', { tags: ['old'] })
      first.addTags('p', ['new'])
      first.removeTags('p', ['old'])
      first.destroy()

      const second = tiered(10, 'local')
      expect(second.invalidateByTag('old')).toBe(0)
      expect(second.invalidateByTag('new')).toBe(1)
      expect(second.get('p')).toBeUndefined()
      second.destroy()
    })
  })
})
