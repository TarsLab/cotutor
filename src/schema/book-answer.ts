/**
 * 通用作答 v1，制稿和家庭服务共用。槽归一小问，视图和教师规则分别引用槽名。
 * 一槽一格。ray@1 从正右或正左起，沿上半圆作图。ray@2 可旋转半圆尺，起边与读数方向共同确定尺面。
 * 两者原笔和 rayDirection 都是从正右逆时针数的绝对方向。声明不含目标角，核对表单独交给家庭服务。
 * links@1 是两组等长的一一配对。按 dots 从 1 编号，前 split 个点为第一组。edgeSet 不计方向和顺序。
 * place@1 一问一至四格，按原格顺序连续绑定。共用数位表的公开题面，键盘格保留逐键原笔，
 * 手写与选择仍按各自的方式输入。placeValue 每格给一个依据，由整题核对再验算。
 * columns@1 同问最多十八格，layout 与公开题面对应。按原格顺序绑定，不按屏幕坐标重排。
 * 手写、选择沿用原笔，进位、草稿和验算器不占槽。columnValues 交由各布局的原验算器逐格复算。
 * drawing@1 一问一至九格，沿用作图、单选、多选、数字与小数键盘的原笔。视图由公开题面决定。
 * drawingValues 按格保存整列。配套摆法、方向与视图的第 k 项须同时成立，不可把各列打散取并集。
 * shapes@1 一至六格。每问至少一个填绘格，允许同类图重复及手写、选择在图前后混排。
 * shapeValues 每格独立保留一至三十二种可接受写法，各格数量无须相同。原格仍决定几何约束。
 * table@1 一至十八格。一个视图按题面顺序绑定全部列。原格、跨行引用和草稿仍按原表读取。
 * tableValues 每格一列。植树配套解按相同序号联判，记录类表格按孩子实际填写的数据重算。
 * preview@1 一至九格。预览读取本问原笔，交集另读前两问。折纸试折与竖式验算不另建槽。
 * previewValues 每格保留整列。多种估法、折法按同一序号联判，自选数和调查题按实填重算。
 * actions@1 一至四格。按原格顺序绑定点击、拖动、指令和随后的填写格，保留各自的操作记录。
 * actionValues 每格一列。数量关系与算式可各有多种写法，自选路线按同一序号联判，拆分乘法按实切重算。
 * select@1 一至三格。图上单选、多选、线段分组和卡片排序均沿用原笔，后续选择和手写按原序绑定。
 * selectValues 每格一列。线段可有多种分组，旋转的方向与角度按同一序号配对，多选按题面顺序存成一个集合。
 * mark@1 一至五格。首步配对、积的小数点、当轮与累计名次。markValues 每格一列，首步、小计、总数按相同下标配套。
 * layout@1 二至九格。统计、运算律、主题树与列举表。layoutValues 每格一列一个值，自选数字举例时按实填验算。
 * notes@1 一至四格。noteValues 只核对正式填写，实测推算保留多种单位写法，试算与草稿不占格。
 * color@1 一至五格。colorValues 每格一项依据。数线、画高、涂色与后续读数同问，估面积按实涂重算。
 * measure@1 一至九格。measureValues 量边后填周长，移取按题面允许的毫米数，量面积保留单位写法。
 * links@2 用 network 视图在原图上连线，可接数字格。networkValues 的首列保留全部合法路线或配对，后续列各一值。
 * pairs@1 按题面顺序绑定整行，stacks 只将相邻两个数字格上下排放，pairValues 仍按格核对。
 * calculator@1 绑定长数字、手写或小数键盘格，calculatorValues 不接收试算。numbers@1 的 numberValues
 * 保留学号前导零、整组名单、移取长度、整数圈、方案或位置，可另有一个手写数。
 * shapes@1 可追加 pairs 视图，columns@1 可追加无槽的验算器。都只用原来的核对规则。
 * 不按题号、程序名或讲解参数推导答案。增加编码、控件或运算要同时提高实际用到它的包的门槛。
 */
