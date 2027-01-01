/**
 * 用可暂停的 PDF 页和记录像素的画布验收课本高清层。分开控制取页与绘制，
 * 让转屏、切题、退课发生在不同等待点，确认迟到的旧画面不会盖到新课本上。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { SharpLayer } from '../src/ui/stage/book-sharp.ts';
import type { Box, Geo } from '../src/ui/stage/book-geometry.ts';

type Source = Pick<Geo, 'pdf' | 'basePx' | 'sheets'>;
interface Render {
  canvas: HTMLCanvasElement;
  viewport: { scale: number };
  transform: number[];
  background: string;
  annotationMode: number;
}

function pause() {
  let finish!: () => void;
  const promise = new Promise<void>(resolve => { finish = resolve; });
  return { promise, finish };
}

function fixture() {
  const layer = new SharpLayer();
  const parts: HTMLCanvasElement[] = [], pages: number[] = [];
  const pasted: number[][] = [], cleared: number[][] = [], sizes: number[][] = [];
  const state = { width: 0, height: 0, resizes: 0, cancelled: 0, live: true, failPaste: false };
  const cv = {
    style: {},
    get width() { return state.width; }, set width(n: number) { state.width = n; state.resizes++; },
    get height() { return state.height; }, set height(n: number) { state.height = n; state.resizes++; },
    ownerDocument: { createElement() {
      const part = { width: 0, height: 0 } as HTMLCanvasElement;
      parts.push(part);
      return part;
    } },
    getContext: () => ({
      clearRect: (...rect: number[]) => cleared.push(rect),
      drawImage(canvas: HTMLCanvasElement, x: number, y: number) {
        if (state.failPaste) throw new Error('画布失效');
        pasted.push([parts.indexOf(canvas), x, y, canvas.width, canvas.height]);
      },
    }),
  } as unknown as HTMLCanvasElement;
  const wait: { page?: (n: number) => Promise<void>; render?: (n: number) => Promise<void> } = {};
  const tasks: { onContinue?: (resume: () => void) => void }[] = [];
  const renders: Render[] = [];
  const pdf = {
    async getPage(n: number) {
      pages.push(n);
      if (wait.page) await wait.page(n);
      return {
        getViewport: (options: Render['viewport']) => options,
        render(options: Render) {
          renders.push(options);
          sizes.push([options.canvas.width, options.canvas.height]);
          const task = { promise: wait.render?.(n) ?? Promise.resolve(), cancel: () => { state.cancelled++; }, onContinue: undefined };
          tasks.push(task);
          return task;
        },
      };
    },
  } as unknown as Source['pdf'];
  const source = { pdf, basePx: 1359, sheets: [0, 1420].map((top, i) => ({ n: 44 + i, top, s: 2, height: 1400, w: 500, h: 700 })) };
  const draw = (box: Box, need = 2, g: Source = source) => layer.draw(() => state.live ? { g, cv, box, need } : undefined);
  const freed = () => parts.every(c => !c.width && !c.height);
  return { layer, draw, cv, state, wait, source, tasks, parts, pages, renders, sizes, pasted, cleared, freed };
}

{
  const f = fixture();
  const view: Box = [0, 0, 1000, 658 / 0.782];
  await f.draw(view, 1.562);
  assert.equal(f.pages.length, 0, '781 宽底图足够清楚');
  await f.draw(view, 1.564);
  assert.deepEqual(f.sizes, [[1564, 1316]], '782 宽保留两倍屏的原像素');
  assert.deepEqual(f.pasted, [[0, 0, 0, 1564, 1316]]);
  assert.ok(f.freed());
  await f.draw([...view], 1.564);
  assert.equal(f.parts.length, 1, '单页只需一张裁片，相同镜头不再取页或分配画布');
  assert.equal(f.pages.length, 1);
  await f.draw(view, 1.626);
  assert.equal(f.cv.width, 1626, '813 宽重新按目标密度取景');
  await f.draw(view, 1.626, { ...f.source });
  assert.equal(f.pages.length, 3, '改铺另一课后同一取景也要重画');
  await f.draw(view, 1.562);
  assert.deepEqual([f.cv.style.display, f.cv.width, f.cv.height], ['none', 0, 0]);
  await f.draw(view, 1.626);
  assert.equal(f.pages.length, 4, '退回底图后重新放大不能复用已释放的画面');
}

{
  const f = fixture();
  await f.draw([125.25, 200.5, 625.25, 500.5], 3);
  const first = f.renders[0];
  assert.deepEqual([first.viewport.scale, first.transform, first.background, first.annotationMode], [6, [1, 0, 0, 1, -375.75, -601.5], '#ffffff', 0]);
  assert.deepEqual(f.cv.style, { display: 'block', left: '125.25px', top: '200.5px', width: '500px', height: '300px' });
  await f.draw([125.25, 1320, 625.25, 1620], 3);
  assert.deepEqual(f.cleared, [[0, 0, 1500, 900]], '同尺寸平移清空旧图以透出页缝');
  assert.equal(f.state.resizes, 2, '平移不重分配高清层像素');
  assert.deepEqual(f.pasted.slice(1), [[1, 0, 0, 1500, 240], [2, 0, 300, 1500, 600]]);
  assert.ok(f.freed());
  await f.draw([0, 0, 1000, 1500], 4);
  assert.deepEqual([f.cv.width, f.cv.height], [2000, 3000], '仍按原有整窗像素上限等比缩放');
}

{
  const f = fixture(), second = pause(), waiting = pause();
  const cross: Box = [0, 1300, 1000, 1500];
  f.wait.page = async n => { if (n === 45) { waiting.finish(); await second.promise; } };
  const old = f.draw(cross);
  await waiting.promise;
  assert.equal(f.pasted.length, 0, '第二页未到时不提交半张图');
  assert.ok(!f.freed());
  f.layer.release();
  assert.ok(f.freed(), '退课时不必等第二页到达才释放第一页');
  second.finish();
  await old;
  assert.equal(f.renders.length, 1, '迟到的第二页不分配画布');
  assert.equal(f.pasted.length, 0);
  await f.draw(cross);
  assert.equal(f.pasted.length, 2);
}

for (const change of ['height', 'dpr']) {
  const f = fixture(), gate = pause();
  let halfHeight = 100, dpr = 2;
  const draw = () => f.layer.draw(() => ({
    g: f.source, cv: f.cv, need: dpr, box: [0, 300 - halfHeight, 1000, 300 + halfHeight],
  }));
  f.wait.render = () => gate.promise;
  const old = draw();
  await Promise.resolve();
  if (change === 'height') halfHeight = 120;
  else dpr = 3;
  gate.finish();
  await old;
  assert.equal(f.pasted.length, 0, '镜头中心没动，只变了 ' + change + ' 也不能贴旧图');
  assert.ok(f.freed());
  await draw();
  assert.equal(f.cv.height, halfHeight * 2 * dpr);
  assert.equal(f.cv.style.top, (300 - halfHeight) + 'px');
}

{
  const f = fixture(), gate = pause();
  const view: Box = [0, 0, 1000, 200];
  await f.draw(view);
  f.wait.render = () => gate.promise;
  const old = f.draw([0, 100, 1000, 300]);
  await Promise.resolve();
  f.state.live = false;
  f.layer.release();
  f.layer.release();
  assert.equal(f.state.cancelled, 1, '真正离页和 React 清理重复发生，只需取消一次');
  assert.deepEqual([f.cv.width, f.cv.height], [0, 0], 'ref 已清空也能归还上一次贴图的像素');
  f.state.live = true;
  f.wait.render = undefined;
  await f.draw(view);
  gate.finish();
  await old;
  assert.equal(f.pasted.length, 2, '卸载重挂时重画，旧任务不能覆盖同一取景');
  assert.ok(f.freed());
}

{
  const f = fixture(), next = fixture();
  const view: Box = [0, 0, 1000, 200];
  await f.draw(view);
  const draw = () => f.layer.draw(() => ({ g: f.source, cv: next.cv, need: 2, box: view }));
  next.state.failPaste = true;
  await draw();
  assert.equal(f.cv.width, 0, '换画布时释放旧画布');
  assert.equal(next.parts.length, 1, '裁片由新画布所在的文档创建');
  assert.equal(next.cv.width, 0, '贴图失败不保留残片');
  assert.ok(next.freed());
  next.state.failPaste = false;
  await draw();
  assert.equal(next.pasted.length, 1, '同一取景仍可重试');
}

{
  const f = fixture(), old = pause(), next = pause();
  const a: Box = [0, 0, 1000, 400], b: Box = [0, 100, 1000, 500];
  f.wait.render = () => old.promise;
  const first = f.draw(a);
  await Promise.resolve();
  await f.draw([...a]);
  assert.equal(f.pages.length, 1);
  assert.equal(f.state.cancelled, 0, '相同取景不打断在画的页');
  f.state.live = false;
  f.tasks[0].onContinue!(() => assert.fail('镜头已变，暂停点不应继续画'));
  assert.equal(f.state.cancelled, 1);
  f.state.live = true;
  f.wait.render = () => next.promise;
  const second = f.draw(b);
  old.finish();
  await first;
  assert.equal(f.pasted.length, 0, '旧任务晚到不能贴回原图');
  f.state.live = false;
  f.layer.cancelStale();
  assert.equal(f.state.cancelled, 2, '旧任务收尾不影响新任务的取消入口');
  next.finish();
  await second;
  assert.ok(f.freed());
  assert.equal(f.pasted.length, 0);
}

{
  const f = fixture();
  const a: Box = [0, 0, 1000, 200], b: Box = [0, 1300, 1000, 1500];
  await f.draw(a);
  f.wait.render = async n => { if (n === 45) throw new Error('PDF 已关闭'); };
  await f.draw(b);
  assert.ok(f.freed());
  assert.equal(f.pasted.length, 1, '跨页失败时原图保持完整');
  assert.equal(f.cleared.length, 0);
  await f.draw(a);
  assert.equal(f.pages.length, 3);
  f.wait.render = undefined;
  await f.draw(b);
  assert.equal(f.pasted.length, 3, '失败的镜头能重试');
}
