/**
 * 制稿与安装校对。把示范读数和主讲摆法分别与本题材料比较，不能从示范反推孩子的答案。
 * 实测表只有例子，示范不会给个人记录格增加标准值。
 */
import type { BookExplanation, BookFollow } from './book-explanation.ts';
import type { DistanceData } from './book-distance-source.ts';
import { crossingMap } from './book-distance-board.ts';
import { checkedLength, sailPairs, sparsePair, spanLength, unitSymbol } from './book-distance-material.ts';
import { distanceLayoutSteps } from './book-distance-steps.ts';
import { itemStarts } from './book-exercise-slots.ts';
import { distanceLayouts } from './book-distance-tasks.ts';
import { distanceValues } from './book-distance-values.ts';
import { layoutProblem } from './book-lesson-layout.ts';
import { num } from './book-lesson-story.ts';
import { flagMarkers } from './book-ruler-moves.ts';
import { sameWork, workMove, workStart } from './book-work-moves.ts';

function readings({ task, material: m }: DistanceData, i: number, values: string[]): number[] | undefined {
  switch (task) {
    case 'centimeter': return i === 5 ? [m.item.span[0]] : i === 6 || i === 7 ? [spanLength(m.item)] : undefined;
    case 'pencil': return !i ? [m.item.span[0]] : i === 1 ? m.item.span : [spanLength(m.item)];
    case 'spans': return i === 3 ? [m.feet] : undefined;
    case 'fingers': return i ? [0, m.lengths[i - 1]] : undefined;
    case 'meter': return i === 3 ? [100 / m.step, m.step] : i === 4 ? [1, 100] : undefined;
    case 'footprints': return [i < 2 ? m.feet : m.pencils];
    case 'longest': return i === 3 ? [+values[0]] : [m.spans[i][1] - m.spans[i][0]];
    case 'crayon': case 'strips': return [spanLength(m.items[i < 2 ? 0 : 1])];
    case 'cut': return !i ? [1, 100] : i === 1 ? [m.removed / m.step] : [100, m.removed, 100 - m.removed];
    case 'rope': return i ? [m.metres, m.metres * 2] : [m.metres];
    case 'draw': return i === 1 ? [0] : [0, m.length, m.length];
    case 'organize': return i === 3 || i === 4 ? [0, m.length, m.length] : undefined;
    case 'blocks': return i === 1 || i === 2 ? [4, 4, 4, +values[i - 1]] : undefined;
    case 'boat': return !i || i === 4 ? [2, 1, +values[3]] : undefined;
    case 'sides': case 'count': return i ? [+values[i - 1]] : undefined;
    case 'copy': return [m.length];
    case 'flag': return [i === 4 ? m.lengths[2] - m.lengths[1] : m.lengths[Math.max(0, i - 1)]];
    case 'pole': return i === 2 ? undefined : [m.amount];
    case 'crossing': {
      const { lengths } = crossingMap(m);
      return i === 5 ? [...lengths.slice(1), lengths.slice(1).reduce((n, k) => n + k)] : [lengths[Math.max(0, i - 1)]];
    }
    case 'recall': return i === 2 ? [m.item.span[0], m.item.span[0] + 1] : i === 3 ? [spanLength(m.item)] : undefined;
    case 'clip': return i % 2 ? [m.items[(i - 1) / 2].length] : [1];
    case 'rectangle': return !i ? undefined : [[m.width], [m.height], [m.side]][i - 1];
    case 'half': {
      const n = i === 1 ? m.left : m.left * 2;
      return i ? [n, n, n * 2] : undefined;
    }
    case 'golomb': {
      if (!i) return;
      const [a, b] = sparsePair(m, i - 1);
      return [b, a, b - a];
    }
    case 'objectRecord': return i === 4 ? [m.span * m.screen] : undefined;
    case 'heads': return i >= 2 ? [m.heights[i - 2]] : undefined;
  }
}

