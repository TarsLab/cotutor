/** 同一比例显示主图和各片。可以单独查看一块，也可把缺口补回去，原来的虚线分界随图保留。 */
import type { MathPanel } from './book-math-pen.ts';
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {piecesWork,type AreaParts} from '../../schema/book-math-area-parts.ts';
const ink='#173e61',teal='#056b5a',edge='#ac470e';
const palette={蓝:'#80cef2',黄:'#f8da62',绿:'#86d4a4',紫:'#bb9ce2',橙:'#ffa552',红:'#f28183',粉:'#ffb4d3',灰:'#e6edf3'};
function Pieces({tool:t,focus=-1,whole=false,lines=false,lab=false}:{tool:AreaParts;focus?:number;whole?:boolean;lines?:boolean;lab?:boolean}){
  const ps=t.pieces.flatMap(p=>p.faces.flat()).concat(t.guides?.flatMap(p=>[p.from,p.to])??[]);
  const xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]);
  const [l,r,b,u]=[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];
  const scale=Math.min((lab?573:483)/(r-l),256/(u-b));
  const selected=t.pieces[focus];
  const at=([x,y]:Point)=>[Math.round(((lab?400:272)+(x-(l+r)/2)*scale)*100)/100,Math.round((146-(y-(b+u)/2)*scale)*100)/100];
  return <g strokeLinejoin="round" strokeLinecap="round">
    {t.pieces.map((p,i)=>{
      const active=focus===i;
      const ghost=!!selected&&!active;
      const fill=ghost?'#eff3f6':whole&&t.method!=='涂色'?'#a7dbec':palette[p.color];
      return <g key={i}>
        {p.faces.map((points,j)=><polygon key={j} points={points.map(at).join(' ')}
          fill={p.cut&&!active?selected?'none':'white':fill} fillOpacity={p.cut||active?1:0.9}
          stroke={active?teal:p.cut?edge:ghost?'#9bafbf':ink} strokeDasharray={p.cut?'10 6':undefined}
          strokeWidth={active?5:whole?2:3}/>)}
      </g>;
    })}
    {lines&&t.guides?.map(({from,to},i)=><path key={i} d={'M'+at(from)+'L'+at(to)} stroke={edge} strokeWidth="3.5" strokeDasharray="7 6"/>)}
    {!lab&&<g fontSize="27" fill={ink} textAnchor="middle">
      <text x="648" y="105">{selected?selected.name:whole?'先看整体':'对照各部分'}</text>
      {selected&&<rect x="610" y="128" width="76" height="28" rx="6" fill={palette[selected.color]} stroke={ink} strokeWidth="2"/>}
      <text x="648" y="198" fontSize="23" fill={selected?.cut?edge:teal}>
        {selected?.cut?'补入的部分':selected?'看这一块':''}</text>
    </g>}
  </g>;
}
export function AreaPartsPicture({ pen, tool: t, step, fraction }: MathPanel<AreaParts>) {
  const p=step+fraction,n=t.pieces.length;
  const focus=p<1||p>=3?-1:p<2?0:1+Math.min(n-2,Math.floor((p-2)*(n-1)));
  const s=p>=4?piecesWork(t)!.demo:undefined;
  const line=s&&s.length===1?s[0]:s&&t.method==='涂色'?s.join('，'):undefined;
  return pen(0, {
    content: <Pieces tool={t} focus={focus} whole={p<1} lines={p>=1}/>,
    content2: line&&pen(1, { fontSize: Math.min(28,900/line.length), teal, line }),
  });
}
export function AreaPartsLab({tool:t}:{tool:AreaParts}){
  const [focus,choose]=useState(-1),[lines,guide]=useState(false);
  const ps=t.pieces.flatMap(p=>p.faces.flat()).concat(t.guides?.flatMap(p=>[p.from,p.to])??[]);
  const xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]);
  const w=Math.max(219,Math.min(610,256*(Math.max(...xs)-Math.min(...xs))/(Math.max(...ys)-Math.min(...ys))+44));
  return <div data-paper-nav style={{width:'100%',maxWidth:620,textAlign:'center',color:ink}}>
    <svg role="img" aria-label={focus<0?'看组合图形':t.pieces[focus].name} style={{width:'100%',maxHeight:267}}
      viewBox={[400-w/2,0,w,292].join(' ')}>
      <Pieces tool={t} focus={focus} lines={lines} lab/>
    </svg>
    <div className="bk-math-options">
      <button type="button" onClick={()=>choose(-1)} aria-pressed={focus<0}>完整图</button>
      {t.pieces.map((p,i)=><button key={i} type="button" aria-pressed={focus===i} onClick={()=>choose(i===focus?-1:i)}>
        <span style={{display:'inline-block',width:12,height:12,border:'1px solid #59768a',background:palette[p.color],marginRight:4}}/>
        {p.name}
      </button>)}
      {!!t.guides?.length&&<button type="button" aria-pressed={lines} onClick={()=>guide(!lines)}>{lines?'收起虚线':'加辅助线'}</button>}
    </div>
  </div>;
}
