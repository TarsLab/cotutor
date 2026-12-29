/** 同卷可共用脚本正文，但每个起点都须有本次、同题、同用途许可。用合成响应检查组装、取消和错误隔离。 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { toolStarts, TOOL_START_LIMIT } from '../src/schema/book-teaching-tool.ts';
import { loadTool, type ToolRequest } from '../src/ui/stage/book-tool-source.ts';

const read = (args: string) => toolStarts(new URLSearchParams(args));
assert.deepEqual(read('start=0&mode=guide'), [0]);
assert.deepEqual(read('starts=2,4&mode=paper&slot=frame'), [2, 4]);
assert.deepEqual(read('starts=4,2&mode=answer&slot=answer'), [4, 2]);
for (const s of ['', 'start=', 'start=01', 'start=-1', 'start=1.0', 'start=0&start=1', 'start=1&starts=1,2',
  'starts=1', 'starts=2,2', 'starts=,1', 'starts=1,2,', 'starts=1,02', 'starts=0,9007199254740992',
  'starts=1,2&starts=3,4', 'starts=' + Array.from({ length: TOOL_START_LIMIT + 1 }, (_, i) => i).join(',')])
  assert.equal(read(s + '&mode=paper&slot=frame'), undefined, s);
for (const s of ['mode=answer&slot=scratch', 'mode=guide&slot=frame', 'mode=judge&slot=judge'])
  assert.equal(read('starts=1,3&' + s), undefined);

const original = globalThis.fetch;
const query = 'b=math&generation=a&page=1&id=1-1', scope = { query };
const source = 'input => ({ state: {}, tree: ["div",{}] })';
const sha256 = createHash('sha256').update(source).digest('hex');
const seen: { starts: number[]; known: boolean; signal: AbortSignal; book: string }[] = [];
let response = 'ok';
let release: (() => void) | undefined;
const ask = (start: number, o: Partial<ToolRequest> = {}, signal = new AbortController().signal, s = scope) =>
  loadTool(s, { id: 'common', slot: 'answer', mode: 'answer', start, ...o }, signal);
globalThis.fetch = async (url, init) => {
  const q = new URL(String(url), 'https://example.invalid').searchParams;
  const starts = toolStarts(q)!;
  const known = q.get('known') === sha256, signal = init!.signal!;
  seen.push({ starts, known, signal, book: q.get('b')! });
  if (response === 'wait') await new Promise<void>(done => { release = done; });
  const grants = starts.map(start => ({ start, programTicket: 'ticket-' + start }));
  if (response === 'reverse') grants.reverse();
  if (response === 'short') grants.pop();
  if (response === 'duplicate') grants[1].programTicket = grants[0].programTicket;
  if (response === 'missing') return new Response(null, { status: 404 });
  return Response.json({ sha256, bytes: Buffer.byteLength(source), ...(!known && { source }),
    ...(starts.length > 1 && response !== 'single' ? { grants } : { programTicket: grants[0].programTicket }) });
};
try {
  const both = () => Promise.all([ask(2), ask(6)]);
  assert.deepEqual(await both(), [{ source, ticket: 'ticket-2' }, { source, ticket: 'ticket-6' }]);
  await both();
  assert.deepEqual(seen.splice(0).map(r => [r.starts, r.known]), [[[2, 6], false], [[2, 6], true]]);
  await Promise.all([ask(1), ask(2, { id: 'other' }), ask(3, { slot: 'other' }), ask(4, { mode: 'paper' }),
    ask(5, {}, undefined, { query: 'b=another' }), ask(6, { mode: 'guide' }), ask(7, { mode: 'guide' }),
    ask(8, { slot: 'scratch' }), ask(9, { slot: 'scratch' })]);
  assert.equal(seen.length, 9);
  assert.deepEqual(seen.find(s => s.book === 'another')?.starts, [5]);
  assert.ok(seen.splice(0).every(s => s.starts.length === 1));
  await Promise.all(Array.from({ length: TOOL_START_LIMIT + 2 }, (_, i) => ask(i)));
  assert.deepEqual(seen.splice(0).map(r => r.starts.length), [TOOL_START_LIMIT, 2]);
  for (response of ['reverse', 'short', 'missing', 'single', 'duplicate']) {
    const all = await Promise.allSettled([ask(2), ask(6)]);
    assert.ok(all.every(r => r.status === 'rejected'));
    assert.equal(seen.splice(0).length, 1, '拒绝后不能改走单问');
  }
  response = 'wait';
  const a = new AbortController(), b = new AbortController();
  const pending = Promise.allSettled([ask(1, {}, a.signal), ask(2, {}, b.signal)]);
  await new Promise(done => setImmediate(done));
  a.abort();
  assert.equal(seen[0].signal.aborted, false);
  release!();
  assert.deepEqual((await pending).map(r => r.status), ['rejected', 'fulfilled']);
  seen.length = 0;
  const c = new AbortController(), d = new AbortController();
  const cancelled = Promise.allSettled([ask(1, {}, c.signal), ask(2, {}, d.signal)]);
  await new Promise(done => setImmediate(done));
  c.abort(); d.abort();
  assert.equal(seen[0].signal.aborted, true);
  release!();
  assert.ok((await cancelled).every(r => r.status === 'rejected'));
  response = 'ok';
  seen.length = 0;
  const early = new AbortController();
  const last = Promise.allSettled([ask(2, {}, early.signal), ask(4)]);
  early.abort();
  assert.deepEqual((await last).map(r => r.status), ['rejected', 'fulfilled']);
  assert.deepEqual(seen.map(s => s.starts), [[4]]);
} finally { globalThis.fetch = original; }
