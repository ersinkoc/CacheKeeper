/**
 * Regression tests for defects present in 1.3.4 (errors from user callbacks,
 * tiered tag edits). Each block failed on 1.3.4.
 */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { createCache } from '../../src/core/cache'
import { tieredPlugin } from '../../src/plugins/tiered'

const flush = () => new Promise((resolve) => setTimeout(resolve, 20))

function trackUnhandled() {
  const reasons: unknown[] = []
  const probe = (reason: unknown) => reasons.push(reason)
  process.on('unhandledRejection', probe)
  return { reasons, stop: () => process.off('unhandledRejection', probe) }
}

let unhandled: ReturnType<typeof trackUnhandled> | undefined
afterEach(() => {
  unhandled?.stop()
  unhandled = undefined
  vi.restoreAllMocks()
})

describe('destroy() with a throwing plugin onDestroy', () => {
  it('runs every onDestroy, releases the instance and rethrows the first error', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const later = vi.fn()
    const listener = vi.fn()
    const cache = createCache<string>({
      checkInterval: 0,
      plugins: [
        {
          name: 'first',
          onDestroy: () => {
            throw new Error('first')
          },
        },
        {
          name: 'second',
          onDestroy: () => {
            throw new Error('second')
          },
        },
        { name: 'third', onDestroy: later },
      ],
    })
    cache.on('set', listener)
    cache.set('k', 'v')

    expect(() => cache.destroy()).toThrow('first')
    expect(later).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith(
      '[cachekeeper] Error in plugin "second" onDestroy:',
      expect.any(Error)
    )
    expect(cache.getEntry('k')).toBeUndefined()
    expect(() => cache.get('k')).toThrow('Cache has been destroyed')
    expect(listener).toHaveBeenCalledTimes(1)
  })
})

describe('async event handlers', () => {
  it('log a rejection instead of leaving it unhandled', async () => {
    unhandled = trackUnhandled()
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const cache = createCache<string>({
      checkInterval: 0,
      // eslint-disable-next-line @typescript-eslint/no-misused-promises -- async on purpose
      onSet: async () => {
        throw new Error('option')
      },
    })
    cache.on('set', async () => {
      throw new Error('listener')
    })
    cache.once('set', async () => {
      throw new Error('once')
    })
    cache.set('k', 'v')
    await flush()

    expect(unhandled.reasons).toEqual([])
    expect(log).toHaveBeenCalledTimes(3)
    expect(log).toHaveBeenCalledWith(
      '[cachekeeper] Error in event handler for "set":',
      expect.any(Error)
    )
    cache.destroy()
  })
})

describe('getOrSet() background revalidation', () => {
  it('keeps the stale value and logs a failure', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const cache = createCache<string>({ checkInterval: 0, staleTime: 60_000 })
    cache.set('k', 'old')
    cache.getEntry('k')!.staleAt = Date.now() - 1

    await expect(
      cache.getOrSet('k', async () => {
        throw new Error('offline')
      })
    ).resolves.toBe('old')
    await flush()

    expect(cache.get('k')).toBe('old')
    expect(log).toHaveBeenCalledWith(
      '[cachekeeper] Background revalidation of "k" failed:',
      expect.any(Error)
    )
    cache.destroy()
  })
})

describe('tieredPlugin: tag edits on an entry that lives only in L2', () => {
  it('update the L2 copy', () => {
    const cache = createCache<string>({
      maxSize: 1,
      checkInterval: 0,
      plugins: [
        tieredPlugin<string>({
          l1: { storage: 'memory', maxSize: 1 },
          l2: { storage: 'memory', maxSize: 100 },
        }),
      ],
    })
    cache.set('a', 'A', { tags: ['old'] })
    cache.set('b', 'B') // evicts a from L1

    expect(cache.addTags('a', ['new'])).toBe(true)
    expect(cache.removeTags('a', ['old'])).toBe(true)
    expect(cache.invalidateByTag('old')).toBe(0)
    expect(cache.invalidateByTag('new')).toBe(1)
    expect(cache.get('a')).toBeUndefined()
    expect(cache.addTags('missing', ['x'])).toBe(false)
    cache.destroy()
  })
})
