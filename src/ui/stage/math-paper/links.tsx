/** 连线格保留两端图片和图上坐标。没有连线格的题不载入连线编辑器。 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import { NetworkPaper } from '../book-math-network.tsx';

export function control({ part: { tool }, input: { at, change, disabled } }: Row, id: string, blank: MathBlank) {
  if (blank.kind === 'links') return <NetworkPaper g={blank} pictures={tool.kind === 'cubeViews' ? tool.pictures : undefined}
    id={id} ink={at(id)} disabled={disabled} onChange={ink => change(id, ink)}/>;
}
