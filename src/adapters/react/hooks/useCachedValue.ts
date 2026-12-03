import { useState, useEffect, useCallback, useRef } from 'react'
import { useCache } from './useCache'
import type { UseCachedValueOptions, UseCachedValueResult } from '../../../types'

/**
 * Hook for caching a single value with optional fetcher
 *
 * @example
 * ```tsx
 * function UserProfile({ userId }: { userId: string }) {
 *   const {
 *     data: user,
 *     isLoading,
 *     isCached,
 *     isStale,
 *     error,
 *     refresh,
 *   } = useCachedValue<User>(`user:${userId}`, {
 *     fetcher: () => fetchUser(userId),
 *     ttl: 60000,
 *     staleTime: 30000,
 *   })
 *
 *   if (isLoading && !isCached) {
 *     return <Spinner />
 *   }
 *
 *   if (error) {
 *     return <Error message={error.message} />
 *   }
 *
 *   return (
 *     <div>
 *       <h1>{user?.name}</h1>
 *       {isStale && <Badge>Updating...</Badge>}
 *       <button onClick={refresh}>Refresh</button>
 *     </div>
 *   )
 * }
 * ```
 */
export function useCachedValue<T>(
  key: string,
  options: UseCachedValueOptions<T> = {}
): UseCachedValueResult<T> {
  const cache = useCache<T>()
  const { fetcher, ttl, staleTime, tags, enabled = true, onSuccess, onError } = options

  const [state, setState] = useState<{
    data: T | undefined
    isLoading: boolean
    isFetching: boolean
    error: Error | null
  }>(() => ({
    data: cache.get(key),
    isLoading: false,
    isFetching: false,
    error: null,
  }))

  const mountedRef = useRef(true)
  // Key of the fetch in progress: a fetch for a previous key must not block
  // or publish into the current one.
  const fetchingRef = useRef<string | null>(null)
  const keyRef = useRef(key)
  keyRef.current = key

  // Inline fetchers, callbacks and `tags` arrays are new on every render. Keep
  // the latest ones in refs so they do not restart the effects below (which
  // would re-render forever); effects are keyed on the cache key and a stable
  // serialization of the tags instead.
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const onSuccessRef = useRef(onSuccess)
  onSuccessRef.current = onSuccess
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError
  const tagsKey = tags ? JSON.stringify(tags) : ''
  const hasFetcher = fetcher !== undefined

  const fetchData = useCallback(async () => {
    const currentFetcher = fetcherRef.current
    if (!currentFetcher || fetchingRef.current === key) return

    fetchingRef.current = key

    setState((s) => ({
      ...s,
      isLoading: s.data === undefined,
      isFetching: true,
    }))

    try {
      const result = await Promise.resolve(currentFetcher())

      if (!mountedRef.current) return

      cache.set(key, result, {
        ttl,
        tags: tagsKey ? (JSON.parse(tagsKey) as string[]) : undefined,
        stale: staleTime,
      })

      if (keyRef.current !== key) return

      setState({
        data: result,
        isLoading: false,
        isFetching: false,
        error: null,
      })

      onSuccessRef.current?.(result)
    } catch (err) {
      if (!mountedRef.current || keyRef.current !== key) return

      const error = err instanceof Error ? err : new Error(String(err))

      setState((s) => ({
        ...s,
        isLoading: false,
        isFetching: false,
        error,
      }))

      onErrorRef.current?.(error)
    } finally {
      if (fetchingRef.current === key) fetchingRef.current = null
    }
  }, [cache, key, ttl, staleTime, tagsKey])

  const refresh = useCallback(async () => {
    if (!fetcherRef.current) return
    await fetchData()
  }, [fetchData])

  const invalidate = useCallback(() => {
    cache.delete(key)
    setState((s) => ({ ...s, data: undefined }))
  }, [cache, key])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!enabled) return

    // Check cache first
    const cached = cache.get(key)

    if (cached !== undefined) {
      setState((s) => (Object.is(s.data, cached) ? s : { ...s, data: cached }))

      // If stale, fetch in background
      if (cache.isStale(key)) {
        fetchData().catch(() => {
          // Ignore background fetch errors
        })
      }
      return
    }

    // No cached data, fetch if fetcher is provided
    if (hasFetcher) {
      fetchData().catch(() => {
        // Error is handled in fetchData
      })
    }
  }, [key, enabled, cache, hasFetcher, fetchData])

  return {
    data: state.data,
    isLoading: state.isLoading,
    isCached: cache.has(key),
    isStale: cache.isStale(key),
    isFetching: state.isFetching,
    error: state.error,
    refresh,
    invalidate,
  }
}
