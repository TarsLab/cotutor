/** 交卷和整笔橡皮跟着老师签换边。「擦掉」只属于对应的放大格。 */
import { PencilButton, type Pencil } from './pencil.tsx';
import './book-paper.css';

export function PaperActions({ ready, pencil, onSubmit, onResume }: {
  ready: boolean; pencil: Pencil;
  onSubmit?(root: HTMLElement): void; onResume?(): void;
}) {
  return <footer className="bk-paper-actions">
    {onResume ? <button type="button" className="bk-lesson-resume" onClick={onResume}>补写</button>
      : onSubmit && <button type="button" className="bk-page-submit" disabled={!ready} onClick={e => {
        const root = e.currentTarget.closest<HTMLElement>('.bk-answer-paper');
        if (root) onSubmit(root);
      }}>给老师看</button>}
    <PencilButton pencil={pencil}/>
  </footer>;
}
