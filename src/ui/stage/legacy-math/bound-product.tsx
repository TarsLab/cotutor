/** 跟学移动两个乘数，最后才比较。作答只回显孩子选的乘数，保留自己算和判断的机会。 */
import {boundsFor,roundedOptions,type BoundProduct} from '../../../schema/legacy-math/bound-product.ts';
import {mathChoice} from '../../../schema/legacy-math/options.ts';
import type {BookInk} from '../../../schema/index.ts';

export const BoundProductPicture = { boundsFor };

type Ink=BookInk['ink'];
export function BoundPreview({tool,first,second}:{tool:BoundProduct;first:Ink;second:Ink}) {
  const x=mathChoice(first,roundedOptions(tool.a).map(String)), y=mathChoice(second,roundedOptions(tool.b).map(String));
  return <div className="bk-bound" data-paper-nav="" aria-live="polite">
    <span>{tool.a} × {tool.b}</span><span>→</span>
    <strong>{x??'□'} × {y??'□'}</strong>
  </div>;
}
