// A cache with a background expiration timer must not keep Node.js running.
import { spawnSync } from 'node:child_process'

const script = `
  import('@oxog/cachekeeper').then(({ createCache }) => {
    const cache = createCache({ ttl: 1000, checkInterval: 50 })
    cache.set('k', 1)
  })
`
const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
  cwd: process.cwd(),
  timeout: 10000,
  encoding: 'utf8',
})
if (result.error || result.status !== 0) {
  throw new Error(`process did not exit cleanly: ${result.error?.message ?? result.stderr}`)
}
console.log('process-exit ok')
