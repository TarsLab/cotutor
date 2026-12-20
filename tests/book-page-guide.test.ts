/**
 * 二上第 76 页的四类跟做。逐个原书入口验算、核对朗读和换步顺序，保证只合成所选题的固定台词。
 * 假声音不碰系统音色，也不连接老师或家庭目录。
 */
import assert from 'node:assert/strict';
import { gridClips, gridVoice } from '../src/app/http/grid-voice.ts';
import { GRID_CUES, GRID_HZ, pageCues } from '../src/schema/book-grid-voice.ts';
import { pageGuide } from '../src/schema/book-page-steps.ts';
import { PAGE_STARTS, SQUARES_ZONE } from '../src/schema/book-squares.ts';
import { TutorSchema } from '../src/schema/config.ts';
import type { Workspace } from '../src/schema/workspace.ts';
import { wavOfPcm } from '../src/shared/wav.ts';
import { GridVoice } from '../src/ui/stage/book-grid-voice.ts';

assert.equal(pageGuide(SQUARES_ZONE, 0), undefined);
assert.equal(pageCues(SQUARES_ZONE), GRID_CUES);
assert.equal(pageGuide('76-1.5', 1), undefined);
const tutors: Workspace['config']['tutors'] = { math: TutorSchema.parse({ display: '老师', subject: '数学' }) };
for (const zone of ['另一本书', 'constructor', '76-1.9']) {
  assert.equal(pageGuide(zone, 0), undefined);
  assert.deepEqual(pageCues(zone), []);
  const ws = { config: { tutors } } as Workspace;
  assert.equal((await gridVoice(ws, new URLSearchParams({ tutor: 'math', zone }))).status, 404);
}

let parts = 0;
for (const [zone, starts] of Object.entries(PAGE_STARTS)) {
  if (zone === SQUARES_ZONE) continue;
  const cues = pageCues(zone);
  const distinct = new Set<string>();
  for (const [index, start] of starts.entries()) {
    const plan = pageGuide(zone, start);
    assert.ok(plan);
    parts++;
    let step = 0;
    const directions: string[] = [], speech: string[] = [];
    for (const frame of plan.frames) {
      assert.equal(frame.step, step);
      if ('direction' in frame) {
        directions.push(frame.direction);
        step++;
      } else {
        assert.ok(frame.ms > 0 && frame.speech);
        speech.push(frame.speech);
        distinct.add(frame.speech);
      }
    }
    assert.equal(plan.frames.at(-1)?.phase, 'fill');
    assert.equal(plan.frames.at(-2)?.phase, 'result');
    switch (plan.kind) {
      case 'fact': {
        assert.deepEqual(directions, ['right']);
        const expected = ['二七十四', '五七三十五', '六七四十二', '五八四十', '四七二十八', '七七四十九',
          '三八二十四', '八八六十四', '三七二十一', '六七四十二', '五八四十', '四八三十二'][index];
        assert.equal(plan.rhyme, expected);
        assert.equal(speech[1], expected + '。');
        if (index === 0) assert.equal(speech[0], '两个七，写成七乘二。横着看，也是七个二。');
        if (index === 9) assert.equal(speech[0], '六个七，写成七乘六。横着看，也是七个六。');
        break;
      }
      case 'keys':
        assert.deepEqual(directions, ['right', 'right', 'right']);
        assert.match(speech[3], /四十九个白键/);
        assert.match(speech[4], /三十五个黑键/);
        break;
      case 'group':
        assert.equal(plan.each * plan.groups, [18, 35, 56][index]);
        assert.deepEqual(directions, index === 2 ? ['left', 'right'] : ['right', 'left']);
        assert.ok(speech[1].endsWith(['四组。', '六组。', '六组。'][index]));
        assert.ok(speech[2].endsWith(['十八个。', '三十五个。', '五十六个。'][index]));
        break;
      case 'jump': {
        assert.equal(plan.anchor + plan.delta * step, [28, 35, 42, 49, 56, 48, 40, 32, 24, 16, 8][index]);
        assert.deepEqual(directions, Array(plan.hops).fill(index < 4 ? 'right' : 'left'));
        assert.ok(speech.at(-1)?.startsWith(index < 4 ? '每次多七' : '每次少八'));
        break;
      }
    }
  }
  assert.deepEqual(cues, [...distinct]);
  const audio = Buffer.concat(cues.flatMap((_, i) => [Buffer.alloc(GRID_HZ / 2, i + 1), Buffer.alloc(GRID_HZ * 2)]));
  const clips = gridClips(wavOfPcm(audio, GRID_HZ), cues);
  assert.ok(clips);
  assert.deepEqual(Object.keys(clips), cues);
  assert.equal(gridClips(wavOfPcm(audio, GRID_HZ), cues.slice(1)), null);
}
assert.equal(parts, 27);

const fetched: string[] = [];
Object.assign(globalThis, { fetch: async (url: string) => {
  fetched.push(new URL(url, 'http://localhost').searchParams.get('zone')!);
  return { status: 200, json: async () => ({}) };
} });
const voice = new GridVoice('math', '76-1.1');
voice.prepare('76-1.1');
voice.prepare('76-1.2');
await new Promise<void>(resolve => setImmediate(resolve));
voice.prepare('76-1.2');
voice.dispose();
assert.deepEqual(fetched, ['76-1.1', '76-1.2']);
