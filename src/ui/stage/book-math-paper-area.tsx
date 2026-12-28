/** 纸背用白色，展开时保留折痕。开口处和盖住的一片不能混淆，方格分割只示范其中一种。 */
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {corner,cutOutline,flapAt,oldFlap,partsOfSix,sixCorners,sixGrid,type PaperArea} from '../../schema/book-math-paper-area.ts';
import {GridMotionLab} from './book-math-grid-motion.tsx';
const blue='#205383',orange='#b54b12',teal='#188478';
function Paper({cut,opened,measure}:{cut:boolean;opened:number;measure:boolean}){
  return <g strokeLinejoin="round">
    {cut?<g transform="translate(234 37) scale(52)" stroke={blue} strokeWidth=".05">
      <polygon points={cutOutline.join(' ')} fill="#fae5a1"/>
      <polygon points={corner.join(' ')} fill="#f7b587" stroke={orange}
        transform={'translate('+opened*.8+' '+opened*.8+')'}/>
      <path d="M4 2V4H2" strokeDasharray=".11 .09" fill="none"/>
      <path d="M4 2L2 4" stroke={orange} strokeWidth=".065" strokeDasharray=".11 .09"/>
      {[corner[0],corner[2]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r=".07" fill={orange}/>)}
      <g fontSize=".45" fill={blue} textAnchor="middle" stroke="none">
        <text x="2" y="-.12">4厘米</text><text x="-.35" y="2.12">4</text>
        {measure&&<><text x={3+opened*.8} y={4.52+opened*.8}>2</text>
          <text x={4.43+opened*.8} y={3.18+opened*.8}>2</text></>}
      </g>
    </g>:<g transform="translate(198 55) scale(43)" stroke={blue} strokeWidth=".055">
      <polygon points="0,0 7.5,0 6,5 0,5" fill="#8fc2ee"/>
      <polyline points={oldFlap.join(' ')} strokeDasharray=".14 .1" fill="none"/>
      <polygon points={flapAt(1-opened).join(' ')} fill={opened>.5?'#aed8ff':'white'} stroke={teal}/>
      <path d="M7.5 0L6 5" stroke={orange} strokeWidth=".065" strokeDasharray=".12 .11"/>
      <g fontSize=".54" fill={blue} textAnchor="middle" stroke="none">
        <text x="3.75" y="-.28">7.5厘米</text>
        <text x="-.41" y="2.75">5</text><text x="3" y="5.71">6</text>
        {measure&&<text x="6.78" y="5.71" fill={orange}>1.5</text>}
      </g>
    </g>}
  </g>;
}

export const PaperAreaPicture = { partsOfSix, sixCorners, Paper };
export function PaperAreaLab({tool:t,ink,onChange,id,disabled}:{
  tool:PaperArea;ink:Point[][];id:string;disabled:boolean;onChange(v:Point[][]):void
}){
  const [percent,set]=useState(0);
  if(t.task==='格点六边形')return <GridMotionLab tool={{kind:'gridMotion',map:sixGrid}}
    {...{ink,onChange,id,disabled}} label="自由画辅助线"/>;
  const cut=t.task==='剪去一角';
  return <div data-paper-nav style={{width:'min(100%,540px)',textAlign:'center',margin:'auto'}}>
    <svg role="img" aria-label={cut?'沿中点连线剪一角':'沿折痕翻转右下角'} viewBox="122 0 470 335" style={{display:'block',width:'100%',maxHeight:'37dvh'}}>
      <Paper cut={cut} opened={percent/100} measure={false}/>
    </svg>
    <input type="range" min="0" max="100" value={percent} style={{width:'90%',minHeight:40}}
      aria-label={cut?'移开剪片':'展开折角'} onChange={e=>set(+e.currentTarget.value)}/>
    <div className="bk-math-options">
      <button type="button" onClick={()=>set(0)}>{cut?'拼回去':'折起来'}</button>
      <button type="button" onClick={()=>set(100)}>{cut?'移开一角':'摊开看看'}</button>
    </div>
  </div>;
}
