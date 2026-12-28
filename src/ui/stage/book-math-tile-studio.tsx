
/** 剪下的纸片刚性平移或绕 A 旋转。创作格只拍下图案，剪口和配色控件不进入书写区。 */
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {firstSketch,profiles,readDraft,repeatedTiles,sketchEdge,sketchParts,tileDraftInk,
  type TileSketch,type TileStudio} from '../../schema/book-math-tile-studio.ts';
const sets=[['#ffca72','#75c9c1','#579dd1','#ffe5b3'],['#d596cf','#ffb393','#91b6f2','#fae6ae'],['#71cab1','#b6dc84','#f8de77','#64afce']];
const ink='#204264';
function Piece({s,p,repeat=false,more=false}:{s:TileSketch;p:number;repeat?:boolean;more?:boolean}){
  const palette=sets[s.color],{body,flaps}=sketchParts(s,p);
  if(repeat){
    const k=(s.turn?2:3.22)*(more?1.55:1)+.13;
    const offset=s.turn||more?0:.116;
    return <svg role="img" aria-label="我的密铺图案" viewBox={[offset-k/2,-offset-k/2,k,k].join(' ')} overflow="hidden">
      {repeatedTiles(s,more).map(({ps,shade},i)=><polygon key={i} points={ps.join(' ')} stroke={ink} strokeWidth=".014"
        fill={palette[shade]} strokeLinejoin="round"/>)}
    </svg>;
  }
  return <svg role="img" aria-label={s.step===0?'正方形上的剪口':p>=1?'移动后的新拼片':'剪片的位置'}
    viewBox={s.turn?'-.36 -.58 1.72 1.72':'-.17 -.32 1.56 1.56'}>
    <rect width="1" height="1" fill="none" stroke={ink} strokeWidth=".014" strokeDasharray=".04 .03"/>
    <polygon points={body.join(' ')} stroke={ink} strokeWidth=".016" fill={palette[0]} strokeLinejoin="round"/>
    {flaps.map((poly,i)=><polygon key={i} points={poly.join(' ')} fill={s.step===0?palette[0]:palette[1+i]}
      stroke={s.step===0?'#ac4421':ink} strokeWidth=".015" strokeDasharray={s.step===0?'.035 .023':undefined}/>)}
    {p===1&&<polygon points={sketchEdge(s).join(' ')} stroke={ink} strokeWidth=".02" fill="none"/>}
    {s.turn&&<>
      <circle r=".03" fill="#af401a"/>
      <text x="-.145" y=".03" fontSize=".13" fill={ink}>A</text>
    </>}
  </svg>;
}
export function TileStudioPicture({tool,step,fraction}:{tool:TileStudio;step:number;fraction:number}){
  const p=step+fraction,s={...firstSketch(tool.mode),step:Math.floor(p)},turn=s.turn;
  return <g>
    <svg x={p>=3?62:156} y="8" width="303" height="303" viewBox="0 0 300 300">
      <Piece s={s} p={Math.min(1,Math.max(0,p-2))}/>
    </svg>
    {p>=3?<svg x="433" y="9" width="302" height="302" viewBox="0 0 300 300">
      <Piece s={s} p={1} repeat more={p>=4}/>
    </svg>:<g textAnchor="middle" fill={ink} fontSize="28">
      <text x="593" y="123">{p<1?'先选剪口':p<2?'沿线剪下':turn?'绕 A 逆时针转':'平移到对边'}</text>
      <text x="593" y="177" fill="#036f5c">{turn?p<2?'左上角不动':'转 90°':'方向不变'}</text>
    </g>}
  </g>;
}
export function TileStudioLab({tool:t,id,ink:strokes,onChange,disabled}:{
  tool:TileStudio;id:string;ink:Point[][];onChange:(ink:Point[][])=>void;disabled:boolean;
}){
  const [more,repeat]=useState(false);
  const s=readDraft(t,strokes)??firstSketch(t.mode);
  const update=(v:Partial<TileSketch>)=>onChange(tileDraftInk({...s,...v}));
  return <div style={{width:'100%',maxWidth:475,color:ink,textAlign:'center'}}>
    {t.mode==='自选'&&<div className="bk-math-options" data-paper-nav>
      {['平移','旋转'].map((label,i)=><button type="button" key={i} disabled={disabled} aria-pressed={s.turn===!!i}
        onClick={()=>update({turn:!!i,step:0})}>{label}</button>)}
    </div>}
    <div className="bk-math-options" data-paper-nav style={{marginTop:6}}>
      {profiles.map((name,i)=><button key={i} type="button" disabled={disabled} aria-pressed={s.style===i}
        onClick={()=>update({style:i})}>{name}</button>)}
    </div>
    <div data-paper-cell={id} style={{width:'100%',maxWidth:300,aspectRatio:'1',margin:'4px auto'}}>
      <Piece s={s} p={s.step>=2?1:0} repeat={s.step===3} more={more}/>
    </div>
    <div data-paper-nav>
      {(['depth','bias'] as const).map(key=><label key={key} style={{display:'flex',gap:8,justifyContent:'center',alignItems:'center',minHeight:36}}>
        {key==='depth'?'剪口深浅':'剪口位置'}
        <input type="range" min={key==='depth'?1:4} max={key==='depth'?4:6} disabled={disabled}
          value={s[key]} onChange={e=>update({[key]:+e.target.value})} style={{width:'53%',accentColor:'#05786e'}}/>
      </label>)}
      <div className="bk-math-options">
        {s.step<3?<button type="button" disabled={disabled} onClick={()=>update({step:s.step+1})}>
          {['沿线剪下',s.turn?'绕 A 旋转':'贴到对边','铺出图案'][s.step]}
        </button>:<button type="button" aria-pressed={more} onClick={()=>repeat(!more)}>{more?'看近处':'向外铺'}</button>}
        <button type="button" disabled={disabled} onClick={()=>update({color:(s.color+1)%3})}>换配色</button>
        <button type="button" disabled={disabled||s.step===0} onClick={()=>update({step:s.step-1})}>退一步</button>
      </div>
    </div>
  </div>;
}
