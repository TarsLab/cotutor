/**
 * 量长教具的画法。例题动画和审稿页按每步的摆法画出一张示范图。
 * 厘米按图中大格表示，屏幕上只比相对距离，缩放不会改变读数。
 */
import type { RulerTool } from '../../schema/book-ruler.ts';
import { flagMarkers } from '../../schema/book-ruler-moves.ts';

type Ctx = CanvasRenderingContext2D;
const ink = '#244854', green = '#157568', orange = '#c15f20', sky = '#e3f3fc';
const spanX = (n: number) => 1.1 * n;

export function drawRuler(ctx: Ctx, tool: RulerTool, v: number[], x: number, y: number, width: number) {
  const s = tool.scene, [a, b, c] = v;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 1100, width / 1100);
  ctx.beginPath(); ctx.rect(0, 0, 1100, 700); ctx.clip();
  ctx.lineCap = 'round';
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
      const xx = (k: number) => k < 0 ? edge : xs[k];
      if (b !== -1) line(xx(a), 171, xx(b), 171, green, use === 'draw' ? 10 : 6);
      for (const [index, color] of [[a, orange], [b, green]] as const) {
        if (index === -1) continue;
        ctx.setLineDash([9, 10]); line(xx(index), 178, xx(index), 302, color, 5); ctx.setLineDash([]);
        dot(xx(index), 171, 14, color); line(xx(index), 304, xx(index), 371, color, 7);
      }
      const name = (n: number) => n === -2 ? '尺边' : '刻度 ' + ticks[n];
      if (a !== -1) label(name(a) + (b === -1 ? '  →  …' : '  →  ' + name(b)), 550, 517);
      if (use !== 'compare') label('图上示意', 550, 617, 36, '#486c72');
      else if (c) label(c === 1 ? '正好' : '大约', 550, 606, 40, green);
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
      label('从旗杆处量起　单位是厘米', 550, 603, 40);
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
      }
      label('每小段 ' + step + ' 厘米', 550, 602);
      break;
    }
    case 'wire': {
      label('最后留下的一段长 ' + s.piece + ' 米', 550, 101, 48);
      const start = 550 - (a * 58);
      for (let i = 0; i < a; i++) area(start + i * 116, 284, 114, 94, i < a / 2 ? '#a2d7cd' : '#f5ca95', ink, 10);
      if (a > 1) line(550, 238, 550, 428, orange, 6);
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
      area(110, 405, 880, 103, '#e8eceb', '#ced7d4', 8);
      v.forEach((pos, i) => area(110 + pos * 11, 405, 110, 103, i % 2 ? '#eeb564aa' : '#85c7bdaa', green, 4));
      break;
    }
    case 'body': {
      for (const k of [0, 3]) {
        const y = k === 0 ? 20 : 360, row = k ? '第二次' : '第一次', times = v[k + 1], cm = v[k + 2];
        area(20, y, 1060, 312, '#eaf3ef');
        label(row, 135, y + 61, 40);
        ['拃','步','庹'].forEach((name, i) => {
          if (v[k] === i) label('用' + name + '量', 341, y + 66, 42, green);
        });
        if (v[k] < 0) { label('选一种身体尺', 550, y + 199, 40, '#607678'); continue; }
        const unit = ['拃', '步', '庹'][v[k]];
        label((times || '…') + unit, 225, y + 170);
        label('一' + unit + '约几厘米', 875, y + 61, 38);
        label((cm || '…') + '', 759, y + 171);
        if (times) for (let i = 0; i < times; i++)
          area(50 + i * 1000 / times, y + 243, 1000 / times - 4, 44, i % 2 ? '#eeb564' : '#77c2ae', '', 6);
      }
      break;
    }
  }
  ctx.restore();
}
