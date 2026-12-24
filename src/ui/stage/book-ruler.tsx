/**
 * 量长面板和老师示范、交题附图共用同一套刻度和物体。厘米按图中大格表示，
 * 屏幕上只比相对距离，缩放和转屏不会改变读数。拖动时只预览，松手才交一步。
 */
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { RulerTool } from '../../schema/book-ruler.ts';
import { flagMarkers, rulerMove, rulerWords } from '../../schema/book-ruler-moves.ts';
import './book-ruler.css';

type Ctx = CanvasRenderingContext2D;
type Props = {
  tool: RulerTool; values: number[]; send(input: number[]): void; readonly?: boolean;
  paper?: HTMLCanvasElement; pageRatio?: number;
};
type Hit = {
  label: string; x: number; y: number; w: number; h: number; input: number[];
  drag?: 'shift' | 'grid' | 'flag' | 'unit' | 'sample';
};
const ink = '#244854', green = '#157568', orange = '#c15f20', sky = '#e3f3fc';
const spanX = (n: number) => 1.1 * n;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));

function picture(ctx: Ctx, tool: RulerTool, v: number[], x: number, y: number, width: number, edit?: { flag: number }) {
  const hits: Hit[] = [], s = tool.scene, [a, b, c] = v;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 1100, width / 1100);
  ctx.beginPath(); ctx.rect(0, 0, 1100, 700); ctx.clip();
  ctx.lineCap = 'round';
  const hit = (label: string, x: number, y: number, w: number, h: number, input: number[], drag?: Hit['drag']) =>
    hits.push({ label, x, y, w, h, input, drag });
  function area(x: number, y: number, w: number, h: number, fill: string, edge = '', radius = 14) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius);
    else ctx.rect(x, y, w, h);
    ctx.fillStyle = fill; ctx.fill();
    if (edge) { ctx.lineWidth = 3; ctx.strokeStyle = edge; ctx.stroke(); }
  }
  function label(txt: string, x: number, y: number, size = 42, color = ink, limit = 1010) {
    ctx.font = '600 ' + size + 'px -apple-system, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
    ctx.fillText(txt, x, y, limit);
  }
  function line(x: number, y: number, u: number, w: number, color = ink, weight = 4) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(u, w); ctx.lineWidth = weight; ctx.strokeStyle = color; ctx.stroke();
  }
  function dot(x: number, y: number, r: number, color: string) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  }
  function button(txt: string, x: number, y: number, w: number, action: number[], lit = false, name = txt) {
    if (!edit) return;
    area(x, y, w, 96, lit ? green : '#e6f2ef', '', 25);
    label(txt, x + w / 2, y + 50, 42, lit ? 'white' : green, w - 16);
    hit(name, x, y, w, 96, action);
  }
  function pencil(left: number, right: number, y: number, color: string, reversed = false) {
    const w = right - left;
    ctx.save(); ctx.translate(reversed ? right : left, y);
    if (reversed) ctx.scale(-1, 1);
    const point = Math.min(87, w * .28);
    area(0, -32, w - point + 3, 64, color, '', 4);
    line(4, -13, w - point, -13, '#ffffff66', 9);
    ctx.beginPath(); ctx.moveTo(w - point, -32); ctx.lineTo(w, 0); ctx.lineTo(w - point, 32);
    ctx.fillStyle = '#f1c790'; ctx.fill();
    line(w - point / 6, 0, w - 3, 0, ink, 9); ctx.restore();
  }
  function scale(ticks: number[], left: number, end: number, y: number, edge: number, sparse = false) {
    const unit = (end - left) / (ticks[ticks.length - 1] - ticks[0]);
    area(edge, y, end - edge + 32, 140, sky, '#93bdcf', 5);
    if (!sparse) for (let i = 0; i < ticks[ticks.length - 1] - ticks[0]; i++) {
      for (let j = 1; j < 10; j++) {
        const at = left + (i + j / 10) * unit;
        line(at, y, at, y + (j === 5 ? 41 : 24), '#618ca2', 2);
      }
    }
    const xs = ticks.map(n => left + (n - ticks[0]) * unit);
    ticks.forEach((n, i) => {
      line(xs[i], y, xs[i], y + 67, ink, 4);
      label(String(n), xs[i], y + 105, 42);
    });
    return xs;
  }
  const series = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);
  area(0, 0, 1100, 700, '#fbfbf6', '', 22);

  switch (s.kind) {
    case 'scale': {
      const { object, ticks, use } = s;
      const left = spanX(150), end = spanX(890);
      const edge = use === 'compare' && ticks[0] === 0 && object && object.span[0] < 150 ? spanX(object.span[0]) : 83;
      label((object?.name ?? (use === 'draw' ? '画线段' : use === 'sparse' ? '哥隆尺' : '直尺')) + '  ·  厘米（cm）', 550, 67, 44);
      const xs = scale(ticks, left, end, 307, edge, use === 'sparse');
      if (object) {
        const [l, r] = object.span.map(spanX);
        if (object.name === '铅笔' || object.name === '蜡笔') pencil(l, r, 270, object.name === '铅笔' ? '#e2a543' : '#8b82cf');
        else area(l, 210, r - l, 94, object.name === '橡皮' ? '#b9e1c8' : '#f7d985', '#997749', 2);
      }
      const points = xs.map((x, i) => ({ x, index: i, title: '刻度' + ticks[i] }));
      if (use !== 'sparse') points.unshift({ x: edge, index: -2, title: '尺边' });
      points.forEach(({ x, index, title }, i) => {
        const l = i ? (x + points[i - 1].x) / 2 : x - 47;
        const r = i + 1 === points.length ? x + 47 : (x + points[i + 1].x) / 2;
        hit(title, l, 155, r - l, 310, [index]);
      });
      const xx = (k: number) => k < 0 ? edge : xs[k];
      if (b !== -1) line(xx(a), 171, xx(b), 171, green, use === 'draw' ? 10 : 6);
      for (const [index, color] of [[a, orange], [b, green]] as const) {
        if (index === -1) continue;
        ctx.setLineDash([9, 10]); line(xx(index), 178, xx(index), 302, color, 5); ctx.setLineDash([]);
        dot(xx(index), 171, 14, color); line(xx(index), 304, xx(index), 371, color, 7);
      }
      const name = (n: number) => n === -2 ? '尺边' : '刻度 ' + ticks[n];
      if (a !== -1) label(name(a) + (b === -1 ? '  →  …' : '  →  ' + name(b)), 550, 517);
      if (use === 'compare') {
        if (edit) { button('正好', 250, 575, 270, [-3, 1], c === 1); button('大约', 580, 575, 270, [-3, 2], c === 2); }
        else if (c) label(c === 1 ? '正好' : '大约', 550, 606, 40, green);
      } else label(edit ? '图尺用来比画，实际测量请用真尺' : '图上示意', 550, 617, 36, '#486c72');
      break;
    }
    case 'align': {
      const origin = 220 + a * 68, y = 258;
      area(220, y - 207, 680, 207, '#f6da83', '#b38b33', 3);
      label('纸的长边', 570, 128, 42);
      ctx.save(); ctx.translate(origin, y); ctx.rotate(b * Math.PI / 36);
      scale(series(5), 0, 680, 0, -70); ctx.restore();
      ctx.setLineDash([9, 9]); line(220, 108, 220, y + 162, orange, 5); ctx.setLineDash([]);
      dot(origin, y, 11, green);
      if (c) { line(origin, 116, origin, y - 6, green, 5); label('0', origin, 81, 48, green); }
      if (edit) {
        hit('左右拖动直尺', 12, 108, 1076, 433, [], 'shift');
        button('往左', 25, 558, 186, [0, a - 1]); button('往右', 231, 558, 186, [0, a + 1]);
        button('找零', 437, 558, 205, [2, 1 - c], !!c);
        button('左转', 662, 558, 196, [1, b - 1]); button('右转', 878, 558, 196, [1, b + 1]);
      }
      break;
    }
    case 'pencils': {
      s.spans.forEach(([l, r], i) => {
        const y = 43 + i * 211;
        area(55, y, 990, 183, '#fff', '#bdd6e1', 4);
        for (let j = 0; j < 10; j++) {
          const x = 55 + 99 * j, n = 10 * i + j;
          if (j) line(x, y, x, y + 183, '#bdd6e1', 3);
          if (v.includes(n)) area(x + 5, y + 6, 89, 171, '#d4f4eb', green, 16);
          hit((i + 1) + '号笔第' + (j + 1) + '格', x, y, 99, 183, [n], 'grid');
        }
        pencil(spanX(l), spanX(r), y + 83, ['#db5d49', '#3884b9', '#328463'][i], true);
        label(['①','②','③'][i], 29, y + 83, 44);
      });
      break;
    }
    case 'flags': {
      const flagNames = s.markers ?? flagMarkers;
      const markers = flagNames.map(n => ({ 花: '✿', 树: '♣', 气球: '●' })[n]);
      const colors = flagNames.map(n => n === '花' ? '#be4270' : n === '树' ? '#31834a' : '#bb4970');
      const xs = scale(series(s.end ?? 12), 92, 1008, 354, 48);
      line(92, 132, 92, 350, ink, 5);
      ctx.beginPath(); ctx.moveTo(92, 133); ctx.lineTo(169, 164); ctx.lineTo(92, 187);
      ctx.fillStyle = '#d74146'; ctx.fill();
      v.forEach((n, i) => {
        if (n < 0) return;
        const x = xs[n], y = 265 - i * 81;
        line(x, y + 15, x, 350, colors[i], 4);
        label(markers[i], x, y, 72, colors[i]);
        dot(x, 350, 9, colors[i]);
      });
      xs.forEach((x, i) => hit('刻度' + i, x - 38, 12, 76, 486, [edit?.flag ?? 0, i]));
      if (edit) flagNames.forEach((name, i) => {
        const x = 55 + i * 340;
        area(x, 551, 310, 103, edit.flag === i ? '#d8f3e9' : '#eef1ef', edit.flag === i ? green : '');
        label(markers[i], x + 69, 603, 62, colors[i]); label(name, x + 192, 606);
        hit(name, x, 551, 310, 103, [i], 'flag');
      });
      else label('从旗杆处量起　单位是厘米', 550, 603, 40);
      break;
    }
    case 'rope': {
      label('1 米长的绳子', 550, 94, 52);
      const step = s.step ?? 10, total = 100 / step, w = 1000 / total;
      for (let i = 0; i < total; i++) {
        const x = 50 + w * i, cut = i < a;
        area(x + 4, cut ? 417 : 264, w - 8, 83, cut ? '#f9c89a' : '#9ed7ca', cut ? orange : green, 12);
        if (cut) line(x + w * .24, 482, x + w * .77, 434, orange, 7);
      }
      for (const i of series(total)) {
        const x = 50 + w * i;
        line(x, 224, x, 378, a === i ? orange : '#8ea6a9', a === i ? 7 : 3);
        if (a === i) dot(x, 209, 13, orange);
        hit('从左数第' + i + '段后剪开', x - w / 2, 172, w, 338, [i]);
      }
      label('每小段 ' + step + ' 厘米', 550, 602);
      break;
    }
    case 'wire': {
      label('最后留下的一段长 ' + s.piece + ' 米', 550, 101, 48);
      const start = 550 - (a * 58);
      for (let i = 0; i < a; i++) area(start + i * 116, 284, 114, 94, i < a / 2 ? '#a2d7cd' : '#f5ca95', ink, 10);
      if (a > 1) line(550, 238, 550, 428, orange, 6);
      button('留下一半', 159, 537, 364, [-1]); button('接回另一半', 574, 537, 364, [1]);
      break;
    }
    case 'estimate': {
      const [left, right] = s.span.map(spanX);
      label(s.name, 550, 79, 48);
      if (s.name === '回形针') {
        area(left, 164, right - left, 99, 'transparent', '#966b53', 49);
        area(left + 71, 176, right - left - 82, 69, 'transparent', '#966b53', 35);
        line(left + 112, 196, right - 64, 196, '#966b53', 5);
      } else {
        area(left + 5, 197, right - left - 5, 34, '#f2cf9e', ink, 3);
        dot(left + 26, 214, 28, '#ba493b');
      }
      line(left, 288, left + 110, 288, ink);
      for (const x of [left, left + 110]) line(x, 264, x, 312);
      label('1 厘米', left + 55, 350, 39);
      hit('拖动一厘米的小尺', left - 33, 246, 176, 140, [0], 'sample');
      area(110, 405, 880, 103, '#e8eceb', '#ced7d4', 8);
      v.forEach((pos, i) => area(110 + pos * 11, 405, 110, 103, i % 2 ? '#eeb564aa' : '#85c7bdaa', green, 4));
      hit('在物体下方放一段', 62, 391, 950, 136, [0], 'unit');
      button('从头摆一段', 114, 565, 395, [0]);
      button('紧接着摆一段', 545, 565, 447, [(v.at(-1) ?? -10) + 10]);
      break;
    }
    case 'body': {
      for (const k of [0, 3]) {
        const y = k === 0 ? 20 : 360, row = k ? '第二次' : '第一次', times = v[k + 1], cm = v[k + 2];
        area(20, y, 1060, 312, '#eaf3ef');
        label(row, 135, y + 61, 40);
        ['拃','步','庹'].forEach((name, i) => {
          if (edit) button(name, 245 + i * 137, y + 13, 123, [k, i], v[k] === i, row + '用' + name);
          else if (v[k] === i) label('用' + name + '量', 341, y + 66, 42, green);
        });
        if (v[k] < 0) { label('选一种身体尺', 550, y + 199, 40, '#607678'); continue; }
        const unit = ['拃', '步', '庹'][v[k]];
        button('−', 42, y + 122, 93, [k + 1, times - 1], false, row + '减一次');
        label((times || '…') + unit, 225, y + 170);
        button('+', 317, y + 122, 93, [k + 1, times + 1], false, row + '加一次');
        label('一' + unit + '约几厘米', 875, y + 61, 38);
        for (const [i, delta] of [-10, -1, 1, 10].entries()) {
          button((delta > 0 ? '+' : '') + delta, [459, 569, 854, 963][i], y + 122, 98, [k + 2, cm + delta], false, row + '调整单位长度' + delta);
        }
        label((cm || '…') + '', 759, y + 171);
        if (times) for (let i = 0; i < times; i++)
          area(50 + i * 1000 / times, y + 243, 1000 / times - 4, 44, i % 2 ? '#eeb564' : '#77c2ae', '', 6);
      }
      break;
    }
  }
  ctx.restore();
  return hits;
}