function agrees({ task, material: m }: DistanceData, i: number, text: string, values: string[]) {
  switch (task) {
    case 'compare': {
      const [n, u, k, v] = m.pairs[i];
      return text.replaceAll('=', '＝').includes(n + u + values[i] + k + v);
    }
    case 'tools': return !i || text === values[i - 1];
    case 'align': case 'sides': case 'count':
      return !i || text.includes(values[i - 1]);
    case 'straight': return !i || text.includes(values[i - 1]) && text.includes(m.labels.curved) === (values[i - 1] === m.labels.curved);
    case 'tilt': return i < 4 || i === 7 || text.includes(values[i - 4]);
    case 'bench': return !i || text.includes('1米' + m.items[i - 1].options[values[2 * (i - 1)] === '√' ? 0 : 1]);
    case 'spans': return i !== 6 || text.includes(values[1]);
    case 'board': return i === 4 ? unitSymbol(text) === values[2] : i < 2 || text.includes(values[i - 2]);
    case 'pole': return i === 2 ? text.includes(values[0]) : text.includes(m.amount + values[1]);
    case 'units': case 'objects': case 'chooseUnit':
      return !i || text.includes(values[(i - 1) % values.length]) && text.includes('厘米') === (values[(i - 1) % values.length] === '厘米');
    case 'fit': {
      const j = Math.max(i - 1, 0);
      return text.includes(m.scenes[j]) && text.endsWith(values[j]);
    }
    case 'readings': {
      if (!i) return true;
      const row = m.rows[i - 1];
      const n = row.end - row.start;
      return row.approx ? text.includes('大约' + Math.round(n)) : Number.isInteger(n)
        ? text.includes(n + '厘米') || text.includes('=' + n + '（厘米）')
        : text.includes('比' + row.stated + '厘米' + (n > row.stated ? '长' : '短'));
    }
    default: return true;
  }
}

// 每格念一次，贴完第一格再接着数时从二开始。把米尺分段和剪绳时也可逐段报累计厘米数。
function countAt({ task, material: m }: DistanceData, entry: number, frame: number, index: number) {
  const n = index + 1;
  switch (task) {
    case 'sides': case 'count': case 'clip': return frame + 1;
    case 'strips': case 'crayon': return entry === 2 ? n + 1 : n;
    case 'recall': return entry === 3 ? n + 1 : n * 10;
    case 'organize': return entry === 1 ? n * 10 : n;
    case 'meter': return entry === 4 ? n * m.step : n;
    case 'cut': return !entry || frame === 1 ? n * m.step : n;
    case 'compare': return n * 10;
    default: return n;
  }
}

export function distanceDemos(p: DistanceData, follow: BookFollow, key?: string[]) {
  const values = distanceValues(p, key);
  if (!values) return false;
  const { fields, list } = distanceLayouts[p.task];
  const count = list ? itemStarts(list, values.length) : fields.length;
  return follow.entries.length === count && follow.entries.every((entry, i) => {
    if (entry.kind !== 'lesson' || layoutProblem(distanceLayoutSteps(p, i), entry)) return false;
    const { task, material: m } = p;
    if ((task === 'tools' || task === 'ancient' || task === 'clothing') && i && entry.title !== m.questions[i - 1].ask) return false;
    if (task === 'stride' && i < 2 && entry.title !== m.questions[i].ask) return false;
    if (task === 'bodyUnits' && i && (!entry.title.includes(m.parts[i - 1]) || !m.questions[i - 1].ask.includes(m.parts[i - 1]))) return false;
    if (task === 'fit' && i && entry.title !== m.sources[i - 1]) return false;
    if (!entry.frames.every((frame, j) => !frame.counts || frame.counts.every((s, k) => {
      const n = countAt(p, i, j, k);
      return s === (n === 100 ? '一百' : num(n)) || s === String(n);
    }))) return false;
    const demo = entry.frames.at(-1)?.demo?.join('').replace(/\s/g, '') ?? '';
    const numbers = readings(p, i, values);
    return (!numbers || sameWork(numbers, (demo.match(/\d+/g) ?? []).map(Number))) && agrees(p, i, demo, values);
  });
}