import { z } from 'zod';
import { calculatorLayouts, calculatorModes, networkLayouts, numberLayouts } from './book-math-answer-layouts.ts';
import { NOTE_LIMIT, noteEntries, noteLayouts } from './book-math-notes.ts';
import { COLOR_LIMIT, colorEntries, colorLayouts } from './book-math-color.ts';
import { MEASURE_LIMIT, measureEntries, measureLayouts } from './book-math-measure.ts';
import { MARK_LIMIT, markEntries, markLayouts } from './book-math-marks.ts';
import { LAYOUT_LIMIT, layoutEntries, fieldLayouts } from './book-math-layout.ts';
import { SELECT_LIMIT, selectEntries, selectLayouts } from './book-math-select.ts';
import { ACTION_LIMIT, actionEntries, actionLayouts } from './book-math-actions.ts';
import { PREVIEW_LIMIT, previewEntries, previewLayouts } from './book-math-preview.ts';
import { TABLE_LIMIT, tableEntries, tableLayouts } from './book-math-table.ts';
import { shapeCompanions, shapeEntries, shapeLayouts } from './book-math-shapes.ts';
import { drawingLayouts } from './book-math-drawing.ts';
import type { PackedZone, ZonePack } from './zone-pack.ts';

export const ANSWER_MIN_VERSION = '0.6.18';
export const ROTATED_RAY_MIN_VERSION = '0.6.19';
export const LINKS_MIN_VERSION = '0.6.20';
export const PLACE_MIN_VERSION = '0.6.21';
export const COLUMNS_MIN_VERSION = '0.6.22';
export const DRAWING_MIN_VERSION = '0.6.23';
export const SHAPES_MIN_VERSION = '0.6.24';
export const TABLE_MIN_VERSION = '0.6.25';
export const PREVIEW_MIN_VERSION = '0.6.26';
export const ACTIONS_MIN_VERSION = '0.6.27';
export const SELECT_MIN_VERSION = '0.6.28';
export const MARK_LAYOUT_MIN_VERSION = '0.6.29';
export const NOTES_COLOR_MEASURE_MIN_VERSION = '0.6.30';
export const NETWORK_PAIRS_CALCULATOR_NUMBERS_MIN_VERSION = '0.6.31';
export const COLUMN_LIMIT = 18;
const name = z.string().regex(/^[a-z][a-zA-Z0-9_-]{0,31}$/);
const bind = z.tuple([name]);
const direction = z.int().min(0).max(359);
const label = z.string().trim().min(1).max(40).regex(/^[^\r\n]+$/);
export const rayBlank = z.strictObject({ kind: z.literal('ray'), label, start: direction });
const raySlot = z.strictObject({ name, codec: z.enum(['ray@1', 'ray@2']), start: direction, label });
const rayView = z.strictObject({ kind: z.literal('ray'), bind, clockwise: z.boolean() });
const dot = z.strictObject({
  x: z.int().min(35).max(765), y: z.int().min(34).max(306),
  name: z.string().trim().min(1).max(13).regex(/^[^\r\n]+$/),
});
export const linkDots = z.array(dot).min(2).max(12);
const graph = { label, dots: linkDots, split: z.int().min(1).max(6) };
export const linksBlank = z.strictObject({
  kind: z.literal('links'), ...graph, rule: z.literal('match'), unique: z.literal(true),
});
const linksSlot = z.strictObject({ name, codec: z.literal('links@1'), ...graph })
  .refine(({ dots, split }) => dots.length === split * 2 && new Set(dots.map(d => d.name)).size === dots.length &&
    dots.every(({ x, y }, i) => dots.slice(0, i).every(p => Math.hypot(x - p.x, y - p.y) >= 60)),
    '配对图须有两组等长且可区分的点');
