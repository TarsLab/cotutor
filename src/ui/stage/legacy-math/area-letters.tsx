/** 数学课的边长实验。纸条固定宽，分块图共边联动。演示先描边再着色，练习只给长度与分割位置。 */
import {useState} from 'react';
import {areaRelations,type AreaLetters} from '../../../schema/legacy-math/area-letters.ts';
const ink='#204966',teal='#007d70',honey='#a0521b';
function Blocks({tool,a,b,c,mode,progress=1,values=false,answer=false}:{
  tool:AreaLetters;a:number;b:number;c:number;mode:'外框'|'分块'|'方格';progress?:number;values?:boolean;answer?:boolean;
}){
  const {cut,measure,single,split,big,demo}=areaRelations(tool);
  const x=measure?Number(tool.length):a,y=cut?3:single?a:split?c:big?a+b:b;
  const width=split||big?a+b:x,scale=Math.min(225/y,565/width),w=width*scale,h=y*scale;
  const sx=x*scale,sy=(big?b:0)*scale;
  const tag=(l:string,n:number)=>values?String(n):l;
  const colors=['#afd5f6','#feebae','#feebae','#afd5f6'],fill=mode!=='外框';
  const blocks=[[0,sy,sx,h-sy],...(split||big?[[sx,sy,w-sx,h-sy]]:[]),...(big?[[0,0,sx,sy],[sx,0,w-sx,sy]]:[])];
  const i=['左块','右块','大方块','小方块'].indexOf(tool.task);
  return <g fontSize={answer?30:34} textAnchor="middle" strokeLinejoin="round" fill={ink}>
    <g transform={'translate('+[415-w/2,161-h/2]+')'}>
      {blocks.map(([u,v,dx,dy],j)=><rect key={j} x={u} y={v} width={dx} height={dy}
        fill={fill?colors[j]:'#f6fbfc'} fillOpacity={answer&&i!==-1&&j!==[0,1,0,3][i] ? 0.28:1}/>)}
      {mode==='方格'&&<g stroke="#618697" strokeWidth="1.5" opacity=".6">
        {Array.from({length:Math.ceil(width)-1},(_,i)=><path key={i} d={'M'+(i+1)*scale+' 0v'+h}/>)}
        {Array.from({length:y-1},(_,i)=><path key={i} d={'M0 '+(i+1)*scale+'h'+w}/>)}
      </g>}
      {fill&&(big||split)&&<path d={'M'+sx+' 0v'+h+(big?'M0 '+sy+'h'+w:'')} stroke={teal}
        strokeWidth="4.5" strokeDasharray="10 4"/>}
      <rect width={w} height={h} fill="none" stroke={ink} strokeWidth="3"/>
      <rect width={w} height={h} pathLength="1" strokeDasharray="1" strokeDashoffset={1-progress}
        fill="none" stroke={fill?teal:honey} strokeWidth="7"/>
      <text x={sx/2} y={h+34}>{cut?tag(tool.length!,x):tag('a',a)}</text>
      {(split||big)&&<text x={(w+sx)/2} y={h+34}>{tag('b',b)}</text>}
      <text x="-20" y={(h+sy)/2+11} textAnchor="end">{cut?'3':split?tag('c',c):single||big?tag('a',a):tag('b',b)}</text>
      {big&&<text x="-20" y={sy/2+11} textAnchor="end">{tag('b',b)}</text>}
      {cut&&<text x={w+15} y={h/2+10} fontSize="28" textAnchor="start">厘米</text>}
    </g>
    {answer&&<text x="400" y="35" fill={teal} fontSize="29">{demo.join('　')}</text>}
  </g>;
}
export function AreaLettersPicture({tool,step,fraction}:{tool:AreaLetters;step:number;fraction:number}){
  const {big,cut}=areaRelations(tool),p=step+fraction;
  return <Blocks tool={tool} a={big?5:cut?7:tool.task==='长方形'?6:4} b={big?3:tool.task==='长方形'?4:6} c={4}
    progress={Math.max(0,Math.min(1,p-1))} mode={p<=2?'外框':cut?'方格':'分块'} answer={p>=4}/>;
}
export function AreaLettersLab({tool}:{tool:AreaLetters}){
  const {big,cut,single,measure,split}=areaRelations(tool);
  const [n,change]=useState([big?5:cut?7:tool.task==='长方形'?6:4,big?3:tool.task==='长方形'?4:6,4]);
  const [mode,set]=useState<'外框'|'分块'|'方格'>(cut?'方格':'分块'),[values,toggle]=useState(false);
  const inputs=measure?[]:cut?['x']:single?['a']:split?['a','b','c']:['a','b'];
  return <div data-paper-nav style={{width:'100%',maxWidth:615}}>
    <svg viewBox="0 0 800 325" aria-label="边长联动的面积图" role="img">
      <Blocks tool={tool} a={n[0]} b={n[1]} c={n[2]} mode={mode} values={values}/>
    </svg>
    {inputs.map((key,i)=><label key={key} style={{display:'flex',gap:12,alignItems:'center',margin:'5px 10%'}}>
      <span style={{minWidth:58}}>{key}={n[i]}</span>
      <input aria-label={'试改'+key} type="range" style={{minWidth:0,flex:1,accentColor:teal}} min="2" max={cut?15:9}
        value={n[i]} onChange={e=>{const next=n.slice();next[i]=+e.target.value;change(next);}}/>
    </label>)}
    <div className="bk-math-options" style={{margin:'7px auto'}}>
      {(['外框','分块','方格'] as const).map(m=><button key={m} type="button" aria-pressed={mode===m}
        onClick={()=>set(m)}>{m==='分块'&&!big&&!split?'涂面':m}</button>)}
      {!measure&&<button type="button" aria-pressed={values} onClick={()=>toggle(!values)}>{values?'标字母':'标数值'}</button>}
    </div>
  </div>;
}
