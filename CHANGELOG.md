# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- `destroy()`: a plugin whose `onDestroy` threw aborted the cleanup halfway: later plugins' `onDestroy` (e.g. the tiered plugin's L2 cache) never ran, entries and event listeners stayed in place, and because the instance was already marked destroyed, calling `destroy()` again did nothing. All plugins' `onDestroy` now run and the instance is fully released; the first error is then rethrown (later ones are logged).
- An `async` event handler (`on()` / `once()`, or the `onHit` / `onSet` / ... options) that rejected caused an unhandled promise rejection (which crashes Node by default). It is now logged like a handler that throws (`[cachekeeper] Error in event handler for "<event>":`).
- `getOrSet()`: a failing background revalidation of a stale entry was silently discarded. The stale value is still kept, and the error is now logged with `console.error`.
- Tiered plugin: `addTags()` / `removeTags()` on an entry that lives only in L2 (evicted from L1, or persisted by an earlier session) returned `false` and changed nothing, so a later `invalidateByTag()` with the new tag missed the entry and `get()` kept serving it. The L2 copy is now updated and the call returns `true`.

## [1.3.4] - 2026-12-04

### Fixed

- `tieredPlugin()`: `invalidateByTag()` removed only entries that were in L1, so an entry that was only in L2 (evicted from L1, or saved to persistent L2 storage by an earlier session) survived the invalidation and was served again on the next `get()`. Matching L2 entries are now removed too, also from L2 storage, and counted in the returned number. L2 entries already stored their tags, so existing persisted data is matched without migration.
- `tieredPlugin()`: `addTags()` and `removeTags()` changed only the L1 entry, so the L2 copy (also in persistent L2 storage) kept its old tags. Once the entry was only in L2 (evicted from L1, or in a later session), `invalidateByTag()` missed it for an added tag and removed it for a removed tag, and a `get()` that promoted it back to L1 restored the old tags. Tag changes are now applied to the L2 copy and its storage too. Entries persisted by earlier versions keep the tags they were saved with.

## [1.3.3] - 2026-12-04

### Fixed

- `tieredPlugin()`: `clear()` emptied only L1, so every cleared key was served again from L2 on the next `get()`; L2 is now cleared too (`destroy()` still keeps persisted L2 entries). A value promoted from L2 back into L1 also lost its tags, so `invalidateByTag()` and `getKeysByTag()` no longer found it; promoted entries now keep their tags.
- `createCache()` accepted a `maxSize` of `NaN`, `0` or a negative number: `NaN` made the cache unbounded and `0`/negative still kept one entry. `resize(NaN)` was accepted too and evicted every entry. Both now throw `maxSize must be at least 1`, as `resize(0)` already did.
- `createCache({ checkInterval })` passed the value straight to `setInterval`, which runs delays above 2^31 - 1 ms (about 24.8 days, e.g. `Infinity` or 30 days) and `NaN` about every millisecond, so background pruning spun on the CPU. Longer intervals are now capped at 2^31 - 1 ms, and `NaN` or a negative interval throws `checkInterval must be a number of milliseconds >= 0 (0 disables pruning)`.

## [1.3.2] - 2026-12-03

### Fixed

- `useCachedQuery()` and `useCachedValue()`: when the `key` changed while the fetch for the previous key was still running, the new key was never fetched (the "already fetching" guard and, for `useCachedQuery`, the deduping window were shared across keys) and the late result or error for the old key was shown as the new key's data. Fetching and deduping are now tracked per key, and a result for a key that is no longer current is only stored in the cache under its own key.
- `IndexedDBStorage`: a failed database open was cached, so every later `get`/`set`/`delete`/`keys` call rejected with the same error for the life of the adapter. The next call now opens the database again.

## [1.3.1] - 2026-12-02

### Fixed

- `getOrSet()` with an async factory, and a `memoize()`d async function, returned the raw cached value instead of a promise on a cache hit, so `.then()` on the second call threw `TypeError` (only `await` worked). A hit now returns a promise when the factory is an `async` function or when the cached value was produced by a promise-returning factory; synchronous factories still return the value directly.

### Documentation

- README examples are now tested (`tests/readme/`): each TypeScript/TSX block runs (the React example renders, the storage examples use the test localStorage/sessionStorage/IndexedDB) and a drift guard fails when the README changes without the test. Two examples left bindings unused, which the package's own `noUnusedLocals`/`noUnusedParameters` settings reject: the React example no longer destructures `mutate`, and the `onStorageError` handler in the `createCache` reference now logs its arguments.

