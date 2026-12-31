/** 交卷和整笔橡皮跟着老师签换边。交卷范围始终是当前题，「擦掉」只属于放大格。 */
import { PencilButton, type Pencil } from './pencil.tsx';
import './book-paper.css';

export function PaperActions({ ready, pencil, onSubmit, label = '给老师看' }: {
  ready: boolean; pencil: Pencil; onSubmit?(root: HTMLElement): void; label?: string;
}) {
  return <footer className="bk-paper-actions">
    {onSubmit && <button type="button" className="bk-page-submit" disabled={!ready} onClick={event => {
      const root = event.currentTarget.closest<HTMLElement>('.bk-answer-paper');
      if (root) onSubmit(root);
    }}>{label}</button>}
    <PencilButton pencil={pencil}/>
  </footer>;
}
