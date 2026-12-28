/** 三次作图随堂保留前几问的线段，最后只在原笔上涂格。转动预览不改动笔迹和提交坐标。 */
import {useRef,useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {readGridLines} from '../../schema/book-math-grid-motion.ts';
import {bladeCells,bladeGrid,bladeStages,blades,firstBlade,redSquares,type BladeTurn} from '../../schema/book-math-blade-turn.ts';
import {GridMotionLab} from './book-math-grid-motion.tsx';
import {DotBoard} from './book-math-points.tsx';
const line='#1d597d',active='#ba5d14',red='#e94f58';
const points=Array.from({length:144},(_,k)=>[k%12+.5,Math.floor(k/12)+.5] as Point);
function Grid(){
  return <g stroke="#abc5d2" strokeWidth=".04">
    {Array.from({length:13},(_,i)=><path key={i} d={'M'+i+' 0V12M0 '+i+'H12'}/>)}
  </g>;
}
function Center(){
  return <>
    <circle cx="6" cy="6" r=".18" fill="#b8135a"/>
    <text x="5.53" y="6.77" textAnchor="middle" fill="#172f46" fontSize=".73"
      stroke="white" strokeWidth=".12" paintOrder="stroke">O</text>
  </>;
}
function Fan({segments,paint=[]}:{segments:Point[][];paint?:Point[]}){
  return <>
    {paint.map(([x,y],i)=><rect key={i} x={x} y={y} width="1" height="1" fill={red} stroke={red} strokeWidth=".014"/>)}
    <g strokeWidth=".103" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <polyline points={firstBlade[0].join(' ')} stroke={line}/>
      {segments.map((s,i)=><polyline key={i} points={s.join(' ')} stroke="#167765"/>)}
    </g>
  </>;
}
export function BladeTurnPicture({tool,step,fraction}:{tool:BladeTurn;step:number;fraction:number}){
  const stage=tool.stage,index=bladeStages.indexOf(stage),paint=index===3;
  const p=step+fraction,arc=Math.min(1,Math.max(0,p-2)),i=index===2?1:0,sign=index===1?1:-1;
  const cells=paint?bladeCells.slice(0,p>=3?4:p>=2?1+Math.floor(3*arc):p>=1?1:0).flat():[];
  return <g textAnchor="middle" fill={line}>
    <g transform="translate(400 170) scale(22) translate(-6 -6)">
      <Grid/>
      <g transform={'rotate('+(paint?Math.max(0,p-3)*90:0)+' 6 6)'}>
        <Fan segments={blades.slice(1,index+1).flat()} paint={cells}/>
        {!paint&&p>=1&&<g transform={'rotate('+90*sign*arc+' 6 6)'}>
          <polyline points={blades[i][0].join(' ')} stroke={active} strokeWidth=".14" strokeLinejoin="round" fill="none"/>
          {p>=2&&blades[i][0].slice(1,3).map(([x,y],j)=><circle key={j} cx={x} cy={y} r=".16" fill={active}/>)}
        </g>}
      </g>
      <Center/>
    </g>
    <g fontSize="29">
      <text x="136" y="112">{paint?'给四幅图涂红':'从图'+(i?'②':'①')+'出发'}</text>
      <text x="136" y="181">{paint?'每片3格':'绕点O旋转'}</text>
      <text x="665" y="112">{paint?'转一转':(sign>0?'顺':'逆')+'时针90°'}</text>
      <text x="665" y="181" fill={active}>{paint?'像什么？':'得到图'+stage}</text>
    </g>
  </g>;
}
type Props={
  tool:BladeTurn;group:number;groups:string[][];disabled:boolean;
  at(id:string):Point[][];change(id:string,v:Point[][]):void
};
export function BladeTurnLab({tool,group,groups,disabled,at,change}:Props){
  const index=bladeStages.indexOf(tool.stage),id=groups[group][0],ink=at(id);
  const back=groups.slice(group-index,group).flatMap(([cell])=>readGridLines(bladeGrid,at(cell))??[]);
  if(index<3)return <GridMotionLab tool={{kind:'gridMotion',map:bladeGrid}} id={id} disabled={disabled}
    ink={ink} onChange={v=>change(id,v)} background={back} label={'画图'+tool.stage}/>;
  return <ColorGrid id={id} ink={ink} disabled={disabled} onChange={v=>change(id,v)} back={back}/>;
}
function ColorGrid({id,ink,disabled,onChange,back}:{
  id:string;ink:Point[][];disabled:boolean;onChange(v:Point[][]):void;back:Point[][]
}){
  const [cursor,move]=useState<number>(),spin=useRef<SVGAnimateTransformElement>(null);
  const filled=redSquares(ink)??new Set<number>();
  const toggle=(k:number)=>{
    if(disabled)return;
    const next=new Set(filled);
    if(!next.delete(k))next.add(k);
    onChange([...next].map(i=>[[i%12,Math.floor(i/12)]]));
  };
  const name=(i:number)=>'第'+(Math.floor(i/12)+1)+'行第'+(i%12+1)+'列';
  return <div style={{width:'min(100%,525px)',margin:'auto',textAlign:'center'}}>
    <p data-paper-nav>点小格涂红，再点擦掉。改线段请回上面对应的图。</p>
    <DotBoard label="给四幅图涂红" id={id} width={13} height={13}
      points={points.map(([x,y])=>[x+.5,y+.5])} name={name} radius={.68} disabled={disabled}
      select={k=>cursor===undefined?toggle(k):move(k)} pressed={k=>filled.has(k)}>
      <g transform="translate(.5 .5)">
        <Grid/>
        <g>
          <animateTransform ref={spin} attributeName="transform" type="rotate" begin="indefinite"
            from="0 6 6" to="360 6 6" dur="2s" repeatCount="1"/>
          <Fan segments={back} paint={[...filled].map(k=>[k%12,Math.floor(k/12)])}/>
        </g>
        <Center/>
        {cursor!==undefined&&<rect x={cursor%12} y={Math.floor(cursor/12)} width="1" height="1"
          stroke={active} strokeWidth=".13" fill="none" data-paper-nav/>}
      </g>
    </DotBoard>
    <div className="bk-math-options" data-paper-nav>
      <button type="button" onClick={()=>spin.current?.beginElement()}>转一圈</button>
      <button type="button" disabled={disabled} aria-pressed={cursor!==undefined}
        onClick={()=>move(cursor===undefined?65:undefined)}>方向键</button>
      <button type="button" disabled={disabled||!ink.length} onClick={()=>onChange(ink.slice(0,-1))}>退一格</button>
      <button type="button" disabled={disabled||!ink.length} onClick={()=>onChange([])}>重新涂</button>
    </div>
    {cursor!==undefined&&<div className="bk-math-options" data-paper-nav>
      {[-1,-12,12,1].map((d,i)=><button type="button" key={i} aria-label={'向'+'左上下右'[i]+'一格'}
        disabled={disabled||[cursor%12===0,cursor<12,cursor>=132,cursor%12===11][i]}
        onClick={()=>move(cursor+d)}>{'←↑↓→'[i]}</button>)}
      <button type="button" disabled={disabled} onClick={()=>toggle(cursor)}>{filled.has(cursor)?'擦掉':'涂红'}这一格</button>
    </div>}
  </div>;
}
