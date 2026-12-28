/** 涂色、描线和拼图等直接在格子内完成。原笔归这一个格，不能改同问其他格。 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import { OutlinePaper } from '../book-math-polygon.tsx';
import { MosaicPaper } from '../book-math-mosaic.tsx';
import { BorderPaper } from '../book-math-border.tsx';
import { DividersPaper } from '../book-math-partition.tsx';
import { WallPaper } from '../book-math-wall.tsx';
import { CutPaper } from '../book-math-snip.tsx';
import { TagsPaper } from '../book-math-corners.tsx';
import { AnglePaper } from '../book-math-angle-paper.tsx';
import { TracePaper } from '../book-math-straight.tsx';
import { ShadePaper } from '../book-math-pieces.tsx';

export function control({ part: { tool }, input: { at, change, disabled } }: Row, id: string, blank: MathBlank) {
  const props = { id, disabled, ink: at(id), onChange: (ink: ReturnType<typeof at>) => change(id, ink) };
  switch (blank.kind) {
    case 'bricks': return <WallPaper {...props} field={blank}/>;
    case 'cut': return <CutPaper {...props}/>;
    case 'tags': if (tool.kind === 'corners') return <TagsPaper {...props} tool={tool} field={blank}/>; break;
    case 'angles': return <AnglePaper {...props} field={blank}/>;
    case 'outline': return <OutlinePaper {...props} blank={blank}/>;
    case 'mosaicTiles': return <MosaicPaper {...props} blank={blank}/>;
    case 'paint': return <BorderPaper {...props} blank={blank}/>;
    case 'dividers': return <DividersPaper {...props} blank={blank}/>;
    case 'trace': if (tool.kind === 'straight') return <TracePaper {...props} tool={tool}/>; break;
    case 'shade': return <ShadePaper {...props} blank={blank}/>;
  }
}
