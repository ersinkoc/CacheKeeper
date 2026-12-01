import { CodeBlock } from '../../components/CodeBlock'

export function Strategies() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-4xl font-bold text-white mb-4">Eviction Strategies</h1>
      <p className="text-lg text-slate-300 mb-8">
        CacheKeeper supports multiple eviction strategies to handle cache overflow.
        Choose the strategy that best fits your use case.
      </p>

      {/* LRU */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">LRU (Least Recently Used)</h2>
        <p className="text-slate-300 mb-4">
          The default strategy. Evicts entries that haven't been used for the longest time.
          Each <code className="text-sky-400">get()</code>, <code className="text-sky-400">set()</code> or{' '}
          <code className="text-sky-400">touch()</code> marks the entry as most recently used.
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

const cache = createCache({
  strategy: 'lru',
  maxSize: 3,
})

cache.set('a', 1)
cache.set('b', 2)
cache.set('c', 3)

// Access 'a' - now 'b' is the least recently used
cache.get('a')

// Adding 'd' will evict 'b'
cache.set('d', 4)

console.log(cache.keys()) // ['a', 'c', 'd']`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <h4 className="text-sky-400 font-semibold mb-2">Best for:</h4>
          <ul className="list-disc list-inside text-slate-300 space-y-1">
            <li>General-purpose caching</li>
            <li>Session data and user preferences</li>
            <li>Recently viewed items</li>
            <li>API response caching</li>
          </ul>
        </div>
      </section>

      {/* LFU */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">LFU (Least Frequently Used)</h2>
        <p className="text-slate-300 mb-4">
          Evicts entries with the lowest access count. Each <code className="text-sky-400">get()</code> hit increments
          a counter; ties are broken by the oldest access. Entries that are read more often stay longer.
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

const cache = createCache({
  strategy: 'lfu',
  maxSize: 3,
})

cache.set('a', 1)
cache.set('b', 2)
cache.set('c', 3)

// Every get() increments the access count
cache.get('a') // a: 1
cache.get('a') // a: 2
cache.get('b') // b: 1

// 'c' has never been read (count 0), so it is evicted
cache.set('d', 4)

console.log(cache.keys()) // ['a', 'b', 'd']`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <h4 className="text-sky-400 font-semibold mb-2">Best for:</h4>
          <ul className="list-disc list-inside text-slate-300 space-y-1">
            <li>Caches with "hot" data that's accessed frequently</li>
            <li>Reference data and lookups</li>
            <li>Popular content caching</li>
            <li>Long-running applications</li>
          </ul>
        </div>
      </section>

      {/* FIFO */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">FIFO (First In First Out)</h2>
        <p className="text-slate-300 mb-4">
          Evicts the oldest entries first, regardless of how often they're accessed.
          Simple and predictable behavior.
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

const cache = createCache({
  strategy: 'fifo',
  maxSize: 3,
})

cache.set('a', 1) // First in
cache.set('b', 2)
cache.set('c', 3) // Last in

// Accessing doesn't change order
cache.get('a')
cache.get('a')

// 'a' is still first, so it will be evicted
cache.set('d', 4)

console.log(cache.keys()) // ['b', 'c', 'd']`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <h4 className="text-sky-400 font-semibold mb-2">Best for:</h4>
          <ul className="list-disc list-inside text-slate-300 space-y-1">
            <li>Queue-like data patterns</li>
            <li>Time-ordered data</li>
            <li>When all entries have equal importance</li>
            <li>Simple, predictable caching</li>
          </ul>
        </div>
      </section>

      {/* TTL */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">TTL (Time To Live Only)</h2>
        <p className="text-slate-300 mb-4">
          Only removes expired entries. Live entries are never evicted, so the cache can grow
          past <code className="text-sky-400">maxSize</code>. Useful when you want entries to persist until they expire.
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const cache = createCache({
  strategy: 'ttl',
  ttl: 5000, // 5 seconds default
})

cache.set('short', 'expires soon', { ttl: 1000 })
cache.set('long', 'expires later', { ttl: 10000 })

// After 2 seconds...
await sleep(2000)

console.log(cache.get('short')) // undefined (expired)
console.log(cache.get('long'))  // 'expires later'

// prune() removes all expired entries and returns how many it removed
// (it also runs every checkInterval ms, 60s by default)
cache.prune()`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <h4 className="text-sky-400 font-semibold mb-2">Best for:</h4>
          <ul className="list-disc list-inside text-slate-300 space-y-1">
            <li>Session tokens and auth data</li>
            <li>Rate limiting counters</li>
            <li>Temporary data with known lifetime</li>
            <li>When memory is not a concern</li>
          </ul>
        </div>
      </section>

      {/* SWR */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">SWR (Stale-While-Revalidate)</h2>
        <p className="text-slate-300 mb-4">
          Entries become <em>stale</em> after <code className="text-sky-400">staleTime</code> and expire after{' '}
          <code className="text-sky-400">ttl</code>. <code className="text-sky-400">getOrSet()</code> returns a stale value
          immediately and starts one background refresh. When the cache is full, the{' '}
          <code className="text-sky-400">swr</code> strategy evicts expired entries first, then the least recently used.
          (<code className="text-sky-400">staleTime</code> and stale-while-revalidate in <code className="text-sky-400">getOrSet()</code>{' '}
          work with every strategy.)
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

const cache = createCache({
  strategy: 'swr',
  ttl: 60000,       // Hard expiry: 1 minute
  staleTime: 10000, // Fresh for 10 seconds, then stale
})

// First call - nothing cached, fetchFromAPI runs
const data1 = await cache.getOrSet('api-data', fetchFromAPI)

// Within 10 seconds - fresh
cache.isFresh('api-data') // true

// After 10 seconds - stale but still returned
cache.isStale('api-data') // true
const data2 = await cache.getOrSet('api-data', fetchFromAPI)
// data2 is the stale value; fetchFromAPI runs once in the background
// and its result replaces the entry (fresh again for 10 seconds)

// After 60 seconds without a refresh - expired
cache.get('api-data') // undefined`}
          language="typescript"
        />
        <CodeBlock
          code={`// Check staleness yourself...
if (cache.isStale('api-data')) {
  fetchFromAPI().then((data) => cache.set('api-data', data))
}

// ...or set the stale window per entry
cache.set('config', config, {
  ttl: 60000,  // expires after 1 minute
  stale: 10000, // stale after 10 seconds
})

// revalidate() runs a fetcher and stores its result
await cache.revalidate('api-data', fetchFromAPI)`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <h4 className="text-sky-400 font-semibold mb-2">Best for:</h4>
          <ul className="list-disc list-inside text-slate-300 space-y-1">
            <li>API response caching</li>
            <li>Data that changes but doesn't need real-time accuracy</li>
            <li>Improving perceived performance</li>
            <li>React applications with useCachedQuery</li>
          </ul>
        </div>
      </section>

      {/* Custom Strategy */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Custom Strategy</h2>
        <p className="text-slate-300 mb-4">
          Implement your own eviction strategy by passing an object with a <code className="text-sky-400">shouldEvict</code> function (and optional <code className="text-sky-400">onAccess</code> / <code className="text-sky-400">onSet</code> hooks):
        </p>
        <CodeBlock
          code={`import { createCache, type CustomStrategy } from '@oxog/cachekeeper'

// Custom strategy: when the cache is full, evict the largest entry.
// shouldEvict() is called before a new key is inserted into a full cache;
// entries are passed least recently used first.
const largestFirst: CustomStrategy = {
  shouldEvict(entries, maxSize, context) {
    if (context.currentSize < maxSize) return []

    let largest = entries[0]
    for (const entry of entries) {
      if (entry.size > largest.size) largest = entry
    }
    return largest ? [largest.key] : []
  },
}

const cache = createCache({
  strategy: largestFirst,
  maxSize: 100,
})`}
          language="typescript"
        />
      </section>

      {/* Strategy Comparison */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Strategy Comparison</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Strategy</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Evicts Based On</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Work per eviction</th>
                <th className="text-left py-3 px-4 text-slate-300 font-semibold">Enforces maxSize</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">lru</td>
                <td className="py-3 px-4 text-slate-300">Least recent use</td>
                <td className="py-3 px-4 text-slate-400">Sort entries, O(n log n)</td>
                <td className="py-3 px-4 text-slate-400">Yes</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">lfu</td>
                <td className="py-3 px-4 text-slate-300">Access count, then oldest access</td>
                <td className="py-3 px-4 text-slate-400">Sort entries, O(n log n)</td>
                <td className="py-3 px-4 text-slate-400">Yes</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">fifo</td>
                <td className="py-3 px-4 text-slate-300">Insertion order</td>
                <td className="py-3 px-4 text-slate-400">Sort entries, O(n log n)</td>
                <td className="py-3 px-4 text-slate-400">Yes</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">ttl</td>
                <td className="py-3 px-4 text-slate-300">Expiration time</td>
                <td className="py-3 px-4 text-slate-400">Scan entries, O(n)</td>
                <td className="py-3 px-4 text-slate-400">No</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">swr</td>
                <td className="py-3 px-4 text-slate-300">Expired first, then least recent use</td>
                <td className="py-3 px-4 text-slate-400">Scan + sort, O(n log n)</td>
                <td className="py-3 px-4 text-slate-400">Yes</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
