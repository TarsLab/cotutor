/** 跟学移动两个乘数，最后才比较。作答只回显孩子选的乘数，保留自己算和判断的机会。 */
import {boundsFor,roundedOptions,type BoundProduct} from '../../schema/book-math-bound-product.ts';
import {mathChoice} from '../../schema/book-math-options.ts';
import type {BookInk} from '../../schema/index.ts';

const direction=(a:number,b:number)=>a===b?'不变':b>a?'往大估':'往小估';
export function BoundProductPicture({tool,step,fraction}:{tool:BoundProduct;step:number;fraction:number}) {
  const {routes,unit}=boundsFor(tool), r=routes[0];
  if (!r) return null;
  const done=step+Number(fraction>=1);
  return <g textAnchor="middle" fill="#234355">
    {[tool.a,tool.b].map((n,i)=>{
      const v=i?r.y:r.x, lit=i===step;
      return <g key={i} transform={'translate('+(i?571:226)+' 0)'}>
        <rect x="-139" y="15" width="278" height="113" rx="18" fill={lit?'#ffefd4':'#edf5f5'}
          stroke={lit?'#a95b1a':'none'} strokeWidth="3"/>
        <text y="66" fontSize="42">{n}{done>i?' → '+v:''}</text>
        <text y="109" fontSize="25" fill="#166953">{done>i?direction(n,v):'怎么估'}</text>
      </g>;
    })}
    <text x="400" y="85" fontSize="43">×</text>
    {done>=2&&<text x="400" y="201" fontSize="40" fill="#0a645b">{r.x} × {r.y} ＝ {done>=3?r.v:'？'}</text>}
    <rect x="49" y="235" width="702" height="92" rx="20" fill="#f6f2e8"/>
    <text x="400" y="294" fontSize="36" fill="#894415">{done<4?'和 '+tool.limit+' '+unit+' 比一比':
      '实际积 '+(r.high?'＜':'＞')+' '+r.v+(r.v===tool.limit?'':(r.high?' ＜ ':' ＞ ')+tool.limit)+'　'+r.answer}</text>
  </g>;
}

type Ink=BookInk['ink'];
export function BoundPreview({tool,first,second}:{tool:BoundProduct;first:Ink;second:Ink}) {
  const x=mathChoice(first,roundedOptions(tool.a).map(String)), y=mathChoice(second,roundedOptions(tool.b).map(String));
  return <div className="bk-bound" data-paper-nav="" aria-live="polite">
    <span>{tool.a} × {tool.b}</span><span>→</span>
    <strong>{x??'□'} × {y??'□'}</strong>
  </div>;
}
