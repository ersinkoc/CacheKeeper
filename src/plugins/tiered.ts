import type { CachePlugin, CacheInstance, CacheEntry, StorageType } from '../types'
import { createCache } from '../core/cache'

/**
 * Tier configuration
 */
export interface TierConfig {
  /**
   * Storage type for this tier
   */
  storage: StorageType

  /**
   * Maximum size for this tier
   */
  maxSize: number

  /**
   * Default TTL for this tier in milliseconds
   */
  ttl?: number
}

/**
 * Tiered cache plugin options
 */
export interface TieredPluginOptions {
  /**
   * L1 (fast) cache configuration
   */
  l1: TierConfig

  /**
   * L2 (slow but larger) cache configuration
   */
  l2: TierConfig
}

/**
 * Creates a tiered cache plugin for multi-level caching
 *
 * L1 is the fast cache (usually memory)
 * L2 is the slow cache (usually persistent storage)
 *
 * Get: L1 hit → return
 * Get: L1 miss → check L2 → promote to L1 → return
 * Set: Write to both L1 and L2
 */
export function tieredPlugin<T = unknown>(options: TieredPluginOptions): CachePlugin<T> {
  // Create L2 cache (L1 is the main cache this plugin is attached to)
  const l2Cache = createCache<T>({
    strategy: 'lru',
    maxSize: options.l2.maxSize,
    ttl: options.l2.ttl,
    storage: options.l2.storage,
  })

  // Keep reference to main cache (L1)
  let mainCache: CacheInstance<T> | null = null

  return {
    name: 'tiered',

    onInit(cache: CacheInstance<T>): void {
      mainCache = cache
      // clear() removes entries without per-key delete hooks: empty L2 too,
      // or every cleared value would be served again from L2
      cache.on('clear', () => l2Cache.clear())

      // invalidateByTag() only sees L1's tag index: also remove matching entries
      // that live only in L2 (evicted from L1, or persisted by an earlier session).
      // L2 keeps each entry's tags, also in persistent storage.
      const invalidateL1 = cache.invalidateByTag.bind(cache) as (tags: string | string[]) => number
      cache.invalidateByTag = (tagOrTags: string | string[]): number => {
        let count = invalidateL1(tagOrTags)
        const tags = Array.isArray(tagOrTags) ? tagOrTags : [tagOrTags]
        const l2Keys = new Set(tags.flatMap((tag) => l2Cache.getKeysByTag(tag)))
        for (const key of l2Keys) {
          // A key still in L1 kept its entry (a plugin vetoed the delete)
          if (!cache.has(key) && l2Cache.delete(key)) count++
        }
        return count
      }

      // addTags()/removeTags() change only L1's entry: apply the change to the L2 copy
      // too (and so to L2 storage), or L2 keeps the old tags and invalidateByTag()
      // matches them once the entry is only in L2.
      // An entry that lives only in L2 (get() would promote it) is changed there.
      const addTagsL1 = cache.addTags.bind(cache)
      cache.addTags = (key: string, tags: string[]): boolean => {
        const changed = addTagsL1(key, tags)
        const changedL2 = l2Cache.addTags(key, tags)
        return changed || changedL2
      }
      const removeTagsL1 = cache.removeTags.bind(cache)
      cache.removeTags = (key: string, tags: string[]): boolean => {
        const changed = removeTagsL1(key, tags)
        const changedL2 = l2Cache.removeTags(key, tags)
        return changed || changedL2
      }
    },

    onDestroy(_cache: CacheInstance<T>): void {
      l2Cache.destroy()
      mainCache = null
    },

    afterGet(key: string, value: T | undefined): T | undefined {
      // If L1 hit, return immediately
      if (value !== undefined) {
        return value
      }

      // L1 miss - check L2
      const l2Value = l2Cache.get(key)
      if (l2Value !== undefined && mainCache) {
        // Promote to L1, keeping the tags so invalidateByTag() still reaches it
        mainCache.set(key, l2Value, {
          ttl: options.l1.ttl,
          tags: l2Cache.getEntry(key)?.tags.slice(),
        })
        return l2Value
      }

      return undefined
    },

    afterSet(key: string, entry: CacheEntry<T>): void {
      // Write to L2 as well
      l2Cache.set(key, entry.value, {
        ttl: entry.ttl ?? options.l2.ttl,
        tags: entry.tags,
      })
    },

    afterDelete(key: string, _value: T): void {
      // Delete from L2 as well
      l2Cache.delete(key)
    },
  }
}

/**
 * Gets the L2 cache instance for inspection/management
 */
export function getL2Cache<T>(_plugin: CachePlugin<T>): CacheInstance<T> | null {
  // This is a workaround - in a real implementation you might want to expose this differently
  return null
}
