/** 左上格确定田字，中心格确定十字。选过的四数放大，输入两组和可分开修改，重选位置时一起清空。 */
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {windowInk,readWindow,windowCells,windowAnchor,type HundredWindow} from '../../schema/book-math-hundred-window.ts';
const ink='#173e5f',jade='#0a7763';
const all=Array.from({length:100},(_,i)=>i+1);
function tint(n:number,cells:number[],center?:number){
  const j=cells.indexOf(n);
  return n===center?'#ddf1d4':j<0?'white':j===0||j===3?'#ffe093':'#abe7e2';
}
function Large({tool:{task:t},n,late}:{tool:HundredWindow;n:number;late:boolean}){
  const cross=t==='十字',cells=windowCells(n,cross),base=cross?n:t==='右下角'?cells[3]:n;
  const lines=late&&t!=='圈田字';
  const positions=cross?[[0,-1],[-1,0],[1,0],[0,1],[0,0]]:[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]];
  return <g transform="translate(545 158)" textAnchor="middle">
    {positions.map(([x,y],i)=>{
      const value=cells[i]??n,d=value-base,label=d===0?'a':lines?'a'+(d<0?'−':'+')+Math.abs(d):'?';
      return <g key={i} transform={'translate('+[x*116,y*86]+')'}>
        <rect x="-58" y="-43" width="116" height="86" fill={tint(value,cells,cross?n:undefined)} stroke={ink} strokeWidth="2"/>
        <text y="11" fontSize="33" fill={ink}>{t==='圈田字'?value:label}</text>
      </g>;
    })}
  </g>;
}
export function HundredWindowPicture({tool,step,fraction}:{tool:HundredWindow;step:number;fraction:number}){
  const p=step+fraction,cross=tool.task==='十字',n=cross?45:p>=1.5?25:1,cells=windowCells(n,cross);
  return <>
    {all.map(v=><g key={v} transform={'translate('+[34+(v-1)%10*29,14+Math.floor((v-1)/10)*29]+')'}>
      <rect width="29" height="29" fill={tint(v,cells,cross?n:undefined)} stroke="#6a95a9"/>
      <text x="14.5" y="20" fontSize={v===100?14:17} textAnchor="middle" fill={ink}>{v}</text>
    </g>)}
    <Large tool={tool} n={n} late={p>=3}/>
  </>;
}
export function HundredWindowLab({tool,ink:strokes,disabled,onChange,id}:{
  tool:HundredWindow;ink:Point[][];disabled:boolean;id:string;onChange(v:Point[][]):void;
}){
  const t=tool.task,record=t==='圈田字',cross=t==='十字';
  const [where,move]=useState(cross?45:25),[side,which]=useState(0);
  const p=record?readWindow(strokes):undefined,n=record?p?.n:where;
  const cells=n?windowCells(n,cross):[],[a,b,c,d]=cells;
  function press(key:string){
    if(!p)return;
    const v=p.values.slice(),s=v[side];
    if(key==='退格')v[side]=s.slice(0,-1);
    else if(s.length<3)v[side]=s==='0'?key:s+key;
    onChange(windowInk(p.n,v[0],v[1]));
  }
  return <div style={{width:'100%',maxWidth:425,textAlign:'center',lineHeight:1.5,color:ink}}>
    <div data-paper-nav>{cross?'点中间的数':record?'点左上格，圈出四个数':'点左上格，换一处试试'}</div>
    <div data-paper-nav style={{display:'grid',gridTemplateColumns:'repeat(10,minmax(0,1fr))',border:'1px solid #6093a8',marginBlock:6}}>
      {all.map(v=>{
        const active=windowAnchor(v,cross);
        return <button type="button" key={v} aria-label={'数'+v} aria-pressed={n===v} disabled={!active||disabled&&record}
          style={{fontFamily:'inherit',fontSize:v===100?'clamp(10px,3.2vw,16px)':'clamp(12px,3.9vw,19px)',background:tint(v,cells,cross?n:undefined),
            color:ink,opacity:1,border:'0.6px solid #81a5b3',padding:0,width:'100%',minWidth:0,minHeight:26,aspectRatio:'1',cursor:active?'pointer':'default'}}
          onClick={()=>{if(!record)move(v);else if(v!==n){which(0);onChange(windowInk(v));}}}>{v}</button>;
      })}
    </div>
    {record&&<div data-paper-cell={id} style={{padding:'6px 0',color:ink}}>
      {p?<><div>圈出 {a}、{b}、{c}、{d}</div>
        <div>{a}+{d}＝{p.values[0]||'？'}　{b}+{c}＝{p.values[1]||'？'}</div></>:'我圈的四个数与两组和'}
    </div>}
    {p&&!disabled&&<div data-paper-nav>
      <div className="bk-math-options">
        {[a+'+'+d,b+'+'+c].map((s,i)=><button type="button" key={s} aria-pressed={side===i} disabled={disabled}
          onClick={()=>which(i)}>{i===0?'第一组':'第二组'}</button>)}
      </div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:5,marginBlock:8}}>
        {'1234567890'.split('').concat('退格','换行').map(s=><button key={s} type="button" disabled={disabled}
          style={{border:'1px solid #7498a9',background:'#f4fcff',borderRadius:9,minHeight:42,padding:1,color:ink,fontSize:'17px'}}
          onClick={()=>s==='换行'?which(1-side):press(s)}>{s}</button>)}
      </div>
      <button type="button" disabled={disabled} style={{color:jade,padding:6}} onClick={()=>{onChange([]);which(0);}}>重新圈</button>
    </div>}
    {!record&&<div data-paper-nav>这里的 a 代表{t==='左上角'?a:t==='右下角'?d:n}</div>}
  </div>;
}
