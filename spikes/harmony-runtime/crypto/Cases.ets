import CryptoJS from '@ohos/crypto-js'

// Fixed public test vectors for interoperability checks only.
export function observe(): string[] {
  const messages: string[] = ['', 'abc', '兼容性🔑', 'a'.repeat(64)]
  const results: string[] = []
  const key = CryptoJS.enc.Hex.parse('000102030405060708090a0b0c0d0e0f')
  const iv = CryptoJS.enc.Hex.parse('101112131415161718191a1b1c1d1e1f')
  for (const message of messages) {
    results.push(CryptoJS.MD5(message).toString())
    results.push(CryptoJS.SHA1(message).toString())
    results.push(CryptoJS.HmacSHA256(message, 'test-only').toString())
    const encrypted = CryptoJS.AES.encrypt(message, key, { iv: iv })
    results.push(encrypted.ciphertext.toString())
    results.push(CryptoJS.AES.decrypt(encrypted, key, { iv: iv }).toString(CryptoJS.enc.Utf8))
  }
  return results
}
