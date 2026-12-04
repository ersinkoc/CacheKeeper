import type {
  CacheConfig,
  CacheInstance,
  CacheEntry,
  CacheNamespace,
  CacheStats,
  CacheEvent,
  CacheEventHandler,
  CacheDump,
  SetOptions,
  GetOrSetOptions,
  MemoizeOptions,
  BatchSetEntry,
  Unsubscribe,
  CachePlugin,
  DeleteReason,
  CacheStrategy,
  StorageAdapter,
  StorageType,
  StorageErrorContext,
  Serializer,
} from '../types'
import { createStrategy, isEntryStale, isEntryFresh, getStrategyName } from '../strategies'
import type { EvictionStrategy } from '../strategies'
import { EventEmitter } from '../events/emitter'
import { createEntry, updateEntry, accessEntry, touchEntry, cloneEntry } from './entry'
import { StatsTracker } from './stats'
import { TagIndex } from './tags'
import { CacheNamespaceImpl } from './namespace'
import {
  isExpired,
  now,
  getRemainingTTL,
  getExpirationDate,
  calculateExpiresAt,
} from '../utils/time'
import { isValidKey, generateKeyFromArgs } from '../utils/key'
import { defaultSerializer, serializeEntry, deserializeEntry } from '../utils/serialize'
import { estimateSize } from '../utils/size'
import { LocalStorageAdapter } from '../storage/local'
import { SessionStorageAdapter } from '../storage/session'

const DEFAULT_MAX_SIZE = 1000
const DEFAULT_CHECK_INTERVAL = 60000 // 1 minute

let memoizeSequence = 0

function isPromiseLike<V>(value: unknown): value is PromiseLike<V> {
  return (
    (typeof value === 'object' || typeof value === 'function') &&
    value !== null &&
    typeof (value as { then?: unknown }).then === 'function'
  )
}

/** True for functions declared `async` (they always return a promise). */
function isAsyncFunction(fn: unknown): boolean {
  return typeof fn === 'function' && fn.constructor?.name === 'AsyncFunction'
}

/**
 * Rejects a maxSize that cannot bound the cache: NaN never compares as full
 * (unbounded cache) and 0 or less still keeps one entry.
 */
function validMaxSize(maxSize: number): number {
  if (!(maxSize >= 1)) {
    throw new Error('maxSize must be at least 1')
  }
  return maxSize
}

/** Longest delay timers support (2^31 - 1 ms, ~24.8 days); longer ones fire after ~1 ms */
const MAX_TIMER_DELAY = 2_147_483_647

/**
 * `checkInterval` is passed to setInterval, which runs NaN and delays above
 * 2^31 - 1 ms (Infinity included) every ~1 ms: reject NaN / negative values and
 * cap long intervals (Infinity: prune about every 24.8 days).
 */
function validCheckInterval(checkInterval: number): number {
  if (!(checkInterval >= 0)) {
    throw new Error('checkInterval must be a number of milliseconds >= 0 (0 disables pruning)')
  }
  return Math.min(checkInterval, MAX_TIMER_DELAY)
}

/**
 * Resolves the `storage` option to a persistence adapter.
 * Memory caches (the default) need no adapter: the entries map is the store.
 */
function resolveStorage(
  storage: StorageType | StorageAdapter | undefined,
  storageKey: string | undefined
): StorageAdapter | null {
  if (storage && typeof storage === 'object') return storage
  if (storage !== 'local' && storage !== 'session') return null

  const prefix =
    storageKey === undefined ? undefined : storageKey.endsWith(':') ? storageKey : `${storageKey}:`
  return storage === 'local' ? new LocalStorageAdapter(prefix) : new SessionStorageAdapter(prefix)
}

/**
 * Validates and normalizes an entry read back from storage.
 */
function normalizePersistedEntry<T>(key: string, raw: unknown): CacheEntry<T> | null {
  if (typeof raw !== 'object' || raw === null) return null
  const e = raw as Partial<CacheEntry<T>>
  if (e.key !== key || typeof e.createdAt !== 'number' || !Array.isArray(e.tags)) return null

  const optionalNumber = (v: unknown): number | undefined => (typeof v === 'number' ? v : undefined)
  const value = e.value as T

  return {
    key,
    value,
    createdAt: e.createdAt,
    updatedAt: optionalNumber(e.updatedAt) ?? e.createdAt,
    accessedAt: optionalNumber(e.accessedAt) ?? e.createdAt,
    accessCount: optionalNumber(e.accessCount) ?? 0,
    size: estimateSize(value),
    ttl: optionalNumber(e.ttl),
    expiresAt: optionalNumber(e.expiresAt),
    staleAt: optionalNumber(e.staleAt),
    staleTime: optionalNumber(e.staleTime),
    tags: e.tags.filter((tag): tag is string => typeof tag === 'string'),
    namespace: typeof e.namespace === 'string' ? e.namespace : undefined,
    metadata: typeof e.metadata === 'object' && e.metadata !== null ? e.metadata : undefined,
  }
}

