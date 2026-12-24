/**
 * 量长操作。课状态、孩子端与示范共用同一个变换。input 是孩子点的记号，values 只存摆法。
 * scale 用刻度下标，-1 是还未选，-2 是尺边；align 用半格和平转五度为一步。
 * pencils 存圈过的格号，flags 按图案顺序记位置，rope 从左边剪，wire 记有几段等长铁丝。
 * estimate 存每次摆一厘米的左端（十分之一厘米为一步），body 存两次用的单位、次数和一单位的厘米数。
 */
import type { RulerTool } from './book-ruler.ts';

export const flagMarkers = ['花', '树', '气球'] as const;

export function rulerStart(tool: RulerTool): number[] {
  const s = tool.scene;
  switch (s.kind) {
    case 'scale': return [-1, -1, 0];
    case 'align': return [s.offset, s.angle, 0];
    case 'pencils': case 'estimate': return [];
    case 'flags': return [-1, -1, -1];
    case 'rope': return [0];
    case 'wire': return [1];
    case 'body': return [-1, 0, 0, -1, 0, 0];
  }
}

export function rulerValid(tool: RulerTool, values: number[]): boolean {
  if (!values.every(Number.isInteger)) return false;
  const s = tool.scene, [a, b, c] = values;
  switch (s.kind) {
    case 'scale': {
      const tick = (n: number) => (n === -2 && s.use !== 'sparse') || (n >= 0 && n < s.ticks.length);
      return values.length === 3 && (a === -1 || tick(a)) && (b === -1 || (tick(a) && tick(b) && a !== b))
        && (c === 0 || (s.use === 'compare' && (c === 1 || c === 2)));
    }
    case 'align': return values.length === 3 && Math.abs(a) <= 2 && Math.abs(b) <= 2 && (c === 0 || c === 1);
    case 'pencils': return values.length <= 30 && new Set(values).size === values.length && values.every(n => n >= 0 && n < 30);
    case 'flags': return values.length === 3 && values.every(n => n >= -1 && n <= (s.end ?? 12));
    case 'rope': return values.length === 1 && a >= 0 && a <= 100 / (s.step ?? 10);
    case 'wire': return values.length === 1 && [1, 2, 4, 8].includes(a);
    case 'estimate': return values.length <= 12 && values.every(n => n >= 0 && n <= 70);
    case 'body': return values.length === 6 && values.every((n, i) => i % 3 === 0
      ? n >= -1 && n <= 2 : n >= 0 && n <= [0, 24, 250][i % 3] && (n === 0 || values[i - i % 3] !== -1));
  }
}

export function rulerMove(tool: RulerTool, values: number[], input: number[]): number[] | undefined {
  if (!rulerValid(tool, values) || input.length < 1 || input.length > 2 || !input.every(Number.isInteger)) return;
  const s = tool.scene, [a, b] = input;
  let next = values.slice();
  switch (s.kind) {
    case 'scale':
      if (input.length === 2) {
        if (a !== -3 || s.use !== 'compare' || (b !== 1 && b !== 2)) return;
        next[2] = b;
      } else {
        if (a === -1 || a < -2) return;
        if (values[0] === -1 || values[1] !== -1) { next[0] = a; next[1] = -1; }
        else next[1] = a;
      }
      break;
    case 'align':
      if (input.length !== 2 || a < 0 || a > 2) return;
      next[a] = b;
      break;
    case 'pencils': {
      const end = b ?? a;
      if ([a, end].some(i => i < 0 || i >= 30) || Math.floor(a / 10) !== Math.floor(end / 10)) return;
      const erase = values.includes(a);
      for (let i = a; ; i += Math.sign(end - a)) {
        if (erase) next = next.filter(n => n !== i);
        else if (!next.includes(i)) next.push(i);
        if (i === end) break;
      }
      break;
    }
    case 'flags':
      if (input.length !== 2 || a < 0 || a > 2 || b < 0) return;
      next[a] = b;
      break;
    case 'rope':
      if (input.length !== 1) return;
      next[0] = a;
      break;
    case 'wire':
      if (input.length !== 1 || Math.abs(a) !== 1) return;
      next[0] *= a === 1 ? 2 : .5;
      break;
    case 'estimate':
      if (input.length !== 1) return;
      next.push(a);
      break;
    case 'body':
      if (input.length !== 2 || a < 0 || a > 5 || b < 0) return;
      if (a % 3 === 0 && b !== values[a]) { next[a + 1] = 0; next[a + 2] = 0; }
      next[a] = b;
      break;
  }
  return rulerValid(tool, next) && (next.length !== values.length || next.some((v, i) => v !== values[i])) ? next : undefined;
}

