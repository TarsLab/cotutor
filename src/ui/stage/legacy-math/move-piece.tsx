/** 用同一格距画缺口与移动的片。每次只平移一片，刻度和图同缩放，避免拿尺去量缩放过的屏幕。 */
import {useState} from 'react';
import {movePieceWork,type MovePiece} from '../../../schema/legacy-math/move-piece.ts';
const blue='#195473',gold='#ad4a0b',cyan='#c0e6f3',green='#006d5e';
function Steps({a,b}:{a:number;b:number}){
  const x=[0,1.5,6.5,8.5,10],y=[0,1.5,2.5,3.5,5];
  return <g fill="none" strokeWidth=".105">
    <path d="M0 0V5H10" stroke={blue}/>
    {x.slice(0,-1).map((v,i)=>{
      const h=y[i]*(1-a),w=x[i+1]+(10-x[i+1])*b;
      return <g key={i}>
        <path d={'M'+v+' '+h+'H'+x[i+1]} stroke={i%2?gold:'#733468'}/>
        <path d={'M'+w+' '+y[i]+'V'+y[i+1]} stroke={i%2?green:blue}/>
      </g>;
    })}
  </g>;
}
function Ruler({tool}:{tool:MovePiece}){
  const {x,y,unit,w,h}=movePieceWork(tool),bottom=y+unit*h;
  return <g fill={blue} textAnchor="middle" fontSize="27">
    <rect x={x-4} y={bottom+2} width={w*unit+8} height="46" fill="#ffedbc"/>
    <rect x={x-50} y={y-4} width="47" height={h*unit+8} fill="#ffedbc"/>
    {[w,h].map((length,j)=>Array.from({length:length*10+1},(_,i)=>{
      const left=j?x-4:x+unit*i/10,top=j?bottom-unit*i/10:bottom+3;
      const d=i%10===0?16:i%5===0?11:6;
      return <g key={i}>
        <path d={'M'+left+' '+top+(j?'h-'+d:'v'+d)} stroke={blue} strokeWidth="1.4"/>
        {i%10===0&&<text x={j?left-32:left} y={j?top+8:top+40}>{i/10}</text>}
      </g>;
    }))}
    <text x={x+w*unit+44} y={bottom+42}>厘米</text>
  </g>;
}
interface State {tool:MovePiece;a:number;b:number;measure:boolean;cut:boolean}
function Diagram({tool,a,b,measure,cut}:State){
  const {unit,x,y,w,h,parts}=movePieceWork(tool),fish=tool.shape==='小鱼';
  const cells=tool.shape==='月牙'||tool.shape==='阶梯'||tool.shape==='方格火箭'||fish;
  const left=x-(tool.shape==='月牙'?2*unit:tool.shape==='方格火箭'?0:unit);
  const shift=(n:number)=>{
    const {by:[dx,dy]}=movePieceWork(tool).moves[n],p=n?b:a;
    return 'translate('+dx*p+' '+dy*p+')';
  };
  return <>
    <g transform={'translate('+x+' '+y+') scale('+unit+')'} strokeWidth={2.6/unit} stroke={blue} strokeLinejoin="round">
      {cells&&<g stroke="#aed2dc" strokeWidth={1.6/unit}>
        {Array.from({length:w+1},(_,i)=><path key={i} d={'M'+i+' 0v'+h}/>)}
        {Array.from({length:h+1},(_,i)=><path key={i} d={'M0 '+i+'h'+w}/>)}
        {fish&&Array.from({length:5},(_,i)=>[0,1,2].map(j=><circle key={j} cx={i} cy={j} r=".045" fill={blue}/>))}
      </g>}
      {tool.shape==='月牙'&&<>
        <path d="M0 0H6A2 2 0 0 0 6 4H0Z" fill="#efc3b5" fillOpacity=".67"/>
        <path d="M0 0A2 2 0 0 0 0 4Z" transform={shift(0)} fill="#ed9566" fillOpacity=".72"/>
      </>}
      {tool.shape==='火箭'&&<>
        <path d="M0 0H9V3H0L2.55 1.45Z" fill={cyan}/>
        <path d="M9 0L11.55 1.45L9 3Z" transform={shift(0)} fill="#69b9dc"/>
      </>}
      {tool.shape==='方格火箭'&&<>
        <path d="M0 0H11V4H0L2 2Z" fill={cyan} fillOpacity=".64"/>
        <path d="M11 0L13 2L11 4Z" transform={shift(0)} fill="#77bfdc" fillOpacity=".8"/>
      </>}
      {tool.shape==='半圆'&&<>
        <path d="M0 0H3V2H0Z M1 0V2M2 0V2" fill="none"/>
        <path d="M0 0H1A1 1 0 0 0 1 2H0Z" fill="#f7aca8"/>
        <path d="M3 0A1 1 0 0 0 3 2Z" fill="#f7aca8" transform={shift(0)}/>
      </>}
      {tool.shape==='弯带'&&<>
        <rect width="2" height="1" fill="none"/>
        <path d="M0 1A1 1 0 0 1 1 0V1Z" fill={cyan}/>
        <path d="M1 0H2A1 1 0 0 0 1 1Z" fill={cyan} transform={shift(0)}/>
      </>}
      {tool.shape==='斜边'&&<>
        <path d="M1 0H3V1H1Z M2 0V1" fill="none"/>
        <path d="M0 1L1 0V1Z" fill="#91dbc1"/>
        <path d="M3 0H4L3 1Z" fill="#91dbc1" transform={shift(0)}/>
      </>}
      {fish&&<>
        <path d="M0 0H3V2A.5 .5 0 0 0 2 2H0L1 1Z" fill={cyan} fillOpacity=".63"/>
        <path d="M2 0A.5 .5 0 0 1 3 0Z" fill="#f4aa62" transform={shift(0)}/>
        <g transform={shift(1)}>
          <path d="M3 0L4 1L3 2Z" fill="#7ac4d2"/>
          <circle cx="3.26" cy="1" r=".17" fill="white"/>
          <circle cx="3.29" cy=".98" r=".07" fill={blue}/>
        </g>
      </>}
      {cut&&!parts&&tool.shape!=='阶梯'&&<path stroke={gold} strokeWidth={4/unit} strokeDasharray={9/unit+' '+6/unit}
        d={fish?'M2 0H3V2':tool.shape==='方格火箭'?'M11 0V4':tool.shape==='火箭'?'M9 0V3':'M0 0V4'} fill="none"/>}
      {tool.shape==='阶梯'&&<Steps a={a} b={b}/>}
      {parts&&measure&&Array.from({length:parts-1},(_,i)=><path key={i} d={'M'+(i+1)+' 0V'+h}
        strokeDasharray={8/unit+' '+5/unit} strokeWidth={4/unit} stroke={green}/>)}
    </g>
    {cells&&<g fontSize="22" fill={blue} textAnchor="middle">
      <path d={'M'+(left-17)+' '+y+'h-10v'+unit+'h10'} fill="none" stroke={blue} strokeWidth="2"/>
      <text x={tool.shape==='方格火箭'?54:left-(fish?68:77)} y={y+unit/2+7}>1 厘米</text>
    </g>}
    {measure&&tool.shape==='火箭'&&<Ruler tool={tool}/>}
    {cells&&measure&&<g fontSize="23" fill={green} textAnchor="middle">
      <text x={x+w*unit/2} y={y+h*unit+32}>{w} 厘米</text>
      <text x={x+w*unit+(fish?153:59)} y={y+h*unit/2+8}>{h} 厘米</text>
    </g>}
  </>;
}
export function MovePiecePicture({tool,step,fraction}:{tool:MovePiece;step:number;fraction:number}){
  const p=step+fraction,{moves,demo,parts}=movePieceWork(tool),done=p>=moves.length+3;
  return <>
    <Diagram tool={tool} a={Math.max(0,Math.min(1,p-1))} b={Math.max(0,Math.min(1,p-2))} cut={p>=1&&p<2} measure={p>=moves.length+2}/>
    {done&&<text x="400" y={parts?311:30} fontSize="25" textAnchor="middle" fill={green}>{demo[1]}</text>}
  </>;
}
export function MovePieceLab({tool}:{tool:MovePiece}){
  const [[a,b],move]=useState([0,0]),[ruler,toggle]=useState(false);
  const {moves}=movePieceWork(tool);
  const rocket=tool.shape==='火箭';
  return <div data-paper-nav style={{width:'100%',maxWidth:650}}>
    <svg viewBox={rocket?'56 56 654 237':'0 0 800 340'} role="img" aria-label={tool.shape+'平移示意'}>
      <Diagram tool={tool} a={a} b={b} measure={rocket&&ruler} cut={a===0}/>
    </svg>
    {moves.map(({label},i)=><label key={label} style={{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'center',gap:8}}>
      {label}
      <input type="range" min={0} max={100} step={1} aria-label={'移动'+label} value={Math.round((i?b:a)*100)}
        onChange={e=>move(i?[a,Number(e.target.value)/100]:[Number(e.target.value)/100,b])} style={{width:'60%',minHeight:44,touchAction:'none'}}/>
    </label>)}
    <div className="bk-math-options">
      {rocket&&<button type="button" aria-pressed={ruler} onClick={()=>toggle(!ruler)}>厘米尺</button>}
      <button type="button" onClick={()=>{move([0,0]);toggle(false);}}>回原图</button>
    </div>
  </div>;
}
