/**
 * 单式、复式和横向条形图共用零线。拖条用图内坐标反推读数，小屏也可逐格或逐个微调。
 * 课堂调查没有标准数据，图记在孩子的摆放稿里。给定数据的图按图例顺序交卷，预印直条不会被改动。
 */
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { barInk, barValues, chartFocus, chartGeometry, chartSlots, adjustBar, topOfChart, type BarChart } from '../../schema/book-math-bar-chart.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import './book-math-bar-chart.css';

const fill={红:'#f4aaa4',蓝:'#85bce3',绿:'#6fd1b1',棕:'#d8c09d',紫:'#aa9bdc',橙:'#f5a272'}, edge={红:'#ac4236',蓝:'#255e93',绿:'#0f735d',棕:'#845327',紫:'#5a4397',橙:'#99431a'};
const ink='#183c50';
type Values=(number|undefined)[];
type GraphProps={tool:BarChart;values:Values;lab?:boolean;focus?:number;active?:number;progress?:number;mask?:number};

function Graph({tool:t,values,lab,focus,active,progress=1,mask}:GraphProps){
  const {left,right,bottom,top,h,breadth,span,axis,group,center,ticks}=chartGeometry(t,lab);
  const multiple=t.series.length>1, size=lab?21:17;
  const stride=Math.ceil(t.ticks/(lab?18:12));
  const dense=span<41 && multiple;
  return <g textAnchor="middle" fill={ink} fontFamily="system-ui,sans-serif" fontWeight="500" fontSize={size}>
    <text x={20} y={32} fontWeight="650" textAnchor="start">单位 · {t.unit}</text>
    {t.series.map((s,j)=>{
      const pitch=lab?133:142, x=left+(right-left)/2+(j-(t.series.length-1)*.5)*pitch;
      return <g key={s.name} transform={'translate('+x+' 26)'} opacity={mask===undefined || mask===j?1:.24}>
        <rect x={-54} y={-10} width={22} height={15} rx="2" fill={fill[s.color]} stroke={edge[s.color]}/>
        <text x={-24} textAnchor="start" y={5} fontSize={s.name.length>5?15:size}>{s.name}</text>
      </g>;
    })}
    {focus!==undefined && <rect x={h?left:group(focus)-breadth/2} y={h?group(focus)-breadth/2:top}
      width={h?right-left:breadth} height={h?breadth:bottom-top} fill="#fff3cc"/>}
    {ticks.map((mark,i)=>{
      const pos=axis(mark),show=i%stride===0||i===ticks.length-1&&i%stride>stride*.7;
      return <g key={i}>
        <path d={h?'M'+pos+' '+top+'V'+bottom:'M'+left+' '+pos+'H'+right}
          stroke={i?'#a6c9d5':ink} strokeWidth={i?1.25:2.2}/>
        {show && <text x={h?pos:left-10} y={h?bottom+29:pos+6} textAnchor={h?'middle':'end'}
          fontSize={lab?18:t.ticks>10?14:16}>{mark}</text>}
      </g>;
    })}
    <path d={'M'+left+' '+top+'V'+bottom+'H'+right} fill="none" stroke={ink} strokeWidth="2"/>
    {t.skipTo&&<g transform={'translate('+left+' '+(bottom+axis(t.skipTo))/2+')'}>
      <path d="M0 -8V8" stroke="white" strokeWidth="5"/>
      <path d="M0 -9L-6 -5L6 0L-6 5L0 9" fill="none" stroke={ink} strokeWidth="2"/>
    </g>}
    {t.items.map((label,i)=><text key={label} x={h?left-12:group(i)} textAnchor={h?'end':'middle'}
      y={h?group(i)+5:bottom+31} fontWeight={i===focus?700:500}
      fontSize={Math.min(size,(h?134:breadth-3)/label.length)}>{label}</text>)}
    {chartSlots(t).map(({i,col,row,given})=>{
      const c=t.series[row].color, v=values[i];
      const pos=axis(0)+(axis(v??0)-axis(0))*(col===focus?progress:1), selected=active===i;
      const w=span*.91,x=h?left:center(i)-w/2,y=h?center(i)-w/2:pos;
      const number=String(v),large=number.length>=5;
      const font=Math.min(lab?21:17,h?18:span*1.6/number.length);
      const inside=!h && large && bottom-pos>font*2;
      const labelY=h?center(i)+font*.3:inside?pos+font+4:pos-7;
      return <g key={i} opacity={mask===undefined || mask===row?1:.18} data-bar={i}>
        {selected && <path d={h?'M'+pos+' '+top+'V'+bottom:'M'+left+' '+pos+'H'+right}
          stroke={edge[c]} strokeDasharray="5 5" strokeWidth="2"/>}
        {v!==undefined && <rect x={x} y={y} width={h?Math.max(.8,pos-left):w}
          height={h?w:Math.max(.8,bottom-pos)} fill={fill[c]} stroke={edge[c]} strokeWidth={selected?3:1.5}/>}
        {lab && v===undefined && t.ask!=='调查' && <circle cx={h?left:center(i)} cy={h?center(i):bottom}
          fill="#fff" stroke={edge[c]} strokeWidth={selected?4:2} r={Math.min(w/3,9)}/>}
        {v!==undefined && (!dense || !large || selected || inside) && (focus!==col || progress>=.94) &&
          <text x={h?pos+6:center(i)} y={labelY} fontSize={font} textAnchor={h?'start':'middle'}
            stroke={inside?fill[c]:'#fff'} strokeWidth="3" paintOrder="stroke" fill={ink} fontWeight="650">{v}</text>}
        {given && lab && <path d={h?'M'+(left+4)+' '+y+'v'+w:'M'+x+' '+(bottom-4)+'h'+w}
          fill="none" stroke={edge[c]} strokeWidth="4" strokeDasharray="5 4"/>}
      </g>;
    })}
  </g>;
}

