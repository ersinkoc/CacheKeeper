import assert from 'node:assert/strict'
import { createCache } from '@oxog/cachekeeper'
import { createMemoryStorage } from '@oxog/cachekeeper/storage'
import { tieredPlugin } from '@oxog/cachekeeper/plugins'
import { createRequire } from 'node:module'

const pkg = createRequire(import.meta.url)('@oxog/cachekeeper/package.json')

assert.match(pkg.version, /^\d+\.\d+\.\d+/)

// Concurrent getOrSet calls share one factory run
const cache = createCache({ checkInterval: 0 })
let calls = 0
const factory = async () => {
  calls++
  return 'v'
}
assert.deepEqual(await Promise.all([cache.getOrSet('k', factory), cache.getOrSet('k', factory)]), [
  'v',
  'v',
])
assert.equal(calls, 1)
cache.destroy()

// Storage write-through and hydration
const storage = createMemoryStorage()
const first = createCache({ storage, checkInterval: 0 })
first.set('persisted', { n: 1 })
first.destroy()
const second = createCache({ storage, checkInterval: 0 })
await second.ready()
assert.deepEqual(second.get('persisted'), { n: 1 })
second.destroy()

// Tiered plugin (plugins entry) serves L2 on an L1 miss
const tiered = createCache({
  maxSize: 1,
  checkInterval: 0,
  plugins: [
    tieredPlugin({ l1: { storage: 'memory', maxSize: 1 }, l2: { storage: 'memory', maxSize: 10 } }),
  ],
})
tiered.set('a', 1)
tiered.set('b', 2)
assert.equal(tiered.get('a'), 1)
tiered.destroy()

console.log('ESM smoke ok')
