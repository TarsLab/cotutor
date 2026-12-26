/** 原课本动画控制器用真正内联的脚本。模拟素材迟到、开关、老师打断，确保不写点读状态或另播人声。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { LANDSCAPE_JS } from '../src/ui/kid/book-landscape.ts';
import { landscapeTime, landscapeDepth, legacyLandscape } from '../src/ui/kid/landscape-clock.ts';

const read = Object.freeze({ menu: { filmTitle: 0, landscape: '/local' }, k: 1, mode: 'playing', nos: [0, 1], info: [{}, {}],
  times: [[80, 1680], [4000, 7040, 10160, 12880]], end: 15.84 });
const recording = Object.freeze({ currentTime: 11.52 });
const requests: Array<() => void> = [];
const frames: { session: number; time: number; distance: number; ink?: string; off?: boolean }[] = [];
const run = new Function('RD', 'audioEl', 'requests', 'postStage', 'landscapeDepth', 'landscapeTime', 'legacyLandscape', `
  const nodes = {}, $ = id => nodes[id] ??= { setAttribute() {}, toggleAttribute() {} }, readerTapOk = () => true;
  const document = { addEventListener() {} }, S = { stage:true }, LS = { on:true, l:{ at:'page' } };
  const REEL = false, film = null, readKind = () => '', zrOn = () => false;
  const LV = { model:{ status:'reading' } };
  let tick, count = 0, now = 0;
  const performance = { now:() => now }, requestAnimationFrame = fn => { tick = fn; }, cancelAnimationFrame = () => {};
  const liveCtxEnsure = () => ({ state:'running', currentTime:0, resume:async () => {}, decodeAudioData:async () => ({ duration:20 }) });
  const startLushanWater = (_, water) => {
    count++;
    water.push({source:{ stop:() => count--, disconnect(){} },gain:{gain:{setTargetAtTime(){}},disconnect(){}}});
  };
  const mixLushanWater = () => {};
  const fetch = () => new Promise(resolve => requests.push(() => resolve({
    ok:true, json:async () => ({version:1, ink:'data:image/png;base64,AA==', far:'data:audio/mpeg;base64,AA==', near:'data:audio/mpeg;base64,AA=='})
  })));
  ${LANDSCAPE_JS}
  return { toggle:landscapeToggle, close:landscapeClose, water:landscapeWater, follow:followButton.onclick,
    event:(session, type) => landscapeMessage({session, page:'page', type, ok:true, distance:.1}),
    frame:(status='reading') => { LV.model.status=status; tick(now+=50); return count; } };
`)(read, recording, requests, (m: typeof frames[number]) => frames.push(m), landscapeDepth, landscapeTime, legacyLandscape) as {
  toggle(): void; close(): void; event(session: number, type: string): void;
  frame(status?: string): number; water(): void; follow(): void;
};

try {
  run.toggle();
  run.toggle();
  run.toggle();
  requests[1]();
  requests[0]();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(frames.filter(f => f.ink).map(f => f.session), [2]);
  run.event(1, 'landscapeReady');
  assert.equal(run.frame(), 0);
  run.event(2, 'landscapeReady');
  assert.equal(run.frame(), 1);
  assert.equal(frames.at(-1)?.time, 11.52);
  run.event(2, 'landscapeSlide');
  assert.equal(run.frame(), 1);
  assert.equal(frames.at(-1)?.distance, .1);
  run.water();
  assert.equal(run.frame(), 0);
  run.follow();
  run.frame();
  assert.ok(frames.at(-1)!.distance > .1);
  run.water();
  assert.equal(run.frame('holding'), 0);
  assert.equal(run.frame('mouth'), 0);
  assert.equal(run.frame('quiet'), 1);
  run.event(2, 'landscapeOff');
  assert.equal(run.frame(), 0);
  assert.equal(frames.at(-1)?.off, true);
  console.log('原页动景素材迟到、远近、水声、打断和退出通过');
} finally { run.close(); }
