/** 孩子点三个点记录、重看或撤下一个图形。试点板只记自己的选择，最后仍由孩子判断类型并将个数填入原表。 */
import {useState} from 'react';
import {corners,figureAt,letters,rectWork,type RectFigure,type RectangleCount} from '../../schema/book-math-rectangle-count.ts';

function Drawing({figure,selected=[]}:{figure?:RectFigure;selected?:number[]}){
  const [a,b,c]=(figure?.points??[0,1,2]).map(i=>corners[i]);
  const rad=(p:number[])=>Math.atan2(p[1]-b[1],p[0]-b[0]);
  const u=rad(a),delta=Math.atan2(Math.sin(rad(c)-u),Math.cos(rad(c)-u));
  const point=(t:number)=>[b[0]+53*Math.cos(t),b[1]+53*Math.sin(t)];
  const arc='M'+b+'L'+point(u)+'A53 53 0 0 '+Number(delta>0)+' '+point(u+delta)+'Z';
  return <g strokeLinejoin="round" strokeLinecap="round">
    <path fill="#edf6fc" d="M86 61H422V271H86ZM86 61L422 271M86 271L422 61" stroke="#386a90" strokeWidth="4"/>
    {figure&&(figure.triangle?<polygon points={[a,b,c].join(' ')} stroke="#076d61" strokeWidth="7" fill="#77d9bd" fillOpacity=".54"/>
      :<g stroke="#b65515"><polyline points={[a,b,c].join(' ')} strokeWidth="7" fill="none"/>
        <path d={arc} fill="#ffc766" strokeWidth="3"/></g>)}
    {corners.map(([x,y],i)=><g key={i}>
      <circle cx={x} cy={y} r={selected.includes(i)?18:7} fill={selected.includes(i)?'#b65515':'#174e67'}/>
      <text x={x+(i===4?0:x<200?-24:24)} y={y+(i===4?-23:10)} fontSize="27" textAnchor="middle"
        stroke="#fff" strokeWidth="5" paintOrder="stroke" fill="#173e60">{letters[i]}</text>
    </g>)}
  </g>;
}
export function RectangleCountPicture({tool,step,fraction}:{tool:RectangleCount;step:number;fraction:number}){
  const {angles,steps}=rectWork(tool),n=Math.min(steps.length,Math.max(0,Math.floor(step+fraction)-1));
  const f=steps[step-1];
  return <g textAnchor="middle" fill="#184464" fontSize="26">
    <Drawing figure={f}/>
    <text x="624" y="72">{f?(f.triangle?'三角形 ':'角 ')+f.code:step===0?'先找'+tool.angle:'分开合计'}</text>
    <text x="624" y="155">{tool.angle}　{Math.min(angles.length,n)} 个</text>
    <text x="624" y="228">{tool.angle}三角形　{Math.max(0,n-angles.length)} 个</text>
    <text x="255" y="315" fontSize="21">{!f?'两条对角线交于 O 点':f.triangle?'沿着三条边走一圈':'中间的字母表示顶点'}</text>
  </g>;
}
export function RectangleCountLab({tool}:{tool:RectangleCount}){
  const [figures,change]=useState<RectFigure[]>([]),[selected,pick]=useState<number[]>([]);
  const [active,show]=useState<RectFigure>(),[triangle,switchTo]=useState(false);
  const group=figures.filter(f=>f.triangle===triangle);
  function reset(mode:boolean){switchTo(mode);pick([]);show(undefined)}
  function choose(i:number){
    show(undefined);
    const next=selected.includes(i)?selected.filter(n=>n!==i):[...selected,i];
    if(next.length<3){pick(next);return}
    const f=figureAt(triangle,next);
    pick([]);
    if(f){
      show(f);
      if(!group.some(g=>g.code===f.code))change([...figures,f]);
    }
  }
  return <div data-paper-nav style={{width:'100%',maxWidth:470,textAlign:'center'}}>
    <div className="bk-math-options">{['角','三角形'].map((name,i)=>
      <button type="button" key={name} aria-pressed={triangle===!!i} onClick={()=>reset(!!i)}>数{name}</button>)}</div>
    <p style={{fontSize:'max(16px,.83em)'}}>找{tool.angle}{triangle?'三角形，点三个不在同一直线上的点。':'，按「边上的点 → 顶点 → 另一边上的点」点选。'}</p>
    <div style={{position:'relative',width:'100%',aspectRatio:'508 / 334'}}>
      <svg viewBox="0 0 508 334" aria-label="长方形和两条对角线" style={{width:'100%',height:'100%'}}>
        <Drawing figure={active} selected={selected}/>
      </svg>
      {corners.map(([x,y],i)=><button key={i} type="button" aria-label={'点'+letters[i]} aria-pressed={selected.includes(i)}
        style={{position:'absolute',left:x/5.08+'%',top:y/3.34+'%',width:46,height:46,padding:0,transform:'translate(-50%,-50%)',
          border:0,borderRadius:'50%',background:'transparent',boxShadow:'none'}} onClick={()=>choose(i)}/>)}
    </div>
    <p aria-live="polite">{selected.length?'已选 '+selected.map(i=>letters[i]).join(' → '):'已记 '+group.length+' 个'+(active?'，正在看 '+active.code:'')}</p>
    <div className="bk-math-options">
      {group.map(f=><button type="button" key={f.code} aria-pressed={active?.code===f.code}
        onClick={()=>{pick([]);show(f)}}>{triangle?'△':'∠'}{f.code}</button>)}
      {active&&<button type="button" onClick={()=>{change(figures.filter(f=>f.triangle!==triangle||f.code!==active.code));show(undefined)}}>去掉这一项</button>}
    </div>
  </div>;
}