const linksView = z.strictObject({ kind: z.literal('links'), bind });
const singleAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([z.union([raySlot, linksSlot])]), views: z.tuple([z.union([rayView, linksView])]),
}).refine(({ slots: [s], views: [v] }) => v.bind[0] === s.name &&
  (s.codec === 'links@1' ? v.kind === 'links' : v.kind === 'ray' && (s.codec === 'ray@2' || s.start === (v.clockwise ? 180 : 0))),
  '控件须引用本问对应类型的格，水平尺须从对应的零刻度起读');
const placeSlot = z.strictObject({
  name, codec: z.literal('place@1'), label, entry: z.enum(['读数', '写数', '数数', '自选', 'digits', 'choice']),
});
const rowBind = (limit: number, min = 1) => z.array(name).min(min).max(limit).refine(names => new Set(names).size === names.length);
const placeBind = rowBind(4);
function ordered({ slots, views }: { slots: { name: string }[]; views: { bind: string[] }[] }) {
  const { bind } = views[0];
  return slots.length === bind.length && slots.every((s, i) => s.name === bind[i]);
}
const placeView = z.strictObject({ kind: z.literal('place'), bind: placeBind });
const placeAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([placeSlot]).rest(placeSlot), views: z.tuple([placeView]),
}).refine(ordered, '数位表须按原格顺序逐一绑定');
const columnSlot = z.strictObject({
  name, codec: z.literal('columns@1'), label, entry: z.enum(['digits', 'expression', 'choice']),
});
const columnBind = rowBind(COLUMN_LIMIT);
const columnView = z.strictObject({
  kind: z.literal('columns'), bind: columnBind,
  layout: z.enum(['placeSum', 'product', 'longProduct', 'longDivision', 'productPuzzle', 'divisionPuzzle', 'lattice']),
});
const verifyView = z.strictObject({ kind: z.literal('calculator'), bind: z.tuple([]), mode: z.literal('验算') });
const columnAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([columnSlot]).rest(columnSlot),
  views: z.union([z.tuple([columnView]), z.tuple([columnView, verifyView])]),
}).refine(({ views }) => !views[1] || views[0].layout === 'longProduct', '仅乘法竖式可以附加验算器').refine(ordered, '竖式须按原格顺序逐一绑定');
const pairBind = rowBind(9, 2);
const pairSlot = z.strictObject({ name, codec: z.literal('pairs@1'), label, entry: z.enum(['digits', 'text']) });
const pairView = z.strictObject({
  kind: z.literal('pairs'), layout: z.literal('fraction'), bind: pairBind,
  stacks: z.array(z.tuple([name, name])).min(1).max(4),
});
function validStacks(slots: { name: string; entry: string }[], view: z.infer<typeof pairView>) {
  if (view.bind.length !== slots.length || slots.some((s, i) => s.name !== view.bind[i])) return false;
  let last = -1;
  for (const [top, bottom] of view.stacks) {
    const i = view.bind.indexOf(top);
    if (i <= last || view.bind[i + 1] !== bottom || slots[i].entry !== 'digits' || slots[i + 1].entry !== 'digits') return false;
    last = i + 1;
  }
  return true;
}
const pairAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([pairSlot]).rest(pairSlot), views: z.tuple([pairView]),
}).refine(({ slots, views }) => validStacks(slots, views[0]), '分数线须按原序连接相邻的两个数字格');
const drawingSlot = z.strictObject({
  name, codec: z.literal('drawing@1'), label,
  entry: z.enum(['pairPlot', 'setLine', 'shapeLoops', 'sliceLines', 'assembly', 'landmarks', 'paperArc', 'cubeMarks',
    'altitude', 'diagonals', 'axisMarks', 'latticeTrace', 'shiftPath', 'latticePath', 'tileDraft', 'bladeInk',
    'choice', 'digits', 'decimalKeys']),
});
const drawingBind = rowBind(9);
const drawingView = z.strictObject({ kind: z.literal('drawing'), layout: z.enum(drawingLayouts), bind: drawingBind });
const drawingAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([drawingSlot]).rest(drawingSlot), views: z.tuple([drawingView]),
}).refine(ordered, '作图须按原格顺序逐一绑定');
const shapeSlot = z.strictObject({
  name, codec: z.literal('shapes@1'), label, entry: z.enum([...Object.values(shapeEntries), ...shapeCompanions]),
});
const shapeBind = rowBind(6);
const shapeView = z.strictObject({ kind: z.literal('shapes'), layout: z.enum(shapeLayouts), bind: shapeBind });
const shapeAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([shapeSlot]).rest(shapeSlot),
  views: z.union([z.tuple([shapeView]), z.tuple([shapeView, pairView])]),
}).refine(({ slots, views }) => !views[1] || views[0].layout === 'fraction' && validStacks(slots, views[1]),
  '填绘只可在分数问附加分数线').refine(ordered, '填绘须按原格顺序逐一绑定');