## [1.3.0] - 2026-12-02

### Fixed

- A TTL of `0` (or less) means "no expiry" everywhere. `setTTL(key, 0)` expired the entry at once
  although `set(key, value, { ttl: 0 })` never expires, and `touch()` expired an entry stored with
  a negative `ttl`.
- `setTTL()` and `touch()` brought back an entry that had already expired but was not pruned yet;
  they now remove it (with an `expire` event) and return `false`.
- `restore()` and loading entries from storage ignored `maxMemory`; the least recently used entries
  are now evicted until the cache fits, as they already were for `maxSize`.
- After `destroy()`, `setTTL()`, `touch()`, `expire()`, `addTags()`, `removeTags()`,
  `invalidateByTag()`, `deleteMany()`, `clearNamespace()`, `prune()` and `resize()` silently ran on
  the released instance; they now throw `Cache has been destroyed`, like `get()`, `set()` and
  `delete()`.

## [1.2.1] - 2026-12-02

### Fixed

- An async `getOrSet()` / `memoize()` factory that was still running when the key was written
  with `set()`, removed with `delete()` / `invalidateByTag()`, or the cache was `clear()`ed,
  stored its outdated result when it finished, overwriting the newer value or bringing back the
  removed entry. The late result is now returned to its callers but not cached, and a
  `getOrSet()` after the invalidation starts a new factory call instead of joining the old one.
- `restore()` ignored `maxSize` and loaded every entry of the dump; it now keeps the most recently
  used entries, like loading from storage does.
- `dump()` returned the cache's live entry objects and `restore()` adopted the dump's objects, so
  a dump changed when tags were later added to or removed from the cache (and vice versa). Both
  now copy the entries.

## [1.2.0] - 2026-12-02

### Added

- `typesVersions` for TypeScript projects using `moduleResolution: "node"` (node10), which ignores `exports`: `@oxog/cachekeeper/react`, `/storage` and `/plugins` now resolve to their type declarations there.
- `@types/react` is declared as an optional peer dependency (the `./react` declarations import `react`).

### Changed

- `engines.node` is `>=18` (was `>=18.0.0`, the same range).
- Tooling: adopted oxog-standard (ESLint 10 with typescript-eslint type-checked rules and the React hooks rules, TypeScript 5.9, publint and Are The Types Wrong in `test:package`, managed CI and tag-triggered publish workflows). The built JavaScript and declarations are unchanged.

## [1.1.1] - 2026-12-01

### Fixed

- React: `useCachedValue` and `useCachedQuery` re-rendered forever when given an inline
  `fetcher`, an inline `tags` array or inline `onSuccess` / `onError` callbacks. The hooks now
  always call the latest fetcher and callbacks and only refetch when the key (or the contents of
  `tags`) changes; `useCallback` / `useMemo` are no longer needed.
- Value-transforming plugins can be combined: `afterGet` hooks now run in reverse plugin order,
  so `plugins: [compressionPlugin(), encryptionPlugin(...)]` returns the original value instead of
  the compressed string. An `afterGet` hook that returns `null` is no longer ignored (only
  `undefined` means "unchanged").
