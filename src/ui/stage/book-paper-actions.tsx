/** 交卷和整笔橡皮跟着老师签换边。「擦掉」只属于对应的放大格。 */
import { PencilButton, type Pencil } from './pencil.tsx';
import './book-paper.css';

export function PaperActions({ edit, pending, ready, pencil, onSubmit }: {
  edit?: () => void; pending: boolean; ready: boolean; pencil: Pencil;
  onSubmit(): void;
}) {
  return <footer className="bk-paper-actions">
    {edit
      ? <button type="button" className="bk-page-submit bk-paper-edit" onClick={edit}>改一改</button>
      : <>
        <button type="button" className="bk-page-submit" disabled={pending || !ready} onClick={onSubmit}>
          {pending ? '老师在看' : '给老师看'}
        </button>
        <PencilButton pencil={pencil} disabled={pending}/>
      </>}
  </footer>;
}
