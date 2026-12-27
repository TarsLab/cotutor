/**
 * 高年级原页动景的取景位置。书页与课后题留在原位，翻页时尽量保留上一页的插图。
 * 取景、裁纸和横滑共用同一份坐标，避免题目虽然露出，手指仍被动景接管。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';

type WindowOnPaper = {
  top?: number;
  bottom?: number;
  /** 正文和页脚配图之间的练习仍取原页。 */
  keep?: [number, number];
  anchor: number | ((distance: number) => number);
  /** 上页页脚最多可留下的高度。 */
  carry?: number;
  /** 从哪一行开始，尽量把下面的插图放进同一窗。 */
  below?: [number, number];
  avoid?: (x: number, local: number) => boolean;
  fold?: (local: number, lower: number) => number;
};

export const upperPaper: Partial<Record<LandscapeDesign['renderer'], WindowOnPaper[]>> = {
  // 五下第一批
  gondola:[
    { anchor:688, below:[418,1309], avoid:(x,local) => x < 652 && local > 1175, fold:(_local,lower) => 1-ease(968,1212,lower) },
    { anchor:0, bottom:565, carry:402, below:[228,560] },
  ],
  honeybee:[
    { anchor:0, below:[848,1356], avoid:(_x,local) => local > 1192, fold:(local) => ease(195,394,local) },
    { anchor:699, below:[689,1354], fold:(_local,lower) => 1-ease(978,1199,lower) },
    { anchor:366, bottom:990, below:[489,984] },
  ],
  racehorse:[
    { anchor:0, below:[631,1341], avoid:(_x,local) => local>1187, fold:(local) => ease(147,296,local) },
    { anchor:0, bottom:513, carry:208 },
  ],
  oxbow:[{ anchor:0, keep:[518,776], avoid:(x,local) => (local<517 && x>578 && local>262) || (local>=517 && local<1141), fold:(_local,lower) => 1-ease(1128,1346,lower) }],
};

export function upperReading(page: WindowOnPaper, start: number, end: number, height: number, full: number) {
  const low = Math.max(0, end - height * .938);
  if (page.below && start > page.below[0] && height < full)
    return Math.max(low, Math.min(start - 65, page.below[1] - height * .96));
  if (page.carry && !low) return -Math.min(page.carry, height * .938 - end);
  if (page.top && start >= page.top && height < full)
    return Math.max(low, Math.min(page.top, start - 66));
  return low;
}
