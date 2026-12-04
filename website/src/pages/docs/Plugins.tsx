import { CodeBlock } from '../../components/CodeBlock'

export function Plugins() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-4xl font-bold text-white mb-4">Plugins</h1>
      <p className="text-lg text-slate-300 mb-8">
        Extend CacheKeeper functionality with built-in and custom plugins.
      </p>

      {/* Using Plugins */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Using Plugins</h2>
        <p className="text-slate-300 mb-4">
          Add plugins when creating a cache:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'
import { compressionPlugin, loggingPlugin } from '@oxog/cachekeeper/plugins'

const cache = createCache({
  maxSize: 100,
  plugins: [
    loggingPlugin({ level: 'debug' }),
    compressionPlugin({ threshold: 1024 }),
  ],
})`}
          language="typescript"
        />
      </section>

      {/* Compression Plugin */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Compression Plugin</h2>
        <p className="text-slate-300 mb-4">
          Run-length encodes long <em>string</em> values (at least <code className="text-sky-400">threshold</code>{' '}
          characters and never less than 100) and keeps the encoded form only when it is shorter. Other values are
          stored unchanged. It only helps with strings that contain long runs of the same character:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'
import { compressionPlugin } from '@oxog/cachekeeper/plugins'

const cache = createCache<string>({
  plugins: [
    compressionPlugin({
      // Only compress strings of at least 1024 characters
      threshold: 1024,
    }),
  ],
})

// A long string with repeated runs is stored run-length encoded
const report = '-'.repeat(5000)
cache.set('report', report)

console.log(cache.getEntry('report')?.value.length) // 64 (stored form)

// Decompression is transparent
console.log(cache.get('report') === report) // true`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <h4 className="text-sky-400 font-semibold mb-2">Options</h4>
          <ul className="list-disc list-inside text-slate-300 space-y-1 text-sm">
            <li><code>threshold</code> - Minimum string length to try compression (default: 1024). A string is only stored compressed when that makes it shorter</li>
            <li><code>algorithm</code> - Only <code>'lz'</code> (the built-in run-length encoding)</li>
          </ul>
        </div>
      </section>

      {/* encryptionPlugin (obfuscation only) */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">encryptionPlugin (deprecated, obfuscation only)</h2>
        <p className="text-slate-300 mb-4">
          Despite its name, <code className="text-sky-400">encryptionPlugin</code> does <strong>not</strong> encrypt.
          It XORs values with a repeating key and base64-encodes the result so they are not kept as plain text.
          That hides values from casual inspection only: it provides no confidentiality or integrity. It is
          deprecated since 1.1.0, logs a one-time warning unless <code className="text-sky-400">acknowledgeInsecure: true</code>{' '}
          is passed, requires a <code className="text-sky-400">key</code> of at least 8 characters, and ignores the{' '}
          <code className="text-sky-400">algorithm</code> option.
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'
import { encryptionPlugin } from '@oxog/cachekeeper/plugins'

/** @deprecated - obfuscation only, NOT encryption */
const cache = createCache({
  plugins: [
    encryptionPlugin({
      key: 'at-least-8-chars',     // XOR key
      acknowledgeInsecure: true,   // silence the one-time console warning
    }),
  ],
})

// Stored as a base64 XOR-obfuscated string, not as plain text
cache.set('theme', { mode: 'dark' })

// Reversed on read
cache.get('theme') // { mode: 'dark' }`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-yellow-900/20 rounded-lg border border-yellow-700/50">
          <h4 className="text-yellow-400 font-semibold mb-2">Do not use it for secrets</h4>
          <p className="text-slate-300 text-sm">
            Anyone who can read the stored value and the page's JavaScript can recover it. To protect
            sensitive data, encrypt it yourself before calling <code>cache.set()</code> (for example with
            Web Crypto <code>AES-GCM</code> or Node's <code>crypto</code> module), or don't cache it at all.
            Since 1.1.1 every value keeps its type (the string <code>'1234'</code> comes back as a string); values
            written by 1.1.0 are still readable.
          </p>
        </div>
      </section>

      {/* Logging Plugin */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Logging Plugin</h2>
        <p className="text-slate-300 mb-4">
          Log cache operations for debugging. Operation messages are logged at <code className="text-sky-400">debug</code>{' '}
          level, so set <code className="text-sky-400">level: 'debug'</code> to see them:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'
import { loggingPlugin } from '@oxog/cachekeeper/plugins'

const cache = createCache({
  plugins: [
    loggingPlugin({
      level: 'debug',     // 'debug' | 'info' | 'warn' | 'error' (default 'info')
      logger: console,    // Custom logger (optional)
      prefix: '[Cache]',  // Default prefix
      logValues: false,   // Include values in log output (default false)
    }),
  ],
})
// [Cache] Cache initialized { maxSize: 1000 }

cache.set('key', 'value')
// [Cache] SET key { ttl: undefined, tags: undefined }
// [Cache] STORED key { size: 10, ttl: undefined, tags: [] }

cache.get('key')
// [Cache] GET key
// [Cache] HIT key

cache.get('missing')
// [Cache] GET missing
// [Cache] MISS missing`}
          language="typescript"
        />
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'
import { loggingPlugin } from '@oxog/cachekeeper/plugins'
import pino from 'pino'

const logger = pino({ level: 'debug' })

const cache = createCache({
  plugins: [
    loggingPlugin({
      level: 'info',
      logger: {
        debug: logger.debug.bind(logger),
        info: logger.info.bind(logger),
        warn: logger.warn.bind(logger),
        error: logger.error.bind(logger),
      },
    }),
  ],
})`}
          language="typescript"
        />
      </section>

      {/* Tiered Plugin */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Tiered Cache Plugin</h2>
        <p className="text-slate-300 mb-4">
          Adds a second-level cache behind the cache it is attached to:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'
import { tieredPlugin } from '@oxog/cachekeeper/plugins'

// L1 is the cache the plugin is attached to (its own maxSize, ttl and storage apply)
const cache = createCache({
  maxSize: 100,
  plugins: [
    tieredPlugin({
      l1: { storage: 'memory', maxSize: 100, ttl: 60000 }, // ttl used when promoting from L2
      l2: { storage: 'local', maxSize: 1000 },             // separate internal cache
    }),
  ],
})

// Writes go to L1 and L2
cache.set('key', 'value')

// Reads check L1 first; an L1 miss that L2 can serve is promoted to L1
const value = cache.get('key')`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <h4 className="text-sky-400 font-semibold mb-2">How It Works</h4>
          <ul className="list-disc list-inside text-slate-300 space-y-1 text-sm">
            <li>L1 is the host cache; <code>l1.ttl</code> is applied to promoted entries (<code>l1.storage</code> and <code>l1.maxSize</code> are not used)</li>
            <li>L2 is a separate internal cache created from <code>l2</code> (storage, maxSize, ttl)</li>
            <li>Every <code>set()</code> is written to L1 and L2; deletes also remove the L2 copy, evictions from L1 do not</li>
            <li>An L1 miss is looked up in L2 and promoted to L1</li>
            <li><code>clear()</code> empties both tiers; <code>invalidateByTag()</code> also removes matching entries that are only in L2 (evicted from L1 or persisted earlier)</li>
            <li><code>addTags()</code> and <code>removeTags()</code> update the L2 copy (and L2 storage) too, also for an entry that is only in L2</li>
          </ul>
        </div>
      </section>

      {/* Creating Custom Plugins */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Creating Custom Plugins</h2>
        <p className="text-slate-300 mb-4">
          A plugin is an object with a <code className="text-sky-400">name</code> and optional hooks.{' '}
          <code className="text-sky-400">beforeSerialize</code> / <code className="text-sky-400">afterDeserialize</code>{' '}
          run only when the cache has a <code className="text-sky-400">storage</code> adapter: on the stored value
          (after <code className="text-sky-400">beforeSet</code>) when an entry is persisted, and on the loaded value when
          entries are read back from storage.
        </p>
        <CodeBlock
          code={`import type { CacheEntry, CacheInstance, SetOptions } from '@oxog/cachekeeper'

// Shape of CachePlugin<T> (exported from '@oxog/cachekeeper')
interface CachePlugin<T = unknown> {
  name: string

  // Lifecycle hooks (all optional)
  onInit?: (cache: CacheInstance<T>) => void
  onDestroy?: (cache: CacheInstance<T>) => void

  // Operation hooks
  beforeGet?: (key: string) => void
  // Runs on hits and misses; return a value to replace the result
  afterGet?: (key: string, value: T | undefined) => T | undefined
  // Return { value, options } to transform what is stored
  beforeSet?: (key: string, value: T, options?: SetOptions) => { value: T; options?: SetOptions } | void
  afterSet?: (key: string, entry: CacheEntry<T>) => void
  // Return false to keep the entry
  beforeDelete?: (key: string) => boolean
  afterDelete?: (key: string, value: T) => void

  // Persistence hooks (only with a storage adapter)
  beforeSerialize?: (value: T) => T
  afterDeserialize?: (value: T) => T
}`}
          language="typescript"
        />
        <CodeBlock
          code={`import { createCache, type CachePlugin } from '@oxog/cachekeeper'

// Example: Validation plugin
const validationPlugin: CachePlugin = {
  name: 'validation',

  beforeSet(key, value) {
    // Validate key format
    if (!/^[a-z0-9:-]+$/i.test(key)) {
      throw new Error(\`Invalid cache key: \${key}\`)
    }

    // Validate value is serializable
    try {
      JSON.stringify(value)
    } catch {
      throw new Error('Value must be JSON serializable')
    }
    // Returning nothing keeps the value unchanged
  },
}

const cache = createCache({
  plugins: [validationPlugin],
})

cache.set('user:1', { name: 'John' }) // ok
// cache.set('user 1', {})            // throws: Invalid cache key: user 1`}
          language="typescript"
        />
      </section>

      {/* Transform Values Example */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Transform Values Example</h2>
        <p className="text-slate-300 mb-4">
          <code className="text-sky-400">beforeSet</code> can replace what is stored and{' '}
          <code className="text-sky-400">afterGet</code> what is returned:
        </p>
        <CodeBlock
          code={`import type { CachePlugin } from '@oxog/cachekeeper'

// Keep Date objects intact by storing a tagged JSON string
const datePlugin: CachePlugin = {
  name: 'date-serializer',

  beforeSet(_key, value, options) {
    const json = JSON.stringify(value, function (this: Record<string, unknown>, key, v: unknown) {
      const raw = this[key] // the value before Date.prototype.toJSON ran
      return raw instanceof Date ? { __date: raw.toISOString() } : v
    })
    return { value: json, options }
  },

  afterGet(_key, value) {
    if (typeof value !== 'string') return value
    return JSON.parse(value, (_k, v: { __date?: string } | null) =>
      v && typeof v === 'object' && typeof v.__date === 'string' ? new Date(v.__date) : v
    )
  },
}`}
          language="typescript"
        />
      </section>

      {/* Plugin Order */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">Plugin Execution Order</h2>
        <p className="text-slate-300 mb-4">
          Write-side hooks run in the order the plugins are listed; <code className="text-sky-400">afterGet</code>{' '}
          (and <code className="text-sky-400">afterDeserialize</code>) run in reverse order, so value transforms unwind
          like a stack. Stacking value-transforming plugins works:{' '}
          <code className="text-sky-400">{'[compressionPlugin(), encryptionPlugin(...)]'}</code> compresses then
          obfuscates on <code className="text-sky-400">set()</code>, and de-obfuscates then decompresses on{' '}
          <code className="text-sky-400">get()</code>:
        </p>
        <CodeBlock
          code={`import { createCache } from '@oxog/cachekeeper'
import { loggingPlugin, tieredPlugin } from '@oxog/cachekeeper/plugins'

const cache = createCache({
  plugins: [
    loggingPlugin(),   // 1
    validationPlugin,  // 2
    tieredPlugin({     // 3
      l1: { storage: 'memory', maxSize: 100 },
      l2: { storage: 'local', maxSize: 1000 },
    }),
  ],
})

// set(): beforeSet 1 -> 2 -> 3, store, afterSet 1 -> 2 -> 3
// get(): beforeGet 1 -> 2 -> 3, lookup, afterGet 3 -> 2 -> 1 (reversed)`}
          language="typescript"
        />
        <div className="mt-4 p-4 bg-slate-800 rounded-lg border border-slate-700">
          <h4 className="text-sky-400 font-semibold mb-2">Order Matters</h4>
          <p className="text-slate-300 text-sm">
            A plugin's <code>afterGet</code> sees the value returned by the plugin listed after it. Put logging
            first to log the values your code sets and gets; list <code>tieredPlugin</code> after
            value-transforming plugins so values it supplies from L2 are decoded too. An <code>afterGet</code> that
            returns <code>undefined</code> leaves the value unchanged. A <code>beforeSet</code> that throws aborts the <code>set()</code>, and a{' '}
            <code>beforeDelete</code> that returns <code>false</code> keeps the entry.
          </p>
        </div>
      </section>
    </div>
  )
}
