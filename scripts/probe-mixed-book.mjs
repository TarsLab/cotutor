/**
 * node scripts/probe-mixed-book.mjs --math-stage <原件.pdf> <新编排册> <旧册> <只改一道题编排的册>
 * node scripts/probe-mixed-book.mjs --resources <原件.pdf> <含随书资源的整册草稿目录>
 * node scripts/probe-mixed-book.mjs --expand-scenes <语文原件.pdf> <新版整册> <上版整册>
 * node scripts/probe-mixed-book.mjs <二上.pdf> <初版> <只换脚本> <换题稿和一句录音>
 * node scripts/probe-mixed-book.mjs <二下.pdf> <初版> <只换脚本> <换题稿和一句录音> <原试点 B.zones.json> [整册基础分块]
 * 只在独立副本声明待测整册的播放器版本并换入本次整册公钥。私钥只留在探针内存，原项目和真实家庭均不动。
 * 旁边须有制稿、会员两仓。设 PLAYWRIGHT_CORE 和 CHROME_BIN 可加验断网时的播放器。
 */
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { probeDir } from './_guard.mjs';

const inputs = process.argv.slice(2);
const resources = inputs.length === 5 && inputs[0] === '--math-stage' || inputs.length === 3 && inputs[0] === '--resources' || inputs.length === 4 && inputs[0] === '--expand-scenes';
const lower = !resources && (inputs.length === 5 || inputs.length === 6);
assert.ok(resources || lower || inputs.length === 4, '需要原件、初版、只换脚本、换题稿和录音，二下另加第 15 版试点包');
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
  const report = resources ? undefined : JSON.parse(readFileSync(join(inputs[1], 'report.json'), 'utf8'));
  const current = resources || report.minCotutor === '0.6.13' || lower && report.resources;
  writeFileSync(join(copy, 'package.json'), JSON.stringify({ ...pkg, version: current ? pkg.version : lower ? '0.6.9' : '0.6.8' }));
  const keys = generateKeyPairSync('ed25519');
  const publicKey = keys.publicKey.export({ type: 'spki', format: 'pem' }).trim();
  // 二下须保留原试点公钥，才能用已签出的第 15 版核验旧课和回退。整册只认本次临时公钥。
  const path = join(copy, 'src/schema', lower ? 'guide-programs.ts' : 'program-patch.ts');
  const source = readFileSync(path, 'utf8');
  const changed = lower
    ? source.replace("import { programPublicKey } from './program-patch.ts';",
      "import { createPublicKey } from 'node:crypto';\nconst programPublicKey = createPublicKey(" + JSON.stringify(publicKey) + ");")
    : source.replace(/-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----/, publicKey);
  assert.notEqual(changed, source);
  writeFileSync(path, changed);
  const { check } = await import(pathToFileURL(join(copy, 'scripts', resources ? '_resource-probe.mjs' : lower ? '_lower-book-probe.mjs' : '_mixed-book-probe.mjs')).href);
  await check(inputs, keys);
} finally { rmSync(home, { recursive: true, force: true }); }
