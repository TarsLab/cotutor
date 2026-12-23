/** 交卷和整笔橡皮跟着老师签换边。「擦掉」只属于对应的放大格。 */
import { PencilButton, type Pencil } from './pencil.tsx';
import './book-paper.css';

export function PaperActions({ ready, pencil, onSubmit, onResume, scope, onCurrent }: {
  ready: boolean; pencil: Pencil;
  onSubmit?(root: HTMLElement): void; onResume?(): void;
  scope?: string; onCurrent?(root: HTMLElement): void;
}) {
  const send = (event: React.MouseEvent, submit: (root: HTMLElement) => void) => {
    const root = event.currentTarget.closest<HTMLElement>('.bk-answer-paper');
    if (root) submit(root);
  };
  return <footer className="bk-paper-actions">
    {onResume ? <button type="button" className="bk-lesson-resume" onClick={onResume}>补写</button>
      : onSubmit && <button type="button" className="bk-page-submit" disabled={!ready} onClick={e => send(e, onSubmit)}>
        给老师看{scope && ready ? <small>{scope}</small> : null}
      </button>}
    {onCurrent && <button type="button" className="bk-only-group" onClick={e => send(e, onCurrent)}>只交本组</button>}
    <PencilButton pencil={pencil}/>
  </footer>;
}