const calculatorBind = rowBind(3);
const calculatorSlot = z.strictObject({
  name, codec: z.literal('calculator@1'), label, entry: z.enum(['digits', 'longDigits', 'decimalKeys']),
});
const calculatorView = z.strictObject({
  kind: z.literal('calculator'), layout: z.enum(calculatorLayouts), bind: calculatorBind, mode: z.enum(calculatorModes).optional(),
});
const calculatorAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([calculatorSlot]).rest(calculatorSlot), views: z.tuple([calculatorView]),
}).refine(ordered, '计算须按原格顺序逐一绑定');
const networkBind = rowBind(4);
const networkSlot = z.strictObject({ name, codec: z.literal('links@2'), label, entry: z.enum(['links', 'digits']) });
const networkView = z.strictObject({ kind: z.literal('network'), layout: z.enum(networkLayouts), bind: networkBind });
const networkAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([networkSlot]).rest(networkSlot), views: z.tuple([networkView]),
}).refine(row => ordered(row) && row.slots.every((s, i) => s.entry === (i === 0 ? 'links' : 'digits')),
  '先绑定图，再按原序绑定数字格');
const tableSlot = z.strictObject({
  name, codec: z.literal('table@1'), label, entry: z.enum(tableEntries),
});
const tableBind = rowBind(TABLE_LIMIT);
const tableView = z.strictObject({ kind: z.literal('table'), layout: z.enum(tableLayouts), bind: tableBind });
const tableAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([tableSlot]).rest(tableSlot), views: z.tuple([tableView]),
}).refine(ordered, '表格须按原格顺序逐一绑定');
const previewSlot = z.strictObject({
  name, codec: z.literal('preview@1'), label, entry: z.enum(previewEntries),
});
const previewBind = rowBind(PREVIEW_LIMIT);
const previewView = z.strictObject({ kind: z.literal('preview'), layout: z.enum(previewLayouts), bind: previewBind });
const previewAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([previewSlot]).rest(previewSlot), views: z.tuple([previewView]),
}).refine(ordered, '预览须按原格顺序逐一绑定');
const actionSlot = z.strictObject({
  name, codec: z.literal('actions@1'), label, entry: z.enum(actionEntries),
});
const actionBind = rowBind(ACTION_LIMIT);
const actionView = z.strictObject({ kind: z.literal('actions'), layout: z.enum(actionLayouts), bind: actionBind });
const actionAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([actionSlot]).rest(actionSlot), views: z.tuple([actionView]),
}).refine(ordered, '操作须按原格顺序逐一绑定');
const selectSlot = z.strictObject({
  name, codec: z.literal('select@1'), label, entry: z.enum(selectEntries),
});
const selectBind = rowBind(SELECT_LIMIT);
const selectView = z.strictObject({ kind: z.literal('select'), layout: z.enum(selectLayouts), bind: selectBind });
const selectAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([selectSlot]).rest(selectSlot), views: z.tuple([selectView]),
}).refine(ordered, '选择须按原格顺序逐一绑定');
const markSlot = z.strictObject({
  name, codec: z.literal('mark@1'), label, entry: z.enum(markEntries),
});
const markBind = rowBind(MARK_LIMIT);
const markView = z.strictObject({ kind: z.literal('mark'), layout: z.enum(markLayouts), bind: markBind });
const markAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([markSlot]).rest(markSlot), views: z.tuple([markView]),
}).refine(ordered, '标记须按原格顺序逐一绑定');
const layoutSlot = z.strictObject({
  name, codec: z.literal('layout@1'), label, entry: z.enum(layoutEntries),
});
const layoutBind = rowBind(LAYOUT_LIMIT, 2);
const layoutView = z.strictObject({ kind: z.literal('layout'), layout: z.enum(fieldLayouts), bind: layoutBind });
const layoutAnswer = z.strictObject({
  version: z.literal(1), slots: z.tuple([layoutSlot]).rest(layoutSlot), views: z.tuple([layoutView]),
}).refine(ordered, '版式须按原格顺序逐一绑定');
// 一种控件绑定一整问，视图、编码和格型成套生成，不能跨控件混用。
function boundRow<K extends string, E extends string, L extends string>(
  kind: K, entries: readonly E[], layouts: readonly L[], limit: number,
) {
  const bind = rowBind(limit);
  const slot = z.strictObject({ name, codec: z.literal(`${kind}@1` as const), label, entry: z.enum(entries) });
  const view = z.strictObject({ kind: z.literal(kind), layout: z.enum(layouts), bind });
  const answer = z.strictObject({
    version: z.literal(1), slots: z.tuple([slot]).rest(slot), views: z.tuple([view]),
  }).refine(ordered, '须按原格顺序逐一绑定');
  return { slot, view, bind, answer };
}
const notes = boundRow('notes', noteEntries, noteLayouts, NOTE_LIMIT);
const color = boundRow('color', colorEntries, colorLayouts, COLOR_LIMIT);
const measure = boundRow('measure', measureEntries, measureLayouts, MEASURE_LIMIT);
const numbers = boundRow('numbers', ['serial', 'strides', 'integers', 'members', 'fleet', 'trip', 'digits'] as const, numberLayouts, 2);
export const AnswerSchema = z.union([singleAnswer, placeAnswer, columnAnswer, drawingAnswer, shapeAnswer, tableAnswer, previewAnswer, actionAnswer, selectAnswer,
  markAnswer, layoutAnswer, notes.answer, color.answer, measure.answer, networkAnswer, pairAnswer, calculatorAnswer, numbers.answer]);
