/**
 * 数学作业本的例题窗。只从原件画出老师选的那一道，题下演示沿用课本的示范层。
 * 独立于整页舞台和课状态，放完关窗就能回到原来那张作业照片和笔迹。
 */
import { useEffect, useState } from 'react';
import { bookSheets } from '../../chalk/kit/book.ts';
import type { Box } from '../../schema/index.ts';
import { BookResources } from './book-resources.tsx';
import { BookExplanationLayer, guideFrame, guideNotes } from './book-explanation.tsx';
import { pageGuides } from './book-page-guides.ts';
import { openPdf } from './pdf.ts';
import { STAGE_SOURCE, type FromExample, type ToExample } from './protocol.ts';

function notify(type: FromExample['type']) {
  window.parent.postMessage({ source: STAGE_SOURCE, type }, location.origin);
}

async function loadExample({ file, zonePage, view }: Extract<ToExample, { type: 'exampleLoad' }>) {
  const zone = zonePage.zones[0];
  if (!file || zonePage.zones.length !== 1 || zone?.explanation?.methods.length !== 1) throw new Error('缺少例题');
  const [l, t, r, b] = zone.box;
  const { methods, targets, grids, practiceBottom } = zone.explanation;
  const last = methods[0].steps.at(-1)!;
  const landing = last.jump && targets?.[last.jump.to]?.[0];
  // 服务端只留下片段用到的框，数轴下没有要讲的图或格子时收掉后面的练习。
  const boxes = [...Object.values(targets ?? {}).flat(), ...Object.values(grids ?? {}).map(g => g.box)];
  const axisEnd = landing && boxes.every(box => box[3] <= landing[3]) ? landing[3] + 5 : b;
  const bottom = Math.min(b, practiceBottom ?? b, axisEnd);
  if (!(r > l && bottom > t)) throw new Error('题框无效');
  const crop: Box = [l, t, r, bottom];
  const doc = await openPdf('/api/kid/textbook/pdf?b=' + encodeURIComponent(file));
  try {
    const n = zonePage.page, pg = await doc.getPage(n);
    const { width: w, height: h } = pg.getViewport({ scale: 1 });
    const sheet = { ...bookSheets([{ n, w, h }])[0], h };
    // 直接把 PDF 原点移到题框，印好的解法和相邻题不进入画布，也不进入方格纹理。
    const width = r - l, height = (bottom - t) * h / w;
    const scale = Math.min(3, 2048 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const viewport = pg.getViewport({ scale: sheet.s * scale, offsetX: -l * scale, offsetY: -t * h / w * scale });
    await pg.render({ canvas, viewport, annotationMode: 0, background: '#fff' }).promise;
    // 末句让孩子猜落点。制图时就把印好的数换成空格，从第一帧到重播都不露答案。
    if (landing && /[？?]$/.test((last.say + (last.caption ?? '')).trim())) {
      const [x, y, right, end] = landing, ctx = canvas.getContext('2d')!;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#b8bec3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(x - l - 2, (y - t) * h / w, right - x + 4, (end - y) * h / w);
      ctx.fill();
      ctx.stroke();
    }
    const [guide] = pageGuides([zonePage], [sheet], new Map([[n, canvas]]), null, crop);
    if (guide.id !== zone.id) throw new Error('题区不唯一');
    guide.box = crop;
    const method = guide.script.methods[0];
    // 各步共用一幅取景。白纸、圆点和运动图按整张书的宽排，提前留出最高一步的位置。
    const notes = method.steps.map((_, i) => guideNotes(guide, method, 0, i, view));
    const paper = Math.max(...notes.map(note => note.height));
    const [x, y, right, end] = guideFrame(guide, paper);
    const pad = 14;
    const jumpTops = method.steps.flatMap(s => s.jump ? [s.jump.from, s.jump.to].map(k => targets![k][0][1]) : []);
    const top = Math.max(pad, 110 - (Math.min(...jumpTops) - t) * guide.sy);
    const viewBox = [(paper ? 0 : x) - pad, y - top, (paper ? 1000 : right - x) + 2 * pad, end - y + top + pad].join(' ');
    const query = view && new URLSearchParams({ b: file, page: String(zonePage.page), generation: view.generation, id: zone.id }).toString();
    let drawn = !view, loaded = false, sent = false;
    const ready = (part: 'image' | 'drawing') => {
      if (part === 'image') loaded = true;
      else drawn = true;
      if (loaded && drawn && !sent) { sent = true; notify('exampleLoaded'); }
    };
    return { guide, method, notes, query, ready, viewBox, image: canvas.toDataURL('image/png'), x, y, width, height };
  } finally { void doc.loadingTask.destroy().catch(() => {}); }
}

export function HomeworkExample() {
  const [scene, setScene] = useState<Awaited<ReturnType<typeof loadExample>>>();
  const [frame, setFrame] = useState({ step: 0, fraction: 0 });
  useEffect(() => {
    if (window.parent === window) return;
    let version = 0;
    const message = (e: MessageEvent<ToExample>) => {
      if (e.source !== window.parent || e.origin !== location.origin || e.data?.source !== STAGE_SOURCE) return;
      const m = e.data;
      if (m.type === 'exampleLoad') {
        const key = ++version;
        setScene(undefined);
        setFrame({ step: 0, fraction: 0 });
        void loadExample(m).then(
          next => { if (key === version) setScene(next); },
          () => { if (key === version) notify('exampleError'); },
        );
      } else if (m.type === 'exampleFrame' && Number.isInteger(m.step) && m.step >= 0 && Number.isFinite(m.fraction)) {
        setFrame({ step: m.step, fraction: Math.max(0, Math.min(1, m.fraction)) });
      }
    };
    window.addEventListener('message', message);
    notify('exampleReady');
    return () => { version++; window.removeEventListener('message', message); };
  }, []);

  const step = Math.min(frame.step, (scene?.notes.length ?? 1) - 1);
  return <svg width="100%" height="100%" viewBox={scene?.viewBox} style={{ background: '#fff', minHeight: 0 }}>
    {scene && <>
      <image href={scene.image} x={scene.x} y={scene.y} width={scene.width} height={scene.height}
        preserveAspectRatio="none" onLoad={() => scene.ready('image')} onError={() => notify('exampleError')} />
      <BookResources query={scene.query}>
      <BookExplanationLayer example ready={() => scene.ready('drawing')} fail={() => notify('exampleError')} guide={scene.guide} step={step} notes={scene.notes[step]}
        play={{ id: scene.guide.id, method: scene.method.id, from: 0, fraction: frame.fraction }} />
      </BookResources>
    </>}
  </svg>;
}