/**
 * Main cache implementation
 */
export class Cache<T = unknown> implements CacheInstance<T> {
  // Insertion (creation) order; FIFO relies on it.
  private _entries = new Map<string, CacheEntry<T>>()
  // Least recently used first. Timestamps alone cannot order operations that
  // happen within the same millisecond.
  private recency = new Set<string>()
  // In-flight async factories, shared by concurrent getOrSet()/memoize() callers.
  private inflight = new Map<string, Promise<T>>()
  // Keys whose current value was produced by an async factory: getOrSet() hits
  // for these keys return a promise, as the async overload's type promises.
  private asyncKeys = new Set<string>()
  private strategy: EvictionStrategy<T>
  private emitter = new EventEmitter<T>()
  private stats = new StatsTracker()
  private tagIndex = new TagIndex()
  private namespaceRegistry = new Map<string, CacheNamespace<T>>()
  private plugins: CachePlugin<T>[] = []

  private _maxSize: number
  private _maxMemory?: number
  private _defaultTTL?: number
  private _defaultStaleTime?: number
  private _checkInterval: number
  private expirationTimer: ReturnType<typeof setInterval> | null = null
  private destroyed = false

  // Persistence
  private storage: StorageAdapter | null
  private serializer: Serializer<T>
  private hydration: Promise<void> = Promise.resolve()
  private hydrating = false
  private hydrationCleared = false
  private hydrationTouched = new Set<string>()

  constructor(private config: CacheConfig<T> = {}) {
    // Initialize configuration
    this._maxSize = validMaxSize(config.maxSize ?? DEFAULT_MAX_SIZE)
    this._maxMemory = config.maxMemory
    // `revalidateTime` is the documented SWR name for the hard expiry.
    this._defaultTTL = config.ttl ?? config.revalidateTime
    this._defaultStaleTime = config.staleTime
    this._checkInterval = validCheckInterval(config.checkInterval ?? DEFAULT_CHECK_INTERVAL)

    // Initialize strategy
    this.strategy = createStrategy<T>(config.strategy)

    // Initialize persistence
    this.storage = resolveStorage(config.storage, config.storageKey)
    this.serializer = config.serializer ?? (defaultSerializer as Serializer<T>)

    // Initialize plugins
    if (config.plugins) {
      this.plugins = config.plugins
      this.plugins.forEach((plugin) => plugin.onInit?.(this))
    }

    // Setup event callbacks
    this.setupEventCallbacks()

    // Start expiration checker if TTL is used and checkInterval is not disabled
    if ((this._defaultTTL || this._checkInterval) && this._checkInterval !== 0) {
      this.startExpirationChecker()
    }

    // Load entries persisted by a previous cache instance
    this.hydrate()
  }

  private setupEventCallbacks(): void {
    if (this.config.onHit) this.on('hit', this.config.onHit)
    if (this.config.onMiss) this.on('miss', this.config.onMiss)
    if (this.config.onSet) this.on('set', this.config.onSet)
    if (this.config.onDelete) this.on('delete', this.config.onDelete)
    if (this.config.onExpire) this.on('expire', this.config.onExpire)
    if (this.config.onEvict) this.on('evict', this.config.onEvict)
    if (this.config.onClear) this.on('clear', this.config.onClear)
  }

  private startExpirationChecker(): void {
    if (this.expirationTimer) return

    this.expirationTimer = setInterval(() => {
      this.prune()
    }, this._checkInterval)
    // Background pruning must not keep a Node.js process alive.
    ;(this.expirationTimer as { unref?: () => void }).unref?.()
  }

  private stopExpirationChecker(): void {
    if (this.expirationTimer) {
      clearInterval(this.expirationTimer)
      this.expirationTimer = null
    }
  }

  // ===== BASIC OPERATIONS =====

  get(key: string): T | undefined
  get(key: string, defaultValue: T): T
  get(key: string, defaultValue?: T): T | undefined {
    this.ensureNotDestroyed()

    if (!isValidKey(key)) {
      return defaultValue
    }

    // Plugin hook
    this.plugins.forEach((p) => p.beforeGet?.(key))

    let entry = this._entries.get(key)

    // Check expiration
    if (entry && isExpired(entry.expiresAt)) {
      this.deleteInternal(key, 'expire')
      entry = undefined
    }

    let value: T | undefined
    if (!entry) {
      this.stats.recordMiss()
      this.emitter.emit('miss', { key })
    } else {
      // Update access metadata
      const updatedEntry = accessEntry(entry)
      this._entries.set(key, updatedEntry)
      this.markUsed(key)
      this.strategy.onAccess?.(updatedEntry)

      // Record hit
      this.stats.recordHit()
      this.emitter.emit('hit', {
        key,
        value: updatedEntry.value,
        entry: updatedEntry,
      })
      value = updatedEntry.value
    }

    // Plugin hook (also on a miss, so plugins such as the tiered cache can supply a value).
    // Read-side hooks run in reverse order so value transforms unwind like a
    // stack: plugins: [compression, encryption] compresses then encrypts on
    // set, and decrypts then decompresses on get. Only `undefined` means "no
    // change"; a hook may legitimately return null.
    for (const plugin of this.plugins.slice().reverse()) {
      if (plugin.afterGet) {
        const result = plugin.afterGet(key, value)
        if (result !== undefined) value = result
      }
    }

    return value === undefined ? defaultValue : value
  }

