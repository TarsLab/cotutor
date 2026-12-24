/**
 * 制包与家庭服务从原始条件独立推算参考值。文字判断按题稿中的选项内容核对，
 * 不保存按钮位置。只跟学的实测题不生成参考值。
 */
import { crossingMap } from './book-distance-board.ts';
import { benchReference, checkedLength, cm, sailEdges, spanLength } from './book-distance-material.ts';
import type { DistanceData } from './book-distance-source.ts';

function calculated({ task, material: m }: DistanceData, key: string[]) {
  switch (task) {
    case 'spans': return [m.feet + '个', m.people[m.counts[0] < m.counts[1] ? 0 : 1], ...key];
    case 'centimeter': case 'pencil': return [spanLength(m.item)];
    case 'align': return m.poses.map(([offset, angle]) => offset ? m.labels.offset : angle ? m.labels.tilted : m.labels.aligned);
    case 'fingers': case 'flag': case 'golomb': return m.lengths;
    case 'board': return [m.measures[m.counts[0] < m.counts[1] ? 0 : 1], ...key];
    case 'meter': return [100 / m.step, 100];
    case 'bench': return m.items.flatMap(({ vertical, size, options }) => {
      const longer = size > benchReference(vertical);
      const word = vertical ? longer ? '高' : '矮' : longer ? '长' : '短';
      return options.map(s => s === word ? '√' : '留白');
    });
    case 'footprints': return [m.feet, m.pencils];
    case 'longest': {
      const lengths = m.spans.map(([a, b]) => b - a);
      return [lengths.indexOf(Math.max(...lengths)) + 1];
    }
    case 'compare': return m.pairs.map(([a, u, b, v]) => {
      const d = cm(a, u) - cm(b, v);
      return d > 0 ? '＞' : d < 0 ? '＜' : '＝';
    });
    case 'crayon': case 'strips': return m.items.map(spanLength);
    case 'readings': return m.rows.map(row => checkedLength(row) ? '√' : '留白');
    case 'cut': return [100, m.removed / m.step, 100 - m.removed];
    case 'tools': return key;
    case 'tilt': return m.angles.map(n => n > 0 ? m.labels.down : n < 0 ? m.labels.up : m.labels.flat);
    case 'draw': case 'copy': return [m.length];
    case 'straight': return m.lines.map(s => s === '波浪' || s === '弧线' ? m.labels.curved : m.labels.straight);
    case 'sides': case 'count': return m.shapes.map(shape => shape.points.length + Number(!!shape.inner));
    case 'boat': return [...sailEdges.map(() => '连线'), sailEdges.length];
    case 'blocks': return m.solids.map(() => 4 + 4 + 4);
    case 'crossing': return [m.straight];
    case 'recall': return [100, spanLength(m.item)];
    case 'clip': return m.items.map(o => o.length);
    case 'rectangle': return [m.width, m.width, m.height, m.height, ...Array<number>(4).fill(m.side)];
    case 'half': return [m.left * 2, m.left * 4];
    case 'heads': return m.heights;
    case 'clothing': case 'stride': case 'bodyUnits': case 'ancient': case 'pole':
    case 'units': case 'objects': case 'chooseUnit': case 'fit': return key;
    case 'pace': case 'height': case 'rope': case 'estimate': case 'edges': case 'organize':
    case 'practice': case 'chain': case 'reflection': case 'bodyRecord': case 'partners': case 'objectRecord': return [];
  }
}

export function distanceValues(p: DistanceData, key: string[] = []) {
  const { task, material: m } = p;
  const values = calculated(p, key).map(String);
  if ('questions' in m && (values.length !== m.questions.length ||
      m.questions.some((q, i) => !q.options.includes(values[i])))) return;
  switch (task) {
    case 'spans': case 'board': case 'clothing': case 'stride': case 'bodyUnits': case 'ancient': case 'pole':
      return values;
    case 'units': case 'objects': case 'chooseUnit':
      return key.length === m.examples.length && key.every(s => s === '米' || s === '厘米') ? values : undefined;
    case 'tools': return key.every(s => m.tools.some(t => t === s)) ? values : undefined;
    case 'fit': return key.length === m.targets.length && m.targets.every(s => key.includes(s)) ? values : undefined;
    case 'readings': if (!values.includes('√')) return; break;
    case 'crossing': if (crossingMap(m).lengths.some(n => n < 1 || n > 12)) return; break;
  }
  return key.length ? undefined : values;
}
