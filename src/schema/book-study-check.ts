/**
 * 装包前比对复习题的主讲教具、空格和跟学算式。语句可改写，不从讲词提取答案。
 * 乘法小表的讲解可以选任一合法摆法，但落笔、摆卡和放大看的必须是同一块。
 */
import type { BookExplanation } from './book-explanation.ts';
import type { StudyData, ConnectionData } from './book-study-source.ts';
import { divisionPositions, neighbors, offset, overview, symbolValues, type Cell } from './book-study.ts';
import { buttonTotals, matchesWindow, productCells, productWindows, type Products } from './book-connections.ts';
import { directions, compassIndex, rowEnds } from './book-connections-steps.ts';
import { multiplicationFact, num, product, quotient } from './book-lesson-story.ts';

type Topic = StudyData | ConnectionData;
type Steps = BookExplanation['methods'][number]['steps'];
const series = <T>(n: number, f: (k: number) => T) => Array.from({ length: n }, (_, k) => f(k));
const plus = (a: number, b: number) => a + '+' + b + '=' + (a + b);
const minus = (a: number, b: number) => a + '−' + b + '=' + (a - b);
const divide = ([r, c]: Cell) => quotient(r * c, c);
const sums = (a: number, n: number) => [Array(n).fill(a).join('+') + '=' + a * n, product(a, n)];
const differences = (a: number, n: number) => [a * n + ('−' + a).repeat(n) + '=0', quotient(a * n, a)];
const clean = (s: string) => s.replace(/\s/g, '').replaceAll('＋', '+').replaceAll('＝', '=').replace(/[－-]/g, '−');
const same = (a: string[], b: string[]) => a.length === b.length && a.every((s, i) => clean(s) === clean(b[i]));
const numbers = (s: string) => (s.match(/\d+/g) ?? []).join(',');

function tableDemo(m: Products, i: number, demo: string[], writes: string[], counts: string[][]) {
  if (i === 0 || i === 10) return same(demo, [product(...(i ? m.example : m.intro))]);
  if (i <= 9) {
    const start = m.columns[i - 1], ends = rowEnds(m, i);
    if (counts.length !== ends.length || !ends.every((end, j) =>
      same(counts[j], series(Math.abs(end - start) + 1, k => num(i * (start + k * Math.sign(end - start))))))) return false;
    return m.columns.some((_, c) => c + 1 !== start && same(demo, [product(i, c + 1)]));
  }
  if (i === 11) {
    const [r, c] = m.pattern;
    return same(demo, [plus((r + 1) * c, r + 1), plus(r * c, c)]);
  }
  if (i === 15) return same(demo, m.divisions.flatMap(([a, b]) => a === b ? [quotient(a * b, a)]
    : [quotient(a * b, a), quotient(a * b, b)]));
  const given = m.windows[i === 13 ? 1 : 0];
  return productWindows(given).some(w => {
    const col = w.c + (given[0] === null ? 0 : 1);
    return (i === 14 || same(w.blanks, writes)) && (i === 12
      ? same(demo, [product(w.r, col), product(w.r + 1, col)]) : matchesWindow(w, demo));
  });
}