  set(key: string, value: T, options?: SetOptions): void {
    this.ensureNotDestroyed()

    if (!isValidKey(key)) {
      throw new Error('Invalid cache key: key must be a non-empty string')
    }

    // Plugin hook
    let finalValue = value
    let finalOptions = options
    for (const plugin of this.plugins) {
      const result = plugin.beforeSet?.(key, finalValue, finalOptions)
      if (result) {
        finalValue = result.value
        finalOptions = result.options
      }
    }

    this.markHydrationTouched(key)
    // A newer write wins over a factory that is still running for this key
    this.inflight.delete(key)
    this.asyncKeys.delete(key)

    const existing = this._entries.get(key)
    const isUpdate = existing !== undefined

    // Create or update entry
    const entry = isUpdate
      ? updateEntry(existing, finalValue, finalOptions, this._defaultTTL, this._defaultStaleTime)
      : createEntry(key, finalValue, finalOptions, this._defaultTTL, this._defaultStaleTime)

    // Check if we need to evict
    if (!isUpdate && this._entries.size >= this._maxSize) {
      this.evict()
    }

    // Check memory limit
    if (this._maxMemory) {
      this.enforceMemoryLimit(key, entry.size)
    }

    // Store entry
    this._entries.set(key, entry)
    this.markUsed(key)
    this.strategy.onSet?.(entry)

    // Update tag index
    if (entry.tags.length > 0) {
      this.tagIndex.setTags(key, entry.tags)
    }

    this.persist(entry)

    // Record stats
    this.stats.recordSet()

    // Emit event
    this.emitter.emit('set', {
      key,
      value: entry.value,
      entry,
      isUpdate,
    })

    // Plugin hook
    this.plugins.forEach((p) => p.afterSet?.(key, entry))
  }

  has(key: string): boolean {
    this.ensureNotDestroyed()

    if (!isValidKey(key)) return false

    const entry = this._entries.get(key)
    if (!entry) return false

    // Check expiration
    if (isExpired(entry.expiresAt)) {
      this.deleteInternal(key, 'expire')
      return false
    }

    return true
  }

  delete(key: string): boolean
  delete(keys: string[]): number
  delete(keyOrKeys: string | string[]): boolean | number {
    this.ensureNotDestroyed()

    if (Array.isArray(keyOrKeys)) {
      return this.deleteMany(keyOrKeys)
    }

    return this.deleteInternal(keyOrKeys, 'manual')
  }

  private deleteInternal(key: string, reason: DeleteReason): boolean {
    // Plugin hook
    for (const plugin of this.plugins) {
      if (plugin.beforeDelete?.(key) === false) {
        return false
      }
    }

    this.markHydrationTouched(key)
    // Invalidation also discards a factory that is still running for this key
    this.inflight.delete(key)

    const entry = this._entries.get(key)
    if (!entry) {
      // The key may still be on its way in from async storage
      if (this.hydrating) this.storageDelete(key)
      return false
    }

    this.removeEntry(key)
    this.stats.recordDelete()

    if (reason === 'expire') {
      this.stats.recordExpiration()
      this.emitter.emit('expire', {
        key,
        value: entry.value,
        entry,
      })
    }

    this.emitter.emit('delete', {
      key,
      value: entry.value,
      reason,
    })

    // Plugin hook
    this.plugins.forEach((p) => p.afterDelete?.(key, entry.value))

    return true
  }

  clear(): void {
    this.ensureNotDestroyed()

    const count = this._entries.size

    this._entries.clear()
    this.recency.clear()
    this.tagIndex.clear()
    this.inflight.clear()
    this.asyncKeys.clear()

    const storage = this.storage
    if (storage) {
      if (this.hydrating) this.hydrationCleared = true
      this.storageCall('clear', undefined, () => storage.clear())
    }

    this.emitter.emit('clear', { count })
  }

  // ===== SIZE & STATE =====

  get size(): number {
    return this._entries.size
  }

  get isEmpty(): boolean {
    return this._entries.size === 0
  }

  get maxSize(): number {
    return this._maxSize
  }

  get memoryUsage(): number {
    let total = 0
    for (const entry of this._entries.values()) {
      total += entry.size
    }
    return total
  }

  // ===== TTL OPERATIONS =====

  getTTL(key: string): number | undefined {
    const entry = this._entries.get(key)
    if (!entry) return undefined
    return getRemainingTTL(entry.expiresAt)
  }

