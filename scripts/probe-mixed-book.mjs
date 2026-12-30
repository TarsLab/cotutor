/**
 * node scripts/probe-mixed-book.mjs --tools <原件.pdf> <首版目录> <只改一份 JS 的新版目录>
 * node scripts/probe-mixed-book.mjs --math-stage <原件.pdf> <已编排整册> <只改一道题编排的册>
 * node scripts/probe-mixed-book.mjs --resources <原件.pdf> <含随书资源的整册草稿目录>
 * node scripts/probe-mixed-book.mjs --expand-scenes <语文原件.pdf> <新版整册> <上版整册>
 * node scripts/probe-mixed-book.mjs <二上.pdf> <初版> <只换脚本> <换题稿和一句录音>
 * node scripts/probe-mixed-book.mjs --independent <二上.pdf> <整册草稿目录>
 * node scripts/probe-mixed-book.mjs --lower <二下.pdf> <初版> <只换脚本> <换题稿和一句录音> [整册基础分块]
 * 只在独立副本换入本次整册公钥。私钥只留在探针内存，原项目和真实家庭均不动。
 * 旁边须有制稿、会员两仓。设 PLAYWRIGHT_CORE 和 CHROME_BIN 可加验断网时的播放器。
 */
import assert from 'node:assert/strict';
import { runSigned } from './_book-signed-probe.mjs';

const inputs = process.argv.slice(2);
const upper = inputs.length === 3 && inputs[0] === '--independent';
const tools = inputs.length === 4 && inputs[0] === '--tools';
const resources = inputs.length === 4 && inputs[0] === '--math-stage' || inputs.length === 3 && inputs[0] === '--resources' || inputs.length === 4 && inputs[0] === '--expand-scenes';
const lower = inputs[0] === '--lower';
if (lower || upper) inputs.shift();
assert.ok(upper || tools || resources || !inputs[0]?.startsWith('--') && (inputs.length === 4 || lower && inputs.length === 5),
  '需要原件、初版、只换脚本、换题稿和录音。二下请加 --lower，可另附基础分块');
const probe = tools ? '_teaching-tool-probe' : resources ? '_resource-probe'
  : lower || upper ? '_lower-book-probe' : '_mixed-book-probe';
await runSigned(probe, inputs);