export type Answer = z.infer<typeof AnswerSchema>;
export type NoteSlot = z.infer<typeof notes.slot>;
export type NoteView = z.infer<typeof notes.view>;
export type ColorSlot = z.infer<typeof color.slot>;
export type ColorView = z.infer<typeof color.view>;
export type MeasureSlot = z.infer<typeof measure.slot>;
export type MeasureView = z.infer<typeof measure.view>;
export type MarkSlot = z.infer<typeof markSlot>;
export type MarkView = z.infer<typeof markView>;
export type LayoutSlot = z.infer<typeof layoutSlot>;
export type LayoutView = z.infer<typeof layoutView>;
export type SelectSlot = z.infer<typeof selectSlot>;
export type SelectView = z.infer<typeof selectView>;
export type ActionSlot = z.infer<typeof actionSlot>;
export type ActionView = z.infer<typeof actionView>;
export type PreviewSlot = z.infer<typeof previewSlot>;
export type PreviewView = z.infer<typeof previewView>;
export type TableSlot = z.infer<typeof tableSlot>;
export type TableView = z.infer<typeof tableView>;
export type ShapeSlot = z.infer<typeof shapeSlot>;
export type ShapeView = z.infer<typeof shapeView>;
export type DrawingSlot = z.infer<typeof drawingSlot>;
export type DrawingView = z.infer<typeof drawingView>;
export type ColumnSlot = z.infer<typeof columnSlot>;
export type ColumnView = z.infer<typeof columnView>;
export type PlaceSlot = z.infer<typeof placeSlot>;
export type PlaceView = z.infer<typeof placeView>;
export type RaySlot = z.infer<typeof raySlot>;
export type RayView = z.infer<typeof rayView>;
export type LinksSlot = z.infer<typeof linksSlot>;
export type LinksView = z.infer<typeof linksView>;

