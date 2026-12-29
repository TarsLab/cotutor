/**
 * 混排卷与通用答卷用同一套按需加载。只缓存控件模块，原笔和手势留给当次打开的答卷。
 * 等齐所需模块才挂载，加载失败可重开再试。整册排版探针不传小问，预取全部入口。
 */
import { longPairs } from '../../../schema/legacy-math/network.ts';
import { drawingLayouts, type DrawingLayout } from '../../../schema/legacy-math/drawing.ts';
import { shapeLayout, type ShapeLayout } from '../../../schema/legacy-math/shapes.ts';
import { tableLayouts, type TableLayout } from '../../../schema/legacy-math/table.ts';
import { previewLayout, type PreviewLayout } from '../../../schema/legacy-math/preview.ts';
import { markTool, type MarkLayout } from '../../../schema/legacy-math/marks.ts';
import { layoutTool, type FieldLayout } from '../../../schema/legacy-math/layout.ts';
import { noteTool, type NoteLayout } from '../../../schema/legacy-math/notes.ts';
import { colorTool, type ColorLayout } from '../../../schema/legacy-math/color.ts';
import { measureTool, type MeasureLayout } from '../../../schema/legacy-math/measure.ts';
import { selectTool, type SelectLayout } from '../../../schema/legacy-math/select.ts';
import { actionTool, type ActionLayout } from '../../../schema/legacy-math/actions.ts';
import type { MathPart } from '../../../schema/book-lesson-part.ts';
import type { Answer } from '../../../schema/book-answer.ts';
import type { BookInk } from '../../../schema/index.ts';
import type { Feature } from './controls/types.ts';

export const answerViews = (part: MathPart) => part.answer?.views.map(v => v.kind) ?? [];

// 已声明的问只按视图加载。积木连线有旧稿需要同卷画板，新稿改用配对时不再加载。
export function drawingNames({ answer, blanks, tool }: MathPart): DrawingLayout[] {
  if (!blanks.length) return [];
  const view = answer?.views[0];
  if (view) return view.kind === 'drawing' ? [view.layout] : [];
  const layout = drawingLayouts.find(kind => kind === tool.kind);
  return layout ? [layout] : [];
}

// 同一题面也有纯手写问。填绘控件跟着实际的格加载，分数线、旁边的手写格和选项仍由卷面提供。
export function shapeNames({ answer, blanks, tool }: MathPart): ShapeLayout[] {
  if (!blanks.length) return [];
  const view = answer?.views[0];
  if (view) return view.kind === 'shapes' ? [view.layout] : [];
  const layout = shapeLayout(tool, blanks);
  return layout ? [layout] : [];
}

// 只有把实际投掷记录画成图的问，需要同时加载两件控件。只掷骰子和只读点数不取图表。
export function tableNames({ answer, blanks, tool }: MathPart): TableLayout[] {
  if (!blanks.length) return [];
  const view = answer?.views[0];
  if (view && view.kind !== 'table') return [];
  const layout = view?.layout ?? tableLayouts.find(k => k === tool.kind);
  if (!layout) return [];
  return layout === 'diceTrial' && tool.kind === layout && tool.mode === '画图' ? [layout, 'barChart'] : [layout];
}

// 同题的前两问可以只选数，合并两个整数圈时才用到预览。新版按声明，旧版按题面和原格选。
export function previewNames({ answer, blanks, tool }: MathPart): PreviewLayout[] {
  if (!blanks.length) return [];
  const view = answer?.views[0];
  if (view) return view.kind === 'preview' ? [view.layout] : [];
  const layout = previewLayout(tool, blanks);
  return layout ? [layout] : [];
}

export const widePreview = (kind: PreviewLayout) => kind !== 'fold' && kind !== 'surveyProduct';

// 分一分才要移瓶子。其他平均数题继续只填数，百数表的字母题也保留试圈。
export function actionNames({ answer, blanks, tool }: MathPart): ActionLayout[] {
  if (!blanks.length) return [];
  const view = answer?.views[0];
  if (view) return view.kind === 'actions' ? [view.layout] : [];
  const layout = actionTool(tool);
  return layout ? [layout] : [];
}

// 校园图和方向盘只在首格是选择时联动。已声明的问按视图选控件，不从题面补载。
export function selectNames({ answer, blanks, tool }: MathPart): SelectLayout[] {
  if (!blanks.length) return [];
  const view = answer?.views[0];
  if (view) return view.kind === 'select' ? [view.layout] : [];
  const layout = selectTool(tool, blanks);
  return layout ? [layout] : [];
}

// 同一题面可以在其他问展示预览或独立试做。只有当前问的答格需要时才取标记或排版。
export function markNames({ answer, blanks, tool }: MathPart): MarkLayout[] {
  if (!blanks.length) return [];
  const view = answer?.views[0];
  if (view) return view.kind === 'mark' ? [view.layout] : [];
  const layout = markTool(tool, blanks);
  return layout ? [layout] : [];
}

