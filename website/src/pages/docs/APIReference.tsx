import { CodeBlock } from '../../components/CodeBlock'

export function APIReference() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-4xl font-bold text-white mb-4">API Reference</h1>
      <p className="text-lg text-slate-300 mb-8">
        API of <code className="text-sky-400">@oxog/cachekeeper</code> 1.1.1. <code className="text-sky-400">T</code> is the
        value type passed to <code className="text-sky-400">createCache&lt;T&gt;()</code>.
      </p>

      {/* createCache */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">createCache&lt;T&gt;(config?)</h2>
        <p className="text-slate-300 mb-4">
          Creates a new cache instance. See <a href="/docs/configuration" className="text-sky-400 hover:underline">Configuration</a> for
          every option.
        </p>
        <CodeBlock
          code={`import { createCache, type CacheConfig } from '@oxog/cachekeeper'

interface User {
  id: string
  name: string
}

const config: CacheConfig<User> = {
  strategy: 'lru',  // 'lru' | 'lfu' | 'fifo' | 'ttl' | 'swr' | CustomStrategy
  maxSize: 1000,    // default 1000
  ttl: 60000,       // default TTL in ms
  staleTime: 30000, // stale window in ms
  storage: 'memory' // 'memory' | 'local' | 'session' | StorageAdapter
}

const cache = createCache<User>(config)`}
          language="typescript"
        />
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Core Methods</h2>

        <div className="space-y-8">
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"get(key: string, defaultValue?: T): T | undefined"}</h3>
            <p className="text-slate-300 mb-2">{"Returns the value, or defaultValue / undefined when the key is missing or expired. Counts a hit or miss and runs plugin hooks."}</p>
            <CodeBlock code={`const user = cache.get('user:123')
const theme = cache.get('theme', 'light')`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"set(key: string, value: T, options?: SetOptions): void"}</h3>
            <p className="text-slate-300 mb-2">{"Stores a value. Throws for an empty key. Updating an entry keeps its existing tags and TTL unless new ones are given."}</p>
            <CodeBlock code={`cache.set('user:123', user, {
  ttl: 60000,                 // TTL in milliseconds
  stale: 30000,               // stale after 30 seconds
  tags: ['users'],            // tags for grouping (merged on update)
  metadata: { source: 'api' } // stored on the entry
})`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"has(key: string): boolean"}</h3>
            <p className="text-slate-300 mb-2">{"Checks if a key exists and is not expired (an expired entry is removed)."}</p>
            <CodeBlock code={`if (cache.has('user:123')) {
  console.log('cached')
}`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"delete(key: string): boolean / delete(keys: string[]): number"}</h3>
            <p className="text-slate-300 mb-2">{"Removes one entry (true if it existed) or several (returns the count)."}</p>
            <CodeBlock code={`cache.delete('user:123')
cache.delete(['user:1', 'user:2']) // 2`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"clear(): void"}</h3>
            <p className="text-slate-300 mb-2">{"Removes all entries, including persisted ones. Emits clear."}</p>
            <CodeBlock code={`cache.clear()`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"getEntry(key: string): CacheEntry<T> | undefined"}</h3>
            <p className="text-slate-300 mb-2">{"Returns the stored entry with its metadata (createdAt, accessCount, size, ttl, expiresAt, tags, ...) without counting a hit."}</p>
            <CodeBlock code={`const entry = cache.getEntry('user:123')
console.log(entry?.accessCount, entry?.expiresAt)`} language="typescript" />
          </div>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">TTL Methods</h2>

        <div className="space-y-8">
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"getTTL(key: string): number | undefined"}</h3>
            <p className="text-slate-300 mb-2">{"Remaining TTL in milliseconds, or undefined if the key is missing or has no TTL."}</p>
            <CodeBlock code={`const remaining = cache.getTTL('session')`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"setTTL(key: string, ttl: number): boolean"}</h3>
            <p className="text-slate-300 mb-2">{"Sets a new TTL starting now."}</p>
            <CodeBlock code={`cache.setTTL('session', 30 * 60 * 1000)`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"touch(key: string): boolean"}</h3>
            <p className="text-slate-300 mb-2">{"Restarts the entry's TTL and stale window from now and marks it as recently used."}</p>
            <CodeBlock code={`cache.touch('session')`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"expire(key: string): boolean"}</h3>
            <p className="text-slate-300 mb-2">{"Removes an entry immediately and emits expire."}</p>
            <CodeBlock code={`cache.expire('temp-data')`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"getExpiration(key: string): Date | null"}</h3>
            <p className="text-slate-300 mb-2">{"Expiration time as a Date, or null."}</p>
            <CodeBlock code={`const expiresAt = cache.getExpiration('session')`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"prune(): number"}</h3>
            <p className="text-slate-300 mb-2">{"Removes all expired entries and returns how many were removed. Also runs every checkInterval ms."}</p>
            <CodeBlock code={`const removed = cache.prune()`} language="typescript" />
          </div>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Stale-While-Revalidate</h2>

        <div className="space-y-8">
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"isStale(key: string): boolean"}</h3>
            <p className="text-slate-300 mb-2">{"True when the entry is past its stale time but not expired."}</p>
            <CodeBlock code={`cache.isStale('api-data')`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"isFresh(key: string): boolean"}</h3>
            <p className="text-slate-300 mb-2">{"True when the entry is before its stale time (or, without one, not expired)."}</p>
            <CodeBlock code={`cache.isFresh('api-data')`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"revalidate<R>(key: string, fetcher: () => R | Promise<R>): Promise<R>"}</h3>
            <p className="text-slate-300 mb-2">{"Runs the fetcher and stores its result."}</p>
            <CodeBlock code={`const fresh = await cache.revalidate('api-data', fetchFromAPI)`} language="typescript" />
          </div>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Memoization</h2>

        <div className="space-y-8">
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"getOrSet(key, factory, options?): T | Promise<T>"}</h3>
            <p className="text-slate-300 mb-2">{"Returns the cached value or runs the factory and stores its result. Concurrent async calls for the same key share one factory call; rejections are not cached. A stale value is returned immediately and refreshed in the background. Pass forceRefresh: true to bypass the cache."}</p>
            <CodeBlock code={`const user = await cache.getOrSet(
  'user:123',
  async () => fetchUser('123'),
  { ttl: 60000 }
)`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"memoize(fn, options?): (...args) => R"}</h3>
            <p className="text-slate-300 mb-2">{"Wraps a function so its results are cached. Options: keyGenerator, ttl, tags, maxSize (keep at most this many results of this function, evicting the least recently used). Without keyGenerator, keys are derived from the arguments, separately for each memoized function."}</p>
            <CodeBlock code={`const memoizedFetch = cache.memoize(
  async (id: string) => fetchUser(id),
  { keyGenerator: (id) => \`user:\${id}\`, ttl: 60000 }
)`} language="typescript" />
          </div>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Batch Operations</h2>

        <div className="space-y-8">
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"getMany(keys: string[]): Map<string, T>"}</h3>
            <p className="text-slate-300 mb-2">{"Gets multiple values at once (missing keys are left out)."}</p>
            <CodeBlock code={`const users = cache.getMany(['user:1', 'user:2', 'user:3'])`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"setMany(entries: BatchSetEntry<T>[]): void"}</h3>
            <p className="text-slate-300 mb-2">{"Sets multiple values at once."}</p>
            <CodeBlock code={`cache.setMany([
  { key: 'user:1', value: user1 },
  { key: 'user:2', value: user2, ttl: 60000, tags: ['users'] },
])`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"deleteMany(keys: string[]): number"}</h3>
            <p className="text-slate-300 mb-2">{"Deletes multiple entries and returns how many were deleted."}</p>
            <CodeBlock code={`cache.deleteMany(['user:1', 'user:2'])`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"hasMany(keys: string[]): Map<string, boolean>"}</h3>
            <p className="text-slate-300 mb-2">{"Checks existence of multiple keys."}</p>
            <CodeBlock code={`const exists = cache.hasMany(['user:1', 'user:2'])`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"getOrSetMany(keys, fetcher, options?): Promise<Map<string, T>>"}</h3>
            <p className="text-slate-300 mb-2">{"Returns cached values and calls fetcher once with the missing keys; it must return { key, value } entries."}</p>
            <CodeBlock code={`const users = await cache.getOrSetMany(['user:1', 'user:2'], async (missingKeys) => {
  const rows = await fetchUsers(missingKeys)
  return rows.map((row) => ({ key: \`user:\${row.id}\`, value: row }))
})`} language="typescript" />
          </div>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Tag Methods</h2>

        <div className="space-y-8">
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"getTags(key: string): string[]"}</h3>
            <p className="text-slate-300 mb-2">{"Tags of an entry."}</p>
            <CodeBlock code={`const tags = cache.getTags('user:123')`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"addTags(key: string, tags: string[]): boolean / removeTags(key, tags): boolean"}</h3>
            <p className="text-slate-300 mb-2">{"Adds or removes tags of an existing entry."}</p>
            <CodeBlock code={`cache.addTags('user:123', ['vip'])
cache.removeTags('user:123', ['vip'])`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"getKeysByTag(tag: string | string[]): string[]"}</h3>
            <p className="text-slate-300 mb-2">{"Keys with the tag; with an array, keys that have all of the tags."}</p>
            <CodeBlock code={`const keys = cache.getKeysByTag('users')`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"invalidateByTag(tag: string | string[]): number"}</h3>
            <p className="text-slate-300 mb-2">{"Deletes entries with the tag (with an array, with any of the tags) and returns the count."}</p>
            <CodeBlock code={`cache.invalidateByTag('user:123')`} language="typescript" />
          </div>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Namespace Methods</h2>

        <div className="space-y-8">
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"namespace(name: string): CacheNamespace<T>"}</h3>
            <p className="text-slate-300 mb-2">{"Returns a view whose keys are prefixed with name + ':'. Namespaces can be nested."}</p>
            <CodeBlock code={`const users = cache.namespace('users')
users.set('123', user) // Actually sets 'users:123'`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"getNamespace(name) / clearNamespace(name): number / listNamespaces(): string[]"}</h3>
            <p className="text-slate-300 mb-2">{"Look up a namespace created with namespace(), delete all name:* keys, or list key prefixes in use."}</p>
            <CodeBlock code={`cache.clearNamespace('users')
console.log(cache.listNamespaces())`} language="typescript" />
          </div>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Event Methods</h2>

        <div className="space-y-8">
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"on(event, handler): Unsubscribe"}</h3>
            <p className="text-slate-300 mb-2">{"Subscribes to hit, miss, set, delete, expire, evict, clear or prune."}</p>
            <CodeBlock code={`const unsub = cache.on('hit', (e) => console.log(e.key))`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"off(event, handler): void"}</h3>
            <p className="text-slate-300 mb-2">{"Unsubscribes a handler added with on()."}</p>
            <CodeBlock code={`cache.off('hit', handler)`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"once(event, handler): void"}</h3>
            <p className="text-slate-300 mb-2">{"Subscribes to a single event occurrence."}</p>
            <CodeBlock code={`cache.once('set', (e) => console.log('First set:', e.key))`} language="typescript" />
          </div>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Statistics</h2>

        <div className="space-y-8">
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"getStats(): CacheStats"}</h3>
            <p className="text-slate-300 mb-2">{"Returns current statistics (see the Statistics page)."}</p>
            <CodeBlock code={`const stats = cache.getStats()`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"hits / misses / hitRate"}</h3>
            <p className="text-slate-300 mb-2">{"Read-only shortcuts for the counters."}</p>
            <CodeBlock code={`console.log(cache.hitRate)`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"resetStats(): void"}</h3>
            <p className="text-slate-300 mb-2">{"Resets the counters and uptime."}</p>
            <CodeBlock code={`cache.resetStats()`} language="typescript" />
          </div>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Iteration</h2>

        <div className="space-y-8">
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"keys(filter?) / values() / entries()"}</h3>
            <p className="text-slate-300 mb-2">{"Arrays of keys, values or [key, value] pairs in insertion order (expired entries that were not pruned yet are included)."}</p>
            <CodeBlock code={`const userKeys = cache.keys((key) => key.startsWith('user:'))`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"forEach(cb) / find(predicate) / filter(predicate)"}</h3>
            <p className="text-slate-300 mb-2">{"Iterate over values with their keys."}</p>
            <CodeBlock code={`const admins = cache.filter((value, key) => key.startsWith('user:') && value.role === 'admin')`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"[Symbol.iterator]()"}</h3>
            <p className="text-slate-300 mb-2">{"Iterates over [key, value] pairs."}</p>
            <CodeBlock code={`for (const [key, value] of cache) {
  console.log(key, value)
}`} language="typescript" />
          </div>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Maintenance &amp; Lifecycle</h2>

        <div className="space-y-8">
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"resize(maxSize: number): number"}</h3>
            <p className="text-slate-300 mb-2">{"Changes maxSize and evicts least recently used entries until the cache fits. Returns the number evicted."}</p>
            <CodeBlock code={`const evicted = cache.resize(50)`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"dump(): CacheDump<T> / restore(dump: CacheDump<T>): void"}</h3>
            <p className="text-slate-300 mb-2">{"Exports entries and counters; restore() clears the cache and loads the non-expired entries."}</p>
            <CodeBlock code={`const dump = cache.dump()
localStorage.setItem('backup', JSON.stringify(dump))

cache.restore(JSON.parse(localStorage.getItem('backup')!))`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"ready(): Promise<void>"}</h3>
            <p className="text-slate-300 mb-2">{"Resolves when persisted entries from an asynchronous storage adapter are loaded (immediately otherwise)."}</p>
            <CodeBlock code={`await cache.ready()`} language="typescript" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-sky-400 mb-2">{"destroy(): void"}</h3>
            <p className="text-slate-300 mb-2">{"Stops the prune timer, calls plugin onDestroy hooks and removes listeners. Persisted entries are kept. Most methods throw afterwards."}</p>
            <CodeBlock code={`cache.destroy()`} language="typescript" />
          </div>
        </div>
      </section>

      {/* Properties */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Properties</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Property</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Type</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">size</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">Current number of entries</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">isEmpty</td>
                <td className="py-3 px-4 text-slate-400">boolean</td>
                <td className="py-3 px-4 text-slate-300">True when there are no entries</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">maxSize</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">Maximum allowed entries</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">memoryUsage</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">Sum of estimated entry sizes in bytes</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">hits / misses</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">Hit and miss counters</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">hitRate</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">hits / (hits + misses)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Utility Exports */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Utility Exports</h2>
        <CodeBlock
          code={`import {
  // Size utilities
  estimateSize,      // Estimate the size of a value in bytes
  formatBytes,       // Format bytes as a human-readable string

  // Time utilities
  now,               // Current timestamp (Date.now())
  isExpired,         // Check an expiresAt timestamp
  getRemainingTTL,   // Remaining ms until an expiresAt timestamp
  getExpirationDate, // expiresAt as a Date (or null)
} from '@oxog/cachekeeper'

// Usage
const size = estimateSize({ name: 'John' }) // 24
const formatted = formatBytes(1536)         // "1.5 KB"

const expiresAt = now() + 45000
isExpired(expiresAt)         // false
getRemainingTTL(expiresAt)   // 45000 (or slightly less)
getExpirationDate(expiresAt) // Date`}
          language="typescript"
        />
      </section>

      {/* Entry points */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Entry Points</h2>
        <CodeBlock
          code={`// Core: createCache, utilities and all types
import { createCache } from '@oxog/cachekeeper'

// Storage adapters
import {
  indexedDBStorage,     // indexedDBStorage({ dbName?, storeName?, version? })
  createLocalStorage,   // createLocalStorage(prefix?)
  createSessionStorage, // createSessionStorage(prefix?)
  createMemoryStorage,
} from '@oxog/cachekeeper/storage'

// Plugins
import { compressionPlugin, loggingPlugin, tieredPlugin } from '@oxog/cachekeeper/plugins'

// React bindings (React is an optional peer dependency)
import {
  CacheProvider,
  useCache,
  useCachedValue,
  useCachedQuery,
  useCacheInvalidation,
  useCacheStats,
  withCache,
} from '@oxog/cachekeeper/react'`}
          language="typescript"
        />
      </section>
    </div>
  )
}
