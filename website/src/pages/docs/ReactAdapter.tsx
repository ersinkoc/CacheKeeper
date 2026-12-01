import { CodeBlock } from '../../components/CodeBlock'

export function ReactAdapter() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-4xl font-bold text-white mb-4">React Adapter</h1>
      <p className="text-lg text-slate-300 mb-8">
        First-class React integration with hooks, provider, and HOC.
      </p>

      {/* Installation */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Setup</h2>
        <p className="text-slate-300 mb-4">
          Create a cache and pass it to <code className="text-sky-400">CacheProvider</code>. Hooks use the nearest provider's cache:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'
import { CacheProvider } from '@oxog/cachekeeper/react'

// Create the cache once, outside of components
const cache = createCache({
  strategy: 'lru',
  maxSize: 100,
  ttl: 60000,
})

function App() {
  return (
    <CacheProvider cache={cache}>
      <YourApp />
    </CacheProvider>
  )
}`}
          language="tsx"
          filename="App.tsx"
        />
      </section>

      {/* useCache */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">useCache</h2>
        <p className="text-slate-300 mb-4">
          Access the cache instance directly:
        </p>
        <CodeBlock
          code={`import { useCache } from '@oxog/cachekeeper/react'

function MyComponent() {
  // Throws if there is no CacheProvider above
  const cache = useCache<boolean>()

  const handleClick = () => {
    cache.set('clicked', true)
    console.log(cache.get('clicked')) // true
  }

  return <button onClick={handleClick}>Click me</button>
}`}
          language="tsx"
        />
      </section>

      {/* useCachedValue */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">useCachedValue</h2>
        <p className="text-slate-300 mb-4">
          Reads a key from the cache and, with a <code className="text-sky-400">fetcher</code>, fetches it when it is
          missing or stale. Also accepts <code className="text-sky-400">tags</code>, <code className="text-sky-400">enabled</code>,{' '}
          <code className="text-sky-400">onSuccess</code> and <code className="text-sky-400">onError</code>:
        </p>
        <CodeBlock
          code={`import { useCallback } from 'react'
import { useCachedValue } from '@oxog/cachekeeper/react'

function UserCard({ userId }: { userId: string }) {
  const fetcher = useCallback(() => fetchUser(userId), [userId])

  const {
    data,        // cached or fetched value
    isLoading,   // fetching with no data yet
    isFetching,  // any fetch in progress
    isCached,    // key is in the cache
    isStale,     // entry is older than staleTime
    error,
    refresh,     // refetch now
    invalidate,  // delete the key and clear data
  } = useCachedValue<User>(\`user:\${userId}\`, {
    fetcher,
    ttl: 60000,
    staleTime: 30000,
  })

  if (isLoading) return <p>Loading...</p>
  if (error) return <p>Error: {error.message}</p>

  return (
    <div>
      <h2>{data?.name}</h2>
      {isStale && <small>Updating...</small>}
      <button onClick={() => refresh()} disabled={isFetching}>Refresh</button>
      <button onClick={invalidate}>Forget</button>
    </div>
  )
}

// Without a fetcher it only reads the cache
function CachedTheme() {
  const { data: theme, isCached } = useCachedValue<string>('theme')
  return <span>{isCached ? theme : 'default'}</span>
}`}
          language="tsx"
        />
      </section>

      <div className="mb-12 p-4 bg-yellow-500/10 rounded-lg border border-yellow-500/30">
        <h4 className="text-yellow-400 font-semibold mb-2">Keep fetchers and options stable</h4>
        <p className="text-slate-300 text-sm">
          In 1.1.0, <code>useCachedValue</code> and <code>useCachedQuery</code> re-run their effect whenever the{' '}
          <code>fetcher</code>, <code>tags</code>, <code>onSuccess</code> or <code>onError</code> identity changes.
          Passing an inline arrow function or array (e.g. <code>{'() => fetchUser(id)'}</code>) re-renders the
          component in an endless loop. Define them at module scope or wrap them in <code>useCallback</code> /{' '}
          <code>useMemo</code>. The hooks also do not subscribe to the cache: writes made elsewhere show up on the
          next fetch, remount or <code>mutate()</code>.
        </p>
      </div>

      {/* useCachedQuery */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">useCachedQuery</h2>
        <p className="text-slate-300 mb-4">
          SWR-style data fetching: returns cached data immediately, fetches when the key is missing, refetches
          when the entry is stale, and can revalidate on focus, reconnect or an interval:
        </p>
        <CodeBlock
          code={`import { useCallback } from 'react'
import { useCachedQuery } from '@oxog/cachekeeper/react'

function UserProfile({ userId }: { userId: string }) {
  const fetcher = useCallback(
    (): Promise<User> => fetch(\`/api/users/\${userId}\`).then((r) => r.json()),
    [userId]
  )

  const { data, isLoading, isValidating, error, mutate } = useCachedQuery(
    \`user:\${userId}\`,
    fetcher,
    {
      ttl: 60000,       // Cache for 1 minute
      staleTime: 30000, // Refetch on mount when older than 30 seconds
    }
  )

  if (isLoading) return <div>Loading...</div>
  if (error) return <div>Error: {error.message}</div>

  return (
    <div>
      <h1>{data?.name}</h1>
      <p>{data?.email}</p>
      {isValidating && <span>Refreshing...</span>}
      <button onClick={() => mutate()}>Refresh</button>
    </div>
  )
}`}
          language="tsx"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <h4 className="text-sky-400 font-semibold mb-2">Return Value</h4>
          <ul className="list-disc list-inside text-slate-300 space-y-1 text-sm">
            <li><code>data</code> - The cached or fetched data (or undefined)</li>
            <li><code>isLoading</code> - True while fetching with no data yet</li>
            <li><code>isValidating</code> - True during any fetch</li>
            <li><code>error</code> - Error object if the last fetch failed</li>
            <li><code>mutate</code> - Refetch, or write a new value to the cache</li>
          </ul>
        </div>
      </section>

      {/* useCachedQuery Options */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">useCachedQuery Options</h2>
        <CodeBlock
          code={`useCachedQuery(key, fetcher, {
  // Time-to-live in milliseconds
  ttl: 60000,

  // Time before data becomes stale (stale data is refetched on mount)
  staleTime: 30000,

  // Refetch when the window regains focus, if stale or missing (default false)
  revalidateOnFocus: true,

  // Refetch when the browser goes back online (default false)
  revalidateOnReconnect: true,

  // Refetch at intervals (milliseconds)
  revalidateInterval: 30000,

  // Skip a fetch if the last one started less than this many ms ago (default 2000)
  dedupingInterval: 2000,

  // Callbacks (keep them stable, e.g. with useCallback)
  onSuccess: handleSuccess,
  onError: handleError,
})

// mutate() refetches; mutate(value), mutate(promise) or
// mutate((current) => next) writes to the cache and updates data
await mutate((current) => ({ ...current!, name: 'Updated' }))`}
          language="typescript"
        />
      </section>

      {/* useCacheInvalidation */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">useCacheInvalidation</h2>
        <p className="text-slate-300 mb-4">
          Utilities for invalidating cached data:
        </p>
        <CodeBlock
          code={`import { useCacheInvalidation } from '@oxog/cachekeeper/react'

function LogoutButton() {
  const {
    invalidate,      // Delete a key
    invalidateByTag, // Delete entries with a tag (or any of several tags); returns the count
    clear,           // Clear the entire cache
  } = useCacheInvalidation()

  const handleLogout = async () => {
    // Clear user-related cache
    invalidateByTag(['user', 'session'])

    // Or clear everything
    // clear()

    await logout()
  }

  return <button onClick={handleLogout}>Logout</button>
}

// Invalidate after mutation
function UpdateUserForm({ userId }: { userId: string }) {
  const { invalidate } = useCacheInvalidation()

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await updateUser(userId, new FormData(event.currentTarget))

    // Invalidate the cached user data
    invalidate(\`user:\${userId}\`)
  }

  return <form onSubmit={handleSubmit}>...</form>
}`}
          language="tsx"
        />
      </section>

      {/* useCacheStats */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">useCacheStats</h2>
        <p className="text-slate-300 mb-4">
          Real-time cache statistics:
        </p>
        <CodeBlock
          code={`import { formatBytes } from '@oxog/cachekeeper'
import { useCacheStats } from '@oxog/cachekeeper/react'

function CacheMonitor() {
  const stats = useCacheStats({
    refreshInterval: 1000, // Update every second (default: only on mount)
  })

  return (
    <div className="stats-panel">
      <div>
        <label>Hit Rate</label>
        <span>{(stats.hitRate * 100).toFixed(1)}%</span>
      </div>
      <div>
        <label>Entries</label>
        <span>{stats.size} / {stats.maxSize}</span>
      </div>
      <div>
        <label>Memory</label>
        <span>{formatBytes(stats.memoryUsage)}</span>
      </div>
      <div>
        <label>Hits / Misses</label>
        <span>{stats.hits} / {stats.misses}</span>
      </div>
    </div>
  )
}`}
          language="tsx"
        />
      </section>

      {/* withCache HOC */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">withCache HOC</h2>
        <p className="text-slate-300 mb-4">
          Higher-order component that injects the cache as a <code className="text-sky-400">cache</code> prop:
        </p>
        <CodeBlock
          code={`import { Component } from 'react'
import { withCache, type WithCacheProps } from '@oxog/cachekeeper/react'

interface Props extends WithCacheProps<User> {
  userId: string
}

class UserProfileClass extends Component<Props> {
  render() {
    const { cache, userId } = this.props
    const user = cache.get(\`user:\${userId}\`)
    return <div>{user?.name}</div>
  }
}

// The wrapped component takes every prop except cache
export const UserProfile = withCache(UserProfileClass)

// <UserProfile userId="1" />`}
          language="tsx"
        />
      </section>

      {/* Multiple Caches */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Multiple Caches</h2>
        <p className="text-slate-300 mb-4">
          There are no named providers. <code className="text-sky-400">useCache()</code> returns the nearest
          provider's cache, so nest providers for subtrees or import other instances directly:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'
import { CacheProvider, useCache } from '@oxog/cachekeeper/react'

export const apiCache = createCache({ strategy: 'lru', maxSize: 100 })
export const uiCache = createCache({ strategy: 'fifo', maxSize: 50 })

function App() {
  return (
    <CacheProvider cache={apiCache}>
      <Dashboard />
      <CacheProvider cache={uiCache}>
        <Sidebar />
      </CacheProvider>
    </CacheProvider>
  )
}

function Sidebar() {
  // Nearest provider: uiCache
  const cache = useCache()

  // Use the module export for the other one
  const apiEntries = apiCache.size

  return <aside>{cache.size} UI entries, {apiEntries} API entries</aside>
}`}
          language="tsx"
        />
      </section>

      {/* SSR Considerations */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Server-Side Rendering</h2>
        <p className="text-slate-300 mb-4">
          The hooks read the cache synchronously during render, so data already in the cache is rendered on the
          server. Effects (fetching, revalidation) only run in the browser. Don't share one module-level cache
          between server requests:
        </p>
        <CodeBlock
          code={`// pages/_app.tsx (Next.js pages router)
import { useState, type ComponentType } from 'react'
import { createCache } from '@oxog/cachekeeper'
import { CacheProvider, useCache, useCachedQuery } from '@oxog/cachekeeper/react'

export default function MyApp({ Component, pageProps }: { Component: ComponentType<any>; pageProps: any }) {
  // One cache per request on the server, one per page load in the browser.
  // checkInterval: 0 avoids a background prune timer for server-side caches.
  const [cache] = useState(() =>
    createCache({ maxSize: 100, checkInterval: typeof window === 'undefined' ? 0 : 60000 })
  )

  return (
    <CacheProvider cache={cache}>
      <Component {...pageProps} />
    </CacheProvider>
  )
}

// Seed the cache with server data; the hooks read the cache during the first render
function Page({ initialData }: { initialData: PageData }) {
  const cache = useCache<PageData>()
  if (!cache.has('page-data')) cache.set('page-data', initialData)

  const { data } = useCachedQuery('page-data', fetchPageData)
  return <div>{data?.title}</div>
}

export async function getServerSideProps() {
  const data = await fetchPageData()
  return { props: { initialData: data } }
}`}
          language="tsx"
        />
      </section>

      {/* Best Practices */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Best Practices</h2>
        <div className="space-y-4">
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h4 className="text-sky-400 font-semibold mb-2">Use Stable Keys</h4>
            <p className="text-slate-300 text-sm">
              Cache keys should be stable and deterministic. Include all variables
              that affect the fetched data in the key.
            </p>
          </div>
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h4 className="text-sky-400 font-semibold mb-2">Prefer useCachedQuery</h4>
            <p className="text-slate-300 text-sm">
              For data fetching, prefer <code>useCachedQuery</code> over manual
              cache operations. It handles loading states, errors, and refetching.
            </p>
          </div>
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h4 className="text-sky-400 font-semibold mb-2">Use Tags for Related Data</h4>
            <p className="text-slate-300 text-sm">
              Tag related entries (with <code>set()</code> options or <code>useCachedValue</code>'s{' '}
              <code>tags</code>) for bulk invalidation, e.g. tag all user-related entries with the user ID.
            </p>
          </div>
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h4 className="text-sky-400 font-semibold mb-2">Invalidate After Mutations</h4>
            <p className="text-slate-300 text-sm">
              After updating data on the server, invalidate the corresponding cache entries, or call{' '}
              <code>mutate()</code> so the component on screen refetches.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
