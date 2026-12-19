/**
 * 算式卡动作按书上原序编号。连线和填数分开，摆错可以改；点图的同组可以跨行，
 * 数表用格号保留位置。符号与十位、个位的组合只供还原原话，不能替孩子计算。
 */
import type { CardsTool } from './book-cards.ts';
type CardsLayout = CardsTool['layout'];
type Table = Extract<CardsLayout, { kind: 'table' }>;

export function cardsStart({ layout: t }: CardsTool): number[] {
  switch (t.kind) {
    case 'connect': return Array(t.left.length * (t.fill ? 2 : 1)).fill(-1);
    case 'order': return [...t.cards.map((_, i) => i), ...t.cards.map(() => -1)];
    case 'dots': return Array(t.w * t.h).fill(0);
    case 'layer': return [t.side];
    case 'factors': return [0, ...t.deck.map(() => 0)];
    case 'table': {
      const n = (t.size ?? 9) ** 2, cells = Array(2 * n + 1).fill(0);
      for (const [i, v] of t.fixed) cells[i] = v;
      return cells;
    }
  }
}

function cardsNumber(t: Table, n: number) {
  if (!n) return true;
  if (t.form === 'times') return n >= 1 && n <= 99;
  if (t.form === 'divide') return n >= 11 && n < 1000 && n % 10 > 0;
  return n >= 1101 && n <= 9999 && Math.floor(n / 100) % 10 > 0 && n % 100 > 0;
}

export function cardsValid({ layout: t }: CardsTool, a: number[]) {
  if (!a.every(Number.isInteger)) return false;
  switch (t.kind) {
    case 'connect': return a.length === t.left.length * (t.fill ? 2 : 1) &&
      a.every((v, i) => v >= -1 && v < (i < t.left.length ? t.right.length : 100));
    case 'order': {
      const n = t.cards.length;
      return a.length === n * 2 && new Set(a.slice(0, n)).size === n && a.every((v, i) => i < n ? v >= 0 && v < n : v >= -1 && v <= 99);
    }
    case 'layer': return a.length === 1 && a[0] >= 1 && a[0] <= 9;
    case 'dots': return a.length === t.w * t.h && a.every(n => n >= 0 && n <= a.length);
    case 'factors': return a.length === t.deck.length + 1 && a[0] >= 0 && a[0] < t.deck.length &&
      a.slice(1).every(n => !n || (n > 10 && n < 100 && n % 10 > 0));
    case 'table': {
      const n = (t.size ?? 9) ** 2;
      return a.length === 2 * n + 1 && a[n * 2] >= 0 && a[n * 2] <= n &&
        t.fixed.every(([i, v]) => a[i] === v) && a.slice(0, n).every((v, i) =>
          cardsNumber(t, v) && (a[i + n] === 0 || (a[i + n] === 1 && v > 0)));
    }
  }
}

/** 0 连线、放卡、落点、增减层或翻牌。1 填得数、给出一对乘数或盖格。2 圈十字，3 对调两格。 */
export function cardsMove(tool: CardsTool, values: number[], input: number[]) {
  const t = tool.layout, [op, i, v] = input, a = values.slice();
  if (!cardsValid(tool, a) || !input.every(Number.isInteger) || i < 0) return;
  if (t.kind === 'layer') {
    if (op !== 0 || input.length !== 2 || i > 1) return;
    a[0] += i ? 1 : -1;
  } else if (t.kind === 'factors') {
    if (input.length !== 2) return;
    if (op === 0) a[0] = i;
    else if (op === 1) a[a[0] + 1] = i;
    else return;
  } else if (t.kind === 'table') {
    const n = (t.size ?? 9) ** 2;
    if (i >= n || input.length !== (op === 0 || op === 3 ? 3 : 2)) return;
    const fixed = (k: number) => t.fixed.some(([j]) => k === j);
    if (op === 1 && a[i]) a[n + i] ^= 1;
    else if (op === 2) a[2 * n] = a[2 * n] === i + 1 ? 0 : i + 1;
    else if (op === 0 && !fixed(i) && !a[n + i]) a[i] = v;
    else if (op === 3 && v >= 0 && v < n && !fixed(i) && !fixed(v) && !a[n + i] && !a[n + v])
      [a[i], a[v]] = [a[v], a[i]];
    else return;
  } else {
    if (input.length !== 3) return;
    if (t.kind === 'dots') {
      if (op || i >= a.length || v < 1 || v > a.length) return;
      a[i] = a[i] === v ? 0 : v;
    } else if (t.kind === 'order') {
      const n = t.cards.length;
      if (i >= n) return;
      if (op === 1) a[n + i] = v;
      else if (!op && v >= 0 && v < n) a.splice(v, 0, ...a.splice(i, 1));
      else return;
    } else {
      if (i >= t.left.length) return;
      if (op === 1 && t.fill) a[i + t.left.length] = v;
      else if (!op && v >= 0 && v < t.right.length) a[i] = a[i] === v ? -1 : v;
      else return;
    }
  }
  return cardsValid(tool, a) && a.some((v, k) => v !== values[k]) ? a : undefined;
}

