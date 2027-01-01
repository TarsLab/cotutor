/**
 * 正式答卷只在打开本问时申请 answer 槽。刷新只读原笔，操作按顺序应用到已核准的本行。
 * 切题、换版、交卷或另一端改笔时，迟到的帧不能覆盖当前内容。试做用独立的程序实例。
 */
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { mathLessonPlan } from '../../schema/book-activity.ts';
import { lessonExtras } from '../../schema/book-squares.ts';
import type { SheetEvent, SheetInput, SheetFrame } from '../../schema/book-sheet-frame.ts';
import type { MathPart } from '../../schema/book-lesson-part.ts';
import type { IndependentRow } from '../../schema/book-independent.ts';
import { InstrumentHost } from './book-instrument.tsx';
import { PaperCrop } from './lesson-paper-tools.tsx';
import { useToolScope } from './book-resources.tsx';
import { loadTool, reportInvalidTool } from './book-tool-source.ts';
import { sheetView, SheetListen } from './book-sheet-view.tsx';
import { sheetSession } from './book-sheet-runtime.ts';
import { watchGesture } from './book-guide-gesture.ts';
import type { Props } from './book-instrument-paper.tsx';

type Row = MathPart | IndependentRow;

function snapshot(input: Props | undefined, part: Row, group: number): SheetInput {
  if (!input) {
    if (!('tool' in part) || !part.sheet.scratch || part.blanks.length) throw Error('缺少独立草稿入口');
    return {
      api: 3, v: 1, params: part.sheet.params, prompt: part.prompt, year: new Date().getFullYear(),
      blanks: [], group: 0, count: 1, ink: [], crop: false, trial: false, draft: false, listen: false,
      disabled: false, review: false, state: {}, seed: 0,
    };
  }
  const { sheet, prompt, blanks } = part;
  if (!sheet.id) throw Error('缺少作答入口');
  // 同一本书里按题稿双向声明借用已写记录。没有声明共享的格、手写格、草稿和批改结果均不传。
  const references = 'tool' in part ? part.sheet.reads?.flatMap(({ row, zone }) => {
    const plan = zone ? mathLessonPlan(zone) : input.plan.layout === 'mathLesson' ? input.plan : undefined;
    const from = plan?.parts.filter(p => p.blanks.length)[row];
    const share = from?.sheet.share;
    if (!plan || !from || !share?.length || from === part || !zone && row >= group) return [];
    const ink = plan.groups[row].map((id, i) => share.includes(i) ? input.at(plan.page + '.' + id) : null);
    return [{ row, zone, params: from.sheet.params, ink }];
  }) : undefined;
  return {
    api: 3, v: 1, params: sheet.params, prompt, blanks, group, count: input.groups.length,
    crop: !!part.crop, trial: 'tool' in part && part.tool.ref.modes.some(m => m === 'paper'), draft: !!sheet.draft, listen: !!sheet.listen,
    references, ink: input.groups[group].map(id => input.at(id)),
    ...(sheet.note && { note: input.at(lessonExtras(input.zone, group)[2]) }),
    disabled: input.disabled, ...(!('tool' in part) && { erasing: input.erasing }), review: !!input.editAnswer, state: {}, seed: 0,
  };
}
const version = (s: SheetInput) => JSON.stringify([s.ink, s.note, s.disabled, s.review, s.erasing, s.references]);
type Controller = { refresh(): void; send(event: SheetEvent): void };

