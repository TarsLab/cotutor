/**
 * 长方形一周用两种颜色分别追踪两组边，铺面从一行到所有行。
 * 试排时保留原有纸片总数，最后一排摆不满也照样显示，留给孩子自己辨认。
 */
import { useState } from 'react';
import { along } from '../../schema/book-math-straight.ts';
import { rectPlot,type Rectangle } from '../../schema/book-math-rectangle.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import './book-math-rectangle.css';

const ink='#204d67',blue='#1267a8',red='#c14a24',teal='#007365';
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const line=(a:Point,b:Point)=>'M'+a.join(' ')+'L'+b.join(' ');
function RectScene({t,stage=0,limit,trial=false}:{t:Rectangle;stage?:number;limit?:number;trial?:boolean}){
  const {vertices:ps,at,grid,pitch}=rectPlot(t), {cols:w,rows:h,side=1,unit}=t;
  const n=w*h,sparse=n>150,partial=limit!==undefined&&limit<n,wall=t.mode==='靠墙',cut=t.mode==='剪方形';
  const tiles=limit??Math.floor(w*clamp(stage)+w*(h-1)*clamp(stage-1)+.0001);
  const shape=(x:number,y:number,a:number,b:number)=>[at(x,y),at(x+a,y),at(x+a,y+b),at(x,y+b)].map(p=>p.join()).join(' ');
  const labels=[w*side+unit,h*side+unit,w*side+unit,h*side+unit];
  const border=(i:number)=>{
    if(t.mode==='面积'||cut||trial)return 0;
    return clamp(stage-(t.mode==='拼摆'?2+(i%2):(grid?2:0)+i));
  };
  const margin=Math.min(...ps.map(p=>p[0]));
  const reference=trial&&t.lab==='铺面'&&side===1&&pitch+20<=margin;
  const canLabel=!trial&&(stage>=2||t.mode!=='拼摆'&&t.lab!=='铺面');
  return <>
    {(!partial||t.lab==='铺面')&&<polygon points={shape(0,0,w,h)} fill="#f2faf7" stroke="#7f9eac" strokeWidth="3"/>}
    {reference&&<g data-tile-reference="">
      <rect x={(margin-pitch)/2} y={150-pitch/2} width={pitch} height={pitch}
        fill="#93ddcc" stroke={teal} strokeWidth={Math.min(2.5,pitch*.05)}/>
      <text x={margin/2} y={184+pitch/2} fontSize="22" textAnchor="middle" fill={ink}>1平方{unit}</text>
    </g>}
    {wall&&<>
      <path d={line(ps[0],ps[1])} stroke="#9d8161" strokeWidth="17"/>
      <path d={line(ps[0],ps[1])} stroke="#f4e0c2" strokeWidth="11" strokeDasharray="31 5"/>
    </>}
    {grid && (sparse?
      <polygon points={shape(0,0,w,h*clamp(stage/2))} fill="#91dacb" stroke={teal} strokeWidth="2"/>:
      Array.from({length:tiles},(_,i)=>{
        const x=i%w,y=Math.floor(i/w);
        return <polygon key={i} points={shape(x,y,1,1)} fill={y%2?'#c5ece5':'#93ddcc'} stroke={teal}
          strokeWidth={Math.min(2.5,pitch*.05)}/>;
      }))}
    {cut&&<>
      <path d={line(at(h,0),at(h,h*clamp(stage-1)))} fill="none" stroke={red} strokeWidth="5" strokeDasharray="8 4"/>
      {stage>=2&&<polygon points={shape(0,0,h,h)} fill="#a7e4d6" stroke={teal} strokeWidth="5"/>}
    </>}
    {ps.map((p,i)=>{
      const q=ps[(i+1)%4],f=border(i),color=wall&&i===0?'#735631':i%2?red:blue;
      const [x,y]=along(p,q,.5);
      const a=x+(i===1?66:i===3?-66:0),b=y+(i===0?-22:i===2?39:9);
      return <g key={i}>
        {f>0&&!(wall&&i===0)&&<path d={line(p,along(p,q,f))} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round"/>}
        {canLabel&&(i===0||i===1||f>=1) && <text x={a} y={b} fontSize="25" textAnchor="middle" fill={color}>
          {wall&&i===0?'靠墙 '+labels[i]:labels[i]}
        </text>}
      </g>;
    })}
    {t.mode==='面积'&&stage>2&&!trial&&<circle cx="400" cy="172" r="8" fill={ink}/>}
  </>;
}
export function RectanglePicture({tool,step,fraction}:{tool:Rectangle;step:number;fraction:number}){
  return <RectScene t={tool} stage={step+fraction}/>;
}
export function RectangleLab({tool:t}:{tool:Rectangle}){
  const n=t.rows*t.cols,pack=t.lab==='试排',custom=t.lab==='选长宽';
  const [cols,resize]=useState(pack?n:custom?4:t.cols);
  const [height,grow]=useState(3);
  const [laid,place]=useState(0);
  const rows=pack?Math.ceil(n/cols):custom?height:t.rows;
  const k=pack?n:custom?cols*rows:Math.min(n,laid);
  return <div className="bk-rect-lab" data-paper-nav="">
    <svg viewBox="0 0 800 340" role="img" aria-label="方格纸片">
      <RectScene t={{...t,cols,rows}} limit={k} trial/>
    </svg>
    {pack||custom ? <>
      <label>每行 {cols} 块 <input aria-label="每行的块数" type="range" min="1" max={pack?n:10}
        value={cols} onChange={e=>resize(+e.currentTarget.value)}/></label>
      {custom?<label>摆 {height} 行 <input aria-label="行数" type="range" min="1" max="8"
        value={height} onChange={e=>grow(+e.currentTarget.value)}/></label>:
        <div className="bk-math-options">
          <button type="button" disabled={cols===1} onClick={()=>resize(cols-1)}>每行少一块</button>
          <button type="button" disabled={cols===n} onClick={()=>resize(cols+1)}>每行多一块</button>
        </div>}
    </>:<div className="bk-math-options">
      <button type="button" onClick={()=>place(0)}>清空</button>
      <button type="button" disabled={laid>=n} onClick={()=>place(laid+1)}>放一块</button>
      <button type="button" disabled={laid>=n} onClick={()=>place((Math.floor(laid/cols)+1)*cols)}>摆完这行</button>
    </div>}
  </div>;
}
