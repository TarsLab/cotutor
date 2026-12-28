/** 开课分片就绪前保留收起按钮。读题、跟学和答卷都须等本问的控件就绪才启动。 */
import { useEffect } from 'react';

export function Waiting({ failed, onClose }: { failed: boolean; onClose(): void }) {
  // 分片不可用时退回原页，不能让空白面板盖住课本。
  useEffect(() => { if (failed) onClose(); }, [failed, onClose]);
  return <div className="bk-page-guide" aria-busy="true">
    <div role="status">正在打开…</div>
    <button type="button" className="bk-page-exit bk-page-close bk-square-exit" onClick={onClose}>收起</button>
  </div>;
}
