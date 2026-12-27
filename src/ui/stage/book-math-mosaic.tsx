/**
 * 拼板跟学从左边的板移到方格。独立作答从空格或书上原有的两块开始。
 * 先选板和朝向，再在方格定位，外框的定位点在预览里标出，重摆无需重新转写答案。
 */
import { useState } from 'react';
import type { Point } from '../../schema/book-lesson-story.ts';
import { mat,mosaicPlot,mosaicSteps,stampNames,tileContour,tileExtent,tileInk,tileRead,tileShape,
  type Mosaic,type MosaicField,type Stamp } from '../../schema/book-math-mosaic.ts';
import { along } from '../../schema/book-math-straight.ts';
import { DotBoard } from './book-math-points.tsx';
import './book-math-mosaic.css';
type Kit=Mosaic['kit'];
const tan=['#fc9a52','#6cd0a4','#f77c77','#ef9ecc','#71b9ee','#f7da6d','#bba3e4'];
const blocks=['#79b4e9','#ed837f','#ffa892','#65c68f','#f7d14b'];
const line='#1f425a',blue='#08789b';
const xy=([x,y]:Point,[u,v]:Point,p:number):Point=>[x+u*p,y+v*p];
function Shape({kit,s,origin,pitch,opacity=1}:{kit:Kit;s:Stamp;origin:Point;pitch:number;opacity?:number}) {
  const faces=tileShape(kit,s);
  // 同色板相接时，格内分界用细线，板的外沿留粗线。
  const edges=faces.flatMap(ps=>ps.map((p,i)=>[p,ps[(i+1)%ps.length]]));
  const boundary=faces.length===1?[]:edges.filter(([a,b])=>!edges.some(([p,q])=>p.join()===b.join()&&q.join()===a.join()));
  return <g opacity={opacity}>
    {faces.map((ps,i)=><polygon key={i} points={ps.map(p=>xy(origin,p,pitch).join()).join(' ')}
      fill={(kit==='七巧板'?tan:blocks)[s[0]]} stroke={line} strokeLinejoin="round"
      strokeWidth={faces.length===1?Math.max(1.6,pitch*.04):1}/>)}
    {boundary.length>0 && <path d={boundary.map(([a,b])=>'M'+xy(origin,a,pitch).join()+'L'+xy(origin,b,pitch).join()).join(' ')}
      fill="none" stroke={line} strokeLinecap="round" strokeWidth={Math.max(2.5,pitch*.068)}/>}
  </g>;
}
function Mat({kit,origin,pitch,tiles}:{kit:Kit;origin:Point;pitch:number;tiles:Stamp[]}) {
  const {width:w,height:h,given}=mat(kit),[x,y]=origin;
  return <>
    <rect x={x} y={y} width={w*pitch} height={h*pitch} stroke={blue} fill="#fffef8" strokeWidth="3"/>
    {Array.from({length:w-1},(_,i)=><path key={'a'+i} d={'M'+(x+(i+1)*pitch)+' '+y+'v'+(pitch*h)} fill="none" stroke="#abc3d1" strokeWidth="1.5"/>)}
    {Array.from({length:h-1},(_,i)=><path key={'b'+i} d={'M'+x+' '+(y+(i+1)*pitch)+'h'+(pitch*w)} fill="none" stroke="#abc3d1" strokeWidth="1.5"/>)}
    {[...given,...tiles].map((s,i)=><Shape {...{kit,s,origin,pitch}} key={i} opacity={i<given.length?1:.83}/>)}
  </>;
}
export function MosaicPicture({tool:t,step,fraction}:{tool:Mosaic;step:number;fraction:number}){
  const {kit}=t, {pitch,origin,start,end}=mosaicPlot(kit), ss=mosaicSteps(t);
  const active=ss[step], tiles=ss.slice(0,step), c=active?undefined:tileContour(kit,ss).corners;
  const center=active&&along(start,end(active),fraction);
  const [w,h]=active?tileExtent(kit,active):[0,0];
  return <>
    <Mat {...{kit,origin,pitch,tiles}}/>
    {active&&<Shape s={[active[0],active[1],0,0]} kit={kit} pitch={pitch} origin={[center[0]-w*pitch/2,center[1]-h*pitch/2]}/>}
    <text x="147" y="318" fontSize="25" textAnchor="middle" fill={line}>{active?'第 '+(step+1)+' 块':'沿边走一圈'}</text>
    {c && <polygon points={c.map(p=>xy(origin,p,pitch).join()).join(' ')} stroke={blue} strokeWidth="6" strokeLinejoin="round" fill="none"/>}
  </>;
}