  setTTL(key: string, ttl: number): boolean {
    this.ensureNotDestroyed()
    const entry = this.liveEntry(key)
    if (!entry) return false

    // Same meaning as set(): a ttl of 0 (or less) means no expiry
    const updatedEntry: CacheEntry<T> = {
      ...entry,
      ttl,
      expiresAt: calculateExpiresAt(ttl),
    }
    this._entries.set(key, updatedEntry)
    this.persist(updatedEntry)
    return true
  }

  touch(key: string): boolean {
    this.ensureNotDestroyed()
    const entry = this.liveEntry(key)
    if (!entry) return false

    const updatedEntry = touchEntry(entry)
    this._entries.set(key, updatedEntry)
    this.markUsed(key)
    this.persist(updatedEntry)
    return true
  }

  expire(key: string): boolean {
    this.ensureNotDestroyed()
    return this.deleteInternal(key, 'expire')
  }

  /** The entry for `key`, or undefined (and removed) when it has already expired. */
  private liveEntry(key: string): CacheEntry<T> | undefined {
    const entry = this._entries.get(key)
    if (entry && isExpired(entry.expiresAt)) {
      this.deleteInternal(key, 'expire')
      return undefined
    }
    return entry
  }

  getExpiration(key: string): Date | null {
    const entry = this._entries.get(key)
    if (!entry) return null
    return getExpirationDate(entry.expiresAt)
  }

  // ===== NAMESPACES =====

  namespace(name: string): CacheNamespace<T> {
    let ns = this.namespaceRegistry.get(name)
    if (!ns) {
      ns = new CacheNamespaceImpl(this, name)
      this.namespaceRegistry.set(name, ns)
    }
    return ns
  }

  getNamespace(name: string): CacheNamespace<T> | undefined {
    return this.namespaceRegistry.get(name)
  }

  clearNamespace(name: string): number {
    this.ensureNotDestroyed()
    const prefix = `${name}:`
    const keysToDelete = this.keys().filter((key) => key.startsWith(prefix))
    return this.deleteMany(keysToDelete)
  }

  listNamespaces(): string[] {
    const namespaces = new Set<string>()

    for (const key of this._entries.keys()) {
      const colonIndex = key.indexOf(':')
      if (colonIndex > 0) {
        namespaces.add(key.slice(0, colonIndex))
      }
    }

    return Array.from(namespaces)
  }

  // ===== TAGS =====

  getTags(key: string): string[] {
    return this.tagIndex.getTags(key)
  }

  addTags(key: string, tags: string[]): boolean {
    this.ensureNotDestroyed()
    const entry = this._entries.get(key)
    if (!entry) return false

    this.tagIndex.addTags(key, tags)
    entry.tags = [...new Set([...entry.tags, ...tags])]
    this.persist(entry)
    return true
  }

  removeTags(key: string, tags: string[]): boolean {
    this.ensureNotDestroyed()
    const entry = this._entries.get(key)
    if (!entry) return false

    this.tagIndex.removeTags(key, tags)
    entry.tags = entry.tags.filter((t) => !tags.includes(t))
    this.persist(entry)
    return true
  }

  invalidateByTag(tag: string): number
  invalidateByTag(tags: string[]): number
  invalidateByTag(tagOrTags: string | string[]): number {
    this.ensureNotDestroyed()
    const tags = Array.isArray(tagOrTags) ? tagOrTags : [tagOrTags]
    const keys = this.tagIndex.getKeysByAnyTag(tags)
    return keys.reduce((count, key) => {
      return count + (this.deleteInternal(key, 'tag') ? 1 : 0)
    }, 0)
  }

  getKeysByTag(tag: string): string[]
  getKeysByTag(tags: string[]): string[]
  getKeysByTag(tagOrTags: string | string[]): string[] {
    if (Array.isArray(tagOrTags)) {
      return this.tagIndex.getKeysByTags(tagOrTags)
    }
    return this.tagIndex.getKeysByTag(tagOrTags)
  }

  // ===== STALE-WHILE-REVALIDATE =====

  isStale(key: string): boolean {
    const entry = this._entries.get(key)
    if (!entry) return false
    return isEntryStale(entry)
  }

  isFresh(key: string): boolean {
    const entry = this._entries.get(key)
    if (!entry) return false
    return isEntryFresh(entry)
  }

  async revalidate<R = T>(key: string, fetcher: () => R | Promise<R>): Promise<R> {
    const result = await Promise.resolve(fetcher())
    this.set(key, result as unknown as T)
    return result
  }

  // ===== GET OR SET (MEMOIZATION) =====

