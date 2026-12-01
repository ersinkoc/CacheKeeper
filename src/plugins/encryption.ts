import type { CachePlugin, SetOptions } from '../types'

/**
 * Encryption plugin options
 *
 * @deprecated See {@link encryptionPlugin}: values are obfuscated, not encrypted.
 */
export interface EncryptionPluginOptions {
  /**
   * Obfuscation key (at least 8 characters)
   */
  key: string

  /**
   * @deprecated Accepted for backwards compatibility and ignored. No AES is
   * performed; values are XOR-obfuscated (see {@link encryptionPlugin}).
   */
  algorithm?: 'aes-256-gcm'

  /**
   * Suppress the one-time warning that this plugin does not provide
   * cryptographic protection.
   */
  acknowledgeInsecure?: boolean
}

/** 1.1.0 format: strings obfuscated as-is, other values as JSON (type of strings was lost) */
const ENCRYPTION_MARKER = '\u0000ENC\u0000'
/** 1.1.1+ format: every value is JSON-encoded before obfuscation, so types round-trip exactly */
const ENCRYPTION_MARKER_V2 = '\u0000ENC2\u0000'

/**
 * Repeating-key XOR. This is obfuscation, NOT encryption: anyone who can read
 * the stored values can recover the key and the data.
 */
function xorEncrypt(text: string, key: string): string {
  let result = ''
  for (let i = 0; i < text.length; i++) {
    const keyIndex = i % key.length
    const charCode = text.charCodeAt(i) ^ key.charCodeAt(keyIndex)
    result += String.fromCharCode(charCode)
  }
  return result
}

function xorDecrypt(encrypted: string, key: string): string {
  // XOR encryption is symmetric
  return xorEncrypt(encrypted, key)
}

/**
 * Converts string to base64 for safe storage
 */
function toBase64(str: string): string {
  try {
    // Browser environment
    if (typeof btoa !== 'undefined') {
      return btoa(unescape(encodeURIComponent(str)))
    }
    // Node.js environment
    return Buffer.from(str, 'utf-8').toString('base64')
  } catch {
    return str
  }
}

/**
 * Converts base64 back to string
 */
function fromBase64(base64: string): string {
  try {
    // Browser environment
    if (typeof atob !== 'undefined') {
      return decodeURIComponent(escape(atob(base64)))
    }
    // Node.js environment
    return Buffer.from(base64, 'base64').toString('utf-8')
  } catch {
    return base64
  }
}

/**
 * Decrypts the payload that follows `marker`
 */
function decrypt(value: string, marker: string, key: string): string {
  const base64 = value.slice(marker.length)
  const encrypted = fromBase64(base64)
  return xorDecrypt(encrypted, key)
}

let warned = false

/**
 * Obfuscates cached string/JSON values with a repeating-key XOR so they are not
 * stored as plain text.
 *
 * @deprecated This is NOT encryption and gives no confidentiality or integrity:
 * it only hides values from casual inspection. Earlier versions documented it
 * as AES-256-GCM, which was never the case. For sensitive data, encrypt values
 * yourself (e.g. Web Crypto `AES-GCM` or Node `crypto`) before calling
 * `cache.set()`. Pass `acknowledgeInsecure: true` to silence the warning.
 */
export function encryptionPlugin<T = unknown>(
  options: EncryptionPluginOptions
): CachePlugin<T> {
  const key = options.key

  if (!key || key.length < 8) {
    throw new Error('Encryption key must be at least 8 characters')
  }

  if (!options.acknowledgeInsecure && !warned) {
    warned = true
    console.warn(
      '[CacheKeeper] encryptionPlugin only obfuscates values (XOR); it is not encryption. ' +
        'Encrypt sensitive data before caching it. Pass { acknowledgeInsecure: true } to hide this warning.'
    )
  }

  return {
    name: 'encryption',

    beforeSet(
      _key: string,
      value: T,
      setOptions?: SetOptions
    ): { value: T; options?: SetOptions } | void {
      // JSON-encode every value (strings included) so its type survives the round trip
      let serialized: string | undefined
      try {
        serialized = JSON.stringify(value)
      } catch {
        return undefined
      }
      // undefined, functions and symbols have no JSON form: stored unchanged
      if (serialized === undefined) return undefined
      const encrypted = ENCRYPTION_MARKER_V2 + toBase64(xorEncrypt(serialized, key))
      return { value: encrypted as unknown as T, options: setOptions }
    },

    afterGet(_getKey: string, value: T | undefined): T | undefined {
      if (typeof value !== 'string') return value

      if (value.startsWith(ENCRYPTION_MARKER_V2)) {
        return JSON.parse(decrypt(value, ENCRYPTION_MARKER_V2, key)) as T
      }

      if (value.startsWith(ENCRYPTION_MARKER)) {
        // Written by 1.1.0: strings were stored without a type, so JSON-looking
        // strings come back parsed (as they did in 1.1.0)
        const decrypted = decrypt(value, ENCRYPTION_MARKER, key)
        try {
          return JSON.parse(decrypted) as T
        } catch {
          return decrypted as unknown as T
        }
      }

      return value
    },
  }
}