function demoMatches({ task, material: m }: Topic, i: number, lines: string[], writes: string[], counts: string[][]) {
  const eq = (...expected: string[]) => same(lines, expected);
  const values = (...v: number[]) => numbers(lines.join(' ')) === v.join(',');
  switch (task) {
    case 'bands': {
      const size = m.sizes[Math.floor(i / 2)], n = m.total / size;
      return i % 2 ? eq(quotient(m.total, n)) : eq(product(size, n));
    }
    case 'symbols': {
      const [a, b, c, d] = symbolValues(m);
      return eq([product(a, m.factor), product(a, b), plus(c, c), plus(c, d)][i]);
    }
    case 'history': return !i ? lines[0].includes(m.name) : i === 1 || eq(multiplicationFact(...(i === 2 ? m.slips[2] : m.last)));
    case 'recall': {
      const { fact: [a, b], groups: n } = m;
      return i === 0 ? eq(product(a, b), quotient(a * b, b)) : eq(i === 1 ? product(a, b) :
        i === 2 ? plus(a * (n - 1), a) : minus(a * (n + 1), a));
    }
    case 'triangle': {
      const [r, c] = m.gaps[0], n = m.focus;
      if (!i) return eq(series(c - 1, j => multiplicationFact(j + 1, r)).join(''));
      if (i <= m.gaps.length) return eq(multiplicationFact(...m.gaps[i - 1]));
      if (i === 6 || i === 7) {
        const factors = series(i === 6 ? n : 10 - n, j => j + (i === 6 ? 1 : n));
        return values(...factors.map(k => n * k)) && same(counts.flat(), factors.map(k => multiplicationFact(k, n)));
      }
      return true;
    }
    case 'divisionTable': {
      const [a, b] = m.fact, last = overview(m);
      if (!i) return eq(quotient(a * b, a), quotient(a * b, b));
      if (i === 1 || i === last) return true;
      if (i < last) return eq(divide(divisionPositions(m)[i - 2]));
      if (i === last + 1) return eq(divide(m.cross));
      const first = (i - last - 2) * 2;
      return eq(...neighbors(m.cross).slice(first, first + 2).map(divide));
    }
    case 'hideCell': return !i || eq(divide(m.cell));
    case 'network': {
      const { add: [x, y], parts: [a, b], compare: [u, v], each, groups, fact: [r, c] } = m;
      if (i === 1) return eq(plus(x, y), minus(x + y, y));
      if (i === 2 || i === 3) return eq(plus(a, b), minus(a + b, i === 2 ? a : b));
      if (i === 4) return eq(plus(u, v), plus(u, u));
      if (i === 5) return eq(...sums(each, groups));
      if (i === 6) return eq(minus(m.stock, m.used) + '（张）');
      if (i === 7) return eq(...differences(each, groups));
      return !i || eq(product(r, c), quotient(r * c, r), quotient(r * c, c));
    }
    case 'dots': {
      const { rows: r, cols: c, extend } = m;
      if (!i) return values(r * c);
      if (i === 1) return values(c, r, r, c);
      if (i <= 3) return eq(...(i === 2 ? sums(r, c) : sums(c, r)));
      if (i <= 5) return eq(...(i === 4 ? differences(r, c) : differences(c, r)));
      return i === 6 ? eq(product(r, c), product(c, r), quotient(r * c, r), quotient(r * c, c))
        : eq(product(extend, r), quotient(extend * r, extend));
    }
    case 'priceMap': {
      const { price: a, quantity: n } = m;
      if (!i) return values(a, n);
      if (i === 2) return eq(product(a, n) + '（元）');
      if (i === 4) return eq(quotient(a * n, n) + '（元）');
      return i !== 6 || eq(quotient(a * n, a) + '（个）');
    }
    case 'desks': {
      const { cols: a, rows: n } = m;
      if (!i) return values(a);
      if (i === 2) return eq(Array(n).fill(a).join('+'));
      if (i === 3) return eq(product(a, n) + '（张）');
      if (i === 5) return values(a * n, a);
      if (i === 6) return eq(quotient(a * n, a) + '（排）');
      return i !== 7 || eq(quotient(a * n, n) + '（张）');
    }
    case 'compass': return i !== 2 || eq(series(5, j => directions[compassIndex(m.start, j)]).join('→'));
    case 'route': {
      const [a, b] = m.span, n = b - a;
      if (!i) return lines[0].includes(m.places[m.origin]);
      if (i === 2) return eq(m.places[1 - m.origin] + '在' + m.places[m.origin] + '的' + (m.origin ? '西' : '东') + '面');
      if (i === 3) return values(a, b);
      return i !== 4 || eq(Array(n).fill(1).join('+') + '=' + n + '（厘米）');
    }
    case 'buttons': return !i || eq(plus(...buttonTotals(m)[i - 1]) + '（颗）');
    case 'products': return tableDemo(m, i, lines, writes, counts);
  }
}

