/** 舞台核对答卷和教具的原始字节。局域网 HTTP 可能没有 Web Crypto，这时按需加载随舞台打包的实现。 */
export async function bookDigest(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  const digest = subtle?.digest
    ? new Uint8Array(await subtle.digest('SHA-256', bytes))
    : (await import('@noble/hashes/sha2.js')).sha256(bytes);
  return Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
}
