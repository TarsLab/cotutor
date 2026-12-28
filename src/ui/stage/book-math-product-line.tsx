/** 独立尝试要先按下标点按钮，换数后重新预测。因数和积错行标注，相距很近时也能读清。 */
import {useState} from 'react';
import {atUnit,lineValues,type ProductLine} from '../../schema/book-math-product-line.ts';
const blue='#205383',teal='#147465',orange='#b74a0c';
function Axis({a,b,example,progress,compact}:{a:number;b:number;example:boolean;progress:number;compact?:boolean}){
  const {x,y,z}=lineValues(a,b)!;
  const end=atUnit(progress*z);
  return <g textAnchor="middle" fontSize={compact?48:33} fill={blue}>
    <path d="M39 160H767L750 151M767 160L750 169" stroke={blue} strokeWidth="4" fill="none"/>
    {Array.from({length:11},(_,i)=><path key={i} d={'M'+atUnit(i/10)+' 160v-'+(i%5?13:23)} stroke={blue} strokeWidth={i%5?2:4}/>)}
    <text x={74} y={122}>0</text><text x={724} y={122}>1</text>
    {[x,y].map((v,i)=><g key={i} fill={i?teal:blue}>
      <circle cx={atUnit(v)} cy="160" r="8"/>
      <path d={'M'+atUnit(v)+' 150V'+(i?75:111)} stroke={i?teal:blue} strokeWidth="3"/>
      <text x={atUnit(v)} y={i?64:100}>{(i?'y':'x')+(example&&!compact?'='+v:'')}</text>
    </g>)}
    {progress>0&&<g fill={orange}>
      <path d={'M74 160V214H'+end+'V160'} fill="none" stroke={orange} strokeWidth="4"/>
      <circle cx={end} cy="160" r="8"/>
      {progress>=1&&<text x={Math.max(116,end)} y="258">{compact?'z':'z='+z}</text>}
    </g>}
  </g>;
}
export function ProductLinePicture({tool,step,fraction}:{tool:ProductLine;step:number;fraction:number}){
  const p=step+fraction,{a,b}=tool,{x,y,z}=lineValues(a,b)!;
  return <g>
    <Axis a={a} b={b} example={p>=1} progress={Math.max(0,Math.min(1,p-2))}/>
    <text x="400" y="313" fontSize="31" textAnchor="middle" fill={blue}>
      {p<1?'放大看 0 到 1':p<3?'举例试一试　'+x+' × '+y:p<4?x+' × '+y+' ＝ '+z:'y 小于 1，x 的 y 倍小于 x'}
    </text>
  </g>;
}
export function ProductLineLab({tool}:{tool:ProductLine}){
  const [[a,b],set]=useState([tool.a,tool.b]),[show,mark]=useState(false);
  const {x,y,z}=lineValues(a,b)!;
  return <div data-paper-nav style={{width:'min(100%,600px)',margin:'auto',textAlign:'center'}}>
    <div>举例试一试，放大看 0 到 1</div>
    <svg role="img" aria-label={'x取'+x+'，y取'+y+(show?'，积是'+z:'')} viewBox="0 0 800 280"
      style={{display:'block',width:'100%',maxHeight:'30dvh'}}>
      <Axis a={a} b={b} example compact progress={show?1:0}/>
    </svg>
    {[a,b].map((n,i)=><label key={i} style={{display:'flex',gap:8,justifyContent:'center',alignItems:'center'}}>
      {(i?'y':'x')+' = '+n/10}
      <input type="range" aria-label={i?'试取y':'试取x'} min={i?2:1} max={i?9:8} value={n}
        style={{minWidth:0,width:'60%',minHeight:42}} onChange={e=>{
          const k=+e.currentTarget.value;
          set(i?[Math.min(k-1,a),k]:[k,Math.max(k+1,b)]);mark(false);
        }}/>
    </label>)}
    <div aria-live="polite">{show?x+' × '+y+' ＝ '+z:'猜一猜，z 在哪里？'}</div>
    <div className="bk-math-options">
      <button type="button" onClick={()=>mark(!show)}>{show?'藏起积':'把积标出来'}</button>
    </div>
  </div>;
}
