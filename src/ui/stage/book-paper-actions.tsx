/** 交卷和整笔橡皮跟着老师签换边。「擦掉」只属于对应的放大格。 */
import './book-paper.css';

export function PaperActions({ edit, pending, ready, erasing, onErase, onSubmit }: {
  edit?: () => void; pending: boolean; ready: boolean; erasing: boolean;
  onErase?(): void; onSubmit(): void;
}) {
  return <footer className="bk-paper-actions">
    {edit
      ? <button type="button" className="bk-page-submit bk-paper-edit" onClick={edit}>改一改</button>
      : <>
        <button type="button" className="bk-page-submit" disabled={pending || !ready} onClick={onSubmit}>
          {pending ? '老师在看' : '给老师看'}
        </button>
        {onErase && <button type="button" className="bk-page-erase" disabled={pending} aria-pressed={erasing} onClick={onErase}>
          {erasing ? '用笔' : '橡皮擦'}
        </button>}
      </>}
  </footer>;
}
