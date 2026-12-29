/** 只有名单问需要逐个摆姓名。与合圈预览共用圈框，不把名单按钮带进预览。 */
import { useState } from 'react';
import { memberPlaces, moveMember, type Members, type Venn } from '../../schema/book-math-venn.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { VennLabels } from './book-math-venn.tsx';

export function MembersPaper({blank,id,ink,disabled,onChange,tool:t}:{blank:Members;id:string;ink:Point[][];
  disabled:boolean;onChange(p:Point[][]):void;tool:Venn}){
  const [place,select]=useState(0);
  const groups=memberPlaces(blank,ink)??[[],[],[]];
  const labels=['只在'+t.a,'两项都有','只在'+t.b];
  return <div className="bk-venn">
    <div data-paper-nav="">
      <p>先选放在哪儿，再点姓名。同一个人只放一回。换位置再点可移动，在原位置再点可取回。</p>
      <div role="group" aria-label="放在哪儿" className="bk-math-options">
        {labels.map((v,i)=><button type="button" key={i} disabled={disabled} aria-pressed={place===i} onClick={()=>select(i)}>{v}</button>)}
      </div>
      {[blank.left,blank.right].map((row,k)=><div key={k} className="bk-venn-list" role="group" aria-label={k?t.b:t.a}>
        <strong>{k?t.b:t.a}</strong>
        {row.map(name=>{
          const where=groups.findIndex(g=>g.includes(name));
          return <button key={name} type="button" aria-pressed={where>=0} disabled={disabled} data-region={where}
            onClick={()=>onChange(moveMember(blank,ink,name,place))}>{name}
            {where>=0&&<small>{['左','中','右'][where]}</small>}
          </button>;
        })}
      </div>)}
    </div>
    <svg data-paper-cell={id} viewBox="0 0 800 340" role="img" aria-label={blank.label}>
      <VennLabels a={t.a} b={t.b} groups={groups}/>
    </svg>
    <div className="bk-math-options" data-paper-nav="">
      <button type="button" disabled={!ink.length||disabled} onClick={()=>onChange([])}>全部取回</button>
    </div>
  </div>;
}
