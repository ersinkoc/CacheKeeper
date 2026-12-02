/**
 * Regression tests for defects fixed in 1.1.0.
 * Each block reproduces a bug that existed in 1.0.0.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createCache } from '../../src/core/cache'
import { createMemoryStorage, createLocalStorage, indexedDBStorage } from '../../src/storage'
import { tieredPlugin, loggingPlugin, compressionPlugin } from '../../src/plugins'
import type { CachePlugin, StorageAdapter } from '../../src/types'

describe('regressions', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('expiration timer', () => {
    it('does not keep a Node.js process alive', () => {
      vi.useRealTimers()
      const cache = createCache({ ttl: 1000 })
      const timer = (cache as unknown as { expirationTimer: { hasRef?: () => boolean } | null })
        .expirationTimer
      expect(timer).not.toBeNull()
      if (typeof timer?.hasRef === 'function') {
        expect(timer.hasRef()).toBe(false)
      }
      cache.destroy()
    })
  })

  describe('LRU recency within the same millisecond', () => {
    it('evicts the least recently used entry even when timestamps tie', () => {
      // Fake timers freeze Date.now(), so every operation shares one timestamp.
      const cache = createCache<number>({ maxSize: 3, strategy: 'lru', checkInterval: 0 })
      cache.set('a', 1)
      cache.set('b', 2)
      cache.set('c', 3)
      cache.get('a') // a is now the most recently used

      cache.set('d', 4)

      expect(cache.has('a')).toBe(true)
      expect(cache.has('b')).toBe(false)
      expect(cache.keys().sort()).toEqual(['a', 'c', 'd'])
      cache.destroy()
    })

    it('keeps FIFO order by insertion even when timestamps tie', () => {
      const cache = createCache<number>({ maxSize: 3, strategy: 'fifo', checkInterval: 0 })
      cache.set('a', 1)
      cache.set('b', 2)
      cache.set('c', 3)
      cache.get('a')

      cache.set('d', 4)

      expect(cache.has('a')).toBe(false)
      expect(cache.keys()).toEqual(['b', 'c', 'd'])
      cache.destroy()
    })

    it('resize() evicts in recency order', () => {
      const cache = createCache<number>({ maxSize: 10, checkInterval: 0 })
      cache.set('a', 1)
      cache.set('b', 2)
      cache.set('c', 3)
      cache.get('a')

      expect(cache.resize(2)).toBe(1)
      expect(cache.keys().sort()).toEqual(['a', 'c'])
      cache.destroy()
    })
  })

  describe('getOrSet stampede protection', () => {
    it('runs an async factory once for concurrent callers', async () => {
      const cache = createCache<number>({ checkInterval: 0 })
      const factory = vi.fn(async () => {
        await Promise.resolve()
        return 42
      })

      const results = await Promise.all([
        cache.getOrSet('k', factory),
        cache.getOrSet('k', factory),
        cache.getOrSet('k', factory),
      ])

      expect(results).toEqual([42, 42, 42])
      expect(factory).toHaveBeenCalledTimes(1)
      cache.destroy()
    })

    it('shares a rejection with every waiting caller and retries afterwards', async () => {
      const cache = createCache<number>({ checkInterval: 0 })
      const failing = vi.fn(async () => {
        await Promise.resolve()
        throw new Error('boom')
      })

      const settled = await Promise.allSettled([
        cache.getOrSet('k', failing),
        cache.getOrSet('k', failing),
      ])
      expect(settled.map((r) => r.status)).toEqual(['rejected', 'rejected'])
      expect(failing).toHaveBeenCalledTimes(1)

      await expect(cache.getOrSet('k', async () => 7)).resolves.toBe(7)
      expect(cache.get('k')).toBe(7)
      cache.destroy()
    })

    it('memoize() deduplicates concurrent async calls', async () => {
      const cache = createCache({ checkInterval: 0 })
      const fn = vi.fn(async (id: number) => {
        await Promise.resolve()
        return id * 2
      })
      const memoized = cache.memoize(fn)

      const results = await Promise.all([memoized(1), memoized(1), memoized(1)])
      expect(results).toEqual([2, 2, 2])
      expect(fn).toHaveBeenCalledTimes(1)
      cache.destroy()
    })
  })

  describe('stale-while-revalidate', () => {
    it('is fresh again after a background revalidation', async () => {
      const cache = createCache<string>({
        strategy: 'swr',
        staleTime: 1000,
        ttl: 60000,
        checkInterval: 0,
      })
      const fetcher = vi.fn(async () => 'v')

      await cache.getOrSet('k', fetcher)
      vi.advanceTimersByTime(1500)
      expect(cache.isStale('k')).toBe(true)

      await cache.getOrSet('k', fetcher) // returns stale value, revalidates in background
      await vi.advanceTimersByTimeAsync(0)
      expect(fetcher).toHaveBeenCalledTimes(2)
      expect(cache.isStale('k')).toBe(false)

      // A fresh entry must not trigger another fetch
      await cache.getOrSet('k', fetcher)
      await vi.advanceTimersByTimeAsync(0)
      expect(fetcher).toHaveBeenCalledTimes(2)
      cache.destroy()
    })

    it('runs a single background revalidation for concurrent stale reads', async () => {
      const cache = createCache<string>({ staleTime: 1000, checkInterval: 0 })
      let release!: (value: string) => void
      const fetcher = vi.fn(() => new Promise<string>((resolve) => (release = resolve)))

      cache.set('k', 'old')
      vi.advanceTimersByTime(1500)

      expect(cache.getOrSet('k', fetcher)).toBe('old')
      expect(cache.getOrSet('k', fetcher)).toBe('old')
      expect(cache.getOrSet('k', fetcher)).toBe('old')
      expect(fetcher).toHaveBeenCalledTimes(1)

      release('new')
      await vi.advanceTimersByTimeAsync(0)
      expect(cache.get('k')).toBe('new')
      cache.destroy()
    })

    it('touch() keeps the configured stale window after an update', () => {
      const cache = createCache<string>({ staleTime: 1000, checkInterval: 0 })
      cache.set('k', 'a')
      vi.advanceTimersByTime(5000)
      cache.set('k', 'b')
      cache.touch('k')
      vi.advanceTimersByTime(500)
      expect(cache.isStale('k')).toBe(false)
      vi.advanceTimersByTime(600)
      expect(cache.isStale('k')).toBe(true)
      cache.destroy()
    })

    it('honours the documented revalidateTime option', () => {
      const cache = createCache<string>({
        strategy: 'swr',
        staleTime: 1000,
        revalidateTime: 5000,
        checkInterval: 0,
      })
      cache.set('k', 'v')
      vi.advanceTimersByTime(2000)
      expect(cache.get('k')).toBe('v')
      expect(cache.isStale('k')).toBe(true)
      vi.advanceTimersByTime(3000)
      expect(cache.get('k')).toBeUndefined()
      cache.destroy()
    })
  })

  describe('memoize keys', () => {
    it('does not share results between different memoized functions', () => {
      const cache = createCache({ checkInterval: 0 })
      const double = cache.memoize((n: number) => n * 2)
      const square = cache.memoize((n: number) => n * n)

      expect(double(3)).toBe(6)
      expect(square(3)).toBe(9)
      cache.destroy()
    })

    it('distinguishes argument types and boundaries', () => {
      const cache = createCache({ checkInterval: 0 })
      const describeArgs = cache.memoize((...args: unknown[]) =>
        args.map((a) => typeof a).join(',')
      )

      expect(describeArgs(1)).toBe('number')
      expect(describeArgs('1')).toBe('string')
      expect(describeArgs('a:b')).toBe('string')
      expect(describeArgs('a', 'b')).toBe('string,string')
      expect(describeArgs(null)).toBe('object')
      expect(describeArgs(undefined)).toBe('undefined')
      cache.destroy()
    })
  })

  describe('plugin afterGet on a miss', () => {
    it('lets the tiered plugin serve and promote L2 values after L1 eviction', () => {
      const cache = createCache<string>({
        maxSize: 2,
        checkInterval: 0,
        plugins: [
          tieredPlugin<string>({
            l1: { storage: 'memory', maxSize: 2 },
            l2: { storage: 'memory', maxSize: 100 },
          }),
        ],
      })
      cache.set('a', '1')
      cache.set('b', '2')
      cache.set('c', '3') // evicts "a" from L1, it stays in L2

      expect(cache.has('a')).toBe(false)
      expect(cache.get('a')).toBe('1')
      expect(cache.has('a')).toBe(true) // promoted back to L1
      cache.destroy()
    })

    it('lets the logging plugin report misses', () => {
      const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }
      const cache = createCache({
        checkInterval: 0,
        plugins: [loggingPlugin({ level: 'debug', logger })],
      })
      cache.get('missing')
      expect(logger.debug).toHaveBeenCalledWith('[Cache] MISS missing')
      cache.destroy()
    })
  })

  describe('prune()', () => {
    it('counts only entries that were actually removed', () => {
      const keep: CachePlugin = { name: 'keep', beforeDelete: (key) => key !== 'pinned' }
      const cache = createCache({ checkInterval: 0, plugins: [keep] })
      cache.set('pinned', 1, { ttl: 10 })
      cache.set('other', 2, { ttl: 10 })
      vi.advanceTimersByTime(20)
      expect(cache.prune()).toBe(1)
      cache.destroy()
    })
  })

  describe('compression plugin', () => {
    it('round-trips strings that contain the run marker character', () => {
      const cache = createCache<string>({
        checkInterval: 0,
        plugins: [compressionPlugin({ threshold: 10 })],
      })
      const value = `${'a'.repeat(500)}\u0001\u0002xyz${'b'.repeat(500)}`
      cache.set('k', value)
      expect(cache.get('k')).toBe(value)
      cache.destroy()
    })
  })

  describe('storage option', () => {
    it('writes entries through to a storage adapter and hydrates a new cache from it', () => {
      const storage = createMemoryStorage()
      const first = createCache<{ id: number }>({ storage, checkInterval: 0 })
      first.set('user:1', { id: 1 }, { tags: ['users'] })
      first.set('user:2', { id: 2 })
      first.delete('user:2')
      expect(storage.keys()).toEqual(['user:1'])
      first.destroy()

      const second = createCache<{ id: number }>({ storage, checkInterval: 0 })
      expect(second.get('user:1')).toEqual({ id: 1 })
      expect(second.getKeysByTag('users')).toEqual(['user:1'])
      expect(second.has('user:2')).toBe(false)
      second.destroy()
    })

    it("persists to localStorage with storage: 'local' and storageKey", () => {
      const cache = createCache<string>({
        storage: 'local',
        storageKey: 'my-app',
        checkInterval: 0,
      })
      cache.set('token', 'abc')
      expect(localStorage.getItem('my-app:token')).toContain('abc')
      cache.clear()
      expect(localStorage.getItem('my-app:token')).toBeNull()
      cache.destroy()
    })

    it('skips expired and corrupt persisted entries during hydration', () => {
      const storage = createLocalStorage('t:')
      const first = createCache<string>({ storage, checkInterval: 0 })
      first.set('short', 'x', { ttl: 100 })
      first.set('long', 'y', { ttl: 100000 })
      first.destroy()
      localStorage.setItem('t:broken', '{not json')

      vi.advanceTimersByTime(200)
      const second = createCache<string>({ storage, checkInterval: 0 })
      expect(second.keys()).toEqual(['long'])
      expect(localStorage.getItem('t:short')).toBeNull()
      expect(localStorage.getItem('t:broken')).toBeNull()
      second.destroy()
    })

    it('evicts and expires entries from storage too', () => {
      const storage = createMemoryStorage()
      const cache = createCache<number>({ storage, maxSize: 2, checkInterval: 0 })
      cache.set('a', 1)
      cache.set('b', 2)
      cache.set('c', 3)
      cache.set('t', 4, { ttl: 10 })
      vi.advanceTimersByTime(20)
      cache.prune()
      expect(storage.keys()).toEqual(['c'])
      cache.destroy()
    })

    it('reports storage failures without breaking the in-memory cache', () => {
      const onStorageError = vi.fn()
      const broken: StorageAdapter = {
        ...createMemoryStorage(),
        keys: () => [],
        set: () => {
          throw new Error('quota')
        },
      }
      const cache = createCache<string>({ storage: broken, onStorageError, checkInterval: 0 })
      cache.set('k', 'v')
      expect(cache.get('k')).toBe('v')
      expect(onStorageError).toHaveBeenCalledWith(expect.any(Error), { operation: 'set', key: 'k' })
      cache.destroy()
    })

    it('hydrates from an async adapter (IndexedDB) and exposes ready()', async () => {
      vi.useRealTimers()
      const storage = indexedDBStorage({ dbName: `regression-${Date.now()}`, storeName: 'cache' })
      const first = createCache<string>({ storage, checkInterval: 0 })
      await first.ready()
      first.set('k', 'persisted')
      first.destroy()

      await vi.waitFor(async () => expect(await storage.get('k')).not.toBeNull())

      const second = createCache<string>({ storage, checkInterval: 0 })
      second.set('local', 'wins')
      await second.ready()
      expect(second.get('k')).toBe('persisted')
      expect(second.get('local')).toBe('wins')
      second.destroy()
    })

    it('does not resurrect keys written, deleted or cleared during async hydration', async () => {
      vi.useRealTimers()
      const backing = createMemoryStorage()
      const seed = createCache<string>({ storage: backing, checkInterval: 0 })
      seed.set('deleted', 'old')
      seed.set('overwritten', 'old')
      seed.set('kept', 'old')
      seed.destroy()

      const asyncAdapter: StorageAdapter = {
        get: async (key) => backing.get(key),
        set: async (key, value) => backing.set(key, value),
        delete: async (key) => backing.delete(key),
        clear: async () => backing.clear(),
        keys: async () => backing.keys(),
        has: async (key) => backing.has(key),
        size: async () => backing.size(),
      }

      const cache = createCache<string>({ storage: asyncAdapter, checkInterval: 0 })
      expect(cache.delete('deleted')).toBe(false)
      cache.set('overwritten', 'new')
      await cache.ready()
      expect(cache.get('deleted')).toBeUndefined()
      expect(cache.get('overwritten')).toBe('new')
      expect(cache.get('kept')).toBe('old')
      expect(backing.has('deleted')).toBe(false)
      cache.destroy()

      const cleared = createCache<string>({ storage: asyncAdapter, checkInterval: 0 })
      cleared.clear()
      await cleared.ready()
      expect(cleared.size).toBe(0)
      cleared.destroy()
    })

    it('hydrates adapters with synchronous keys() and asynchronous get()', async () => {
      vi.useRealTimers()
      const backing = createMemoryStorage()
      const seed = createCache<string>({ storage: backing, maxSize: 5, checkInterval: 0 })
      seed.set('a', '1')
      seed.set('b', '2')
      seed.set('c', '3')
      seed.destroy()

      const mixed: StorageAdapter = {
        ...backing,
        keys: () => backing.keys(),
        get: async (key) => backing.get(key),
      }
      Object.assign(mixed, {
        set: (k: string, v: string) => backing.set(k, v),
        delete: (k: string) => backing.delete(k),
      })
      const cache = createCache<string>({ storage: mixed, maxSize: 2, checkInterval: 0 })
      await cache.ready()
      expect(cache.size).toBe(2)
      cache.destroy()
    })

    it('reports failing keys(), get(), async writes and unserializable values', async () => {
      vi.useRealTimers()
      const onStorageError = vi.fn()

      createCache({
        storage: {
          ...createMemoryStorage(),
          keys: () => {
            throw new Error('keys')
          },
        },
        onStorageError,
        checkInterval: 0,
      }).destroy()
      expect(onStorageError).toHaveBeenLastCalledWith(expect.any(Error), { operation: 'keys' })

      const asyncKeysFail = createCache({
        storage: { ...createMemoryStorage(), keys: () => Promise.reject(new Error('keys')) },
        onStorageError,
        checkInterval: 0,
      })
      await asyncKeysFail.ready()
      expect(onStorageError).toHaveBeenLastCalledWith(expect.any(Error), { operation: 'keys' })
      asyncKeysFail.destroy()

      const getFails = createCache({
        storage: {
          ...createMemoryStorage(),
          keys: () => ['x', 'y'],
          get: (key: string) => {
            if (key === 'x') throw new Error('get')
            return Promise.reject(new Error('get'))
          },
        },
        onStorageError,
        checkInterval: 0,
      })
      await getFails.ready()
      expect(onStorageError).toHaveBeenCalledWith(expect.any(Error), { operation: 'get', key: 'x' })
      expect(onStorageError).toHaveBeenCalledWith(expect.any(Error), { operation: 'get', key: 'y' })
      getFails.destroy()

      const asyncWriteFails = createCache({
        storage: { ...createMemoryStorage(), set: () => Promise.reject(new Error('set')) },
        onStorageError,
        checkInterval: 0,
      })
      asyncWriteFails.set('k', 1)
      await vi.waitFor(() =>
        expect(onStorageError).toHaveBeenLastCalledWith(expect.any(Error), {
          operation: 'set',
          key: 'k',
        })
      )
      asyncWriteFails.destroy()

      const unserializable = createCache({
        storage: createMemoryStorage(),
        onStorageError,
        checkInterval: 0,
      })
      unserializable.set('big', 1n)
      expect(unserializable.get('big')).toBe(1n)
      expect(onStorageError).toHaveBeenLastCalledWith(expect.any(TypeError), {
        operation: 'set',
        key: 'big',
      })
      unserializable.destroy()
    })

    it('warns on storage failures when no onStorageError handler is set', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const cache = createCache({
        storage: {
          ...createMemoryStorage(),
          delete: () => {
            throw new Error('delete')
          },
        },
        checkInterval: 0,
      })
      cache.set('k', 1)
      cache.delete('k')
      expect(warn).toHaveBeenCalledWith('[cachekeeper] storage delete failed', expect.any(Error))
      warn.mockRestore()
      cache.destroy()
    })

    it('does not write to storage for the default memory cache', () => {
      const cache = createCache({ storage: 'memory', checkInterval: 0 })
      cache.set('k', 1)
      expect(localStorage.setItem).not.toHaveBeenCalled()
      cache.destroy()
    })

    it('persists to sessionStorage with the default prefix', () => {
      const cache = createCache({ storage: 'session', checkInterval: 0 })
      cache.set('k', 1)
      expect(sessionStorage.getItem('cache:k')).not.toBeNull()
      cache.destroy()
    })

    it('restore() writes restored entries to storage', () => {
      const source = createCache<number>({ checkInterval: 0 })
      source.set('a', 1)
      const storage = createMemoryStorage()
      const target = createCache<number>({ storage, checkInterval: 0 })
      target.restore(source.dump())
      expect(storage.keys()).toEqual(['a'])
      source.destroy()
      target.destroy()
    })
  })

  describe('getOrSet edge cases', () => {
    it('ignores a failing synchronous revalidation and serves the stale value', () => {
      const cache = createCache<string>({ staleTime: 10, checkInterval: 0 })
      cache.set('k', 'stale')
      vi.advanceTimersByTime(20)
      expect(
        cache.getOrSet('k', () => {
          throw new Error('boom')
        })
      ).toBe('stale')
      cache.destroy()
    })

    it('does not write a result that settles after destroy()', async () => {
      const cache = createCache<number>({ checkInterval: 0 })
      let release!: (value: number) => void
      const pending = cache.getOrSet(
        'k',
        () => new Promise<number>((resolve) => (release = resolve))
      )
      cache.destroy()
      release(1)
      await expect(pending).resolves.toBe(1)
    })
  })

  describe('maxMemory', () => {
    it('does not count the replaced value or evict the key being updated', () => {
      const cache = createCache<string>({ maxMemory: 100, checkInterval: 0 })
      cache.set('a', 'x'.repeat(20)) // 40 bytes
      cache.set('b', 'x'.repeat(20)) // 40 bytes
      cache.set('a', 'x'.repeat(30)) // 60 bytes replaces 40: 100 total, fits
      expect(cache.keys().sort()).toEqual(['a', 'b'])
      cache.set('b', 'x'.repeat(25)) // 50 bytes: evicts "a" (LRU), keeps "b"
      expect(cache.keys()).toEqual(['b'])
      cache.destroy()
    })
  })

  describe('expiration checker', () => {
    it('prunes expired entries in the background', () => {
      const cache = createCache({ checkInterval: 100 })
      cache.set('k', 1, { ttl: 50 })
      vi.advanceTimersByTime(100)
      expect(cache.keys()).toEqual([])
      cache.destroy()
    })
  })
})