type Steps = BookExplanation['methods'][number]['steps'];
export function distanceBoards({ task, material: m }: DistanceData, steps: Steps, key?: string[]) {
  let part = -1;
  for (const [i, step] of steps.entries()) {
    if (!i || step.hit) part++;
    const tool = step.tool;
    if (tool?.kind !== 'work') continue;
    const board = tool.board;
    let state = workStart(board);
    for (let j = i; j < steps.length && (j === i || !steps[j].hit && !steps[j].tool); j++) {
      for (const move of steps[j].workMoves ?? []) {
        const next = workMove(board, state, move);
        if (!next) return false;
        state = next;
      }
    }
    if (board.mode === 'route' && board.map.kind === 'edges' && (task === 'sides' || task === 'count')) {
      const shape = m.shapes[Math.max(0, part - 1)];
      const edges = shape.points.map((_, k) => [k, (k + 1) % shape.points.length]);
      if (shape.inner) edges.push(shape.inner);
      const { points, segments } = board.map;
      if (points.length !== shape.points.length || segments.length !== edges.length ||
          edges.some(([a, b]) => !segments.some(([u, v]) => a === u && b === v || a === v && b === u)) ||
          part && state.length !== edges.length) return false;
    }
    if (board.mode === 'route' && board.map.kind === 'join' && task === 'boat') {
      const { points } = board.map;
      if (points.length !== m.points.length || points.some(([, , name], j) => !name.includes(m.labels[j]))) return false;
      const pairs = !part || part === 4 ? sailPairs : [sailPairs[part - 1]];
      if (state.length !== pairs.length || pairs.some(([a, b]) => !state.includes(a * points.length + b))) return false;
    }
    if (board.mode === 'cards' && board.layout.kind === 'connect' && task === 'fit') {
      const { left, right } = board.layout;
      if (left.length !== m.scenes.length || left.some((s, j) => !s.includes(m.scenes[j])) ||
          right.length !== m.targets.length || right.some((s, j) => m.targets[j] !== s) ||
          state.some((n, j) => n >= 0 && m.targets[n] !== key?.[j]) || state[0] < 0) return false;
    }
    if (board.mode !== 'ruler') continue;
    const s = board.scene;
    switch (s.kind) {
      case 'scale': {
        const a = s.ticks[state[0]], b = s.ticks[state[1]];
        if (task === 'centimeter' && part < 5 && (a !== (part === 2 ? m.start : 0) || b !== a + 1)) return false;
        if (task === 'golomb' && (!sameWork(s.ticks, m.ticks) || part && Math.abs(a - b) !== m.lengths[part - 1])) return false;
        if (task === 'draw' && Math.abs(a - b) !== m.length) return false;
        if (task === 'readings') {
          const r = m.rows[Math.max(0, part - 1)];
          if (s.ticks[0] !== r.first || !s.object || s.use !== 'compare') return false;
          // 纸条可以从尺边伸出，主讲近似图和跟学图不要求像素重合。
          const [from, to] = s.object.span.map(x => r.first + (x - 150) / 740 * (s.ticks.at(-1)! - r.first));
          if (r.start < r.first ? from >= r.first : Math.abs(r.start - from) > .1) return false;
          if ((r.start < r.first ? state[0] !== -2 : a !== Math.round(r.start)) || b !== Math.round(r.end)) return false;
          if (Math.abs(to - r.end) > .1 || state[2] !== (checkedLength(r) ? r.approx ? 2 : 1 : 0)) return false;
        }
        const item = task === 'centimeter' && part >= 5 && part <= 7 || task === 'pencil' ? m.item
          : task === 'crayon' || task === 'strips' ? m.items[part < 2 ? 0 : 1] : undefined;
        if (item) {
          const [l, r] = item.span;
          // 主讲在宽度千分比 150 至 890 之间排刻线，纸上端点允许取整。
          const x = (v: number) => 150 + (v - s.ticks[0]) * 740 / (s.ticks.at(-1)! - s.ticks[0]);
          if (s.object?.name !== item.name || item.span.some((n, j) => Math.abs(x(n) - s.object!.span[j]) > 1)) return false;
          if (task === 'centimeter' && part === 5 || task === 'pencil' && !part) {
            if (a !== l) return false;
          } else if (Math.min(a, b) !== l || Math.max(a, b) !== r) return false;
        }
        break;
      }
      case 'align': if (task === 'align' && part && !sameWork([s.offset, s.angle], m.poses[part - 1])) return false; break;
      case 'pencils': {
        if (task !== 'longest') break;
        for (const [j, [l, r]] of m.spans.entries()) {
          if (!sameWork(s.spans[j], [50 + l * 90, 50 + r * 90])) return false;
          for (let n = 0; n < 10; n++) if (state.includes(j * 10 + n) !== ((part === 3 || part === j) && n >= l && n < r)) return false;
        }
        break;
      }
      case 'flags': {
        if (task !== 'flag') break;
        const marks = s.markers ?? flagMarkers;
        if ((s.end ?? 12) !== m.end || m.markers.some((name, j) => name !== marks[j]) ||
            state.some((v, j) => v !== (part === 4 || j === Math.max(0, part - 1) ? m.lengths[j] : -1))) return false;
        break;
      }
      case 'rope': if (task === 'cut' && ((s.step ?? 10) !== m.step || state[0] * m.step !== m.removed)) return false; break;
      case 'wire': if (task === 'half' && (s.piece !== m.left || (s.name ?? '铁丝') !== m.object)) return false; break;
      case 'estimate': {
        if (task !== 'clip') break;
        const item = m.items[part < 2 ? 0 : 1];
        if (item.name !== s.name || Math.round((s.span[1] - s.span[0]) / 100) !== item.length ||
            state.length !== (part % 2 ? item.length : 1) || state.some((x, j) => x !== j * 10)) return false;
        break;
      }
      case 'body': if (task === 'objectRecord' && (state[1] && state[1] !== (part === 4 ? m.screen : m.desk) ||
        state[2] && state[2] !== m.span)) return false; break;
    }
  }
  return true;
}