const point = z.int().min(1).max(12);
const rowValues = (limit: number) => z.array(z.string().trim().min(1).max(68).regex(/^[^\r\n]+$/)).min(1).max(limit);
function rowCheck<O extends string>(op: O, bind: ReturnType<typeof rowBind>, limit: number, count: number) {
  return z.strictObject({ op: z.literal(op), bind, values: z.array(rowValues(count)).min(1).max(limit) })
    .refine(r => r.values.length === r.bind.length && r.values.every(v => !v.includes('?')), '按格提供可辨认的核对依据');
}
export const AnswerCheckSchema = z.strictObject({
  version: z.literal(1),
  rules: z.tuple([z.discriminatedUnion('op', [
    z.strictObject({ op: z.literal('rayDirection'), bind, direction }),
    z.strictObject({ op: z.literal('edgeSet'), bind, edges: z.array(z.tuple([point, point])).min(1).max(6) }),
    z.strictObject({ op: z.literal('placeValue'), bind: placeBind, values: rowValues(4) })
      .refine(r => r.values.length === r.bind.length, '数位表每格须有一个依据'),
    z.strictObject({ op: z.literal('columnValues'), bind: columnBind, values: rowValues(COLUMN_LIMIT) })
      .refine(r => r.values.length === r.bind.length, '竖式每格须有一个依据'),
    z.strictObject({ op: z.literal('drawingValues'), bind: drawingBind, values: z.array(rowValues(32)).min(1).max(9) })
      .refine(r => r.values.length === r.bind.length && r.values.every(v => v.length === r.values[0].length),
        '作图每格须有一列依据，配套答案须等长'),
    z.strictObject({ op: z.literal('tableValues'), bind: tableBind, values: z.array(rowValues(32)).min(1).max(TABLE_LIMIT) })
      .refine(r => r.values.length === r.bind.length && r.values.every(v => v.length === r.values[0].length),
        '表格每格须有一列依据，配套答案须等长'),
    z.strictObject({ op: z.literal('previewValues'), bind: previewBind, values: z.array(rowValues(32)).min(1).max(PREVIEW_LIMIT) })
      .refine(r => r.values.length === r.bind.length && r.values.every(v => v.length === r.values[0].length),
        '预览每格须有一列依据，配套答案须等长'),
    rowCheck('networkValues', networkBind, 4, 32),
    rowCheck('pairValues', pairBind, 9, 1),
    rowCheck('calculatorValues', calculatorBind, 3, 1),
    rowCheck('numberValues', numbers.bind, 2, 1),
    rowCheck('noteValues', notes.bind, NOTE_LIMIT, 8),
    rowCheck('colorValues', color.bind, COLOR_LIMIT, 1),
    rowCheck('measureValues', measure.bind, MEASURE_LIMIT, 3),
    z.strictObject({ op: z.literal('markValues'), bind: markBind, values: z.array(rowValues(10)).min(1).max(MARK_LIMIT) })
      .refine(r => r.values.length === r.bind.length && r.values.every(v => v.length === r.values[0].length && !v.includes('?')),
        '标记每格一列，成套答案须等长且可辨认'),
    z.strictObject({ op: z.literal('layoutValues'), bind: layoutBind, values: z.array(rowValues(1)).min(2).max(LAYOUT_LIMIT) })
      .refine(r => r.values.length === r.bind.length && r.values.every(v => v[0] !== '?'), '每格须有一个可辨认的依据'),
    z.strictObject({ op: z.literal('selectValues'), bind: selectBind, values: z.array(rowValues(32)).min(1).max(SELECT_LIMIT) })
      .refine(r => r.values.length === r.bind.length, '选择题每格须有一列依据')
      .refine(r => r.values.every(column => !column.includes('?')), '问号表示无法辨认，不能单独作为选择题答案'),
    z.strictObject({ op: z.literal('actionValues'), bind: actionBind, values: z.array(rowValues(6)).min(1).max(ACTION_LIMIT) })
      .refine(r => r.values.length === r.bind.length, '操作题每格须有一列依据'),
    z.strictObject({ op: z.literal('shapeValues'), bind: shapeBind, values: z.array(rowValues(32)).min(1).max(6) })
      .refine(r => r.values.length === r.bind.length, '填绘每格须有一列依据'),
  ])]),
});
export type AnswerCheck = z.infer<typeof AnswerCheckSchema>;

