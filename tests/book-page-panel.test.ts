/** 随书播放器的状态边界。动作与录音都受当前小问限制，拒绝跨问进度和异常指针值。 */
import assert from 'node:assert/strict';
import { pagePanel } from '../src/ui/stage/book-page-panel.ts';

const panel = { illustration: 'test', layout: 'bk-figure', played: 0, step: 0, ready: false };
const progress = { phase: 'swipe', row: 1, lit: 3, spoken: 2 };
const action = { gesture: 'swipe', from: [10, 20], to: [60, 20] };
const area = { left: 0, top: 0, right: 80, bottom: 40 };
const surface = { label: '向右滑', direction: 'right', gesture: { action, area } };
const audio = { cue: 1, ms: 400, trace: true };
for (const valid of [panel, { ...panel, progress, surface }, { ...panel, audio }, { ...panel, ready: true }])
  assert.deepEqual(pagePanel(valid, 2), valid);
for (const change of [
  { progress: { ...progress, reviewStart: 1 } }, { progress: { phase: 'other' } }, { progress: { ...progress, lit: 10 } },
  { layout: 'bk-figure other' }, { illustration: ['demo'] }, { step: 64 }, { played: -1 }, { first: 2 },
  { audio: { ...audio, cue: 2 } }, { audio: { ...audio, cue: -1 } }, { audio: { ...audio, ms: 15001 } },
  { audio, ready: true }, { audio, surface }, { surface, ready: true },
  { surface: { gesture: { area, action: { ...action, to: [NaN, 0] } } } },
  { surface: { gesture: { action, area: { ...area, top: 80 } } } },
]) assert.equal(pagePanel({ ...panel, ...change }, 2), undefined);