export function BarChartPicture({tool:t,step,fraction}:{tool:BarChart;step:number;fraction:number}){
  if(t.ask==='查表'&&t.catalog){
    const focus=t.series[Math.floor((step-1)/2)];
    return <g textAnchor="middle" fill={ink} fontSize={26}>
      <text x="400" y="40" fontSize="31">主名录 · 按批次查项目数</text>
      {t.catalog.map((f,i)=><g key={i} transform={'translate('+(243+314*i)+' 0)'}>
        <text y="78">{f.batch}（{f.year} 年）</text>
        {f.rows.map(([name,n],j)=>{
          const active=step>0&&(step-1)%2===i&&name===focus?.name;
          return <g key={name} transform={'translate(0 '+(106+j*46)+')'}>
            <rect x="-143" y="-20" width="286" height="42" rx="5" fill={active?'#ffe39a':'#e4f0f3'}/>
            <text x="-128" y="10" textAnchor="start" fontSize={Math.min(26,162/name.length)}>{name}</text>
            <text x="124" y="10" textAnchor="end">{n} 项</text>
          </g>;
        })}
      </g>)}
    </g>;
  }
  const order=chartFocus(t), i=step-(t.series.length>1?3:2), focus=order[i], build=t.ask==='作图';
  const values=chartSlots(t).map(s=>!build||s.given||order.indexOf(s.col)<=i?s.value:undefined);
  return <Graph tool={t} values={values} focus={focus} progress={build?fraction:1} mask={i>=0?t.row:undefined}/>;
}

export function CatalogLab({tool:t}:{tool:BarChart}){
  const [batch,open]=useState<number>(),[section,choose]=useState<1|2>(1);
  const sheet=batch===undefined?undefined:t.catalog?.[batch];
  return <div className="bk-catalog" data-paper-nav>
    <div>国家级非遗代表性项目名录 · 节选</div>
    <div className="bk-math-options">{t.catalog?.map((f,i)=><button key={i} type="button" aria-pressed={batch===i}
      onClick={()=>{open(i===batch?undefined:i);choose(1);}}>{f.batch}（{f.year} 年）</button>)}</div>
    {sheet&&<>
      <div>{sheet.reference}</div>
      <div className="bk-math-options">{(['主名录','扩展项目'] as const).map((s,i)=>
        <button key={s} type="button" aria-pressed={section===i+1} onClick={()=>choose(i===0?1:2)}>{s}</button>)}</div>
      <table><tbody>{sheet.rows.map(r=><tr key={r[0]}><th scope="row">{r[0]}</th><td>{r[section]} 项</td></tr>)}</tbody></table>
    </>}
  </div>;
}

