/** 书上写字的白板（src/ui/stage/cell-desk.tsx）在各探针里的用法：找大格、数大格里孩子的笔画、点书边收起。 */
import { TIAN } from '../src/shared/tian.ts';

export const cellDesk = stage => stage.locator('.bk-cell-desk .bk-blank-window');
export const deskInk = stage => cellDesk(stage).locator('path[stroke="' + TIAN.kid + '"]');
/** 写一笔存一笔，写完点书上空白处就收起 */
export async function closeDesk(page, stage) {
  const pad = cellDesk(stage);
  if (!await pad.count()) return;
  const { width, height } = page.viewportSize();
  await page.touchscreen.tap(width - 8, height * .36);
  await pad.waitFor({ state: 'detached' });
}