  getOrSet(key: string, factory: () => T, options?: GetOrSetOptions): T
  getOrSet(key: string, factory: () => Promise<T>, options?: GetOrSetOptions): Promise<T>
  getOrSet(key: string, factory: () => T | Promise<T>, options?: GetOrSetOptions): T | Promise<T> {
    this.ensureNotDestroyed()

    // Force refresh bypasses cache
    if (!options?.forceRefresh) {
      const existing = this.get(key)
      if (existing !== undefined) {
        // If stale, trigger a single background revalidation
        if (this.isStale(key) && !this.inflight.has(key)) {
          try {
            const pending = this.runFactory(key, factory, options)
            if (isPromiseLike(pending)) {
              // The stale value is served; a failed revalidation leaves it in
              // place and is logged (nobody awaits it)
              Promise.resolve(pending).catch((error: unknown) =>
                reportRevalidationError(key, error)
              )
            }
          } catch (error) {
            // Same as above for synchronous factories
            reportRevalidationError(key, error)
          }
        }
        // An async factory's caller always gets a promise, hit or miss
        return this.asyncKeys.has(key) || isAsyncFunction(factory)
          ? Promise.resolve(existing)
          : existing
      }

      // Join a computation that is already running for this key
      const pending = this.inflight.get(key)
      if (pending) return pending
    }

    return this.runFactory(key, factory, options)
  }

  /**
   * Runs a factory and stores its result. Async results are tracked in
   * `inflight` until they settle so concurrent callers share one computation.
   */
  private runFactory(
    key: string,
    factory: () => T | Promise<T>,
    options?: GetOrSetOptions
  ): T | Promise<T> {
    const result = factory()

    if (!isPromiseLike<T>(result)) {
      this.set(key, result, options)
      return result
    }

    // set(), delete(), clear() or a forced refresh while the factory runs
    // replace or drop this tracker; the result is then outdated and not stored.
    const settle = (): boolean => {
      if (this.inflight.get(key) !== tracked) return false
      this.inflight.delete(key)
      return true
    }
    const tracked: Promise<T> = Promise.resolve(result).then(
      (value) => {
        if (settle() && !this.destroyed) {
          this.set(key, value, options)
          if (this._entries.has(key)) this.asyncKeys.add(key)
        }
        return value
      },
      (error: unknown) => {
        settle()
        throw error
      }
    )
    this.inflight.set(key, tracked)
    return tracked
  }

  memoize<Args extends unknown[], R>(
    fn: (...args: Args) => R,
    options?: MemoizeOptions<Args>
  ): (...args: Args) => R {
    const customKeyGen = options?.keyGenerator
    // Without a key generator, each memoized function gets its own key space so
    // two functions called with the same arguments never share results.
    const prefix = `__memoize_${++memoizeSequence}__`
    const setOptions: GetOrSetOptions = { ttl: options?.ttl, tags: options?.tags }
    // maxSize: keep at most this many results of this function, least recently used first out
    const maxSize = options?.maxSize ?? 0
    const recent = maxSize >= 1 ? new Set<string>() : null

    return (...args: Args): R => {
      const key = customKeyGen ? customKeyGen(...args) : `${prefix}(${generateKeyFromArgs(args)})`
      // An async function's factory stays async so cache hits return promises too
      const factory = (
        isAsyncFunction(fn)
          ? async () => (await fn(...args)) as unknown as T
          : () => fn(...args) as unknown as T
      ) as () => T
      const result = this.getOrSet(key, factory, setOptions) as unknown as R
      if (recent) {
        recent.delete(key)
        recent.add(key)
        for (const oldest of recent) {
          if (recent.size <= maxSize) break
          recent.delete(oldest)
          const entry = this._entries.get(oldest)
          if (entry) this.evictEntry(oldest, entry, 'lru')
        }
      }
      return result
    }
  }

  // ===== BATCH OPERATIONS =====

  getMany(keys: string[]): Map<string, T> {
    const result = new Map<string, T>()

    for (const key of keys) {
      const value = this.get(key)
      if (value !== undefined) {
        result.set(key, value)
      }
    }

    return result
  }

  setMany(entries: BatchSetEntry<T>[]): void {
    for (const entry of entries) {
      this.set(entry.key, entry.value, {
        ttl: entry.ttl,
        tags: entry.tags,
      })
    }
  }

  deleteMany(keys: string[]): number {
    this.ensureNotDestroyed()
    let count = 0
    for (const key of keys) {
      if (this.deleteInternal(key, 'manual')) {
        count++
      }
    }
    return count
  }

  hasMany(keys: string[]): Map<string, boolean> {
    const result = new Map<string, boolean>()
    for (const key of keys) {
      result.set(key, this.has(key))
    }
    return result
  }

  async getOrSetMany(
    keys: string[],
    fetcher: (missingKeys: string[]) => BatchSetEntry<T>[] | Promise<BatchSetEntry<T>[]>,
    options?: GetOrSetOptions
  ): Promise<Map<string, T>> {
    const result = new Map<string, T>()
    const missingKeys: string[] = []

    // Check cache for each key
    for (const key of keys) {
      const value = this.get(key)
      if (value !== undefined) {
        result.set(key, value)
      } else {
        missingKeys.push(key)
      }
    }

    // Fetch missing keys
    if (missingKeys.length > 0) {
      const fetched = await Promise.resolve(fetcher(missingKeys))

      for (const entry of fetched) {
        this.set(entry.key, entry.value, {
          ttl: entry.ttl ?? options?.ttl,
          tags: entry.tags ?? options?.tags,
        })
        result.set(entry.key, entry.value)
      }
    }

    return result
  }

