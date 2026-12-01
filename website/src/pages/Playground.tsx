import { useState, useCallback, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Play, RotateCcw, Trash2 } from 'lucide-react'

import { createCache, type CacheConfig, type CacheInstance } from '@oxog/cachekeeper'

const defaultCode = `// CacheKeeper Playground
// Runs the real @oxog/cachekeeper package in your browser.

const cache = createCache({
  strategy: 'lru',
  maxSize: 10,
  ttl: 60000,
})

// Basic operations
cache.set('greeting', 'Hello, World!')
console.log('Get greeting:', cache.get('greeting'))

// Set with TTL
cache.set('temp', 'This expires soon', { ttl: 5000 })
console.log('Temp value:', cache.get('temp'))
console.log('TTL remaining:', cache.getTTL('temp'), 'ms')

// Objects work too
cache.set('user', { name: 'John', age: 30 }, { tags: ['users'] })
console.log('User:', cache.get('user'))

// Tags
console.log('Keys tagged users:', cache.getKeysByTag('users'))

// A miss
console.log('Missing:', cache.get('missing'))

// Check cache size
console.log('Cache size:', cache.size)

// List all keys
console.log('All keys:', cache.keys())

// Stats
const { hits, misses, hitRate, size } = cache.getStats()
console.log('Stats:', { hits, misses, hitRate, size })
`

// Caches created by the previous run, destroyed before the next one
let playgroundCaches: CacheInstance[] = []

// Evaluate code with the real createCache
// This is an intentional use of Function constructor for the playground feature
function evaluatePlaygroundCode(
  code: string,
  logger: { log: (...args: unknown[]) => void; error: (...args: unknown[]) => void; warn: (...args: unknown[]) => void }
) {
  playgroundCaches.forEach((cache) => cache.destroy())
  playgroundCaches = []

  const trackedCreateCache = (config?: CacheConfig) => {
    const cache = createCache(config)
    playgroundCaches.push(cache)
    return cache
  }

  // Intentionally using Function for playground code execution
  const execute = Function('createCache', 'console', code)
  return execute(trackedCreateCache, logger)
}

export function Playground() {
  const [code, setCode] = useState(defaultCode)
  const [output, setOutput] = useState<string[]>([])
  const [isRunning, setIsRunning] = useState(false)

  const runCode = useCallback(() => {
    setIsRunning(true)
    setOutput([])

    const logs: string[] = []
    const mockConsole = {
      log: (...args: unknown[]) => {
        logs.push(
          args
            .map((arg) =>
              typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
            )
            .join(' ')
        )
      },
      error: (...args: unknown[]) => {
        logs.push(
          '[ERROR] ' +
            args
              .map((arg) =>
                typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
              )
              .join(' ')
        )
      },
      warn: (...args: unknown[]) => {
        logs.push(
          '[WARN] ' +
            args
              .map((arg) =>
                typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
              )
              .join(' ')
        )
      },
    }

    try {
      evaluatePlaygroundCode(code, mockConsole)
      setOutput(logs)
    } catch (error) {
      setOutput([`Error: ${error instanceof Error ? error.message : String(error)}`])
    }

    setIsRunning(false)
  }, [code])

  const resetCode = () => {
    setCode(defaultCode)
    setOutput([])
  }

  const clearOutput = () => {
    setOutput([])
  }

  // Run on mount
  useEffect(() => {
    runCode()
  }, [])

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">Playground</h1>
            <p className="text-lg text-slate-300">
              Try CacheKeeper directly in your browser. Edit the code and click Run to see results.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Code Editor */}
          <div className="bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700">
              <span className="text-sm text-slate-400">playground.ts</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={resetCode}
                  className="p-2 text-slate-400 hover:text-white transition-colors"
                  title="Reset code"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  onClick={runCode}
                  disabled={isRunning}
                  className="flex items-center gap-2 px-4 py-1.5 bg-sky-500 hover:bg-sky-400 disabled:bg-sky-500/50 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  <Play className="w-4 h-4" />
                  Run
                </button>
              </div>
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full h-[500px] p-4 bg-slate-900 text-slate-100 font-mono text-sm resize-none focus:outline-none"
              spellCheck={false}
            />
          </div>

          {/* Output */}
          <div className="bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700">
              <span className="text-sm text-slate-400">Output</span>
              <button
                onClick={clearOutput}
                className="p-2 text-slate-400 hover:text-white transition-colors"
                title="Clear output"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <div className="h-[500px] p-4 overflow-auto font-mono text-sm">
              {output.length === 0 ? (
                <span className="text-slate-500">Click "Run" to see output...</span>
              ) : (
                output.map((line, i) => (
                  <div
                    key={i}
                    className={`whitespace-pre-wrap mb-1 ${
                      line.startsWith('[ERROR]')
                        ? 'text-red-400'
                        : line.startsWith('[WARN]')
                        ? 'text-yellow-400'
                        : 'text-green-400'
                    }`}
                  >
                    {line}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Tips */}
        <div className="mt-8 p-6 bg-slate-800/50 rounded-xl border border-slate-700">
          <h3 className="text-lg font-semibold text-white mb-4">Available APIs</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div>
              <h4 className="text-sky-400 font-medium mb-2">Core Methods</h4>
              <ul className="space-y-1 text-slate-300">
                <li><code>cache.set(key, value, options?)</code></li>
                <li><code>cache.get(key, default?)</code></li>
                <li><code>cache.has(key)</code></li>
                <li><code>cache.delete(key)</code></li>
                <li><code>cache.clear()</code></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sky-400 font-medium mb-2">Properties</h4>
              <ul className="space-y-1 text-slate-300">
                <li><code>cache.size</code></li>
                <li><code>cache.keys()</code></li>
                <li><code>cache.values()</code></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sky-400 font-medium mb-2">TTL &amp; Tags</h4>
              <ul className="space-y-1 text-slate-300">
                <li><code>cache.getTTL(key)</code></li>
                <li><code>cache.touch(key)</code></li>
                <li><code>cache.getKeysByTag(tag)</code></li>
                <li><code>cache.invalidateByTag(tag)</code></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sky-400 font-medium mb-2">Statistics</h4>
              <ul className="space-y-1 text-slate-300">
                <li><code>cache.getStats()</code></li>
                <li><code>cache.hitRate</code></li>
              </ul>
            </div>
          </div>
          <p className="mt-4 text-slate-400 text-sm">
            The playground runs the published <code>@oxog/cachekeeper</code> package; <code>createCache</code> and{' '}
            <code>console</code> are provided. Code runs synchronously, so <code>await</code> is not available here.
          </p>
        </div>
      </motion.div>
    </div>
  )
}