export function rulerTrial(tool: RulerTool): number[] {
  const s = tool.scene;
  switch (s.kind) {
    case 'align': return [0, s.offset === 0 ? 1 : 0];
    case 'flags': return [0, 1];
    case 'rope': case 'wire': return [1];
    case 'body': return [0, 0];
    default: return [0];
  }
}

export function rulerWords(tool: RulerTool, values: number[], input?: number[]): string {
  const s = tool.scene, [a, b, c] = values;
  switch (s.kind) {
    case 'scale': {
      const at = (i: number) => i === -2 ? '尺边' : '刻度' + s.ticks[i];
      const ends = a === -1 ? '还没点刻度' : b === -1 ? '起点在' + at(a) :
        (s.use === 'draw' ? '沿尺画线' : '选两端') + '，从' + at(a) + '到' + at(b);
      return (s.object?.name ?? (s.use === 'sparse' ? '哥隆尺' : '直尺')) + '，' + ends + (c ? '，选了“' + (c === 1 ? '正好' : '大约') + '”' : '');
    }
    case 'align':
      return (input ? (input[0] === 2 ? '查看零刻度，' : input[0] ? '转动尺子，' : '平移尺子，') : '') + (a ? '零刻度比纸边偏' + (a > 0 ? '右' : '左') + Math.abs(a) / 2 + '大格' : '零刻度对着纸边')
        + (b ? '，尺身向' + (b > 0 ? '下' : '上') + '斜' + Math.abs(b) * 5 + '度' : '，沿纸的长边放平');
    case 'pencils': {
      const mark = input?.[0];
      const end = input?.[1];
      const span = end !== undefined && end !== mark ? '到第' + (end % 10 + 1) : '';
      const change = mark === undefined ? '' : (values.includes(mark) ? '圈了' : '擦去') + (1 + Math.floor(mark / 10)) + '号笔第' + (mark % 10 + 1) + span + '格，';
      return change + [0, 1, 2].map(i => (i + 1) + '号圈了' + values.filter(n => Math.floor(n / 10) === i).length + '格').join('、');
    }
    case 'flags': {
      const names = s.markers ?? flagMarkers;
      return (input ? '摆' + names[input[0]] + '，' : '') + (values.flatMap((n, i) => n < 0 ? [] : [names[i] + '距旗杆' + n + '厘米']).join('，') || '旗杆旁还没摆标记');
    }
    case 'rope': {
      const step = s.step ?? 10;
      return '一米绳从左数剪下' + a + '段，剩' + (100 / step - a) + '段，每段' + step + '厘米';
    }
    case 'wire': return (input ? input[0] === 1 ? '接回等长的一半，' : '留下其中一半，' : '') + '现有' + a + '段' + s.piece + '米长的' + (s.name ?? '铁丝');
    case 'estimate': {
      const n = values.length, gap = values[n - 1] - values[n - 2];
      return s.name + '下方放了' + n + '个1厘米' + (!n ? '' : n === 1 ? (values[0] === 0 ? '，从左端开始' : '，起点在物体左端的右边') :
        gap === 10 ? '，最近两段首尾相接' : gap > 10 ? '，最近两段之间留了空' : gap <= -10 ? '，这次摆在上一段左边' : '，最近两段有重叠');
    }
    case 'body': return [0, 3].map((i, j) => {
      if (values[i] === -1) return '第' + (j + 1) + '次还没选身体尺';
      const unit = ['拃', '步', '庹'][values[i]];
      return '第' + (j + 1) + '次用' + unit + '量' + (values[i + 1] ? '，记了' + values[i + 1] + unit : '，还没记次数')
        + (values[i + 2] ? '，一' + unit + '约' + values[i + 2] + '厘米' : '，还没记一' + unit + '的长度');
    }).join('。');
  }
}