export function layoutNames({ answer, blanks, tool }: MathPart): FieldLayout[] {
  if (!blanks.length) return [];
  const view = answer?.views[0];
  if (view) return view.kind === 'layout' ? [view.layout] : [];
  const layout = layoutTool(tool, blanks);
  return layout ? [layout] : [];
}

export function noteNames({ answer, blanks, tool }: MathPart): NoteLayout[] {
  if (!blanks.length) return [];
  const view = answer?.views[0];
  if (view) return view.kind === 'notes' ? [view.layout] : [];
  const layout = noteTool(tool, blanks);
  return layout ? [layout] : [];
}

export function colorNames({ answer, blanks, tool }: MathPart): ColorLayout[] {
  if (!blanks.length) return [];
  const view = answer?.views[0];
  if (view) return view.kind === 'color' ? [view.layout] : [];
  const layout = colorTool(tool, blanks);
  return layout ? [layout] : [];
}

// 周长题只在移取线段时再开图尺。旧卷量角器仍供画射线，读数时可以由随书试做替换。
export function measureNames({ answer, blanks, tool, instrument }: MathPart): (MeasureLayout | 'protractor')[] {
  if (!blanks.length) return [];
  const view = answer?.views[0];
  if (view && view.kind !== 'measure') return [];
  if (!view && tool.kind === 'protractor')
    return blanks[0].kind !== 'ray' && instrument?.modes.some(m => m === 'paper') ? [] : ['protractor'];
  const layout = view?.layout ?? measureTool(tool, blanks);
  if (!layout) return [];
  return layout === 'perimeter' && tool.kind === layout && tool.mode === '移取' ? [layout, 'ruler'] : [layout];
}

// 跟学教具可以没有试做。答卷上的独立控件、选项和键盘仍要避开页边的浮动按钮。
export function controlSideRoom({ answer, tool, instrument, blanks }: MathPart) {
  // 竖式和图形填绘保持原卷宽度。宽竖式、点阵轮廓或带选项的行需要给工具按钮留边。
  const view = answer?.views[0];
  if (view?.kind === 'shapes') {
    if (view.layout === 'polygon') return true;
  } else if (view?.kind === 'preview') {
    if (widePreview(view.layout)) return true;
  } else if (view?.kind === 'network') {
    if (view.layout === 'pairSeries' || blanks.some(b => b.kind === 'links' && (longPairs(b) || b.rule === 'match' && b.unique))) return true;
  } else if (view?.kind === 'numbers') {
    if (view.layout === 'rental' || view.layout === 'venn' || view.layout === 'integerRings') return true;
  } else if (view && view.kind !== 'measure' && view.kind !== 'pairs' &&
      (view.kind !== 'columns' || wideColumn(view.layout))) return true;
  return tool.kind === 'instrument' || !!instrument?.modes.some(m => m === 'paper') ||
    blanks.some(b => b.kind === 'choice' || b.kind === 'decimalKeys' || b.kind === 'letterKeys');
}

export const wideColumn = (kind: MathPart['tool']['kind']) =>
  kind === 'productPuzzle' || kind === 'lattice' || kind === 'longProduct';

// 控件仅收到本格公开声明和原笔。保存中间状态与判断是否交卷分开。
export interface AnswerProps {
  id: string;
  slot: Answer['slots'][0];
  view: Answer['views'][0];
  ink: BookInk['ink'];
  disabled: boolean;
  edit?(): void;
  change(ink: BookInk['ink']): void;
}
// 单格控件负责自己的原笔。整行控件共用宿主的格、草稿和进位区，可以只接管排版。
export type AnswerControl = Pick<Feature, 'digit' | 'draft'> & {
  complete?(ink: BookInk['ink'], slot: AnswerProps['slot']): boolean;
} & ({ Control: (props: AnswerProps) => React.ReactNode } |
  Pick<Feature, 'crop' | 'before' | 'after' | 'cell' | 'fields' | 'control'> &
    (Required<Pick<Feature, 'fields'>> | Required<Pick<Feature, 'control'>> | Required<Pick<Feature, 'cell'>>));

// 作图入口还有按题面选择的画板。即使父模块已缓存，切卷也要检查本次所需的子模块。
interface Children {
  ready(parts: MathPart[]): boolean;
  preload(parts?: MathPart[]): Promise<void>;
}
function hasChildren(module: unknown): module is Children {
  return !!module && typeof module === 'object' && 'ready' in module && 'preload' in module;
}

export function paperFeatures<K extends string, T>(modules: Record<K, () => Promise<T>>, names: (part: MathPart) => K[]) {
  const loaded = new Map<K, T>();
  function ready(parts: MathPart[]) {
    return [...new Set(parts.flatMap(names))].every(key => {
      const mod = loaded.get(key);
      return mod !== undefined && (!hasChildren(mod) || mod.ready(parts));
    });
  }
  async function preload(parts?: MathPart[]) {
    const keys = parts ? new Set(parts.flatMap(names)) : Object.keys(modules) as K[];
    await Promise.all([...keys].map(async key => {
      const mod = loaded.get(key) ?? await modules[key]();
      if (hasChildren(mod)) await mod.preload(parts);
      loaded.set(key, mod);
    }));
  }
  return { ready, preload, loaded };
}
