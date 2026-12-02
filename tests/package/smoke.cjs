const assert = require('node:assert/strict')
const { createCache } = require('@oxog/cachekeeper')
const { createMemoryStorage } = require('@oxog/cachekeeper/storage')
const { compressionPlugin } = require('@oxog/cachekeeper/plugins')
const react = require('@oxog/cachekeeper/react')

assert.equal(typeof react.CacheProvider, 'function')

const storage = createMemoryStorage()
const cache = createCache({
  storage,
  checkInterval: 0,
  plugins: [compressionPlugin({ threshold: 10 })],
})
const value = `${'a'.repeat(200)}\u0001${'b'.repeat(200)}`
cache.set('k', value)
assert.equal(cache.get('k'), value)
assert.deepEqual(storage.keys(), ['k'])

const double = cache.memoize((n) => n * 2)
const square = cache.memoize((n) => n * n)
assert.equal(double(3), 6)
assert.equal(square(3), 9)
cache.destroy()

console.log('CJS smoke ok')
