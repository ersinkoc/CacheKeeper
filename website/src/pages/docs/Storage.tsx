import { CodeBlock } from '../../components/CodeBlock'

export function Storage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-4xl font-bold text-white mb-4">Storage Adapters</h1>
      <p className="text-lg text-slate-300 mb-8">
        Every cache keeps its entries in memory and its API is synchronous. The{' '}
        <code className="text-sky-400">storage</code> option adds write-through persistence: every
        write, delete, eviction and expiration is written to the backend, and a new cache created with
        the same storage loads the entries that have not expired. Values are written with the configured{' '}
        <code className="text-sky-400">serializer</code> (JSON by default). Storage failures never break
        the in-memory cache; they are reported to <code className="text-sky-400">onStorageError</code>{' '}
        (<code className="text-sky-400">console.warn</code> by default). <code className="text-sky-400">destroy()</code>{' '}
        keeps persisted entries; <code className="text-sky-400">clear()</code> removes them.
      </p>

      {/* Memory Storage */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Memory Storage (Default)</h2>
        <p className="text-slate-300 mb-4">
          No persistence: entries live in a JavaScript Map and are lost when the page or process goes away.
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

const cache = createCache({
  storage: 'memory', // This is the default
  maxSize: 1000,
})

// Synchronous operations, values are stored as-is
cache.set('key', 'value')
const value = cache.get('key')`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <h4 className="text-green-400 font-semibold mb-2">Pros:</h4>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                <li>No storage I/O</li>
                <li>No serialization overhead</li>
                <li>Stores any JavaScript value</li>
                <li>No size limits (except memory)</li>
              </ul>
            </div>
            <div>
              <h4 className="text-red-400 font-semibold mb-2">Cons:</h4>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                <li>Data lost on refresh</li>
                <li>Not shared between tabs</li>
                <li>Uses JavaScript heap</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* localStorage */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">localStorage</h2>
        <p className="text-slate-300 mb-4">
          Persists entries in <code className="text-sky-400">localStorage</code> under the{' '}
          <code className="text-sky-400">storageKey</code> prefix (default <code className="text-sky-400">'cache:'</code>).
          Entries survive reloads and browser restarts and are loaded before{' '}
          <code className="text-sky-400">createCache()</code> returns. Browsers typically allow about 5MB.
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

const cache = createCache({
  storage: 'local',
  storageKey: 'my-app', // localStorage keys become 'my-app:<key>'
  maxSize: 100,
})

// Written through to localStorage
cache.set('user-preferences', { theme: 'dark', language: 'en' })

// After a page reload, a new cache with the same storage loads it again
const prefs = cache.get('user-preferences')`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <h4 className="text-green-400 font-semibold mb-2">Pros:</h4>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                <li>Persists across sessions</li>
                <li>Loaded synchronously at creation</li>
                <li>Visible to new caches in other tabs</li>
              </ul>
            </div>
            <div>
              <h4 className="text-red-400 font-semibold mb-2">Cons:</h4>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                <li>~5MB limit</li>
                <li>Serialization required</li>
                <li>Blocks main thread</li>
                <li>Not live-synced between open tabs</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* sessionStorage */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">sessionStorage</h2>
        <p className="text-slate-300 mb-4">
          Same as <code className="text-sky-400">'local'</code> but backed by{' '}
          <code className="text-sky-400">sessionStorage</code>: entries survive reloads of the tab and are
          cleared when the tab is closed.
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

const cache = createCache({
  storage: 'session',
  storageKey: 'my-app',
  maxSize: 100,
})

// Survives reloads of this tab
cache.set('form-draft', { title: 'My Post', content: '...' })

// Gone when the tab is closed
const draft = cache.get('form-draft')`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <h4 className="text-green-400 font-semibold mb-2">Pros:</h4>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                <li>Persists across refreshes</li>
                <li>Auto-clears on tab close</li>
                <li>Isolated per tab</li>
                <li>Same API as localStorage</li>
              </ul>
            </div>
            <div>
              <h4 className="text-red-400 font-semibold mb-2">Cons:</h4>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                <li>~5MB limit</li>
                <li>Not shared between tabs</li>
                <li>Serialization required</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* IndexedDB */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">IndexedDB</h2>
        <p className="text-slate-300 mb-4">
          Use the asynchronous <code className="text-sky-400">indexedDBStorage()</code> adapter from{' '}
          <code className="text-sky-400">@oxog/cachekeeper/storage</code> when you need more than localStorage
          allows. Persisted entries load in the background, so await{' '}
          <code className="text-sky-400">cache.ready()</code> before reading them.
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'
import { indexedDBStorage } from '@oxog/cachekeeper/storage'

const cache = createCache({
  storage: indexedDBStorage({ dbName: 'my-app', storeName: 'cache' }),
  maxSize: 10000,
})

// Persisted entries load in the background - wait before reading
await cache.ready()

// The cache API stays synchronous; writes to IndexedDB happen in the background
cache.set('large-data', hugeDataset)
const data = cache.get('large-data')

async function loadData() {
  const cached = cache.get('api-response')
  if (cached !== undefined) return cached

  const fresh = await fetchFromAPI()
  cache.set('api-response', fresh)
  return fresh
}`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <h4 className="text-green-400 font-semibold mb-2">Pros:</h4>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                <li>Larger quota than localStorage</li>
                <li>Does not block the main thread</li>
                <li>Persists across sessions</li>
              </ul>
            </div>
            <div>
              <h4 className="text-red-400 font-semibold mb-2">Cons:</h4>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                <li>Await <code>ready()</code> before reading persisted entries</li>
                <li>Writes are not awaited; failures go to <code>onStorageError</code></li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Custom Storage */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Custom Storage Adapter</h2>
        <p className="text-slate-300 mb-4">
          Any object implementing <code className="text-sky-400">StorageAdapter</code> works. Methods may be synchronous or return promises:
        </p>
        <CodeBlock
          code={`import { createCache, type StorageAdapter } from '@oxog/cachekeeper'

// Every method may return a value or a Promise
const redisAdapter: StorageAdapter = {
  get: (key) => redis.get(key),
  set: async (key, value) => {
    await redis.set(key, value)
  },
  delete: async (key) => {
    await redis.del(key)
  },
  clear: async () => {
    await redis.flushdb()
  },
  keys: () => redis.keys('*'),
  has: async (key) => (await redis.exists(key)) > 0,
  size: () => redis.dbsize(),
}

const cache = createCache({
  storage: redisAdapter,
  maxSize: 10000,
  onStorageError: (error, { operation, key }) => {
    console.error(\`redis \${operation} failed\`, key, error)
  },
})

// Entries already in Redis are loaded in the background
await cache.ready()`}
          language="typescript"
        />
      </section>

      {/* Comparison Table */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Storage Comparison</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Storage</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Capacity</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Persistence</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Loading</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Use Case</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">memory</td>
                <td className="py-3 px-4 text-slate-300">Unlimited*</td>
                <td className="py-3 px-4 text-slate-400">None</td>
                <td className="py-3 px-4 text-slate-400">-</td>
                <td className="py-3 px-4 text-slate-300">Data you can refetch</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">local</td>
                <td className="py-3 px-4 text-slate-300">~5MB</td>
                <td className="py-3 px-4 text-slate-400">Until cleared</td>
                <td className="py-3 px-4 text-slate-400">Sync</td>
                <td className="py-3 px-4 text-slate-300">User preferences</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">session</td>
                <td className="py-3 px-4 text-slate-300">~5MB</td>
                <td className="py-3 px-4 text-slate-400">Tab session</td>
                <td className="py-3 px-4 text-slate-400">Sync</td>
                <td className="py-3 px-4 text-slate-300">Form drafts</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">indexedDBStorage()</td>
                <td className="py-3 px-4 text-slate-300">Browser quota</td>
                <td className="py-3 px-4 text-slate-400">Until cleared</td>
                <td className="py-3 px-4 text-slate-400">Async (await ready())</td>
                <td className="py-3 px-4 text-slate-300">Large datasets</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-slate-400 text-sm mt-2">* Bounded by maxSize / maxMemory and the available JavaScript heap</p>
      </section>
    </div>
  )
}