export function drawRuler(ctx: Ctx, tool: RulerTool, values: number[], x: number, y: number, width: number,
  _paper?: HTMLCanvasElement, _pageRatio?: number): void {
  picture(ctx, tool, values, x, y, width);
}

type Drag = { id: number; start: number; target: Hit };
export function RulerCanvas({ tool, values, send, readonly }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), drag = useRef<Drag>();
  const [flag, setFlag] = useState(0), [hits, setHits] = useState<Hit[]>([]);
  const [preview, setPreview] = useState<number[]>();
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    setHits(picture(ctx, tool, preview ?? values, 0, 0, 1100, readonly ? undefined : { flag }));
  }, [tool, values, flag, preview, readonly]);

  function apply(input: number[]) {
    if (!readonly && rulerMove(tool, values, input)) send(input);
  }
  function choose(target: Hit) {
    if (readonly) return;
    if (target.drag === 'flag') setFlag(target.input[0]);
    else if (target.input.length) apply(target.input);
  }
  function position(e: PointerEvent) {
    const rect = canvas.current!.getBoundingClientRect();
    return { x: 1100 * (e.clientX - rect.left) / rect.width, y: 700 * (e.clientY - rect.top) / rect.height };
  }
  function gesture(e: PointerEvent, d: Drag): number[] | undefined {
    const { x, y } = position(e), i = d.target.input[0];
    switch (d.target.drag) {
      case 'shift': return [0, clamp(values[0] + (x - d.start) / 68, -2, 2)];
      case 'grid': return [i, 10 * Math.floor(i / 10) + clamp((x - 55) / 99 - .5, 0, 9)];
      case 'flag': {
        if (tool.scene.kind !== 'flags' || y < 15 || y > 507) return;
        const end = tool.scene.end ?? 12;
        return [i, clamp((x - 92) * end / 916, 0, end)];
      }
      case 'sample': case 'unit': {
        const origin = d.target.drag === 'sample' ? d.start : 110;
        const n = clamp((x - origin) / 11, 0, 70), after = (values.at(-1) ?? -10) + 10;
        return Math.abs(n - after) <= 2 && after <= 70 ? [after] : [n];
      }
    }
  }
  function end(e: PointerEvent, cancel = false) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = undefined; setPreview(undefined);
    if (cancel || readonly) return;
    const input = gesture(e, d);
    if (input) apply(input);
    else if (d.target.drag === 'flag') choose(d.target);
  }
  return <div className="bk-ruler-board" data-kind={tool.scene.kind} data-values={values.join(',')}
    onPointerMove={e => {
      const d = drag.current;
      if (!d || e.pointerId !== d.id || readonly) return;
      const input = gesture(e, d);
      setPreview(input ? rulerMove(tool, values, input) : undefined);
    }}
    onPointerUp={e => end(e)} onPointerCancel={e => end(e, true)} onLostPointerCapture={e => end(e, true)}>
    <canvas ref={canvas} width={1100} height={700} aria-label={tool.instruction} />
    {!readonly && hits.map((target, i) => <button key={i} type="button" aria-label={target.label}
      style={{ left: target.x / 11 + '%', top: target.y / 7 + '%', width: target.w / 11 + '%', height: target.h / 7 + '%' }}
      onPointerDown={e => {
        if (!target.drag || !e.isPrimary || e.button !== 0 || drag.current) return;
        drag.current = { id: e.pointerId, target, start: position(e).x };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onClick={e => { if (!target.drag || e.detail === 0) choose(target); }} />)}
    <span aria-live="polite">{rulerWords(tool, values)}</span>
  </div>;
}
