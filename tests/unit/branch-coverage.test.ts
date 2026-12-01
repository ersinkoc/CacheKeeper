import { describe, it, expect, afterEach, vi } from 'vitest'
import { createCache } from '../../src/core/cache'
import { MemoryStorage } from '../../src/storage/memory'
import { LocalStorageAdapter } from '../../src/storage/local'
import { SessionStorageAdapter } from '../../src/storage/session'
import { FIFOStrategy } from '../../src/strategies/fifo'
import { LFUStrategy } from '../../src/strategies/lfu'
import { LRUStrategy } from '../../src/strategies/lru'
import { loggingPlugin } from '../../src/plugins/logging'
import { estimateSize } from '../../src/utils/size'
import { generateKeyFromArgs } from '../../src/utils/key'
import { TagIndex } from '../../src/core/tags'
import { EventEmitter } from '../../src/events/emitter'
import type { CacheEntry } from '../../src/types'

/**
 * Edge-case branches not reached by the feature-oriented suites.
 */
describe('edge-case branches', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('eviction strategies below capacity', () => {
    const entry = (key: string): CacheEntry<number> => ({
      key,
      value: 1,
      createdAt: 1,
      updatedAt: 1,
      accessedAt: 1,
      accessCount: 0,
      size: 8,
      tags: [],
    })
    const context = { currentSize: 1, maxSize: 5, currentMemory: 8 }

    it.each([
      ['fifo', new FIFOStrategy<number>()],
      ['lfu', new LFUStrategy<number>()],
      ['lru', new LRUStrategy<number>()],
    ])('%s evicts nothing while entries < maxSize', (_name, strategy) => {
      expect(strategy.shouldEvict([entry('a')], 5, context)).toEqual([])
    })
  })

  describe('loggingPlugin defaults', () => {
    it('logs to console at info level with the default prefix', () => {
      const info = vi.spyOn(console, 'info').mockImplementation(() => {})
      const debug = vi.spyOn(console, 'debug').mockImplementation(() => {})
      const cache = createCache({ checkInterval: 0, plugins: [loggingPlugin()] })

      cache.set('key', 'value')
      cache.get('key')

      expect(info).toHaveBeenCalledWith('[Cache] Cache initialized', expect.any(Object))
      expect(debug).not.toHaveBeenCalled()
      cache.destroy()
    })

    it('includes values on SET and HIT when logValues is true', () => {
      const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }
      const cache = createCache({
        checkInterval: 0,
        plugins: [loggingPlugin({ level: 'debug', logger, logValues: true })],
      })

      cache.set('key', 'value')
      cache.get('key')

      expect(logger.debug).toHaveBeenCalledWith(
        '[Cache] SET key',
        expect.objectContaining({ value: 'value' })
      )
      expect(logger.debug).toHaveBeenCalledWith('[Cache] HIT key', { value: 'value' })
      cache.destroy()
    })
  })

  describe('hydrating minimal persisted entries', () => {
    it('fills optional fields with defaults and drops invalid metadata', () => {
      const storage = new MemoryStorage()
      storage.set(
        'k',
        JSON.stringify({
          key: 'k',
          value: JSON.stringify('v'),
          createdAt: 1000,
          tags: ['t', 42],
          namespace: 'ns',
          metadata: 'not-an-object',
        })
      )

      const cache = createCache<string>({ checkInterval: 0, storage })
      const entry = cache.getEntry('k')

      expect(entry).toMatchObject({
        value: 'v',
        updatedAt: 1000,
        accessedAt: 1000,
        accessCount: 0,
        tags: ['t'],
        namespace: 'ns',
      })
      expect(entry?.metadata).toBeUndefined()
      cache.destroy()
    })
  })

  describe('web storage set errors', () => {
    it.each([
      ['localStorage', () => new LocalStorageAdapter(), () => localStorage],
      ['sessionStorage', () => new SessionStorageAdapter(), () => sessionStorage],
    ] as const)('%s rethrows non-quota errors without warning', (_name, create, target) => {
      const adapter = create()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      vi.spyOn(target(), 'setItem').mockImplementation(() => {
        throw new Error('SecurityError')
      })

      expect(() => adapter.set('key', 'value')).toThrow('SecurityError')
      expect(warn).not.toHaveBeenCalled()
    })
  })

  describe('estimateSize of errors', () => {
    it('handles an Error without a stack', () => {
      const error = new Error('abc')
      error.stack = undefined
      expect(estimateSize(error)).toBe(3 * 2 + 32)
    })
  })

  describe('tag index intersections', () => {
    it('handles a single tag and an empty intersection', () => {
      const index = new TagIndex()
      index.setTags('a', ['x'])
      index.setTags('b', ['y'])

      expect(index.getKeysByTags(['x'])).toEqual(['a'])
      expect(index.getKeysByTags(['x', 'y'])).toEqual([])
    })
  })

  describe('key generation', () => {
    it('uses "undefined" for objects whose JSON form is undefined', () => {
      expect(generateKeyFromArgs([{ toJSON: () => undefined }])).toBe('undefined')
    })
  })

  describe('event emitter', () => {
    it('ignores off() for an event without listeners', () => {
      const emitter = new EventEmitter()
      expect(() => emitter.off('hit', () => {})).not.toThrow()
    })
  })
})
