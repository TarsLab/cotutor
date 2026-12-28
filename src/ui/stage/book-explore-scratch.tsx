/**
 * 读题页的放大图和临时草稿。题图只来自原件，草稿只回到本题的尝试。
 * 复用纸笔坐标和橡皮，不给它答卷格号或作品保存接口，收起整题后丢弃。
 */
import { useState, type ReactNode } from 'react';
import type { BookInk } from '../../schema/index.ts';
import { usePaperPen } from './paper-pen.ts';
import { PencilButton } from './pencil.tsx';
import { KidInk } from './tian.tsx';
import './book-explore-scratch.css';

export interface Scratch {
  strokes: BookInk['ink'];
  backdrop: boolean;
}

interface SheetProps {
  question: ReactNode; picture?: ReactNode; close(): void;
}

export function LargerPicture({ picture, question, close }: SheetProps) {
  return <section className="bk-explore-work bk-try-sheet" aria-label="看大图">
    <div className="bk-work-bar"><button type="button" onClick={close}>回到题目</button></div>
    <div className="bk-try-sheet-question">{question}</div>
    <button type="button" className="bk-try-large" aria-label="收起大图" onClick={close}>{picture}</button>
  </section>;
}

export function ScratchSheet({ picture, question, close, draft, change }: SheetProps & {
  draft?: Scratch; change(next: Scratch): void;
}) {
  const [full, setFull] = useState(false);
  const backdrop = draft?.backdrop ?? !!picture;
  const input = usePaperPen({ written: draft && { scratch: draft.strokes }, pending: false, targets: ['scratch'],
    onActive() { setFull(false); }, onFull() { setFull(true); },
    onSave(_, strokes) { setFull(false); change({ strokes, backdrop }); } });
  const strokes = input.ink.scratch ?? draft?.strokes ?? [];
  return <section className="bk-explore-work bk-try-sheet" aria-label="草稿纸">
    <div className="bk-work-bar">
      <button type="button" onClick={() => { if (!input.pen.current) close(); }}>回到题目</button>
      <span>{full ? '可以擦一擦再写' : '收起整题，草稿就会清空'}</span>
      <PencilButton pencil={input.pencil}/>
    </div>
    <div className="bk-try-sheet-question">{question}</div>
    <div className="bk-work-paper"><div className="bk-work-surface">
      {backdrop && picture}
      <svg viewBox="0 0 1000 600" aria-label="打草稿" onPointerDown={e => input.down(e, 'scratch')}
        onPointerMove={input.move} onPointerUp={input.end} onLostPointerCapture={input.end} onPointerCancel={input.end}>
        <KidInk strokes={strokes} width={4.8}/>
      </svg>
    </div></div>
    <div className="bk-work-bar">
      <button type="button" disabled={!strokes.length} onClick={() => {
        if (!input.pen.current) input.save('scratch', strokes.slice(0, -1));
      }}>撤回一笔</button>
      {picture && <button type="button" onClick={() => {
        if (!input.pen.current) change({ strokes, backdrop: !backdrop });
      }}>{backdrop ? '藏起题图' : '显示题图'}</button>}
    </div>
  </section>;
}
