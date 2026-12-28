/**
 * 原页动景的浏览器探针用独立临时服务和临时密钥，把指定课文的图层、图集和环境声安装成随书资源。
 * 只读制稿仓的源码，资产摘要和题区交给真实安装器复核。测试签名只在这次服务副本有效。
 */
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compileAnimation } from '../src/memory/scene-compiler.ts';
import { guideObjectsDir } from '../src/memory/textbook-disk.ts';
import { resourceTargets } from '../src/memory/textbook-guide-resources.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { guideProgramMessage } from '../src/schema/guide-programs.ts';
import { animationRenderers } from '../src/schema/scene-renderers.ts';
import { GuideReleaseSchema, resourceMinimum } from '../src/schema/textbook-guides.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const meta = raw => ({ sha256: createHash('sha256').update(raw).digest('hex'), bytes: raw.length });

export async function sceneService(temp, pdf, body, media) {
  const pack = parseZonePack(body);
  const { source: { sha256: source }, revision, extractor, pages } = pack.content;
  const unit = { id: 'book', title: '语文整册', ...meta(Buffer.from(body)) };
  const bytes = new Map();
  function add(raw) {
    const file = meta(raw);
    bytes.set(file.sha256, raw);
    return file;
  }
  const dir = resolve(process.env.COTUTOR_GUIDES ?? join(root, '..', 'cotutor-textbook-guides'), 'resources');
  const resources = [...media].map(([page, file]) => {
    const scene = pages.find(p => p.page === page)?.scene;
    assert(scene, '第 ' + page + ' 张需要本册随书分镜');
    const kind = scene.design.renderer;
    const { targets } = resourceTargets(kind, [unit], [pack]);
    const animated = Object.hasOwn(animationRenderers, kind);
    const payload = animated ? Buffer.from(JSON.stringify(compileAnimation(kind,
      path => readFileSync(join(dir, 'animation', path), 'utf8')))) : readFileSync(join(dir, kind + '.json'));
    const canvas = JSON.parse(readFileSync(file, 'utf8'));
    const asset = key => add(Buffer.from(canvas[key].split(',')[1], 'base64'));
    return { kind, targets, ...add(payload), ...(animated && { animation: 3 }),
      assets: { ink: asset('ink'), near: asset('near'), far: asset('far') } };
  });
  const release = { v: 1, source, revision, extractor, title: '原页动景', units: [unit], resources,
    delivery: 'batch', commit: unit.sha256.slice(0, 40), minCotutor: resourceMinimum(resources) };
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  release.programSignature = sign(null, guideProgramMessage(release), privateKey).toString('base64');
  const copy = join(temp, 'cotutor');
  mkdirSync(copy);
  for (const name of ['assets', 'avatars', 'dist', 'grades', 'node_modules', 'skills', 'tests', 'themes'])
    symlinkSync(join(root, name), join(copy, name), 'dir');
  for (const name of ['scripts', 'src', 'package.json']) cpSync(join(root, name), join(copy, name), { recursive: true });
  const path = join(copy, 'src/schema/guide-programs.ts');
  const local = publicKey.export({ type: 'spki', format: 'pem' });
  writeFileSync(path, readFileSync(path, 'utf8').replace("import { programPublicKey } from './program-patch.ts';",
    "import { createPublicKey } from 'node:crypto';\nconst programPublicKey = createPublicKey(" + JSON.stringify(local) + ");"));
  const load = name => import(pathToFileURL(join(copy, name)));
  const { pageService } = await load('scripts/_page-service.mjs');
  const { installZonePack } = await load('src/memory/textbook-install.ts');
  const { loadWorkspace } = await load('src/app/workspace.ts');
  const service = await pageService(temp, { chineseTextbook: resolve(pdf), textbookPreset: false });
  const close = async () => {
    rmSync(copy, { recursive: true, force: true });
    await service.close();
  };
  try {
    // 只有同步解析 ~/ 路径时使用临时家庭的家目录，不改变浏览器进程的环境。
    const home = process.platform === 'win32' ? 'USERPROFILE' : 'HOME', before = process.env[home];
    let ws;
    try {
      process.env[home] = join(temp, 'service');
      ws = loadWorkspace(service.workspace);
    } finally {
      if (before === undefined) delete process.env[home];
      else process.env[home] = before;
    }
    const dest = guideObjectsDir(ws.root, source);
    mkdirSync(dest, { recursive: true });
    writeFileSync(join(dest, unit.sha256 + '.zones.json'), body);
    await installZonePack(ws, body, undefined, GuideReleaseSchema.parse(release), async ref => bytes.get(ref.sha256));
    return { base: service.base, ws, close };
  } catch (error) {
    await close();
    throw error;
  }
}
