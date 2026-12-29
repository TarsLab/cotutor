/** 图的朝向与题面一致，按条件推断时不画可能引入额外特征的样图。勾选直接在原图和类别之间连线。 */
import {triangleTags,type TriangleSort} from '../../schema/book-math-triangle-sort.ts';
import {TriangleFigure} from './book-math-triangle-figure.tsx';
import {along} from '../../schema/book-math-straight.ts';
import {TagLines,type TagProps} from './book-math-tag-lines.tsx';

export const TriangleSortPicture = { triangleTags, TriangleFigure, along };
export function TriangleSortLab({tool,...props}:TagProps&{tool:TriangleSort}){
  const work=triangleTags(tool);
  return <TagLines {...props}>{work.example?
    <svg viewBox="44 45 372 250" aria-label="题中的三角形"><TriangleFigure work={work}/></svg>:
    <span>{String(tool.shape)}</span>}</TagLines>;
}