  // ===== EVENTS =====

  on<E extends CacheEvent>(event: E, handler: CacheEventHandler<E, T>): Unsubscribe {
    return this.emitter.on(event, handler as (payload: unknown) => void)
  }

  off<E extends CacheEvent>(event: E, handler: CacheEventHandler<E, T>): void {
    this.emitter.off(event, handler as (payload: unknown) => void)
  }

  once<E extends CacheEvent>(event: E, handler: CacheEventHandler<E, T>): void {
    this.emitter.once(event, handler as (payload: unknown) => void)
  }

  // ===== STATISTICS =====

  getStats(): CacheStats {
    return this.stats.getStats(this._entries, this._maxSize, this._maxMemory)
  }

  get hits(): number {
    return this.stats.hits
  }

  get misses(): number {
    return this.stats.misses
  }

  get hitRate(): number {
    return this.stats.hitRate
  }

  resetStats(): void {
    this.stats.reset()
  }

  // ===== ITERATION =====

  keys(): string[]
  keys(filter: (key: string) => boolean): string[]
  keys(filter?: (key: string) => boolean): string[] {
    const allKeys = Array.from(this._entries.keys())
    return filter ? allKeys.filter(filter) : allKeys
  }

  values(): T[] {
    return Array.from(this._entries.values()).map((entry) => entry.value)
  }

  entries(): [string, T][] {
    return Array.from(this._entries.entries()).map(([key, entry]) => [key, entry.value])
  }

  forEach(callback: (value: T, key: string) => void): void {
    this._entries.forEach((entry, key) => {
      callback(entry.value, key)
    })
  }

  find(predicate: (value: T, key: string) => boolean): T | undefined {
    for (const [key, entry] of this._entries) {
      if (predicate(entry.value, key)) {
        return entry.value
      }
    }
    return undefined
  }

  filter(predicate: (value: T, key: string) => boolean): [string, T][] {
    const result: [string, T][] = []
    for (const [key, entry] of this._entries) {
      if (predicate(entry.value, key)) {
        result.push([key, entry.value])
      }
    }
    return result
  }

  // ===== MAINTENANCE =====

  prune(): number {
    this.ensureNotDestroyed()
    const currentTime = now()
    let count = 0

    for (const [key, entry] of this._entries) {
      if (entry.expiresAt !== undefined && entry.expiresAt <= currentTime) {
        if (this.deleteInternal(key, 'expire')) count++
      }
    }

    if (count > 0) {
      this.emitter.emit('prune', { count })
    }

    return count
  }

  resize(newMaxSize: number): number {
    this.ensureNotDestroyed()
    this._maxSize = validMaxSize(newMaxSize)
    return this.trimToMaxSize()
  }

  /**
   * Evicts least recently used entries until the cache fits in maxSize.
   */
  private trimToMaxSize(): number {
    let evicted = 0
    const strategy = getStrategyName(this.config.strategy) as CacheStrategy | 'custom'

    for (const key of Array.from(this.recency)) {
      if (this._entries.size <= this._maxSize) break
      const entry = this._entries.get(key)
      if (entry) {
        this.evictEntry(key, entry, strategy)
        evicted++
      }
    }

    return evicted
  }

  /**
   * Evicts least recently used entries until the cache fits in maxMemory.
   */
  private trimToMaxMemory(): number {
    const maxMemory = this._maxMemory
    if (!maxMemory) return 0

    let evicted = 0
    let usage = this.memoryUsage
    for (const key of Array.from(this.recency)) {
      if (usage <= maxMemory) break
      const entry = this._entries.get(key)
      if (entry) {
        this.evictEntry(key, entry, 'memory')
        usage -= entry.size
        evicted++
      }
    }

    return evicted
  }

  private evict(): void {
    // FIFO orders by creation; every other strategy gets entries least recently used first,
    // which also breaks ties between entries touched within the same millisecond.
    const entriesArray =
      this.strategy.name === 'fifo' ? Array.from(this._entries.values()) : this.entriesByRecency()
    const keysToEvict = this.strategy.shouldEvict(entriesArray, this._maxSize, {
      currentSize: this._entries.size,
      maxSize: this._maxSize,
      maxMemory: this._maxMemory,
      currentMemory: this.memoryUsage,
    })

    const strategy = getStrategyName(this.config.strategy) as CacheStrategy | 'custom'
    for (const key of keysToEvict) {
      const entry = this._entries.get(key)
      if (entry) {
        this.evictEntry(key, entry, strategy)
      }
    }
  }

