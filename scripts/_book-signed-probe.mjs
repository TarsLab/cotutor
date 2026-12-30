/** 本机整册探针在临时源码副本替换验签公钥。私钥只交给本进程的内存桶，不接触发布配置。 */
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { probeDir } from './_guard.mjs';

export async function runSigned(probe, inputs) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const home = probeDir('cotutor-mixed-build-'), copy = join(home, 'cotutor');
  try {
    mkdirSync(copy);
    for (const repo of ['cotutor-member', 'cotutor-textbook-guides'])
      symlinkSync(join(root, '..', repo), join(home, repo), 'dir');
    for (const dir of ['assets', 'avatars', 'dist', 'grades', 'node_modules', 'skills', 'tests', 'themes'])
      symlinkSync(join(root, dir), join(copy, dir), 'dir');
    for (const dir of ['scripts', 'src']) cpSync(join(root, dir), join(copy, dir), { recursive: true });
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    writeFileSync(join(copy, 'package.json'), JSON.stringify(pkg));
    const keys = generateKeyPairSync('ed25519');
    const publicKey = keys.publicKey.export({ type: 'spki', format: 'pem' }).trim();
    const path = join(copy, 'src/schema/guide-programs.ts');
    const source = readFileSync(path, 'utf8');
    const changed = source.replace(/-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----/, publicKey);
    assert.notEqual(changed, source);
    writeFileSync(path, changed);
    const { check } = await import(pathToFileURL(join(copy, 'scripts', probe + '.mjs')).href);
    await check(inputs, keys);
  } finally { rmSync(home, { recursive: true, force: true }); }
}
