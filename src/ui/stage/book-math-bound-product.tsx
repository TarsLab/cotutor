/** 跟学移动两个乘数，最后才比较。作答只回显孩子选的乘数，保留自己算和判断的机会。 */
import type { MathPanel } from './book-math-pen.ts';
import {boundsFor,roundedOptions,type BoundProduct} from '../../schema/book-math-bound-product.ts';
import {mathChoice} from '../../schema/book-math-options.ts';
import type {BookInk} from '../../schema/index.ts';

const direction=(a:number,b:number)=>a===b?'不变':b>a?'往大估':'往小估';
export function BoundProductPicture({ pen, tool, step, fraction }: MathPanel<BoundProduct>) {
  const {routes,unit}=boundsFor(tool), r=routes[0];
  if (!r) return null;
  const done=step+Number(fraction>=1);
  return pen(0, {
    content: [tool.a,tool.b].map((n,i)=>{
        const v=i?r.y:r.x, lit=i===step;
        return pen(1, {
          i, transform: 'translate('+(i?571:226)+' 0)', lit, n, content: done>i?' → '+v:'',
          content2: done>i?direction(n,v):'怎么估',
        });
      }),
    content2: done>=2&&pen(2, { x: r.x, y: r.y, content: done>=3?r.v:'？' }),
    content3: done<4?'和 '+tool.limit+' '+unit+' 比一比':
        '实际积 '+(r.high?'＜':'＞')+' '+r.v+(r.v===tool.limit?'':(r.high?' ＜ ':' ＞ ')+tool.limit)+'　'+r.answer,
  });
}

type Ink=BookInk['ink'];
export function BoundPreview({tool,first,second}:{tool:BoundProduct;first:Ink;second:Ink}) {
  const x=mathChoice(first,roundedOptions(tool.a).map(String)), y=mathChoice(second,roundedOptions(tool.b).map(String));
  return <div className="bk-bound" data-paper-nav="" aria-live="polite">
    <span>{tool.a} × {tool.b}</span><span>→</span>
    <strong>{x??'□'} × {y??'□'}</strong>
  </div>;
}
