/**
 * Regression tests for defects fixed in 1.1.1.
 * Each block reproduces a bug that existed in 1.1.0.
 */
import { describe, it, expect, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createCache } from '../../src/core/cache'
import { createMemoryStorage } from '../../src/storage'
import { compressionPlugin, encryptionPlugin, loggingPlugin } from '../../src/plugins'
import { CacheProvider } from '../../src/adapters/react/provider'
import { useCachedValue } from '../../src/adapters/react/hooks/useCachedValue'
import { useCachedQuery } from '../../src/adapters/react/hooks/useCachedQuery'
import type { CacheInstance, CachePlugin } from '../../src/types'

const KEY = 'k'.repeat(16)

function wrapperFor(cache: CacheInstance<unknown>) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <CacheProvider cache={cache}>{children}</CacheProvider>
  }
}

let renders = 0

/** Counts renders and stops a render loop instead of hanging */
function capped<T>(hook: () => T): () => T {
  renders = 0
  return () => {
    if (++renders > 100) throw new Error('render loop')
    return hook()
  }
}

describe('regressions 1.1.1', () => {
  describe('React hooks with inline arguments', () => {
    it('useCachedQuery does not loop with an inline fetcher and a cached value', async () => {
      const cache = createCache({ checkInterval: 0 })
      cache.set('k', 'cached')
      const { result } = renderHook(
        capped(() => useCachedQuery('k', () => Promise.resolve('fresh'))),
        { wrapper: wrapperFor(cache) }
      )
      await new Promise((r) => setTimeout(r, 20))
      expect(renders).toBeLessThan(10)
      expect(result.current.data).toBe('cached')
      cache.destroy()
    })

    it('useCachedQuery does not loop with inline onSuccess/onError and calls the latest ones', async () => {
      const cache = createCache({ checkInterval: 0 })
      const calls: string[] = []
      const { result } = renderHook(
        capped(() =>
          useCachedQuery('k', () => Promise.resolve('v'), {
            onSuccess: (d) => calls.push(`success:${String(d)}`),
            onError: () => calls.push('error'),
          })
        ),
        { wrapper: wrapperFor(cache) }
      )
      await waitFor(() => expect(result.current.data).toBe('v'))
      await new Promise((r) => setTimeout(r, 20))
      expect(renders).toBeLessThan(10)
      expect(calls).toEqual(['success:v'])
      cache.destroy()
    })

    it('useCachedValue does not loop with an inline fetcher', async () => {
      const cache = createCache({ checkInterval: 0 })
      const fetcher = vi.fn(() => Promise.resolve('v'))
      const { result } = renderHook(
        capped(() => useCachedValue('k', { fetcher: () => fetcher() })),
        { wrapper: wrapperFor(cache) }
      )
      await waitFor(() => expect(result.current.data).toBe('v'))
      await new Promise((r) => setTimeout(r, 20))
      expect(renders).toBeLessThan(10)
      expect(fetcher).toHaveBeenCalledTimes(1)
      cache.destroy()
    })

    it('useCachedValue does not loop with an inline tags array and stores the tags', async () => {
      const cache = createCache({ checkInterval: 0 })
      const fetcher = () => Promise.resolve('v')
      const errors: Error[] = []
      const { result } = renderHook(
        capped(() =>
          useCachedValue('k', { fetcher, tags: ['t1', 't2'], onError: (e) => errors.push(e) })
        ),
        { wrapper: wrapperFor(cache) }
      )
      await waitFor(() => expect(result.current.data).toBe('v'))
      await new Promise((r) => setTimeout(r, 20))
      expect(renders).toBeLessThan(10)
      expect(cache.getEntry('k')?.tags).toEqual(['t1', 't2'])
      expect(errors).toEqual([])
      cache.destroy()
    })

    it('useCachedValue uses the latest inline fetcher when the key changes', async () => {
      const cache = createCache({ checkInterval: 0 })
      const { result, rerender } = renderHook(
        ({ id }: { id: string }) =>
          useCachedValue(`user:${id}`, { fetcher: () => Promise.resolve(`user ${id}`) }),
        { wrapper: wrapperFor(cache), initialProps: { id: '1' } }
      )
      await waitFor(() => expect(result.current.data).toBe('user 1'))
      rerender({ id: '2' })
      await waitFor(() => expect(result.current.data).toBe('user 2'))
      await result.current.refresh()
      expect(cache.get('user:2')).toBe('user 2')
      cache.destroy()
    })
  })

  describe('value-transforming plugins', () => {
    it('compression + encryption round-trip (read hooks run in reverse order)', () => {
      const big = 'a'.repeat(2000)
      const cache = createCache({
        checkInterval: 0,
        plugins: [
          compressionPlugin({ threshold: 100 }),
          encryptionPlugin({ key: KEY, acknowledgeInsecure: true }),
        ],
      })
      cache.set('x', big)
      expect(cache.get('x')).toBe(big)
      cache.destroy()
    })

    it('runs afterGet hooks last-to-first', () => {
      const order: string[] = []
      const plugin = (name: string): CachePlugin => ({
        name,
        afterGet: (_k, v) => {
          order.push(name)
          return v
        },
      })
      const cache = createCache({ checkInterval: 0, plugins: [plugin('a'), plugin('b')] })
      cache.get('missing')
      expect(order).toEqual(['b', 'a'])
      cache.destroy()
    })

    it('honours an afterGet hook that returns null', () => {
      const cache = createCache<string | null>({
        checkInterval: 0,
        plugins: [{ name: 'nullify', afterGet: () => null }],
      })
      cache.set('a', 'x')
      expect(cache.get('a')).toBeNull()
      cache.destroy()
    })
  })

  describe('encryptionPlugin', () => {
    it('preserves the type of every value', () => {
      const cache = createCache({
        checkInterval: 0,
        plugins: [encryptionPlugin({ key: KEY, acknowledgeInsecure: true })],
      })
      const values: Record<string, unknown> = {
        pin: '1234',
        flag: 'true',
        nullString: 'null',
        quoted: '"x"',
        num: 1234,
        bool: false,
        nul: null,
        obj: { a: [1, 'b'] },
        unicode: 'çğüş 🚀',
      }
      for (const [k, v] of Object.entries(values)) cache.set(k, v)
      for (const [k, v] of Object.entries(values)) expect(cache.get(k)).toEqual(v)
      expect(String(cache.getEntry('pin')?.value)).not.toContain('1234')
      cache.destroy()
    })

    it('still reads values written by 1.1.0', () => {
      const plugin = encryptionPlugin({ key: KEY, acknowledgeInsecure: true })
      const legacy = (plain: string) =>
        '\u0000ENC\u0000' +
        Buffer.from(
          [...plain]
            .map((ch, i) => String.fromCharCode(ch.charCodeAt(0) ^ KEY.charCodeAt(i % KEY.length)))
            .join(''),
          'utf-8'
        ).toString('base64')
      expect(plugin.afterGet?.('k', legacy('{"a":1}'))).toEqual({ a: 1 })
      expect(plugin.afterGet?.('k', legacy('hello'))).toBe('hello')
    })

    it('stores values without a JSON form unchanged', () => {
      const plugin = encryptionPlugin({ key: KEY, acknowledgeInsecure: true })
      expect(plugin.beforeSet?.('k', undefined)).toBeUndefined()
    })
  })

  describe('memoize maxSize', () => {
    it('keeps at most maxSize results, evicting the least recently used', () => {
      const cache = createCache({ checkInterval: 0 })
      const fn = vi.fn((n: number) => n * 2)
      const double = cache.memoize(fn, { maxSize: 2 })
      for (let i = 0; i < 10; i++) double(i)
      expect(cache.size).toBe(2)

      double(8) // hit, now most recent
      double(10) // evicts 9
      expect(cache.size).toBe(2)
      fn.mockClear()
      double(8)
      expect(fn).not.toHaveBeenCalled()
      double(9)
      expect(fn).toHaveBeenCalledTimes(1)
      cache.destroy()
    })
  })

  describe('beforeSerialize / afterDeserialize', () => {
    it('are called when entries are persisted and loaded', () => {
      const storage = createMemoryStorage()
      const calls: string[] = []
      const plugin = (name: string): CachePlugin => ({
        name,
        beforeSerialize: (v) => {
          calls.push(`${name}.beforeSerialize`)
          return `${name}(${String(v)})`
        },
        afterDeserialize: (v) => {
          calls.push(`${name}.afterDeserialize`)
          return String(v).slice(name.length + 1, -1)
        },
      })
      const writer = createCache({ checkInterval: 0, storage, plugins: [plugin('a'), plugin('b')] })
      writer.set('x', 'value')
      expect(calls).toEqual(['a.beforeSerialize', 'b.beforeSerialize'])
      writer.destroy()

      calls.length = 0
      const reader = createCache({ checkInterval: 0, storage, plugins: [plugin('a'), plugin('b')] })
      expect(reader.get('x')).toBe('value')
      expect(calls).toEqual(['b.afterDeserialize', 'a.afterDeserialize'])
      reader.destroy()
    })

    it('encryption still applies to persisted values and survives a reload', () => {
      const storage = createMemoryStorage()
      const plugins = () => [encryptionPlugin({ key: KEY, acknowledgeInsecure: true })]
      const writer = createCache({ checkInterval: 0, storage, plugins: plugins() })
      writer.set('pin', '1234')
      writer.destroy()
      const reader = createCache({ checkInterval: 0, storage, plugins: plugins() })
      expect(reader.get('pin')).toBe('1234')
      expect(String(reader.getEntry('pin')?.value)).not.toContain('1234')
      reader.destroy()
    })
  })

  describe('compressionPlugin threshold', () => {
    it('honours thresholds below 100', () => {
      const cache = createCache({
        checkInterval: 0,
        plugins: [compressionPlugin({ threshold: 10 })],
      })
      const value = 'b'.repeat(50)
      cache.set('s', value)
      expect(cache.getEntry('s')?.value).not.toBe(value)
      expect(cache.get('s')).toBe(value)
      cache.destroy()
    })
  })

  describe('loggingPlugin', () => {
    it('does not print "undefined" on a hit when logValues is false', () => {
      const debug = vi.fn<(...args: unknown[]) => void>()
      const logger = { debug, info: vi.fn(), warn: vi.fn(), error: vi.fn() }
      const cache = createCache({
        checkInterval: 0,
        plugins: [loggingPlugin({ level: 'debug', logger })],
      })
      cache.set('key', 'value')
      cache.get('key')
      const hit = debug.mock.calls.find((args) => String(args[0]).includes('HIT'))
      expect(hit).toEqual(['[Cache] HIT key'])
      cache.destroy()
    })
  })
})