export function cardsTrial(tool: CardsTool): number[] {
  switch (tool.layout.kind) {
    case 'connect': return [0, 0, 0];
    case 'layer': return [0, 1];
    case 'order': return [0, 0, 1];
    case 'dots': return [0, 0, 1];
    case 'table': return [2, 0];
    case 'factors': return [0, 1];
  }
}

export function cardsText(t: Table, v: number) {
  if (!v) return '';
  return t.form === 'times' ? String(v) : t.form === 'divide' ? Math.floor(v / 10) + '÷' + v % 10
    : Math.floor(v / 1000) + '×' + Math.floor(v / 100) % 10 + '=' + v % 100;
}

export function cardsWords({ layout: t }: CardsTool, a: number[], input?: number[]): string {
  const [op, i, v] = input ?? [];
  switch (t.kind) {
    case 'connect': {
      const n = t.left.length;
      if (input) return t.left[i] + (op === 1 ? (v < 0 ? '擦去得数' : '填' + v) : (a[i] < 0 ? '取消连到' : '连到') + t.right[v]);
      return a.slice(0, n).flatMap((k, j) => k < 0 && (!t.fill || a[n + j] < 0) ? [] :
        [t.left[j] + (t.fill && a[n+j] >= 0 ? '填' + a[n+j] : '') + (k >= 0 ? '连到' + t.right[k] : '未连')]).join('、') || '还没连线或填数';
    }
    case 'dots': {
      if (input) return '第' + (Math.floor(i / t.w) + 1) + '行第' + (1 + i % t.w) + '个点' + (a[i] ? '放入第' + v + '组' : '取消圈选');
      const counts = new Map<number, number>();
      for (const k of a) counts.set(k, (counts.get(k) ?? 0) + 1);
      return [...counts].map(([k, count]) => (k ? '第' + k + '组' : '没圈') + count + '个').join('，');
    }
    case 'layer': return (input ? i ? '添一层，' : '拿走一层，' : '') + '棋盘每边' + a[0] + '颗，共' + a[0] ** 2 + '颗';
    case 'factors': {
      const pair = a[a[0] + 1];
      return (input && !op ? '翻到' : '积卡') + t.deck[a[0]] + (pair ? '，乘数卡' + Math.floor(pair / 10) + '和' + pair % 10 : '，还没配乘数');
    }
    case 'order': {
      if (input) return op ? t.cards[i] + (v < 0 ? '擦去得数' : '填' + v) : '把' + t.cards[a[v]] + '从第' + (i + 1) + '位移到第' + (v + 1) + '位';
      return a.slice(0, t.cards.length).map(k => t.cards[k] + (a[t.cards.length + k] < 0 ? '' : '填' + a[t.cards.length + k])).join('、');
    }
    case 'table': {
      const d = t.size ?? 9, n = d * d, cross = a[2 * n] - 1;
      const at = (j: number) => '第' + (Math.floor(j / d) + 1) + '行第' + (j % d + 1) + '列';
      if (input) return at(i) + (op === 0 ? v ? '放入' + cardsText(t, v) : '擦去卡片'
        : op === 1 ? (a[n + i] ? '盖起来' : '揭开') + '（' + cardsText(t, a[i]) + '）'
        : op === 2 ? cross < 0 ? '取消十字' : '圈十字' : '和' + at(v) + '换位');
      const filled = a.slice(0, n).flatMap((value, j) => !value || t.fixed.some(([k]) => j === k)
        ? [] : [at(j) + '填' + cardsText(t, value)]);
      return '表里有' + a.slice(0, n).filter(Boolean).length + '张卡（含预印）' +
        (filled.length && filled.length <= 6 ? '，' + filled.join('、') : '') +
        (cross >= 0 ? '，以' + at(cross) + '为中心圈十字' : '') +
        a.slice(n, n * 2).flatMap((k, j) => k ? ['，盖住' + at(j)] : []).join('');
    }
  }
}
