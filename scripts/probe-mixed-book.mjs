/**
 * node scripts/probe-mixed-book.mjs <二上.pdf> <初版> <只换脚本> <换题稿和一句录音>
 * 只在独立副本声明 0.6.8 测试能力并换入本次公钥。私钥只留在探针内存，原项目和真实家庭均不动。
 * 旁边须有制稿、会员两仓。设 PLAYWRIGHT_CORE 和 CHROME_BIN 可加验断网时的播放器。
 */
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { probeDir } from './_guard.mjs';

const inputs = process.argv.slice(2);
assert.equal(inputs.length, 4, '需要原件、初版、只换脚本、换题稿和录音四个路径');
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
  writeFileSync(join(copy, 'package.json'), JSON.stringify({ ...pkg, version: '0.6.8' }));
  const keys = generateKeyPairSync('ed25519');
  const publicKey = keys.publicKey.export({ type: 'spki', format: 'pem' }).trim();
  const path = join(copy, 'src/schema/program-patch.ts');
  const source = readFileSync(path, 'utf8');
  writeFileSync(path, source.replace(/-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----/, publicKey));
  const { check } = await import(pathToFileURL(join(copy, 'scripts/_mixed-book-probe.mjs')).href);
  await check(inputs, keys);
} finally { rmSync(home, { recursive: true, force: true }); }