  private enforceMemoryLimit(key: string, newEntrySize: number): void {
    if (!this._maxMemory) return

    // The entry being replaced does not count against the new one
    let usage = this.memoryUsage - (this._entries.get(key)?.size ?? 0)
    const targetUsage = this._maxMemory - newEntrySize

    for (const candidate of Array.from(this.recency)) {
      if (usage <= targetUsage) break
      if (candidate === key) continue
      const entry = this._entries.get(candidate)
      if (!entry) continue
      this.evictEntry(candidate, entry, 'memory')
      usage -= entry.size
    }
  }

  private evictEntry(
    key: string,
    entry: CacheEntry<T>,
    strategy: CacheStrategy | 'memory' | 'custom'
  ): void {
    this.removeEntry(key)
    this.stats.recordEviction()

    this.emitter.emit('evict', {
      key,
      value: entry.value,
      entry,
      strategy,
    })

    this.emitter.emit('delete', {
      key,
      value: entry.value,
      reason: 'evict',
    })
  }

  private entriesByRecency(): CacheEntry<T>[] {
    const result: CacheEntry<T>[] = []
    for (const key of this.recency) {
      const entry = this._entries.get(key)
      if (entry) result.push(entry)
    }
    return result
  }

  /** Marks a key as the most recently used. */
  private markUsed(key: string): void {
    this.recency.delete(key)
    this.recency.add(key)
  }

  /** Removes an entry from every internal index and from storage. */
  private removeEntry(key: string): void {
    this._entries.delete(key)
    this.recency.delete(key)
    this.asyncKeys.delete(key)
    this.tagIndex.removeKey(key)
    this.storageDelete(key)
  }

  /** Adds an entry without events or stats (restore and hydration). */
  private insertEntry(entry: CacheEntry<T>): void {
    this._entries.set(entry.key, entry)
    this.recency.add(entry.key)
    if (entry.tags.length > 0) {
      this.tagIndex.setTags(entry.key, entry.tags)
    }
  }

  // ===== PERSISTENCE =====

  private hydrate(): void {
    const storage = this.storage
    if (!storage) return

    const loadKeys = (keys: string[]): Promise<void> | undefined => {
      const pending: Promise<void>[] = []
      for (const key of keys) {
        let raw: string | null | Promise<string | null>
        try {
          raw = storage.get(key)
        } catch (error) {
          this.reportStorageError(error, 'get', key)
          continue
        }
        if (isPromiseLike<string | null>(raw)) {
          pending.push(
            Promise.resolve(raw).then(
              (value) => this.applyPersisted(key, value),
              (error: unknown) => this.reportStorageError(error, 'get', key)
            )
          )
        } else {
          this.applyPersisted(key, raw)
        }
      }
      return pending.length > 0 ? Promise.all(pending).then(() => undefined) : undefined
    }

    const finish = (): void => {
      this.hydrating = false
      this.hydrationCleared = false
      this.hydrationTouched.clear()
      if (!this.destroyed) {
        this.trimToMaxSize()
        this.trimToMaxMemory()
      }
    }

    let keys: string[] | Promise<string[]>
    try {
      keys = storage.keys()
    } catch (error) {
      this.reportStorageError(error, 'keys')
      return
    }

    if (isPromiseLike<string[]>(keys)) {
      this.hydrating = true
      this.hydration = Promise.resolve(keys)
        .then(loadKeys, (error: unknown) => this.reportStorageError(error, 'keys'))
        .then(finish, finish)
      return
    }

    const pending = loadKeys(keys)
    if (pending) {
      this.hydrating = true
      this.hydration = pending.then(finish, finish)
    } else {
      this.trimToMaxSize()
      this.trimToMaxMemory()
    }
  }

  private applyPersisted(key: string, raw: string | null): void {
    if (this.destroyed || raw === null) return
    // Writes, deletes and clears made while hydrating win over stored data
    if (this.hydrating && (this.hydrationCleared || this.hydrationTouched.has(key))) return
    if (this._entries.has(key)) return

    let entry: CacheEntry<T> | null
    try {
      entry = normalizePersistedEntry<T>(key, deserializeEntry(raw, this.serializer))
      if (entry) {
        // Undo beforeSerialize transforms, last plugin first
        let value = entry.value
        for (const plugin of this.plugins.slice().reverse()) {
          if (plugin.afterDeserialize) value = plugin.afterDeserialize(value)
        }
        entry = { ...entry, value }
      }
    } catch {
      entry = null
    }

    if (!entry) {
      // Corrupt data: drop it so it is not read again
      this.storageDelete(key)
      return
    }

    if (entry.expiresAt !== undefined && entry.expiresAt <= now()) {
      this.storageDelete(key)
      return
    }

    this.insertEntry(entry)
  }

  private markHydrationTouched(key: string): void {
    if (this.hydrating) this.hydrationTouched.add(key)
  }

