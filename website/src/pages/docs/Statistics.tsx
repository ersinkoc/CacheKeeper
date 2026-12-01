import { CodeBlock } from '../../components/CodeBlock'

export function Statistics() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-4xl font-bold text-white mb-4">Statistics</h1>
      <p className="text-lg text-slate-300 mb-8">
        Track cache performance with built-in statistics and metrics.
      </p>

      {/* Getting Stats */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Getting Statistics</h2>
        <p className="text-slate-300 mb-4">
          Use the <code className="text-sky-400">getStats()</code> method to get current cache statistics:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'

const cache = createCache({ maxSize: 100 })

// Perform some operations
cache.set('a', 1)
cache.set('b', 2)
cache.get('a') // hit
cache.get('c') // miss

// Get statistics
const stats = cache.getStats()
console.log(stats)
// {
//   hits: 1,
//   misses: 1,
//   hitRate: 0.5,
//   sets: 2,
//   deletes: 0,
//   evictions: 0,
//   expirations: 0,
//   size: 2,
//   maxSize: 100,
//   memoryUsage: 16,
//   maxMemory: undefined,
//   namespaces: [],
//   oldestEntry: 'a',
//   newestEntry: 'a',  // 'b' if it was created in a later millisecond
//   avgTTL: undefined,
//   uptime: 0          // ms since creation or resetStats()
// }

// Shortcuts
cache.hits    // 1
cache.misses  // 1
cache.hitRate // 0.5`}
          language="typescript"
        />
      </section>

      {/* Stats Properties */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Available Statistics</h2>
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
                <td className="py-3 px-4 text-sky-400 font-mono">hits</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">Number of get() hits</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">misses</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">Number of get() misses</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">hitRate</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">hits / (hits + misses), from 0 to 1</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">sets</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">Number of set() calls</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">deletes</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">Number of removed entries (delete, expiry, tag invalidation)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">evictions</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">Entries evicted by the strategy, maxMemory or resize()</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">expirations</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">Entries removed because their TTL expired</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">size</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">Current number of entries</td>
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
                <td className="py-3 px-4 text-sky-400 font-mono">maxMemory</td>
                <td className="py-3 px-4 text-slate-400">number | undefined</td>
                <td className="py-3 px-4 text-slate-300">Configured memory limit</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">namespaces</td>
                <td className="py-3 px-4 text-slate-400">string[]</td>
                <td className="py-3 px-4 text-slate-300">Key prefixes in use (text before the first ':')</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">oldestEntry / newestEntry</td>
                <td className="py-3 px-4 text-slate-400">string | undefined</td>
                <td className="py-3 px-4 text-slate-300">Keys of the oldest and newest entries by creation time</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">avgTTL</td>
                <td className="py-3 px-4 text-slate-400">number | undefined</td>
                <td className="py-3 px-4 text-slate-300">Average TTL of entries that have one</td>
              </tr>
              <tr>
                <td className="py-3 px-4 text-sky-400 font-mono">uptime</td>
                <td className="py-3 px-4 text-slate-400">number</td>
                <td className="py-3 px-4 text-slate-300">Milliseconds since creation or the last resetStats()</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Hit Rate */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Understanding Hit Rate</h2>
        <p className="text-slate-300 mb-4">
          The hit rate is the ratio of cache hits to total lookups:
        </p>
        <CodeBlock
          code={`const stats = cache.getStats()

// hitRate = hits / (hits + misses), 0 when there were no lookups
console.log(\`Hit rate: \${(stats.hitRate * 100).toFixed(1)}%\`)

// Interpret the hit rate
if (stats.hitRate > 0.9) {
  console.log('Excellent cache efficiency')
} else if (stats.hitRate > 0.7) {
  console.log('Good cache efficiency')
} else if (stats.hitRate > 0.5) {
  console.log('Moderate cache efficiency')
} else {
  console.log('Consider adjusting cache size or TTL')
}`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <h4 className="text-sky-400 font-semibold mb-2">Improving Hit Rate</h4>
          <ul className="list-disc list-inside text-slate-300 space-y-1 text-sm">
            <li>Increase <code>maxSize</code> if evictions are high</li>
            <li>Increase <code>ttl</code> if data changes slowly</li>
            <li>Use appropriate eviction strategy for your access pattern</li>
            <li>Pre-warm cache with frequently accessed data</li>
          </ul>
        </div>
      </section>

      {/* Memory Usage */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Memory Usage</h2>
        <p className="text-slate-300 mb-4">
          Track memory consumption with the <code className="text-sky-400">memoryUsage</code> stat. It is the sum of
          estimated entry sizes (see <code className="text-sky-400">estimateSize()</code>), not a measurement of the JavaScript heap:
        </p>
        <CodeBlock
          code={`import { formatBytes } from '@oxog/cachekeeper'

const stats = cache.getStats()

// Format for display
console.log(\`Memory: \${formatBytes(stats.memoryUsage)}\`)
// e.g. "Memory: 1.5 MB"

// Check against a limit
const maxMemory = 10 * 1024 * 1024 // 10 MB
const usage = stats.memoryUsage / maxMemory

if (usage > 0.9) {
  console.warn('Cache memory usage is high')
}`}
          language="typescript"
        />
      </section>

      {/* Resetting Stats */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Resetting Statistics</h2>
        <p className="text-slate-300 mb-4">
          Reset statistics to start fresh:
        </p>
        <CodeBlock
          code={`// Reset all counters (hits, misses, sets, deletes, evictions, expirations, uptime)
cache.resetStats()

// Stats are cleared
const stats = cache.getStats()
console.log(stats.hits)    // 0
console.log(stats.misses)  // 0

// Useful for:
// - After cache warm-up period
// - At the start of a new session
// - For A/B testing different strategies`}
          language="typescript"
        />
      </section>

      {/* React Hook */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">React Integration</h2>
        <p className="text-slate-300 mb-4">
          Use the <code className="text-sky-400">useCacheStats</code> hook for real-time statistics:
        </p>
        <CodeBlock
          code={`import { formatBytes } from '@oxog/cachekeeper'
import { useCacheStats } from '@oxog/cachekeeper/react'

function CacheMonitor() {
  const stats = useCacheStats({
    refreshInterval: 1000, // Update every second (default: only on mount)
  })

  return (
    <div className="cache-monitor">
      <div>
        <span>Hit Rate</span>
        <span>{(stats.hitRate * 100).toFixed(1)}%</span>
      </div>
      <div>
        <span>Entries</span>
        <span>{stats.size} / {stats.maxSize}</span>
      </div>
      <div>
        <span>Memory</span>
        <span>{formatBytes(stats.memoryUsage)}</span>
      </div>
      <div>
        <span>Evictions</span>
        <span>{stats.evictions}</span>
      </div>
    </div>
  )
}`}
          language="tsx"
        />
      </section>

      {/* Monitoring Dashboard */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Building a Monitoring Dashboard</h2>
        <p className="text-slate-300 mb-4">
          Combine statistics with events for comprehensive monitoring:
        </p>
        <CodeBlock
          code={`import { createCache, type CacheStats } from '@oxog/cachekeeper'

const cache = createCache()

// Track stats over time
const history: (CacheStats & { timestamp: number })[] = []

setInterval(() => {
  history.push({ ...cache.getStats(), timestamp: Date.now() })

  // Keep last hour of data
  const oneHourAgo = Date.now() - 3600000
  while (history.length > 0 && history[0].timestamp < oneHourAgo) {
    history.shift()
  }
}, 60000)

// Calculate trends
function getHitRateTrend() {
  if (history.length < 2) return 0

  const recent = history.slice(-5).map((h) => h.hitRate)
  const older = history.slice(0, 5).map((h) => h.hitRate)

  const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length
  const olderAvg = older.reduce((a, b) => a + b, 0) / older.length

  return recentAvg - olderAvg
}

// Alert on low hit rate
cache.on('miss', () => {
  const { hitRate, hits, misses } = cache.getStats()
  if (hitRate < 0.5 && hits + misses > 100) {
    console.warn('Cache hit rate below 50%')
  }
})`}
          language="typescript"
        />
      </section>

      {/* Best Practices */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Best Practices</h2>
        <div className="space-y-4">
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h4 className="text-sky-400 font-semibold mb-2">Monitor After Warm-up</h4>
            <p className="text-slate-300 text-sm">
              Reset statistics after your cache warm-up period to get accurate metrics
              for steady-state operation.
            </p>
          </div>
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h4 className="text-sky-400 font-semibold mb-2">Track Eviction Rate</h4>
            <p className="text-slate-300 text-sm">
              High eviction rates may indicate your cache is too small. Consider
              increasing maxSize if evictions are frequent.
            </p>
          </div>
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h4 className="text-sky-400 font-semibold mb-2">Use formatBytes</h4>
            <p className="text-slate-300 text-sm">
              CacheKeeper exports <code>formatBytes</code> utility for human-readable
              memory sizes.
            </p>
          </div>
          <div className="p-4 bg-slate-800 rounded-lg border border-slate-700">
            <h4 className="text-sky-400 font-semibold mb-2">Compare Strategies</h4>
            <p className="text-slate-300 text-sm">
              Use statistics to compare different eviction strategies for your
              specific workload.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
