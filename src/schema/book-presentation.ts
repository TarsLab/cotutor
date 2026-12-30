/**
 * 逐问跟学的版式提示。坐标均在 800 × 340 主画幅内，手势按播放节拍索引，
 * 不从题型、示范句或显示顺序猜测。未指定的位置沿箭头使用通用触区。
 */
import * as z from 'zod';
import type { PageMarks } from './book-page-marks.ts';
import type { BookFollow } from './book-explanation.ts';

const x = z.number().min(0).max(800), y = z.number().min(0).max(340);
const bounds = z.strictObject({ left: x, top: y, right: x, bottom: y })
  .refine(box => box.left < box.right && box.top < box.bottom);
// 整题只在首问声明一次。索引从零开始，装入本题时核对实际组数和触点。
// pencilFrom 从该组起打开铅笔，skipHelp 保留主讲里的触点但不从答格求助。
// singleHelp 求助只讲一问，readText 保留原页点读，writeButton 允许从跟学切回作答。
const paperEntry = z.strictObject({
  pencilFrom: z.int().min(1).max(1439).optional(),
  skipHelp: z.int().min(0).max(159).optional(),
  singleHelp: z.literal(true).optional(),
  readText: z.literal(true).optional(),
  writeButton: z.literal(true).optional(),
}).refine(entry => Object.keys(entry).length > 0);
export type PaperEntry = z.infer<typeof paperEntry>;

export const PresentationSchema = z.strictObject({
  paperEntry: paperEntry.optional(),
  promptRows: z.strictObject({
    lines: z.array(z.string().max(360)).min(1).max(64),
    stacked: z.literal(true).optional(),
    fallback: z.literal(true).optional(),
  }).optional(),
  hideTitle: z.literal(true).optional(),
  answerLayout: z.enum(['stack', 'lines', 'last-wide', 'compact']).optional(),
  rollLayout: z.enum(['side', 'large', 'interactive', 'inset']).optional(),
  coverPrevious: z.literal(true).optional(),
  titleInHeading: z.literal(true).optional(),
  hideBoardCaption: z.literal(true).optional(),
  keepOverview: z.literal(true).optional(),
  stepButton: z.literal(true).optional(),
  accentLine: z.int().min(1).max(16).optional(),
  // 右侧另排讲义时保留左侧图的原始坐标，指尖与示范仍在同一画幅内。
  viewport: bounds.optional(),
  gestures: z.array(z.strictObject({
    area: bounds.optional(),
    rise: y.optional(),
  }).nullable()).min(1).max(64).optional(),
});
export type Presentation = z.infer<typeof PresentationSchema>;

// 制稿、安装、批改和孩子端共用这份入口信息。铺页时只需播放器种类和操作选项，不含板书、题图和示范。
export type ActivityEntry = { marks?: PageMarks; player?: 'page' | 'grid'; paperEntry?: PaperEntry };
export function activityEntry(follow: BookFollow, page: {
  pencil?: number; groups: string[][]; fields: number[][];
}): ActivityEntry | string {
  const [first, ...rest] = follow.entries;
  if (!first) return '缺少跟学入口';
  if (rest.some(e => e.kind === 'lesson' && e.stage?.presentation?.paperEntry))
    return '答卷入口只可在首问设置';
  if (rest.some(e => e.stage?.marks)) return '原页标记只可在首问设置';
  const pageView = first.stage?.marks ? { marks: first.stage.marks } : {};
  if (first.kind !== 'lesson') return { ...pageView, player: first.kind };
  const requested = first.stage?.presentation?.paperEntry;
  if (!requested) return pageView;
  const entry = paperEntry.safeParse(requested);
  if (!entry.success) return '答卷入口无效';
  const { pencilFrom, skipHelp } = entry.data;
  if (pencilFrom !== undefined && (page.pencil === undefined || !page.groups[pencilFrom]?.length))
    return '铅笔入口需要对应的作答组';
  if (skipHelp !== undefined) {
    const other = new Set(page.fields.flatMap((fields, i) => i === skipHelp ? [] : fields));
    if (!page.fields[skipHelp]?.length || !page.fields[skipHelp].every(field => other.has(field)))
      return '略过求助的触点必须另有答格讲解';
  }
  return { ...pageView, paperEntry: entry.data };
}
