/**
 * README examples, verbatim. Every ```typescript / ```tsx block of README.md is
 * reproduced below between `README` markers (imports omitted: they are hoisted
 * to the top of this file and point at the package source) and run. Names the
 * examples take for granted (`sessionData`, `fetchProducts`, `<Spinner />`, ...)
 * are declared just before each block. The drift guard at the bottom fails
 * when the README changes without this file.
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen, waitFor, cleanup } from '@testing-library/react'
import { createCache } from '../../src'
import { CacheProvider, useCachedQuery } from '../../src/adapters/react'
import { indexedDBStorage } from '../../src/storage'
import { compressionPlugin, loggingPlugin } from '../../src/plugins'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('README examples', () => {
  it('Quick Start', () => {
    const sessionData = { token: 'abc' }
    const productData = { name: 'Laptop' }
    // README:begin
    // Create a cache with LRU strategy
    const cache = createCache({
      strategy: 'lru',
      maxSize: 1000,
      ttl: 5 * 60 * 1000, // 5 minutes
    })

    // Basic operations
    cache.set('user:1', { name: 'Alice', email: 'alice@example.com' })
    const user = cache.get('user:1')

    // With TTL
    cache.set('session', sessionData, { ttl: 3600000 }) // 1 hour

    // With tags
    cache.set('product:1', productData, {
      tags: ['products', 'electronics'],
    })

    // Invalidate by tag
    cache.invalidateByTag('products')
    // README:end
    expect(user).toEqual({ name: 'Alice', email: 'alice@example.com' })
    expect(cache.get('session')).toBe(sessionData)
    expect(cache.getTTL('session')).toBeGreaterThan(5 * 60 * 1000)
    expect(cache.getTTL('user:1')).toBeLessThanOrEqual(5 * 60 * 1000)
    expect(cache.has('product:1')).toBe(false)
    cache.destroy()
  })

  it('Memoization', async () => {
    const fetch = vi.fn((url: string) =>
      Promise.resolve({ json: () => Promise.resolve({ id: url.split('/').pop() }) })
    )
    vi.stubGlobal('fetch', fetch)
    const cache = createCache()
    // README:begin
    // Memoize expensive function
    const fetchUser = cache.memoize(
      async (userId: string) => {
        const response = await fetch(`/api/users/${userId}`)
        return response.json()
      },
      {
        keyGenerator: (userId) => `user:${userId}`,
        ttl: 60000,
        tags: ['users'],
        maxSize: 500, // keep at most 500 results of this function (LRU)
      }
    )

    // First call: fetches from API
    const user = await fetchUser('123')

    // Second call: returns cached result
    const cachedUser = await fetchUser('123')
    // README:end
    expect(user).toEqual({ id: '123' })
    expect(cachedUser).toEqual({ id: '123' })
    expect(fetch.mock.calls).toEqual([['/api/users/123']])
    expect(cache.has('user:123')).toBe(true)
    cache.invalidateByTag('users')
    expect(cache.has('user:123')).toBe(false)
    cache.destroy()
  })

  it('Namespaces', () => {
    const cache = createCache()
    // README:begin
    // Create namespaces for organization
    const userCache = cache.namespace('user')
    const productCache = cache.namespace('product')

    userCache.set('1', { name: 'Alice' })
    productCache.set('1', { name: 'Widget' })

    // Clear only user namespace
    userCache.clear()
    // README:end
    expect(userCache.get('1')).toBeUndefined()
    expect(productCache.get('1')).toEqual({ name: 'Widget' })
    cache.destroy()
  })

  it('Stale-While-Revalidate', async () => {
    vi.useFakeTimers()
    let version = 0
    const fetchData = vi.fn(async () => ({ version: ++version }))
    // README:begin
    const cache = createCache({
      strategy: 'swr',
      staleTime: 60000,      // Fresh for 1 min
      revalidateTime: 300000, // Expire after 5 min
    })

    // Returns stale data immediately while revalidating in background
    const data = await cache.getOrSet('api:data', fetchData)
    // README:end
    expect(data).toEqual({ version: 1 })
    // Fresh: served from the cache
    vi.advanceTimersByTime(30_000)
    expect(await cache.getOrSet('api:data', fetchData)).toEqual({ version: 1 })
    expect(fetchData).toHaveBeenCalledTimes(1)
    // Stale: the old value at once, one background revalidation
    vi.advanceTimersByTime(60_000)
    const [a, b] = await Promise.all([
      cache.getOrSet('api:data', fetchData),
      cache.getOrSet('api:data', fetchData),
    ])
    expect([a, b]).toEqual([{ version: 1 }, { version: 1 }])
    await vi.waitFor(() => expect(cache.get('api:data')).toEqual({ version: 2 }))
    expect(fetchData).toHaveBeenCalledTimes(2)
    cache.destroy()
  })

  it('React Integration', async () => {
    const fetchProducts = vi.fn(async () => ['Laptop', 'Phone'])
    const Spinner = () => <p>Loading</p>
    const Error = ({ error }: { error: unknown }) => <p>{String(error)}</p>
    const ProductList = ({ products }: { products: string[] | undefined }) => (
      <ul>
        {products?.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    )
    // README:begin
    const cache = createCache({
      strategy: 'lru',
      maxSize: 1000,
    })

    function App() {
      return (
        <CacheProvider cache={cache}>
          <Products />
        </CacheProvider>
      )
    }

    function Products() {
      const { data, isLoading, error } = useCachedQuery(
        'products',
        fetchProducts,
        {
          ttl: 300000,
          revalidateOnFocus: true,
        }
      )

      if (isLoading) return <Spinner />
      if (error) return <Error error={error} />

      return <ProductList products={data} />
    }
    // README:end
    render(<App />)
    expect(screen.getByText('Loading')).toBeTruthy()
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2))
    expect(screen.getByText('Laptop')).toBeTruthy()
    expect(cache.get('products')).toEqual(['Laptop', 'Phone'])
    expect(fetchProducts).toHaveBeenCalledTimes(1)
    cleanup()
    cache.destroy()
  })

  it('Storage Backends', async () => {
    // README:begin
    // Memory (default)
    const memoryCache = createCache({ storage: 'memory' })

    // localStorage (persistent)
    const localCache = createCache({
      storage: 'local',
      storageKey: 'my-app-cache',
    })

    // sessionStorage
    const sessionCache = createCache({
      storage: 'session',
      storageKey: 'my-app-cache',
    })

    // IndexedDB (for large data)
    const idbCache = createCache({
      storage: indexedDBStorage({
        dbName: 'my-cache-db',
        storeName: 'cache',
      }),
    })
    // README:end
    localCache.set('a', 1)
    sessionCache.set('b', 2)
    expect(localStorage.length).toBe(1)
    expect(sessionStorage.length).toBe(1)
    // A new cache with the same storage loads the persisted entries
    const reopened = createCache({ storage: 'local', storageKey: 'my-app-cache' })
    expect(reopened.get('a')).toBe(1)
    memoryCache.set('c', 3)
    expect(memoryCache.get('c')).toBe(3)
    await idbCache.ready()
    idbCache.set('d', 4)
    for (const c of [memoryCache, localCache, sessionCache, idbCache, reopened]) c.destroy()
  })

  it('Storage Backends: ready()', async () => {
    const seed = createCache({ storage: indexedDBStorage() })
    await seed.ready()
    seed.set('persisted', 'yes')
    await vi.waitFor(async () => {
      const probe = createCache({ storage: indexedDBStorage() })
      await probe.ready()
      const value = probe.get('persisted')
      probe.destroy()
      expect(value).toBe('yes')
    })
    seed.destroy()
    // README:begin
    const idbCache = createCache({ storage: indexedDBStorage() })
    await idbCache.ready()
    // README:end
    expect(idbCache.get('persisted')).toBe('yes')
    idbCache.clear()
    idbCache.destroy()
  })

  it('Plugins', () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => undefined)
    vi.spyOn(console, 'info').mockImplementation(() => undefined)
    // README:begin
    const cache = createCache({
      plugins: [
        compressionPlugin({ threshold: 1024 }),
        loggingPlugin({ level: 'debug' }),
      ],
    })
    // README:end
    const big = 'x'.repeat(4096)
    cache.set('big', big)
    expect(cache.get('big')).toBe(big)
    expect(debug.mock.calls.map(([message]) => message)).toEqual(
      expect.arrayContaining(['[Cache] SET big', '[Cache] GET big'])
    )
    cache.destroy()
  })

  it('Statistics', () => {
    const cache = createCache()
    cache.set('a', 1)
    cache.get('a')
    cache.get('a')
    cache.get('missing')
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    // README:begin
    const stats = cache.getStats()

    console.log({
      hitRate: stats.hitRate,      // 0.85 (85%)
      size: stats.size,            // 150 entries
      memoryUsage: stats.memoryUsage, // bytes
      uptime: stats.uptime,        // ms
    })
    // README:end
    // The numbers in the README are illustrative
    expect(log.mock.calls).toEqual([
      [
        {
          hitRate: 2 / 3,
          size: 1,
          memoryUsage: expect.any(Number),
          uptime: expect.any(Number),
        },
      ],
    ])
    cache.destroy()
  })

  it('API Reference: createCache(config?)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    // README:begin
    const cache = createCache({
      strategy: 'lru',     // 'lru' | 'lfu' | 'fifo' | 'ttl' | 'swr' | CustomStrategy
      maxSize: 1000,       // Maximum number of entries
      maxMemory: 50 * 1024 * 1024, // Max memory in bytes
      ttl: 300000,         // Default TTL in ms (0 = no expiry)
      checkInterval: 60000, // Expiration check interval
      storage: 'memory',   // 'memory' | 'local' | 'session' | StorageAdapter
      storageKey: 'cache', // Prefix for storage keys ('cache:' by default)
      onStorageError: (error, { operation, key }) => console.warn(operation, key, error), // Storage failure handler
      plugins: [],         // Array of plugins
    })
    // README:end
    cache.set('k', 'v')
    expect(cache.get('k')).toBe('v')
    expect(cache.maxSize).toBe(1000)
    expect(warn).not.toHaveBeenCalled()
    cache.destroy()
  })

  it('TypeScript Support', () => {
    // README:begin
    interface User {
      id: string
      name: string
      email: string
    }

    const cache = createCache<User>()

    cache.set('user:1', { id: '1', name: 'Alice', email: 'alice@example.com' })

    const user = cache.get('user:1') // User | undefined
    // README:end
    expectTypeOf(user).toEqualTypeOf<User | undefined>()
    expect(user).toEqual({ id: '1', name: 'Alice', email: 'alice@example.com' })
    cache.destroy()
  })
})

describe('README drift guard', () => {
  it('every README example is reproduced verbatim in this file', () => {
    const readme = readFileSync(resolve(process.cwd(), 'README.md'), 'utf8')
    const source = readFileSync(
      resolve(process.cwd(), 'tests/readme/readme-examples.test.tsx'),
      'utf8'
    )
    const normalize = (text: string) =>
      text
        .split('\n')
        .filter((line) => !line.startsWith('import '))
        .join('\n')
        .replace(/\s+/g, ' ')
        .trim()
    const reproduced = [...source.matchAll(/\/\/ README:begin\n([\s\S]*?)\/\/ README:end/g)].map(
      (m) => normalize(m[1]!)
    )
    const blocks = [
      ...readme.matchAll(/```(?:typescript|ts|tsx|js|javascript)\n([\s\S]*?)```/g),
    ].map((m) => normalize(m[1]!))
    for (const code of blocks) {
      expect(reproduced, code.slice(0, 60)).toContain(code)
    }
    expect(blocks).toHaveLength(11)
    expect(reproduced).toHaveLength(11)
  })
})