function Sample({kit,part,turn=0,mark=false}:{kit:Kit;part:number;turn?:number;mark?:boolean}) {
  const tile:Stamp=[part,turn,0,0],[w,h]=tileExtent(kit,tile);
  const pitch=84/Math.max(w,h),x=55-pitch*w/2,y=55-pitch*h/2;
  return <svg viewBox="0 0 110 110" aria-hidden="true">
    <Shape s={tile} kit={kit} pitch={pitch} origin={[x,y]}/>
    {mark && <>
      <rect x={x} y={y} width={pitch*w} height={pitch*h} fill="none" stroke={line} strokeWidth="2" strokeDasharray="5 4"/>
      <circle cx={x+pitch/2} cy={y+pitch/2} r="6" fill={line} stroke="white" strokeWidth="2"/>
    </>}
  </svg>;
}

export function MosaicPaper({blank:{label,kit},id,ink,disabled,onChange}:{blank:MosaicField;id:string;ink:Point[][];
  disabled:boolean;onChange(p:Point[][]):void}){
  const [part,choose]=useState(0),[turn,rotate]=useState(0);
  const tiles=tileRead(kit,ink)??[], names=stampNames(kit), single=kit==='七巧板';
  const {width,height,count}=mat(kit), stamp:Stamp=[part,turn,0,0], [w,h]=tileExtent(kit,stamp);
  const matches=tiles.find(s=>s[0]===part),full=tiles.length>=count, available=single||!full;
  const points:Point[]=Array.from({length:width*height},(_,i)=>[i%width,Math.floor(i/width)]);
  const pitch=72,pad:Point=[6,6];
  const put=(i:number)=>{
    const [x,y]=points[i];
    if(!available||x+w>width||y+h>height)return;
    const next=single?tiles.filter(s=>s[0]!==part):tiles.slice();
    next.push([part,turn,x,y]);
    onChange(tileInk(next));
    if(single){
      const k=names.findIndex((_,j)=>!next.some(s=>s[0]===j));
      if(k>=0){choose(k);rotate(0);}
    }
  };
  const select=(i:number)=>{
    choose(i);
    rotate(single?tiles.find(s=>s[0]===i)?.[1]??0:0);
  };
  return <div className="bk-mosaic">
    <div data-paper-nav="" className="bk-mosaic-tools">
      {names.length>1 && <>
        <div className="bk-mosaic-tray">{names.map((n,i)=><button type="button" key={i} aria-label={n+'板'} data-part={i}
          aria-pressed={i===part} disabled={disabled} onClick={()=>select(i)}>
          <Sample kit={kit} part={i}/>{n}{single&&tiles.some(s=>s[0]===i)?'·已放':''}
        </button>)}</div>
        <div className="bk-mosaic-turn">
          <Sample kit={kit} part={part} turn={turn} mark/>
          <div className="bk-math-options">
            <button type="button" disabled={disabled} onClick={()=>rotate((turn+1)%4+(turn&4))}>转一下</button>
            <button type="button" disabled={disabled} onClick={()=>rotate(((4-turn)%4+4)%4+(turn&4?0:4))}>翻面</button>
          </div>
        </div>
      </>}
      <p>{names.length===1?'点方格放一块。':'点方格，把小黑点放在那里。黑点在外框左上格。'}{single?'选已放的板可以重新摆。':''}</p>
      <div className="bk-math-options">
        <span>{tiles.length} / {count} 块</span>
        <button type="button" disabled={disabled||!tiles.length} onClick={()=>{
          const last=tiles.at(-1);if(!last)return;
          choose(last[0]);rotate(last[1]);onChange(tileInk(tiles.slice(0,-1)));
        }}>取回一块</button>
        <button type="button" disabled={disabled||!tiles.length} onClick={()=>{choose(0);rotate(0);onChange([]);}}>重摆</button>
      </div>
      {single&&matches&&<button type="button" disabled={disabled} onClick={()=>onChange(tileInk(tiles.filter(s=>s[0]!==part)))}>收回{names[part]}板</button>}
    </div>
    <DotBoard id={id} label={label} width={width*pitch+12} height={height*pitch+12} radius={49}
      points={points.map(([x,y])=>xy(pad,[x+.5,y+.5],pitch))} disabled={disabled||!available}
      name={i=>'第'+(points[i][1]+1)+'行第'+(points[i][0]+1)+'列'} select={put}>
      <Mat {...{kit,tiles,pitch}} origin={pad}/>
      {!disabled&&available&&<g data-paper-nav="">{points.map(([x,y],i)=>x+w<=width&&y+h<=height&&
        <circle key={i} cx={pad[0]+(x+.5)*pitch} cy={pad[1]+(y+.5)*pitch} r="3.6" stroke="#fff" strokeWidth="1.2" fill="#345970"/>)}</g>}
    </DotBoard>
  </div>;
}
