/**
 * Validates a cache key
 */
export function isValidKey(key: unknown): key is string {
  return typeof key === 'string' && key.length > 0
}

/**
 * Normalizes a cache key (trims whitespace)
 */
export function normalizeKey(key: string): string {
  return key.trim()
}

/**
 * Creates a prefixed key for namespaces
 */
export function prefixKey(prefix: string, key: string): string {
  return prefix ? `${prefix}:${key}` : key
}

/**
 * Removes prefix from a key
 */
export function unprefixKey(prefix: string, key: string): string {
  if (!prefix) return key
  const fullPrefix = `${prefix}:`
  return key.startsWith(fullPrefix) ? key.slice(fullPrefix.length) : key
}

/**
 * Checks if a key belongs to a namespace
 */
export function keyBelongsToNamespace(key: string, namespace: string): boolean {
  return key.startsWith(`${namespace}:`)
}

/**
 * Extracts namespace from a key
 */
export function extractNamespace(key: string): string | undefined {
  const colonIndex = key.indexOf(':')
  return colonIndex > 0 ? key.slice(0, colonIndex) : undefined
}

/**
 * Generates a key from function arguments.
 *
 * Strings are JSON-quoted so `('1')` and `(1)` or `('a:b')` and `('a', 'b')`
 * produce different keys.
 */
export function generateKeyFromArgs(args: unknown[]): string {
  return args.map(argumentKey).join(',')
}

function argumentKey(arg: unknown): string {
  if (arg === null) return 'null'
  if (arg === undefined) return 'undefined'

  switch (typeof arg) {
    case 'string':
      return JSON.stringify(arg)
    case 'bigint':
      return `${arg.toString()}n`
    case 'object':
      try {
        return JSON.stringify(arg) ?? 'undefined'
      } catch {
        return '[object]'
      }
    case 'number':
    case 'boolean':
      return String(arg)
    case 'symbol':
      return arg.toString()
    default:
      return Object.prototype.toString.call(arg)
  }
}
