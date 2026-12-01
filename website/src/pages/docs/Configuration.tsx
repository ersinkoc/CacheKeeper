import { CodeBlock } from '../../components/CodeBlock'

export function Configuration() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-4xl font-bold text-white mb-4">Configuration</h1>
      <p className="text-lg text-slate-300 mb-8">
        All options accepted by <code className="text-sky-400">createCache()</code>.
      </p>

      {/* Full Config */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Full Configuration</h2>
        <p className="text-slate-300 mb-4">
          An example that uses most of the available options:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

const cache = createCache({
  // Eviction strategy
  strategy: 'lru',           // 'lru' | 'lfu' | 'fifo' | 'ttl' | 'swr' | CustomStrategy

  // Size limits
  maxSize: 100,              // Maximum number of entries (default 1000)
  maxMemory: 10 * 1024 * 1024, // Approximate memory limit in bytes (10MB)

  // Time-to-live
  ttl: 60000,                // Default TTL in milliseconds
  staleTime: 30000,          // Entries become stale after 30s (any strategy)
  checkInterval: 60000,      // Background prune interval in ms (0 disables)

  // Persistence
  storage: 'memory',         // 'memory' | 'local' | 'session' | StorageAdapter
  storageKey: 'my-app',      // Key prefix for 'local' / 'session' (default 'cache:')
  serializer: {              // How values are written to storage (default JSON)
    serialize: JSON.stringify,
    deserialize: JSON.parse,
  },
  onStorageError: (error, { operation, key }) => {
    console.warn(\`storage \${operation} failed for \${key}\`, error)
  },

  // Plugins
  plugins: [],               // Array of cache plugins

  // Event callbacks (same as cache.on(...))
  onEvict: ({ key, strategy }) => console.log(\`evicted \${key} (\${strategy})\`),
})`}
          language="typescript"
          filename="config.ts"
        />
      </section>

      {/* Options Table */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Configuration Options</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Option</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Type</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Default</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">strategy</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"'lru' | 'lfu' | 'fifo' | 'ttl' | 'swr' | CustomStrategy"}</td>
                <td className="py-3 px-4 text-slate-400">{"'lru'"}</td>
                <td className="py-3 px-4 text-slate-300">Eviction strategy to use</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">maxSize</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"number"}</td>
                <td className="py-3 px-4 text-slate-400">{"1000"}</td>
                <td className="py-3 px-4 text-slate-300">Maximum number of entries</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">maxMemory</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"number"}</td>
                <td className="py-3 px-4 text-slate-400">{"undefined"}</td>
                <td className="py-3 px-4 text-slate-300">Approximate memory limit in bytes (sizes are estimated)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">ttl</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"number"}</td>
                <td className="py-3 px-4 text-slate-400">{"undefined"}</td>
                <td className="py-3 px-4 text-slate-300">Default TTL in milliseconds</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">staleTime</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"number"}</td>
                <td className="py-3 px-4 text-slate-400">{"undefined"}</td>
                <td className="py-3 px-4 text-slate-300">Time in milliseconds after which an entry is stale (used by isStale() and getOrSet() revalidation)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">revalidateTime</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"number"}</td>
                <td className="py-3 px-4 text-slate-400">{"undefined"}</td>
                <td className="py-3 px-4 text-slate-300">Alias for ttl, used when ttl is not set</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">checkInterval</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"number"}</td>
                <td className="py-3 px-4 text-slate-400">{"60000"}</td>
                <td className="py-3 px-4 text-slate-300">Interval in milliseconds for pruning expired entries; 0 disables it</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">storage</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"'memory' | 'local' | 'session' | StorageAdapter"}</td>
                <td className="py-3 px-4 text-slate-400">{"'memory'"}</td>
                <td className="py-3 px-4 text-slate-300">Where entries are persisted (write-through)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">storageKey</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"string"}</td>
                <td className="py-3 px-4 text-slate-400">{"'cache:'"}</td>
                <td className="py-3 px-4 text-slate-300">Key prefix for the local / session backends</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">serializer</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"Serializer"}</td>
                <td className="py-3 px-4 text-slate-400">{"JSON"}</td>
                <td className="py-3 px-4 text-slate-300">How values are serialized for storage</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">onStorageError</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"(error, context) => void"}</td>
                <td className="py-3 px-4 text-slate-400">{"console.warn"}</td>
                <td className="py-3 px-4 text-slate-300">Called when the storage backend fails</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">plugins</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"CachePlugin[]"}</td>
                <td className="py-3 px-4 text-slate-400">{"[]"}</td>
                <td className="py-3 px-4 text-slate-300">Array of plugins to use</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">onHit, onMiss, onSet, onDelete, onExpire, onEvict, onClear</td>
                <td className="py-3 px-4 text-slate-400 font-mono">{"(event) => void"}</td>
                <td className="py-3 px-4 text-slate-400">{"undefined"}</td>
                <td className="py-3 px-4 text-slate-300">Event callbacks, same as cache.on()</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Strategy Options */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Strategy Options</h2>
        <p className="text-slate-300 mb-4">
          Available eviction strategies:
        </p>
        <div className="space-y-4">
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h3 className="text-lg font-semibold text-sky-400 mb-2">lru (Least Recently Used)</h3>
            <p className="text-slate-300 text-sm">
              Evicts the least recently accessed entries first. Best for general-purpose caching
              where recent data is more likely to be accessed again.
            </p>
          </div>
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h3 className="text-lg font-semibold text-sky-400 mb-2">lfu (Least Frequently Used)</h3>
            <p className="text-slate-300 text-sm">
              Evicts entries with the lowest access count. Best when some data is accessed
              much more often than others.
            </p>
          </div>
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h3 className="text-lg font-semibold text-sky-400 mb-2">fifo (First In First Out)</h3>
            <p className="text-slate-300 text-sm">
              Evicts the oldest entries first, regardless of access patterns. Simple and
              predictable behavior.
            </p>
          </div>
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h3 className="text-lg font-semibold text-sky-400 mb-2">ttl (Time To Live Only)</h3>
            <p className="text-slate-300 text-sm">
              Only removes expired entries. It never evicts live entries, so the cache can grow
              past <code>maxSize</code>. Useful when you want entries to persist until they expire.
            </p>
          </div>
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h3 className="text-lg font-semibold text-sky-400 mb-2">swr (Stale-While-Revalidate)</h3>
            <p className="text-slate-300 text-sm">
              Evicts expired entries first, then the least recently used. Pair it with{' '}
              <code>staleTime</code> and <code>getOrSet()</code>, which returns a stale value
              immediately and refreshes it in the background.
            </p>
          </div>
        </div>
      </section>

      {/* Storage Options */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Storage Options</h2>
        <p className="text-slate-300 mb-4">
          Entries always live in memory; a storage backend persists them (write-through) and a new cache with the same storage loads the entries that have not expired. See <a href="/docs/storage" className="text-sky-400 hover:underline">Storage Adapters</a>.
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'
import { indexedDBStorage } from '@oxog/cachekeeper/storage'

// In-memory only (default)
const memoryCache = createCache({ storage: 'memory' })

// localStorage (entries survive reloads)
const localCache = createCache({ storage: 'local', storageKey: 'my-app' })

// sessionStorage (entries survive reloads of the same tab)
const sessionCache = createCache({ storage: 'session', storageKey: 'my-app' })

// IndexedDB (asynchronous adapter)
const indexedCache = createCache({ storage: indexedDBStorage() })
await indexedCache.ready() // wait until persisted entries are loaded`}
          language="typescript"
        />
      </section>

      {/* Custom Serializer */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Custom Serializer</h2>
        <p className="text-slate-300 mb-4">
          The serializer is only used when entries are written to a storage backend. Provide one for values JSON cannot represent:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'
import superjson from 'superjson'

const cache = createCache({
  storage: 'local',
  serializer: {
    serialize: (value) => superjson.stringify(value),
    deserialize: (str) => superjson.parse(str),
  },
})

// Values written to localStorage now keep Date, Map, Set, BigInt, etc.
cache.set('data', {
  date: new Date(),
  map: new Map([['key', 'value']]),
  set: new Set([1, 2, 3]),
})`}
          language="typescript"
        />
      </section>

      {/* Minimal Config */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Minimal Configuration</h2>
        <p className="text-slate-300 mb-4">
          For simple use cases, you can create a cache with minimal or no configuration:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

// Default configuration (LRU, 1000 entries, in-memory)
const cache = createCache()

// Just set a max size
const small = createCache({ maxSize: 100 })

// Just set a default TTL
const shortLived = createCache({ ttl: 60000 })`}
          language="typescript"
        />
      </section>
    </div>
  )
}
