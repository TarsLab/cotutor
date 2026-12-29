/**
 * 填绘控件按本卷实际出现的格加载。两处涂色可以共用控件代码，但各自取笔、落笔和选色。
 * 布局名只选画板，不能按位置猜哪一格是图。手写、选择和分数线沿用原来的显示与交卷方式。
 */
import type { ReactNode } from 'react';
import type { MathBlank, MathTool } from '../../../../schema/book-lesson-part.ts';
import { shapeEntries, type ShapeLayout } from '../../../../schema/legacy-math/shapes.ts';
import { paperFeatures, shapeNames } from '../features.ts';
import type { Row } from './types.ts';

type Ink = ReturnType<Row['input']['at']>;
type Props = { id: string; ink: Ink; disabled: boolean; onChange(ink: Ink): void };
type Draw = (props: Props, blank: MathBlank, tool: MathTool) => ReactNode;

const boards = paperFeatures<ShapeLayout, Draw>({
  fraction: async () => {
    const { ShadePaper } = await import('../shade.tsx');
    return (props, blank) => blank.kind === 'shade' && <ShadePaper {...props} blank={blank}/>;
  },
  straight: async () => {
    const { TracePaper } = await import('../straight.tsx');
    return (props, _, tool) => tool.kind === 'straight' && <TracePaper {...props} tool={tool}/>;
  },
  angle: async () => {
    const { AnglePaper } = await import('../angle-paper.tsx');
    return (props, field) => field.kind === 'angles' && <AnglePaper {...props} field={field}/>;
  },
  corners: async () => {
    const { TagsPaper } = await import('../corners.tsx');
    return (props, field, tool) => tool.kind === 'corners' && field.kind === 'tags' &&
      <TagsPaper {...props} tool={tool} field={field}/>;
  },
  snip: async () => {
    const { CutPaper } = await import('../snip.tsx');
    return props => <CutPaper {...props}/>;
  },
  wall: async () => {
    const { WallPaper } = await import('../wall.tsx');
    return (props, field) => field.kind === 'bricks' && <WallPaper {...props} field={field}/>;
  },
  polygon: async () => {
    const { OutlinePaper } = await import('../polygon.tsx');
    return (props, blank) => blank.kind === 'outline' && <OutlinePaper {...props} blank={blank}/>;
  },
  mosaic: async () => {
    const { MosaicPaper } = await import('../mosaic.tsx');
    return (props, blank) => blank.kind === 'mosaicTiles' && <MosaicPaper {...props} blank={blank}/>;
  },
  border: async () => {
    const { BorderPaper } = await import('../border.tsx');
    return (props, blank) => blank.kind === 'paint' && <BorderPaper {...props} blank={blank}/>;
  },
  partition: async () => {
    const { DividersPaper } = await import('../partition.tsx');
    return (props, blank) => blank.kind === 'dividers' && <DividersPaper {...props} blank={blank}/>;
  },
}, shapeNames);
export const { ready, preload } = boards;

export function control({ part, input: { at, change, disabled } }: Row, id: string, blank: MathBlank) {
  const [layout] = shapeNames(part);
  if (!layout || blank.kind !== shapeEntries[layout]) return;
  const draw = boards.loaded.get(layout)!;
  return draw({ id, disabled, ink: at(id), onChange: ink => change(id, ink) }, blank, part.tool);
}
