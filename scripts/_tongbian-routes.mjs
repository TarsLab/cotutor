/** 给十二册点读探针补一层真实 HTTP 请求。在临时家庭把配音限定到本机替身，
 * 用返回的原文与固定字时刻核对读序、课文和附文分界、逐截时刻、跨页及音频缓存。 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readLessonText } from '../src/chalk/kit/book.ts';
import { startFakeTts, WORD_MS } from '../tests/_fake-tts.ts';
import { writeKeys } from '../tests/_keys.ts';

export async function initProbe(home, root, file) {
  delete process.env.COTUTOR_WORKSPACE;
  process.env.HOME = process.env.USERPROFILE = home;
  writeKeys(home, { payg: 'local-only', workspaceId: 'test' });
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  await initWorkspace({ slug: 'probe', name: '点读测试', dir: root, vault: resolve(home, 'vault') });
  const path = resolve(root, 'cotutor.json');
  const cfg = JSON.parse(await readFile(path, 'utf8'));
  cfg.tutors['chinese-tutor'].book = file;
  await writeFile(path, JSON.stringify(cfg, null, 2));
}

export async function startProbe(ws) {
  const { createContext, createHandler } = await import('../src/app/http/app.ts');
  const fake = await startFakeTts();
  process.env.COTUTOR_TTS_ENDPOINT = fake.url;
  const server = createServer(createHandler(createContext(ws)));
  const close = async () => {
    server.closeAllConnections();
    server.close();
    await fake.close();
  };
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
  } catch (e) {
    await close();
    throw e;
  }
  const base = 'http://127.0.0.1:' + server.address().port + '/api/kid/textbook/';
  async function check(at, material, texts, count) {
    const target = { b: at.src, p: at.pages[0] + '-' + at.pages.at(-1), e: at.entry, tutor: 'chinese-tutor' };
    async function get(name, extra = {}, status = 200) {
      const query = new URLSearchParams({ ...target, ...extra });
      const req = await fetch(base + name + '?' + query);
      assert.equal(req.status, status, at.entry + ' ' + name + ' ' + JSON.stringify(extra) + ' HTTP ' + req.status);
      return req;
    }
    const lines = await (await get('lines')).json();
    assert.deepEqual(lines.pages, material.pages, at.entry);
    assert.deepEqual(lines.zones, material.zones, at.entry);
    assert.equal(lines.revision, material.revision, at.entry);
    count('httpLessons');
    if (!texts.length) {
      await (await get('read', {}, 404)).text();
      count('httpNoText');
      return;
    }
    const firstUnit = texts.findIndex((t) => t.label);
    const prose = firstUnit < 0 ? texts.length : firstUnit;
    assert.ok(
      texts.slice(prose).every((t) => t.label),
      at.entry + ' 独立单元之间混入正文',
    );
    async function track(parts, extra) {
      const clip = await (await get('read', extra)).json();
      // 替身为所有非空白字给时刻，包括标点。独立计算首个非标点字在整条音轨的位置。
      const expected = readLessonText(parts);
      const chars = Array.from(expected).filter((c) => !/\s/u.test(c));
      assert.equal(clip.end, (chars.length + 1) * WORD_MS, at.entry);
      let next = 0;
      const starts = parts.map((t) =>
        t.sents.map((s) => {
          const positions = [];
          for (const c of s) {
            if (/[\p{P}\p{S}\s]/u.test(c)) continue;
            while (next < chars.length && /[\p{P}\p{S}\s]/u.test(chars[next])) next++;
            assert.equal(chars[next], c, at.entry);
            positions.push(++next * WORD_MS);
          }
          return positions[0];
        }),
      );
      assert.deepEqual(clip.times, starts, at.entry);
      const audio = await (await get('read', { ...extra, audio: '1' })).text();
      assert.match(audio, /^fake-mp3:[^:]+:/);
      const body = audio.replace(/^fake-mp3:[^:]+:/, '');
      assert.ok(body.startsWith(expected), at.entry + ' 配音原文和舞台不符');
      const rest = body.slice(expected.length);
      assert.ok(!rest || Array.isArray(JSON.parse(rest)), at.entry + ' 配音末尾串读了别的内容');
      count('httpTracks');
      return clip;
    }
    const timing = [];
    if (prose) {
      const clip = await track(texts.slice(0, prose), {});
      for (let k = 0; k < prose; k++) timing.push({ k, clip });
      count('httpProse');
      if (prose < texts.length) count('httpMixed');
    }
    for (let i = prose; i < texts.length; i++) {
      const clip = await track([texts[i]], { unit: i });
      count('httpUnits');
      if (prose) count('httpAppendices');
      timing.push({ k: 0, clip });
    }
    count('httpPlayable');
    return timing;
  }
  return { check, close };
}
