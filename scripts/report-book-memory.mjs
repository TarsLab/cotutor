#!/usr/bin/env node
/**
 * 三种课本内存探针的观察表。node scripts/report-book-memory.mjs [--first 16] <日志> [更多日志...]
 * 同名 .phys 旁路采样可选，每行「Unix 毫秒 进程类别 PID 常驻字节 物理占用字节 生涯峰值字节」。
 * 进程用同机时钟对齐，只报单个进程的读数。按轮分段，避免拿静置、加载和退课的回收冒充课内收益。
 */
import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';

const mib = 1024 ** 2;
const fixed = n => Math.round(n * 10) / 10;
function percentile(list, p = .5) {
  if (!list.length) throw Error('区间没有样本');
  const sorted = list.toSorted((a, b) => a - b);
  const k = p * (sorted.length - 1), i = Math.floor(k);
  return sorted[i] + (sorted[Math.ceil(k)] - sorted[i]) * (k - i);
}

function read(file) {
  return readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
}
function report(file, first) {
  const rows = read(file).filter(s => s.startsWith('{')).map(s => JSON.parse(s));
  const of = type => rows.filter(row => row.type === type);
  const [start] = of('start'), [ready] = of('ready'), all = of('round');
  const rounds = all.slice(0, first), n = rounds.length;
  const name = basename(file);
  const [end] = of('end');
  if (of('pressure').length || end?.pressure) return { name, rounds: n, status: '压力中止' };
  if (!end) return { name, rounds: n, status: '未完成' };
  if (of('start').length !== 1 || of('ready').length !== 1 || of('end').length !== 1 ||
    !n || first > n || (start.rounds ?? ready.rounds ?? all.length) !== all.length ||
    all.some((r, i) => r.index !== i + 1 || r.ms <= (i ? all[i - 1] : ready).ms)) throw Error(name + ' 轮次不完整');
  const samples = of('memory').map(row => {
    const { javascript, jit, images, layers, page, other } = row;
    if (![javascript, jit, images, layers, page, other].every(Number.isFinite)) throw Error('检查器分项缺失');
    const sum = javascript + jit + images + layers + page + other;
    return { ...row, sum };
  });
  if ((end.samples ?? samples.length) !== samples.length || end.maxGapMs >= 3400) return { name, rounds: n, status: '采样不完整' };
  const last = rounds.at(-1), inClass = row => ready.ms < row.ms && row.ms <= last.ms;
  const active = samples.filter(inClass);
  const k = n >= 40 ? 10 : Math.min(4, Math.floor(n / 4));
  function section(series, key) {
    const bytes = row => row[key] / mib;
    const values = series.map(bytes);
    const stats = { peak: fixed(Math.max(...values)), median: fixed(percentile(values)), p10: fixed(percentile(values, .1)) };
    if (!k) return stats;
    const first = percentile(series.filter(r => r.ms <= rounds[k - 1].ms).map(bytes));
    const end = percentile(series.filter(r => r.ms > rounds[n - k - 1].ms).map(bytes));
    return { ...stats, first: fixed(first), last: fixed(end), delta: fixed(end - first) };
  }
  const full = of('gc').filter(r => inClass(r) && r.kind === 'full');
  const result = { name, status: start.physicalOnly ? '仅进程对照' : '完成', rounds: n, window: k,
    activeSeconds: fixed((last.ms - ready.ms) / 1000) };
  for (const key of ['resources', 'work']) {
    if (!ready[key] || !last[key]) continue;
    result[key] = Object.fromEntries(Object.keys(last[key]).map(k => [k, last[key][k] - ready[key][k]]));
  }
  if (last.sourceBytes !== undefined) result.sourceBytes = last.sourceBytes - (ready.sourceBytes ?? 0);
  if (!start.physicalOnly) Object.assign(result, { total: section(active, 'sum'), js: section(active, 'javascript'),
    page: section(active, 'page'), fullGC: full.length });
  // 同一采样间隔内的多次完整回收只对应一个首样。末轮回收后若已进入静置，不取静置样本。
  if (n >= 40 && !start.physicalOnly) {
    result.windows = [];
    for (let i = 0; i + 10 <= n; i += 10) {
      const within = r => r.ms > (i ? rounds[i - 1] : ready).ms && r.ms <= rounds[i + 9].ms;
      const group = active.filter(within), low = key => fixed(percentile(group.map(r => r[key] / mib), .1));
      result.windows.push({ through: i + 10, p10: low('sum'), jsP10: low('javascript'), pageP10: low('page'),
        fullGC: full.filter(within).length });
    }
    result.afterGC = [...new Set(full.map(gc => active.find(r => r.ms > gc.ms)).filter(Boolean))]
      .map(r => ({ ms: r.ms, js: fixed(r.javascript / mib), page: fixed(r.page / mib) }));
  }
  if (!start.physicalOnly && first === undefined) {
    result.rest = [];
    for (const phase of ['bookRest', 'homeRest']) {
      for (const point of of(phase)) {
        const at = point.ms, group = samples.filter(r => r.ms > at - 3000 && r.ms <= at);
        const median = key => fixed(percentile(group.map(r => r[key] / mib)));
        result[phase] = median('sum');
        result.rest.push({ phase, seconds: point.index ?? ready.rest, total: result[phase],
          js: median('javascript'), page: median('page'), other: median('other') });
      }
    }
  }
  const latency = rounds.flatMap(row => row.openMs ?? row.actions?.map(a => a.readyMs) ?? []).filter(Number.isFinite);
  if (latency.length) result.openMs = { n: latency.length, median: fixed(percentile(latency)), p95: fixed(percentile(latency, .95)) };
  const physical = file.replace(/\.(log|jsonl)$/, '') + '.phys';
  if (start.epoch && existsSync(physical)) {
    const series = read(physical).map(line => {
      const [t, kind, pid, , bytes] = line.split(/\s+/);
      return { ms: Number(t) - start.epoch, kind, pid, bytes: Number(bytes) };
    }).filter(inClass);
    for (const kind of ['WebContent', 'GPU']) {
      const group = series.filter(r => r.kind === kind);
      if (group.length && new Set(group.map(r => r.pid)).size === 1) result[kind] = section(group, 'bytes');
    }
  }
  if (start.physicalOnly && (!result.WebContent || !result.GPU)) return { name, rounds: n, status: '进程采样不完整' };
  return result;
}

const { positionals, values } = parseArgs({ allowPositionals: true, options: { first: { type: 'string' } } });
if (!positionals.length) throw Error('需要课本内存探针的逐行 JSON 日志');
const first = values.first === undefined ? undefined : Number(values.first);
if (first !== undefined && !(Number.isInteger(first) && first > 0)) throw Error('--first 需要正整数');
for (const file of positionals) console.log(JSON.stringify(report(file, first)));
