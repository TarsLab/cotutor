/** 第 76 页的答卷工具跟着老师签换边。交卷后可只读回看，主动改写才启用笔和橡皮。 */
import './book-paper.css';

export function PaperActions({ edit, pending, ready, erasing, onErase, onSubmit }: {
  edit?: () => void; pending: boolean; ready: boolean; erasing: boolean;
  onErase(): void; onSubmit(): void;
}) {
  return <footer className="bk-paper-actions">
    {edit
      ? <button type="button" className="bk-page-submit bk-paper-edit" onClick={edit}>改一改</button>
      : <>
        <button type="button" className="bk-page-submit" disabled={pending || !ready} onClick={onSubmit}>
          {pending ? '老师在看' : '给老师看'}
        </button>
        <button type="button" className="bk-page-erase" disabled={pending} aria-pressed={erasing} onClick={onErase}>
          {erasing ? '用笔' : '擦掉'}
        </button>
      </>}
  </footer>;
}