function matchesTable({ task, material: m }: Topic, steps: Steps) {
  const tables = steps.flatMap(({ tool }) => tool?.kind === 'work' && tool.board.mode === 'cards' &&
    tool.board.layout.kind === 'table' ? [tool.board.layout] : []);
  const moves = steps.flatMap(s => s.workMoves ?? []);
  const fixed = (i: number, form: 'word' | 'divide' | 'times', pairs: number[][], size = 9) => {
    const t = tables[i];
    if (!t || t.form !== form || (t.size ?? 9) !== size || !!t.carry !== (task === 'hideCell')) return false;
    const cells = new Map(t.fixed);
    return cells.size === pairs.length && pairs.every(([at, value]) => cells.get(at) === value);
  };
  const at = (i: number, ...move: number[]) => moves[i]?.join() === move.join();
  if (task === 'triangle') {
    const pairs = [];
    for (let r = 1; r <= 9; r++) for (let c = 1; c <= r; c++) {
      const id = offset([r, c]);
      if (!m.gaps.some(rc => offset(rc) === id)) pairs.push([id, 1000 * c + 100 * r + r * c]);
    }
    const [r, c] = m.swap;
    return tables.length === 2 && fixed(0, 'word', pairs) && fixed(1, 'word', pairs) &&
      moves.length === 2 && at(0, 2, offset(m.gaps[0])) && at(1, 0, offset([c, r]), r * 1000 + c * 100 + r * c);
  }
  if (task === 'divisionTable' || task === 'hideCell') {
    if (tables.length !== 1 || !fixed(0, 'divide', m.printed.map(([r, c]) => [offset([r, c]), r * c * 10 + c]))) return false;
    if (task === 'hideCell') return moves.length === 1 && at(0, 1, offset(m.cover)) &&
      steps.some(s => s.paper && clean(s.paper) === clean(divide(m.cell)));
    const [a, b] = m.fact;
    return moves.length === 2 && at(0, 2, offset([b, a])) && at(1, 2, offset([a, b]));
  }
  if (task === 'products') {
    if (tables.length !== 3 || !fixed(0, 'times', m.columns.map((c, j) => [offset([j + 1, c]), (j + 1) * c])) ||
        moves.length !== 6 || !at(0, 2, offset(m.intro))) return false;
    const written = steps.flatMap(s => s.write ?? []).slice(-5);
    return m.windows.every((v, k) => {
      if (!fixed(k + 1, 'times', v.flatMap((n, j) => n === null ? [] : [[j, n]]), 2)) return false;
      const placed = moves.slice(k ? 3 : 1, k ? 6 : 3);
      const sample = written.slice(k ? 2 : 0, k ? 5 : 2);
      return v.filter(n => n === null).length === sample.length &&
        v.flatMap((n, j) => n === null ? [j] : []).every((j, i) =>
          placed.some(([op, pos, value]) => !op && pos === j && String(value) === sample[i].text));
    });
  }
  return !tables.length;
}

// 主讲板书和跟学的表述可以不同。只校对确有板书的题，保留相乘与连加两种写法。
function matchesPaper({ task, material: m }: Topic, steps: Steps) {
  const lines = steps.flatMap(s => s.paper ? [s.paper] : []);
  if (!lines.length) return true;
  const check = (...rows: string[]) => same(lines, rows);
  const repeated = (a: number, n: number) => Array(n).fill(a).join('+') + '=' + a + '×' + n;
  switch (task) {
    case 'recall': {
      const { groups, fact: [n] } = m;
      return check(plus((groups - 1) * n, n), minus((groups + 1) * n, n));
    }
    case 'network': {
      const { add: [x, y], each, groups, fact: [r, c] } = m;
      return check(plus(x, y) + minus(x + y, y), repeated(each, groups), minus(m.stock, m.used) + '（张）',
        differences(each, groups).join(''), quotient(r * c, r) + quotient(r * c, c));
    }
    case 'dots': {
      const { rows: r, cols: c, extend: n } = m;
      return check(repeated(r, c), repeated(c, r), quotient(r * c, r), quotient(r * c, c),
        sums(n, r).join(''), differences(n, r).join(''));
    }
    case 'buttons': return check(...buttonTotals(m).map(pair => plus(...pair) + '（颗）'));
    case 'route': return clean(lines[0]) === (m.span[1] - m.span[0]) + '厘米';
    case 'products': return check(...m.divisions.map(([a, b]) =>
      product(a, b) + quotient(a * b, a) + (a === b ? '' : quotient(a * b, b))));
    case 'priceMap': case 'desks': {
      const price = task === 'priceMap';
      const [a, n] = price ? [m.price, m.quantity] : [m.cols, m.rows];
      return check(product(a, n) + (price ? '（元）' : '（张）'), quotient(a * n, price ? n : a) + (price ? '（元）' : '（排）'),
        quotient(a * n, price ? a : n) + (price ? '（个）' : '（张）'));
    }
    default: return true;
  }
}

