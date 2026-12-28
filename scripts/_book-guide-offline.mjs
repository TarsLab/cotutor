/**
 * 数学二年级上下册的离线核对。逐题比对原稿和家庭服务返回的每句跟学录音，按讲法再核对连播帧。
 * 互动程序独立携带的讲词由点题探针核实，不拿普通题的音频接口替代。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MATH_2B_SOURCE } from '../src/schema/book-squares.ts';
import { createHash } from 'node:crypto';
import { loadWorkspace } from '../src/app/workspace.ts';
import { guideTrack } from '../src/app/http/guide-track.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { questionText } from '../src/memory/textbook-questions.ts';
import { followCues } from '../src/schema/book-voice-cues.ts';
import { guideMp3Frames } from '../src/shared/guide-mp3.ts';

const hash = data => createHash('sha256').update(data).digest('hex');
export async function guideSound(service, file, generation, zone, start, cue, expected) {
  const params = new URLSearchParams({ b: file, generation, tutor: 'math-tutor', zone, start, cue });
  const r = await fetch(service.base + '/api/kid/textbook/grid-voice?' + params, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
  assert.equal(r.status, 200, zone + ' 跟学声音不可用');
  const data = Buffer.from(await r.arrayBuffer());
  assert.equal(hash(data), expected, zone + ' 跟学声音与安装版本不符');
  return data;
}

export async function offlineBook(service, file, dir, release, generation) {
  const { source } = release;
  const programs = new Map(release.programs?.map(p => [p.zone, p]));
  const ws = loadWorkspace(service.workspace);
  const index = await bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), file, 'installed', generation);
  assert.equal(index.sha256, source);
  let count = 0, entries = 0, spoken = 0, methods = 0, steps = 0;
  const used = new Set(), samples = [];
  for (const unit of release.units) {
    let sampled = false;
    for (const q of unit.parts.questions) {
      const raw = readFileSync(join(dir, 'questions', q.sha256 + '.json'));
      assert.equal(hash(raw), q.sha256);
      const script = JSON.parse(await questionText(ws.root, index, q.page, q.zone));
      assert.deepEqual(script, JSON.parse(raw).explanation);
      count++;
      const program = programs.get(q.zone);
      if (program) {
        assert.ok(!script.audio && program.page === q.page);
        for (const c of program.clips) used.add(c.sha256);
        entries += script.follow.entries.length;
        continue; // 这些声音随程序一起取，点题时另按字节验收
      }
      const clips = new Map(script.audio.clips.map(c => [c.textSha256, c]));
      const starts = script.methods[0].steps.flatMap((step, i) => !i || step.hit ? [i] : []);
      assert.equal(starts.length, script.follow.entries.length);
      for (const start of starts) {
        const cues = followCues(script.follow, starts, start);
        assert.ok(cues.length);
        entries++;
        for (const [i, text] of cues.entries()) {
          const clip = clips.get(hash(text));
          const data = await guideSound(service, file, generation, q.zone, start, i, clip.sha256);
          if (!sampled) { samples.push(data); sampled = true; }
          used.add(clip.sha256);
          spoken++;
        }
      }
      for (const method of script.methods) {
        const track = await guideTrack(ws, source, script, method.steps, 'parent');
        const frames = method.steps.map(({ say }) => {
          const clip = clips.get(hash(say));
          used.add(clip.sha256);
          return guideMp3Frames(readFileSync(join(dir, 'clips', clip.sha256 + '.mp3')), clip.durationMs).frames;
        });
        assert.ok(track && readFileSync(track.file).equals(Buffer.concat(frames)), q.zone + ' 连播音轨不符');
        assert.equal(track.times.length, method.steps.length);
        steps += method.steps.length;
        methods++;
      }
    }
  }
  assert.deepEqual(used, new Set(release.audio.map(c => c.sha256)));
  assert.equal(count, source === MATH_2B_SOURCE ? 302 : 294);
  if (source === MATH_2B_SOURCE) assert.equal(entries, 872);
  assert.equal(samples.length, release.units.length);
  assert.equal(service.offlineFetches, 0);
  console.log('离线核对', { count, entries, spoken, methods, steps, audio: used.size });
  if (process.env.PLAYWRIGHT_CORE) {
    const { play } = await import('./_guide-play.mjs');
    console.log('Chrome 离线静音播放完成', await play(samples), '个单元');
  }
}
