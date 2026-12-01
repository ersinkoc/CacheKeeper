import { CodeBlock } from '../../components/CodeBlock'

export function Events() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-4xl font-bold text-white mb-4">Events</h1>
      <p className="text-lg text-slate-300 mb-8">
        Subscribe to cache lifecycle events for logging, debugging, and reactive updates.
      </p>

      {/* Available Events */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Available Events</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Event</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Triggered When</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">hit</td>
                <td className="py-3 px-4 text-slate-300">get() finds a live entry</td>
                <td className="py-3 px-4 text-slate-400">key, value, entry</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">miss</td>
                <td className="py-3 px-4 text-slate-300">get() finds no live entry</td>
                <td className="py-3 px-4 text-slate-400">key</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">set</td>
                <td className="py-3 px-4 text-slate-300">A value is stored (new or updated)</td>
                <td className="py-3 px-4 text-slate-400">key, value, entry, isUpdate</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">delete</td>
                <td className="py-3 px-4 text-slate-300">An entry is removed by delete(), expiry, eviction or invalidateByTag() (not by clear())</td>
                <td className="py-3 px-4 text-slate-400">key, value, reason</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">expire</td>
                <td className="py-3 px-4 text-slate-300">An expired entry is found by get(), has() or prune(), or expire() is called</td>
                <td className="py-3 px-4 text-slate-400">key, value, entry</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">evict</td>
                <td className="py-3 px-4 text-slate-300">An entry is evicted by the strategy, maxMemory or resize()</td>
                <td className="py-3 px-4 text-slate-400">key, value, entry, strategy</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">clear</td>
                <td className="py-3 px-4 text-slate-300">clear() is called</td>
                <td className="py-3 px-4 text-slate-400">count</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">prune</td>
                <td className="py-3 px-4 text-slate-300">prune() removes at least one entry</td>
                <td className="py-3 px-4 text-slate-400">count</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Subscribing to Events */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Subscribing to Events</h2>
        <p className="text-slate-300 mb-4">
          Use the <code className="text-sky-400">on()</code> method to subscribe to events:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

const cache = createCache()

// Subscribe to hit events
cache.on('hit', (event) => {
  console.log(\`Cache hit: \${event.key}\`)
  console.log(\`Value: \`, event.value)
})

// Subscribe to miss events
cache.on('miss', (event) => {
  console.log(\`Cache miss: \${event.key}\`)
})

// Subscribe to set events
cache.on('set', (event) => {
  console.log(\`Set: \${event.key} (update: \${event.isUpdate})\`)
  console.log(\`TTL: \${event.entry.ttl}ms\`)
  console.log(\`Tags: \`, event.entry.tags)
})

// Subscribe to delete events
cache.on('delete', (event) => {
  console.log(\`Deleted: \${event.key}\`)
  console.log(\`Reason: \${event.reason}\`) // 'manual' | 'expire' | 'evict' | 'tag'
})

// Or pass callbacks when creating the cache
const logged = createCache({
  onEvict: (event) => console.log(\`Evicted \${event.key}\`),
})`}
          language="typescript"
        />
      </section>

      {/* Unsubscribing */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Unsubscribing</h2>
        <p className="text-slate-300 mb-4">
          The <code className="text-sky-400">on()</code> method returns an unsubscribe function:
        </p>
        <CodeBlock
          code={`import type { HitEvent } from '@oxog/cachekeeper'

// Subscribe returns unsubscribe function
const unsubscribe = cache.on('hit', (event) => {
  console.log(\`Hit: \${event.key}\`)
})

// Later, stop listening
unsubscribe()

// Or use off() method
function handleHit(event: HitEvent<unknown>) {
  console.log(\`Hit: \${event.key}\`)
}

cache.on('hit', handleHit)
cache.off('hit', handleHit)`}
          language="typescript"
        />
      </section>

      {/* One-time Events */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">One-time Events</h2>
        <p className="text-slate-300 mb-4">
          Use <code className="text-sky-400">once()</code> to subscribe to a single event:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

const cache = createCache()

// Only fires once, then automatically unsubscribes
cache.once('set', (event) => {
  console.log(\`First set: \${event.key}\`)
})

cache.set('a', 1) // Logs: "First set: a"
cache.set('b', 2) // Nothing logged`}
          language="typescript"
        />
      </section>

      {/* Event Payloads */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Event Payloads</h2>
        <p className="text-slate-300 mb-4">
          Each event type has a specific payload structure. Handlers run synchronously; an error thrown
          by a handler is caught and logged with <code className="text-sky-400">console.error</code>, and
          async handlers are not awaited.
        </p>
        <CodeBlock
          code={`import type { CacheEntry } from '@oxog/cachekeeper'

// These payload types are exported from '@oxog/cachekeeper'
// (T is the cache value type)

interface HitEvent<T> {
  key: string
  value: T
  entry: CacheEntry<T>
}

interface MissEvent {
  key: string
}

interface SetEvent<T> {
  key: string
  value: T
  entry: CacheEntry<T> // ttl, tags, expiresAt, size, ...
  isUpdate: boolean
}

interface DeleteEvent<T> {
  key: string
  value: T
  reason: 'manual' | 'expire' | 'evict' | 'clear' | 'tag'
}

interface ExpireEvent<T> {
  key: string
  value: T
  entry: CacheEntry<T>
}

interface EvictEvent<T> {
  key: string
  value: T
  entry: CacheEntry<T>
  strategy: 'lru' | 'lfu' | 'fifo' | 'ttl' | 'swr' | 'memory' | 'custom'
}

interface ClearEvent {
  count: number
  namespace?: string
}

interface PruneEvent {
  count: number
}`}
          language="typescript"
        />
      </section>

      {/* Use Cases */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Use Cases</h2>

        <h3 className="text-xl font-semibold text-white mb-3">Debug Logging</h3>
        <CodeBlock
          code={`// Log all cache activity in development
if (process.env.NODE_ENV === 'development') {
  cache.on('hit', (e) => console.log(\`[CACHE HIT] \${e.key}\`))
  cache.on('miss', (e) => console.log(\`[CACHE MISS] \${e.key}\`))
  cache.on('set', (e) => console.log(\`[CACHE SET] \${e.key}\`))
  cache.on('delete', (e) => console.log(\`[CACHE DEL] \${e.key} (\${e.reason})\`))
  cache.on('evict', (e) => console.log(\`[CACHE EVICT] \${e.key} by \${e.strategy}\`))
}`}
          language="typescript"
        />

        <h3 className="text-xl font-semibold text-white mb-3 mt-6">Metrics Collection</h3>
        <CodeBlock
          code={`// Track cache metrics
const metrics = {
  hits: 0,
  misses: 0,
  sets: 0,
  evictions: 0,
}

cache.on('hit', () => metrics.hits++)
cache.on('miss', () => metrics.misses++)
cache.on('set', () => metrics.sets++)
cache.on('evict', () => metrics.evictions++)

// Report metrics periodically
setInterval(() => {
  const total = metrics.hits + metrics.misses
  const hitRate = total === 0 ? 0 : metrics.hits / total
  console.log(\`Hit rate: \${(hitRate * 100).toFixed(1)}%\`)
  console.log(\`Evictions: \${metrics.evictions}\`)
}, 60000)`}
          language="typescript"
        />

        <h3 className="text-xl font-semibold text-white mb-3 mt-6">Reactive Updates</h3>
        <CodeBlock
          code={`// React to cache changes
cache.on('set', (event) => {
  if (event.key.startsWith('user:')) {
    notifyUserDataChanged(event.key, event.value)
  }
})

cache.on('expire', (event) => {
  // Session expired, redirect to login
  if (event.key === 'session') {
    window.location.href = '/login'
  }
})`}
          language="typescript"
        />

        <h3 className="text-xl font-semibold text-white mb-3 mt-6">Write-through Pattern</h3>
        <CodeBlock
          code={`// Sync cache changes to server (handlers are not awaited,
// so catch errors yourself)
cache.on('set', (event) => {
  if (event.key.startsWith('user-settings:')) {
    fetch('/api/settings', {
      method: 'POST',
      body: JSON.stringify(event.value),
    }).catch((error) => console.error('sync failed', error))
  }
})

cache.on('delete', (event) => {
  if (event.key.startsWith('user-settings:') && event.reason === 'manual') {
    fetch(\`/api/settings/\${event.key}\`, { method: 'DELETE' })
      .catch((error) => console.error('sync failed', error))
  }
})`}
          language="typescript"
        />
      </section>
    </div>
  )
}