function matchesGroups({ task, material: m }: Topic, steps: Steps) {
  let i = -1;
  for (const s of steps) {
    if (s.hit) i++;
    if (task === 'bands' && s.tool?.kind === 'mark' && s.tool.items.length !== m.total / m.sizes[Math.floor(i / 2)]) return false;
    if (task === 'recall' && s.groups) {
      const from = m.groups + (i === 2 ? -1 : 1);
      if (s.groups.each !== m.fact[0] || s.groups.from !== from || s.groups.to !== (s.hit ? from : m.groups)) return false;
    }
    if (task !== 'desks' && task !== 'priceMap') continue;
    const [each, n] = task === 'desks' ? [m.cols, m.rows] : [m.price, m.quantity];
    if (s.groups && (s.groups.each !== each || s.groups.from !== 1 || s.groups.to !== (s.hit ? 1 : n))) return false;
    const tool = s.tool?.kind === 'share' ? s.tool : undefined;
    if (tool && ('each' in tool ? tool.each !== each : tool.parts !== n)) return false;
    if (s.share && (s.share.total !== n * each || s.share.piles.length !== (s.hit && tool && 'each' in tool ? 1 : n) ||
        s.share.piles.some(v => v !== (s.hit && tool && 'parts' in tool ? 1 : each)))) return false;
  }
  return true;
}

// 备选讲法不必把大表全部填完，也可以采用另一种填法。已经写出的数要能同时成立。
export function productExample(m: Products, groups: string[][], steps: Steps) {
  const writes = steps.flatMap(s => s.write ?? []);
  const values = new Map(writes.map(w => [w.at, w.text]));
  const ids = groups.flat();
  if (writes.some(({ at, text }) => !ids.includes(at) || values.get(at) !== text)) return false;
  const fits = (id: string, value: string) => !values.has(id) || values.get(id) === value;
  return productCells(m).every(([r, c], i) => fits(ids[i], String(r * c))) &&
    m.windows.every((given, i) => productWindows(given).some(({ blanks }) => blanks.every((v, j) => fits(groups[9 + i][j], v))));
}

export function checkStudyScript(p: Topic & { groups: string[][] }, { methods, follow }: BookExplanation) {
  const steps = methods[0].steps;
  if (p.task === 'products' && !methods.slice(1).every(option => productExample(p.material, p.groups, option.steps))) return false;
  if (!matchesPaper(p, steps) || !matchesGroups(p, steps)) return false;
  if ((follow || steps.some(s => s.tool?.kind === 'work' || s.workMoves)) && !matchesTable(p, steps)) return false;
  if (!follow) return true;
  const starts = steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  return follow.entries.length === starts.length && follow.entries.every((entry, i) => {
    if (entry.kind !== 'lesson') return false;
    const lines = entry.frames.at(-1)?.demo;
    const writes = steps.slice(starts[i], starts[i + 1]).flatMap(s => s.write?.map(w => w.text) ?? []);
    return lines?.length && demoMatches(p, i, lines, writes, entry.frames.flatMap(f => f.counts ? [f.counts] : []));
  });
}
