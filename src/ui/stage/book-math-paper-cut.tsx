/** 纸片随着折痕收拢、展开。手势带动剪口和纸层，独立试剪允许停在任一层观察。 */
import { useState } from 'react';
import type { Point } from '../../schema/book-lesson-story.ts';
import { cutPattern,cutView,type Cutout } from '../../schema/book-math-paper-cut.ts';
import './book-math-paper-cut.css';

const edge='#176779', sand='#f5b348', snip='#b63f33';
const path=(points:Point[])=>'M'+points.map(p=>p.join(' ')).join('L');
function Paper({tool,stage}:{tool:Cutout;stage:number}) {
  const {copies,cutting,pos,cut,n}=cutView(tool,stage);
  const corner=tool.model==='upper'||tool.model==='lower';
  const marks=stage>=n && !cut, trace=cutting.map(line=>path(line.map(pos))).join('');
  const paper=corner?['#f2a6a2','#f8bcb1']:['#8bd6d6','#abdfde'];
  const full=stage>=n*2+1;
  const legend=full?'看展开的图案':marks?'沿红线剪':stage<n?'对齐再折':'打开一层';
  const colors=['#245f72','#65737f'];
  return <>
    {copies.map((pts,i)=><path key={i} d={path(pts.map(pos))+'Z'} fill={paper[i%2]}
      stroke={cut?'#458593':edge} strokeWidth={cut?1.5:2.7} strokeLinejoin="round"/>)}
    {marks && <>
      {corner && <>
        <path d={path([[-132,0],[0,0],[0,132]].map(p=>pos(p as Point)))} stroke="#1f6178" strokeWidth="6" fill="none"/>
        <path d={path([[0,132],[-132,132],[-132,0]].map(p=>pos(p as Point)))} stroke={sand} strokeWidth="6" fill="none"/>
      </>}
      {!corner && <path d={path([cutPattern(tool).sheet[0],cutPattern(tool).sheet.at(-1)!].map(pos))}
        fill="none" stroke={edge} strokeWidth="5" strokeDasharray="9 6"/>}
      <path d={trace} fill="none" stroke={snip} strokeWidth="3.5" strokeDasharray="7 5"/>
      <path d={trace} fill="none" stroke={snip} strokeWidth="4" strokeLinecap="round"
        pathLength="1" strokeDasharray={(stage-n)+' 1'}/>
    </>}
    <g fill={colors[0]} fontSize="26" textAnchor="middle">
      <text x="400" y="29">{legend}</text>
      {marks && corner && <>
        <path d="M82 105h73" fill="none" stroke={edge} strokeWidth="6"/>
        <text x="118" y="141">折痕</text>
        <path d="M82 203h73" fill="none" stroke={sand} strokeWidth="6"/>
        <text x="118" y="239">开口边</text>
      </>}
      <text x="400" y="331" fontSize="23" fill={colors[1]}>
        {full?'找一找折痕两边的图形':cut?'从最后一道折痕开始打开':stage<n?'每对折一次，纸层数就加倍':'想想打开后剪口会在哪里'}
      </text>
    </g>
  </>;
}

export function CutoutPicture({tool,step,fraction}:{tool:Cutout;step:number;fraction:number}) {
  return <Paper tool={tool} stage={step+Math.min(1,fraction)}/>;
}

export function CutoutLab({tool}:{tool:Cutout}) {
  const [show,open]=useState(false), [stage,move]=useState(0), n=cutPattern(tool).folds.length;
  const last=2*n+1, name=stage<n?'对折':stage<n+1?'剪开':'展开一层';
  return <div className="bk-cutout" data-paper-nav>
    <button type="button" aria-expanded={show} onClick={()=>open(!show)}>{show?'收起纸片':'试剪纸'}</button>
    {show && <>
      <svg viewBox="0 0 800 340" aria-label="折纸与剪口" role="img"><Paper tool={tool} stage={stage}/></svg>
      <div>
        <button type="button" onClick={()=>move(0)}>重新折</button>
        <input type="range" aria-label="折剪和展开" min="0" max={last*100} value={Math.round(stage*100)}
          onChange={e=>move(+e.currentTarget.value/100)}/>
        <button type="button" disabled={stage>=last} onClick={()=>move(Math.min(last,Math.floor(stage)+1))}>
          {stage>=last?'已展开':name}
        </button>
      </div>
    </>}
  </div>;
}
