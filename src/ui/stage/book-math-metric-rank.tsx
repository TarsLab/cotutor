/** 点卡入列，也可以在已排好的部分重新调整顺序。操作直接记在答卷，换到另一种屏宽时不靠组件状态复原。 */
import type { MathPanel } from './book-math-pen.ts';
import {rankLabel,rankInk,rankOrder,rankWork,type MetricRank} from '../../schema/book-math-metric-rank.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import './book-math-metric-rank.css';
export function MetricRankPicture({ pen, tool: t, step, fraction }: MathPanel<MetricRank>) {
  const {mixed,y,values,rows}=rankWork(t),k=step-Number(mixed),old=rows(Math.max(0,k)),next=rows(k+1);
  const moving=next[k],h=280/old.length-7;
  return pen(0, {
    content: t.ascending?'从小到大':'从大到小', content2: mixed?'　统一用'+t.to:'',
    content3: [...old.filter(i=>i!==moving),...(moving===undefined?[]:[moving])].map(i=>{
        const a=old.indexOf(i),b=next.indexOf(i);
        const active=i===moving,done=b<k+fraction&&k>=0;
        const dy=y(a+(b-a)*fraction),item=t.items[i],label=rankLabel(item);
        return pen(1, {
          i, transform: 'translate(0 '+dy+')', opacity: !active&&a!==b?1-.86*Math.sin(Math.PI*fraction):1, y: -h/2, h,
          done, content: done&&pen(2, { content: b+1 }), name: item.name, mixed, fontSize: Math.min(34,192/label.length),
          label,
          content2: mixed&&step+fraction>=1&&pen(3, { fontSize: Math.min(30,202/(values[i].length+t.to.length)), content: values[i], to: t.to }),
        });
      }),
  });
}
export function MetricRankLab({tool:t,ink,id,disabled,onChange}:{
  tool:MetricRank;ink:Point[][];id:string;disabled:boolean;onChange(ink:Point[][]):void
}){
  return <RankList {...{id,ink,disabled,onChange}} names={t.items.map(v=>v.name)}
    labels={t.items.map(v=>v.name+'　'+rankLabel(v))} ascending={t.ascending}/>;
}
export function RankList({names,labels,ascending,title,id,ink,disabled,onChange}:{
  names:string[];labels:string[];ascending:boolean;title?:string;
  ink:Point[][];id:string;disabled:boolean;onChange(ink:Point[][]):void;
}){
  const order=rankOrder({names},ink)??[];
  const save=(list:number[])=>onChange(rankInk(list));
  const move=(p:number,d:number)=>{
    const next=order.slice();
    [next[p],next[p+d]]=[next[p+d],next[p]];
    save(next);
  };
  return <div className="bk-metric-rank" data-paper-cell={id} role="group" aria-label={title??"排序"}>
    {title&&<strong>{title}</strong>}
    <div className="bk-math-options" data-paper-nav>{names.map((_,i)=>order.includes(i)?null:
      <button type="button" key={i} disabled={disabled} onClick={()=>save([...order,i])}>{labels[i]}</button>)}</div>
    <p data-paper-nav>{ascending?'从小到大':'从大到小'}，点卡排队。点已排好的卡可移出。</p>
    {order.map((i,p)=><div className="bk-rank-entry" key={i}>
      <span>{p+1}</span>
      <button type="button" disabled={disabled} onClick={()=>save(order.filter(x=>x!==i))}>{labels[i]}</button>
      <button type="button" disabled={disabled||!p} onClick={()=>move(p,-1)} aria-label={names[i]+'前移'}>↑</button>
      <button type="button" disabled={disabled||p===order.length-1} onClick={()=>move(p,1)} aria-label={names[i]+'后移'}>↓</button>
    </div>)}
  </div>;
}
