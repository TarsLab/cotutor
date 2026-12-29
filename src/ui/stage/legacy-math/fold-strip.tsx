/** 从半片剪纸逐折展开。保留翼端相接的一段纸，演示时数完整图案，学生试做不显示数量。 */
import {useState} from 'react';
import {stripWork,type FoldStrip} from '../../../schema/legacy-math/fold-strip.ts';
const outline='M0 22Q10 5 34 0H40Q15 9 3 26Q25 11 49 25V51Q45 70 20 65Q41 84 23 100H12L0 91Z';
const cuts=outline.replace('H40','M40 0').replace('V51','M49 51').replace('H12','M12 100').slice(0,-1);
const ink='#155479';
function Strip({tool,step,fraction,show}:{tool:FoldStrip;step:number;fraction:number;show?:boolean}){
  const {layers,count}=stripWork(tool);
  const done=show&&step+fraction>=tool.folds+3;
  const n=Math.max(0,Math.min(tool.folds,step+fraction-2));
  const full=2**Math.floor(n),part=n-Math.floor(n);
  const halves=full*(1+part),scale=Math.min(2.1,669/(49*halves));
  return <>
    {n===0&&step+fraction<2?<g>
      {Array.from({length:layers},(_,i)=>{
        const r=(i-layers+1)/layers;
        return <rect key={i} x={350+56*r} y={66+28*r} width="105" height="210" fill="#def2ec" stroke={ink} strokeWidth="1.6"/>;
      })}
      <g transform="translate(350 66) scale(2.1)">
        {step>0&&<path d={outline} fill="#ffc6b4"/>}
        <path d={cuts} fill="none" stroke="#ba3625" strokeWidth="1.2"/>
      </g>
      {show&&<g fontSize="27" textAnchor="middle" fill={ink}>
        <text x="185" y="150">对折 {tool.folds} 次</text>
        {step+fraction>=1&&<text x="185" y="193">共 {layers} 层</text>}
        <text x="593" y="174">沿红线剪</text>
      </g>}
    </g>:<g transform={'translate(400 168) scale('+scale+') translate('+(-halves*24.5)+' -50)'}>
      {Array.from({length:full+(part?full:0)},(_,i)=>{
        const left=full===1&&!part?false:i%2===0;
        const active=i>=full;
        const x=(active?full+(i-full+Number(left))*part:i+Number(left))*49;
        return <path key={i} transform={'translate('+x+' 0) scale('+((left?-1:1)*(active?part:1))+' 1)'}
          d={outline} fill={Math.floor(i/2)%2?'#f2b45d':'#dd7270'} stroke="#872c2b" strokeWidth="1.3"/>;
      })}
    </g>}
    {done&&<text x="400" y="319" fontSize="29" textAnchor="middle" fill={ink}>共 {count} 只相连的蝴蝶</text>}
  </>;
}
export function FoldStripPicture({tool,step,fraction}:{tool:FoldStrip;step:number;fraction:number}){
  return <Strip tool={tool} step={step} fraction={fraction} show/>;
}
export function FoldStripLab({tool}:{tool:FoldStrip}){
  const [n,show]=useState(-1);
  return <div data-paper-nav style={{width:'100%',maxWidth:650}}>
    <svg viewBox="0 0 800 340" role="img" aria-label={n<0?'折好的纸条':n===0?'沿红线剪下的形状':'已展开'+n+'折'}>
      <Strip tool={tool} step={n<0?0:n+2} fraction={0}/>
    </svg>
    <div className="bk-math-options">
      <button type="button" disabled={n<0} onClick={()=>show(-1)}>从头试</button>
      <button type="button" disabled={n>=tool.folds} onClick={()=>show(n+1)}>{n<0?'沿线剪':'展开一折'}</button>
      <button type="button" disabled={n<=0} onClick={()=>show(n-1)}>折回一次</button>
    </div>
  </div>;
}