- `encryptionPlugin` changed the type of values: the string `'1234'` came back as the number
  `1234`, `'true'` as `true`, and `'null'` (or `null`) came back as the raw obfuscated string.
  Values are now JSON-encoded before obfuscation and come back exactly as set. Values written by
  1.1.0 are still readable (with 1.1.0's behaviour for JSON-looking strings).
- `memoize()` ignored its `maxSize` option; it now keeps at most `maxSize` results per memoized
  function, evicting the least recently used.
- `CachePlugin.beforeSerialize` / `afterDeserialize` were never called. They now run when an
  entry is written to a `storage` adapter (in plugin order) and when it is loaded back (in
  reverse order). The built-in compression and encryption plugins no longer define these hooks:
  values they transform in `beforeSet` are persisted in transformed form, as before.
- `compressionPlugin` silently ignored a `threshold` below 100; any threshold is now honoured
  (a string is still only stored compressed when that makes it shorter).
- `loggingPlugin` printed `[Cache] HIT key undefined` when `logValues` was `false`; it now prints
  `[Cache] HIT key`.

## [1.1.0] - 2026-11-30

### Fixed

- The background expiration timer no longer keeps a Node.js process alive (it is now `unref`'d).
- LRU eviction, `resize()` and `maxMemory` eviction now follow real access order; entries read
  within the same millisecond were previously evicted as if never accessed.
- Concurrent async `getOrSet()`/`memoize()` calls for the same key share one factory call instead
  of running it once per caller (cache stampede). A rejection is shared and not cached.
- Stale-while-revalidate: a revalidated entry is fresh again (it previously stayed stale forever and
  refetched on every read), and concurrent stale reads start only one background revalidation.
- The documented `revalidateTime` option is now applied as the default expiry.
- The documented `storage` / `storageKey` options were ignored. Entries are now written through to
  the storage backend and loaded by new cache instances; expired and corrupt stored entries are
  dropped.
- Plugin `afterGet` hooks now run on misses, so the tiered plugin serves and promotes L2 values and
  the logging plugin reports misses.
- `memoize()` without a key generator no longer shares results between different memoized functions
  or between arguments such as `'1'` and `1`, or `('a:b')` and `('a', 'b')`.
- The compression plugin no longer corrupts strings that contain `\u0001`.
- `prune()` no longer counts entries a plugin refused to delete.
- `maxMemory` no longer counts the value being replaced or evicts the key being updated.
- `touch()` keeps the configured stale window after an entry has been updated.
- `CacheProvider` is typed with `ReactElement` instead of the global `JSX` namespace (removed in
  React 19 types).

### Added

- `cache.ready()` resolves once entries from an asynchronous storage backend are loaded.
- `onStorageError` option and `StorageErrorContext` type for storage failure reporting.
- `CacheEntry.staleTime` records the stale window of an entry.
- `./package.json` export, CI workflow (Node 18–24) and a manual publish workflow.
- Package verification script (`npm run test:package`) that installs the packed archive and checks
  ESM, CommonJS and NodeNext type resolution for every entry point.

### Changed

- `npm test` runs once (`vitest run`); `test:watch` runs in watch mode.
- Lint and typecheck now cover the tests; `prepublishOnly` runs lint, typecheck, coverage, build
  and the package check.
- `package-lock.json` is committed so CI can use `npm ci`.
- Repository and issue URLs use the GitHub repository's casing (`ersinkoc/CacheKeeper`).

### Deprecated
- `encryptionPlugin` was documented as AES-256-GCM but has always been a repeating-key XOR. It is now documented as obfuscation (not encryption), warns once when created (silence with `acknowledgeInsecure: true`), and is deprecated. Encrypt sensitive values yourself before caching them. The `algorithm` option is ignored.

## [1.0.0] - 2025-12-29

### Added

- Initial release of CacheKeeper
- Core cache functionality with full TypeScript support
- Multiple eviction strategies:
  - LRU (Least Recently Used)
  - LFU (Least Frequently Used)
  - FIFO (First In First Out)
  - TTL (Time To Live only)
  - SWR (Stale-While-Revalidate)
  - Custom strategy support
- Storage adapters:
  - Memory storage (default)
  - localStorage adapter
  - sessionStorage adapter
  - IndexedDB adapter
  - Custom adapter interface
- TTL and expiration:
  - Per-entry TTL configuration
  - Automatic expiration checking
  - Manual expiration (touch, expire)
  - Sliding expiration support
- Namespace system:
  - Hierarchical namespaces
  - Namespace isolation
  - Nested namespace support
- Tag system:
  - Tag-based entry grouping
  - Tag-based invalidation
  - Multiple tag support
- Memoization:
  - getOrSet for lazy computation
  - Function memoization wrapper
  - Custom key generators
  - Async function support
- Batch operations:
  - getMany
  - setMany
  - deleteMany
  - hasMany
  - getOrSetMany
- Event system:
  - hit, miss, set, delete events
  - expire, evict, clear, prune events
  - Subscribe/unsubscribe support
- Statistics:
  - Hit/miss counting
  - Hit rate calculation
  - Memory usage tracking
  - Uptime tracking
- Plugins:
  - Plugin lifecycle hooks
  - Compression plugin
  - Logging plugin
  - Encryption plugin
  - Tiered cache plugin
- React adapter:
  - CacheProvider component
  - useCache hook
  - useCachedValue hook
  - useCachedQuery hook
  - useCacheInvalidation hook
  - useCacheStats hook
  - withCache HOC
- Serialization:
  - dump() for state export
  - restore() for state import
  - Custom serializer support
- Zero runtime dependencies
- Full TypeScript support with strict mode
- Comprehensive test suite