// 按能力首次可用的版本从低到高排列。单问和合册取同一张表，制稿入口不引入升级程序。
export const SHEET_MIN_VERSION = '0.6.32';
const versions = [
  ANSWER_MIN_VERSION, ROTATED_RAY_MIN_VERSION, LINKS_MIN_VERSION, PLACE_MIN_VERSION, COLUMNS_MIN_VERSION,
  DRAWING_MIN_VERSION, SHAPES_MIN_VERSION, TABLE_MIN_VERSION, PREVIEW_MIN_VERSION, ACTIONS_MIN_VERSION, SELECT_MIN_VERSION,
  MARK_LAYOUT_MIN_VERSION, NOTES_COLOR_MEASURE_MIN_VERSION, NETWORK_PAIRS_CALCULATOR_NUMBERS_MIN_VERSION, SHEET_MIN_VERSION,
] as const;
const composedLevel = 13;
const level = {
  'ray@1': 0, 'ray@2': 1, 'links@1': 2, 'place@1': 3, 'columns@1': 4,
  'drawing@1': 5, 'shapes@1': 6, 'table@1': 7, 'preview@1': 8, 'actions@1': 9, 'select@1': 10,
  'mark@1': 11, 'layout@1': 11,
  'notes@1': 12, 'color@1': 12, 'measure@1': 12,
  'links@2': composedLevel, 'pairs@1': composedLevel, 'calculator@1': composedLevel, 'numbers@1': composedLevel,
} as const;
function answerLevel(answer: Answer) {
  // 追加视图不改旧槽的编码，旧版仍无法解析这一问。
  return answer.views.length > 1 ? composedLevel : level[answer.slots[0].codec];
}
export function answerMinimum(answer: Answer) {
  return versions[answerLevel(answer)];
}

// 单元制包、整册重建和家庭安装共用。旧题可以和新版同册，不能只看遇到的第一格。
export function packAnswerMinimum(packs: readonly ZonePack[]) {
  let highest = -1;
  function visit(q: PackedZone) {
    const a = q.teacher?.activity;
    if (a?.layout === 'mathLesson') for (const part of a.parts) {
      if (part.sheet) highest = versions.length - 1;
      if (part.answer) highest = Math.max(highest, answerLevel(part.answer));
    }
    q.children?.forEach(visit);
  }
  for (const pack of packs) for (const page of pack.content.pages) page.zones.forEach(visit);
  return highest < 0 ? undefined : versions[highest];
}

// 旧制稿提交重建时仍从这里判断是否使用第一批通用格。
export function usesAnswerProtocol(pack: ZonePack): boolean {
  return packAnswerMinimum([pack]) !== undefined;
}

export { AnswerBasesSchema, AnswerEditSchema, type AnswerBases, type AnswerEdit } from './book-answer-edit.ts';