// 仅正式答卷持有写笔回调。独立草稿与它共用解释器和帧检查，只有本次打开期间的局面。
function useSurface(part: Row, start: number, group: number, input?: Props) {
  const scope = useToolScope(), prefix = 's-' + useId().replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const refs = useRef(new Map<string, Element>()).current;
  const current = useRef(input), controller = useRef<Controller>();
  const slot = input ? 'answer' : 'scratch';
  const zone = input?.zone;
  const key = useMemo(() => ({ scope, part, start, group, zone, slot }), [scope, part, start, group, zone, slot]);
  const [out, set] = useState<{ key: typeof key; frame?: SheetFrame; styles?: string }>();
  const frame = out?.key === key ? out.frame : undefined;
  // 外部答卷更新、改笔或订正后核对原笔。只交回画面时，不必再复制输入和序列化整行。
  const change = frame?.edits?.length || frame?.edit !== undefined ? frame : undefined;
  useLayoutEffect(() => { current.current = input; controller.current?.refresh(); }, [input, change]);
  useLayoutEffect(() => {
    const id = slot === 'answer' ? part.sheet.id : 'tool' in part ? part.sheet.scratch?.id : undefined;
    if (!scope || !id) return;
    const abort = new AbortController(), { signal } = abort;
    const queue: SheetEvent[] = [];
    let latest = '', busy = false, timer: number | undefined, epoch = 0, state: unknown = {};
    const fail = () => { if (!signal.aborted) { set({ key }); abort.abort(); } };
    void loadTool(scope, { mode: 'answer', slot, id, start }, signal).then(file => {
      if (signal.aborted) return;
      const run = sheetSession(file.source, signal, prefix);
      const next = () => {
        if (busy || signal.aborted) return;
        const input = snapshot(current.current, part, group);
        const stamp = version(input), when = epoch;
        const event = queue.shift();
        if (!event && latest === stamp) return;
        window.clearTimeout(timer);
        busy = true;
        run({ ...input, event, state, seed: crypto.getRandomValues(new Uint32Array(1))[0] }, (result, invalid) => {
          busy = false;
          if (!result) {
            if (invalid && file.ticket) reportInvalidTool(file.ticket);
            fail();
            return;
          }
          const { frame, styles } = result;
          const live = current.current;
          if (when !== epoch || version(snapshot(live, part, group)) !== stamp) {
            queue.length = 0; latest = ''; state = {};
            next();
            return;
          }
          if (live) {
            const ids = live.groups[group];
            if (frame.edit !== undefined) live.editAnswer?.(ids[frame.edit]);
            for (const { cell, ink } of frame.edits ?? []) {
              if (cell === 'note') { input.note = ink; live.note(lessonExtras(live.zone, group)[2], ink); }
              else { input.ink[cell] = ink; live.change(ids[cell], ink); }
            }
          }
          latest = frame.edits?.length ? version(input) : stamp;
          state = frame.state;
          set({ key, frame, styles });
          if (frame.tick && !input.disabled && !input.review)
            timer = window.setTimeout(() => controller.current?.send({ type: 'tick' }), frame.tick);
          // 写笔后等父组件给回实际落盘的格。没有改笔时可以直接消费下一步。
          if (queue.length && !frame.edits?.length && frame.edit === undefined) next();
        });
      };
      controller.current = {
        refresh: next,
        send(event) {
          if (signal.aborted || queue.length >= 128) return;
          const last = queue.at(-1);
          if (event.type === 'pointermove' && last?.type === 'pointermove' && event.pointer === last.pointer) queue.pop();
          queue.push(event);
          next();
        },
      };
      next();
    }).catch(fail);
    const unwatch = watchGesture(() => {
      epoch++;
      queue.length = 0;
      controller.current?.send({ type: 'cancel' });
    });
    return () => {
      unwatch();
      abort.abort();
      controller.current = undefined;
      window.clearTimeout(timer);
    };
  }, [key, prefix]);
  useLayoutEffect(() => {
    if (frame?.scroll) refs.get(frame.scroll)?.scrollIntoView({ block: 'nearest' });
  }, [frame, refs]);

  const styles = out?.key === key ? out.styles : undefined;
  return { frame, styles, prefix, refs, emit: (e: SheetEvent) => controller.current?.send(e) };
}

export function SheetScratch({ part, start }: { part: MathPart; start: number }) {
  const { frame, styles, prefix, refs, emit } = useSurface(part, start, 0);
  return <div data-sheet-root={prefix} data-scratch-ready={!!frame || undefined}
    style={{ isolation: 'isolate', contain: 'paint', containerType: 'inline-size' }}>
    {styles && <style>{styles}</style>}
    {frame && sheetView(frame.tree, { prefix, refs, emit, ids: [], scratch: '', disabled: false, field: () => null,
      draft: () => null, listen: null, trial: null, crop: null })}
  </div>;
}

export function SheetRow({ input, part, group }: { input: Props; part: Row; group: number }) {
  // 独立答卷的组序与主讲入口无一一对应关系，授权位置按签名卷面行号取。
  const start = input.plan.layout === 'mathLesson' && 'tool' in part
    ? input.plan.starts[input.plan.parts.indexOf(part)] : group;
  const { frame, styles, prefix, refs, emit } = useSurface(part, start, group, input);
  const { disabled, voice, zone } = input;
  return <section className="bk-paper-row" data-group={group} data-sheet-root={prefix}
    data-sheet-ready={!!frame || undefined} style={{ isolation: 'isolate', contain: 'paint' }}>
    {styles && <style>{styles}</style>}
    {!frame ? <div className="bk-math-prompt">{part.prompt}</div> : sheetView(frame.tree, {
      prefix, refs, ids: input.groups[group], scratch: lessonExtras(zone, group)[2], disabled, emit,
      field: i => input.field(group, i), draft: () => input.draft(group),
      listen: <SheetListen {...{ zone, start, voice, disabled }}/>,
      crop: !('tool' in part) ? input.illustration?.(group) : part.crop && <PaperCrop crop={input.crop} sy={input.sy} box={part.crop} label={part.prompt}/>,
      trial: 'tool' in part && <InstrumentHost spec={part.tool.ref} {...{ start, part, disabled, voice }} mode="paper"/>,
    })}
    {frame && input.oral?.(group)}
  </section>;
}
