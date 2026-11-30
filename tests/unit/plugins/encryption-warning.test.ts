import { afterEach, describe, expect, it, vi } from 'vitest'

describe('encryptionPlugin honesty', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.resetModules()
  })

  it('warns once that it only obfuscates values', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { encryptionPlugin } = await import('../../../src/plugins/encryption')
    encryptionPlugin({ key: 'a-long-key' })
    encryptionPlugin({ key: 'another-key' })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('not encryption')
  })

  it('stays silent when the caller acknowledges it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { encryptionPlugin } = await import('../../../src/plugins/encryption')
    encryptionPlugin({ key: 'a-long-key', acknowledgeInsecure: true })
    expect(warn).not.toHaveBeenCalled()
  })
})
