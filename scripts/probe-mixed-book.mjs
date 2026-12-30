/**
 * node scripts/probe-mixed-book.mjs --tools <原件.pdf> <首版目录> <只改一份 JS 的新版目录>
 * node scripts/probe-mixed-book.mjs --math-stage <原件.pdf> <已编排整册> <只改一道题编排的册>
 * node scripts/probe-mixed-book.mjs --resources <原件.pdf> <含随书资源的整册草稿目录>
 * node scripts/probe-mixed-book.mjs --expand-scenes <语文原件.pdf> <新版整册> <上版整册>
 * node scripts/probe-mixed-book.mjs <二上.pdf> <初版> <只换脚本> <换题稿和一句录音>
 * node scripts/probe-mixed-book.mjs --lower <二下.pdf> <初版> <只换脚本> <换题稿和一句录音> [整册基础分块]
 * 只在独立副本换入本次整册公钥。私钥只留在探针内存，原项目和真实家庭均不动。
 * 旁边须有制稿、会员两仓。设 PLAYWRIGHT_CORE 和 CHROME_BIN 可加验断网时的播放器。
 */
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { probeDir } from './_guard.mjs';

const inputs = process.argv.slice(2);
const tools = inputs.length === 4 && inputs[0] === '--tools';
const resources = inputs.length === 4 && inputs[0] === '--math-stage' || inputs.length === 3 && inputs[0] === '--resources' || inputs.length === 4 && inputs[0] === '--expand-scenes';
const lower = inputs[0] === '--lower';
if (lower) inputs.shift();
assert.ok(tools || resources || !inputs[0]?.startsWith('--') && (inputs.length === 4 || lower && inputs.length === 5),
  '需要原件、初版、只换脚本、换题稿和录音。二下请加 --lower，可另附基础分块');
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
  const probe = tools ? '_teaching-tool-probe' : resources ? '_resource-probe'
    : lower ? '_lower-book-probe' : '_mixed-book-probe';
  const { check } = await import(pathToFileURL(join(copy, 'scripts', probe + '.mjs')).href);
  await check(inputs, keys);
} finally { rmSync(home, { recursive: true, force: true }); }
