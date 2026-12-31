/** 点开语文题后挂载板书和答卷。完整板书到齐后按保存的步名定位，切到自己做时沿用本题。 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { proseSteps, type BookProse } from '../../schema/book-prose.ts';
import type { VoiceClip } from './book-grid-voice.ts';
import type { ProsePanelProps } from './book-prose.tsx';
import { ProseGuide } from './book-prose-guide.tsx';
import { ProsePaper } from './book-prose-paper.tsx';
import { useHanzi } from './book-prose-picture.tsx';

export function ProsePanel({ place, open, store, query, voice, paused, onOpen, onPosition, onDesk, onClose, prose, title }:
  ProsePanelProps & { prose: BookProse; title(badge: boolean, fresh?: boolean): ReactNode }) {
  const { key, id, page } = place, t = prose.task;
  const hanzi = useHanzi(prose), progress = store.of(key);
  const clips = useMemo(() => {
    const clip = (line: string, text: string): VoiceClip => ({ text, query: { ...Object.fromEntries(new URLSearchParams(query)), page: String(page), zone: id, line } });
    return { guide: proseSteps(prose).map(s => clip(s.id, s.say)),
      do: t.kind === 'oral' ? [clip('ask', t.ask), ...(t.words ?? []).map(w => clip(w.id, w.say))] : [] };
  }, [prose, query, page, id]);
  const report = useRef(onPosition);
  report.current = onPosition;
  useEffect(() => { if (open.phase === 'do') report.current({ zone: id, phase: 'do' }); }, [open.phase, id]);
  // 口头题的印在孩子说完那一轮就盖好了，等老师说完话再落到眼前
  const was = useRef(paused);
  useEffect(() => {
    if (was.current && !paused && t.kind === 'oral') void store.load();
    was.current = paused;
  }, [paused, store]);
  const from = Math.max(0, proseSteps(prose).findIndex(s => s.id === open.step));
  if (open.phase === 'do') return <ProsePaper key="do" id={key} cell={open.cell} prose={prose} hanzi={hanzi} voice={voice} progress={progress} clips={clips.do}
    heading={title} oral={store.oral} vision={store.vision} onSave={change => store.save(key, change)}
    onSubmit={() => store.submit(key, store.vision === false)} onDesk={onDesk} onClose={onClose}/>;
  return voice ? <ProseGuide key={'guide' + from} id={key} prose={prose} hanzi={hanzi} voice={voice} clips={clips.guide} from={from}
    heading={title(progress.done)} onClose={onClose}
    onStep={step => {
      store.save(key, { step });
      if (step) report.current({ zone: id, phase: 'guide', step });
    }}
    onEnd={t.kind === 'oral' ? () => { store.save(key, { step: 'do' }); onOpen({ key, phase: 'do' }); } : undefined}/> : null;
}