type Props={copied?:(string|undefined)[];source?:{index:number;tool:BarChart};groups:string[][];tool:BarChart;id:string;paper:string;disabled:boolean;at(k:string):Point[][];
  change(k:string,ink:Point[][]):void;note(k:string,ink:Point[][]):void};
export function BarChartLab({tool:t,id,paper,disabled,at,change,note,source,groups,copied}:Props) {
  const survey=t.ask==='调查',draw=t.ask==='作图',editable=draw||survey;
  const slots=chartSlots(t),free=slots.filter(s=>!s.given);
  const [active,select]=useState(free[0].i),[mask,filter]=useState<number>(),[scale,resize]=useState(t.step);
  const [ghost,preview]=useState<{i:number;v:number}>();
  const drag=useRef<{id:number;i:number}|null>(null);
  const max=survey?999:topOfChart(t), set=free.map(s=>s.i);
  const saved=barValues(free.length,max,at(survey?paper:id))??[];
  const earlier=source && chartSlots(source.tool);
  const copy=source && earlier && barValues(earlier.filter(a=>!a.given).length,topOfChart(source.tool),at(groups[source.index][0]));
  let k=0;
  const values=earlier?earlier.map(a=>a.given?a.value:copy?.[k++]):
    slots.map(s=>s.given||!editable?s.value:ghost?.i===s.i?ghost.v:saved[set.indexOf(s.i)]);
  const bar=slots[active],v=values[active], given=bar.given;
  let line=scale;
  if(survey) while(line*t.ticks<Math.max(...values.map(n=>n??0))) line*=2;
  const chart={...t,step:line,ticks:survey||t.skipTo?t.ticks:topOfChart(t)/line};
  const {h,width,height,top,bottom,left,length,center,read}=chartGeometry(chart,true);
  const [zoom,enlarge]=useState(false);
  const windowRef=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const el=windowRef.current;
    if(!el||!zoom) return;
    const svg=el.querySelector('svg')!,matrix=svg.getScreenCTM();
    if(!matrix) return;
    const g=chartGeometry(t,true),pos=g.at(active,values[active]??0);
    const x=new DOMPoint(...pos).matrixTransform(matrix).x;
    el.scrollLeft+=x-el.getBoundingClientRect().left-el.clientWidth/2;
  },[zoom,active,t]);
  const write=(i:number,n?:number)=>{
    if(disabled||!editable||!set.includes(i))return;
    const updated=Array.from({length:free.length},(_,j)=>set[j]===i?n:saved[j]);
    if(survey) note(paper,barInk(updated)); else change(id,barInk(updated));
  };
  const locate=(e:PointerEvent<SVGSVGElement>)=>{
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    const dist=(i:number)=>Math.abs((h?pt.y:pt.x)-center(i));
    const index=slots.reduce((a,s)=>dist(s.i)<dist(a)?s.i:a,0);
    const ratio=(h?pt.x-left:bottom-pt.y)/length;
    return {index,value:Math.min(max,read(ratio)),legend:pt.y<top-14};
  };
  const start=(e:PointerEvent<SVGSVGElement>)=>{
    if(disabled || e.button!==0 || drag.current) return;
    const {index,value,legend}=locate(e);
    if(legend || zoom) return;
    select(index);
    if(editable && !slots[index].given){
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current={id:e.pointerId,i:index};preview({i:index,v:value});
    }
  };
  const adjust=(e:PointerEvent<SVGSVGElement>,end=false)=>{
    if(!drag.current || drag.current.id!==e.pointerId) return;
    const {i}=drag.current,{value}=locate(e);
    if(end){drag.current=null;preview(undefined);write(i,value);}
    else preview({i,v:value});
  };
  const cap=(d:number)=>adjustBar(chart,v??0,d,max);
  const complete=survey && values.every(n=>n!==undefined);
  const ties=(max:boolean)=>{
    const ns=values.map(n=>n??0), best=(max?Math.max:Math.min)(...ns);
    return t.items.filter((_,i)=>ns[i]===best).join('、');
  };
  return <div className="bk-stat-chart" data-paper-cell={draw?id:undefined}>
    {t.skipTo&&<div>纵轴的折线省略了 0 到 {t.skipTo} 之间的刻度。</div>}
    {source && <div>沿用你在第{source.index+1}问画的图</div>}
    {t.scales && <div className="bk-math-options">
      <span>每格</span>{[t.step,...t.scales].map(x=><button type="button" key={x} aria-pressed={scale===x}
        onClick={()=>resize(x)} disabled={disabled}>{x}{t.unit}</button>)}
    </div>}
    {draw && <div className="bk-chart-source">{copied&&<div>沿用你查到的项目数</div>}{t.series.map((s,r)=><div key={s.name}>
      <b style={{color:edge[s.color]}}>{s.name}</b>{t.items.map((item,j)=><span key={item}>{item} {s.values![j]??copied?.[2*r+j-s.values!.length]??'□'}</span>)}
    </div>)}</div>}
    <div ref={windowRef} className="bk-chart-window" data-zoomed={zoom||undefined}>
    <svg viewBox={'0 0 '+width+' '+height} className="bk-chart-board" data-edit={editable||undefined}
      aria-label={h?'横向条形统计图':'纵向条形统计图'} onPointerDown={start}
      onPointerMove={e=>adjust(e)} onPointerUp={e=>adjust(e,true)}
      onLostPointerCapture={e=>{if(drag.current?.id===e.pointerId){preview(undefined);drag.current=null;}}}>
      <Graph tool={chart} values={values} lab active={active} focus={bar.col} mask={mask}/>
    </svg>
    </div>
    <div className="bk-math-options bk-chart-zoom">
      <button type="button" aria-pressed={zoom} onClick={()=>enlarge(!zoom)}>{zoom?'看全图':'放大刻度'}</button>
      {zoom && <span>点项目切换位置</span>}
    </div>
    {editable?<div>{zoom?'用下方按钮调整直条':'点图或拖直条，也可选项目调数值'}</div>:t.series.length>1 &&
      <div className="bk-math-options"><span>单看一组</span>{t.series.map((s,j)=>
        <button key={j} disabled={disabled} aria-pressed={j===mask} onClick={()=>filter(j===mask?undefined:j)}>{s.name}</button>)}</div>}
    <div className="bk-math-options bk-chart-select">
      {slots.map((s,i)=><button key={i} type="button" aria-pressed={i===active} disabled={disabled}
        style={{borderBottomColor:edge[t.series[s.row].color]}} onClick={()=>select(i)}>
        {s.item}{t.series.length>1?' · '+s.name:''}
      </button>)}
    </div>
    <div className="bk-chart-read" aria-live="polite">{bar.item} · {bar.name}　
      <b>{v===undefined?'□':v}{t.unit}</b>{given?'（已给）':''}
    </div>
    {editable && !given && <div className="bk-math-options">
      {[-line,-1,1,line].filter((n,i,a)=>a.indexOf(n)===i).map(n=>
        <button key={n} type="button" disabled={disabled || cap(n)===(v??0)}
          onClick={()=>write(active,cap(n))}>{n>0?'＋':'−'}{Math.abs(n)===1?'1':'一格'}</button>)}
      <button disabled={disabled} onClick={()=>write(active,0)}>记 0</button>
      <button disabled={disabled || v===undefined} onClick={()=>write(active)}>清这一条</button>
    </div>}
    {survey && t.series.length===1 && <div className="bk-chart-summary">{complete?
      '合计 '+values.reduce<number>((n,a)=>n+a!,0)+t.unit+' · 最多 '+ties(true)+' · 最少 '+ties(false):
      '按实际调查记录。没有人也要记 0。'}</div>}
  </div>;
}