  private persist(entry: CacheEntry<T>): void {
    const storage = this.storage
    if (!storage) return

    let data: string
    try {
      let value = entry.value
      for (const plugin of this.plugins) {
        if (plugin.beforeSerialize) value = plugin.beforeSerialize(value)
      }
      data = serializeEntry(value === entry.value ? entry : { ...entry, value }, this.serializer)
    } catch (error) {
      this.reportStorageError(error, 'set', entry.key)
      return
    }
    this.storageCall('set', entry.key, () => storage.set(entry.key, data))
  }

  private storageDelete(key: string): void {
    const storage = this.storage
    if (!storage) return
    this.storageCall('delete', key, () => storage.delete(key))
  }

  private storageCall(
    operation: StorageErrorContext['operation'],
    key: string | undefined,
    call: () => unknown
  ): void {
    try {
      const result = call()
      if (isPromiseLike(result)) {
        result.then(undefined, (error: unknown) => this.reportStorageError(error, operation, key))
      }
    } catch (error) {
      this.reportStorageError(error, operation, key)
    }
  }

  private reportStorageError(
    error: unknown,
    operation: StorageErrorContext['operation'],
    key?: string
  ): void {
    const context: StorageErrorContext = key === undefined ? { operation } : { operation, key }
    if (this.config.onStorageError) {
      this.config.onStorageError(error, context)
    } else {
      console.warn(`[cachekeeper] storage ${operation} failed`, error)
    }
  }

  // ===== SERIALIZATION =====

  dump(): CacheDump<T> {
    return {
      version: '1.0.0',
      createdAt: now(),
      // Copies, so the dump is a snapshot that later cache changes do not alter
      entries: Array.from(this._entries.values(), (entry) => cloneEntry(entry)),
      stats: {
        hits: this.stats.hits,
        misses: this.stats.misses,
        sets: this.stats.sets,
        deletes: this.stats.deletes,
        evictions: this.stats.evictions,
        expirations: this.stats.expirations,
      },
    }
  }

  restore(dump: CacheDump<T>): void {
    this.clear()

    const currentTime = now()

    for (const entry of dump.entries) {
      // Skip expired entries
      if (entry.expiresAt !== undefined && entry.expiresAt <= currentTime) {
        continue
      }

      // Copy, so the cache and the dump do not share mutable entries
      this.insertEntry(cloneEntry(entry))
    }

    // Least recently used first
    const byAccess = this.entriesByRecency().sort((a, b) => a.accessedAt - b.accessedAt)
    this.recency = new Set(byAccess.map((entry) => entry.key))

    // Respect maxSize and maxMemory like hydration does: the least recently used entries go first
    this.trimToMaxSize()
    this.trimToMaxMemory()

    for (const entry of this._entries.values()) this.persist(entry)
  }

  // ===== LIFECYCLE =====

  ready(): Promise<void> {
    return this.hydration
  }

  destroy(): void {
    if (this.destroyed) return

    this.destroyed = true
    this.stopExpirationChecker()
    // A throwing onDestroy does not stop the other plugins or the cleanup
    // below; the first error is rethrown at the end, later ones are logged
    const errors: unknown[] = []
    for (const plugin of this.plugins) {
      try {
        const result: unknown = plugin.onDestroy?.(this)
        if (isPromiseLike(result)) {
          Promise.resolve(result).catch((error: unknown) => reportPluginError(plugin.name, error))
        }
      } catch (error) {
        if (errors.length > 0) reportPluginError(plugin.name, error)
        errors.push(error)
      }
    }
    // Persisted entries are kept: destroy() only releases this instance
    this._entries.clear()
    this.recency.clear()
    this.inflight.clear()
    this.asyncKeys.clear()
    this.tagIndex.clear()
    this.namespaceRegistry.clear()
    this.emitter.removeAllListeners()
    if (errors.length > 0) throw errors[0]
  }

  // ===== INTERNAL =====

  getEntry(key: string): CacheEntry<T> | undefined {
    return this._entries.get(key)
  }

  private ensureNotDestroyed(): void {
    if (this.destroyed) {
      throw new Error('Cache has been destroyed')
    }
  }

  // ===== ITERATOR =====

  [Symbol.iterator](): Iterator<[string, T]> {
    const entriesIterator = this._entries.entries()

    return {
      next: (): IteratorResult<[string, T]> => {
        const result = entriesIterator.next()
        if (result.done) {
          return { done: true, value: undefined }
        }
        const [key, entry] = result.value
        return { done: false, value: [key, entry.value] }
      },
    }
  }
}

function reportRevalidationError(key: string, error: unknown): void {
  console.error(`[cachekeeper] Background revalidation of "${key}" failed:`, error)
}

function reportPluginError(name: string, error: unknown): void {
  console.error(`[cachekeeper] Error in plugin "${name}" onDestroy:`, error)
}

/**
 * Creates a new cache instance
 */
export function createCache<T = unknown>(config?: CacheConfig<T>): CacheInstance<T> {
  return new Cache<T>(config)
}
