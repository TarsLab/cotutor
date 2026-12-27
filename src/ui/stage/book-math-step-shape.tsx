/**
 * 缺口横边、竖边分别平移到原图外沿。剪去一块时先看缺失的面，复原轮廓时只移边。
 * 需要计算时只标题目给出的长度。比较题保留无标数的示意图。
 */
import { stepPlot,type StepShape } from '../../schema/book-math-step-shape.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { MathTrial } from './book-math-trial.tsx';

const blue='#1265a5',orange='#c14d28',outline='#35657c',sea='#007867',light='#d2f0ec';
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const poly=(points:Point[])=>points.map(p=>p.join()).join(' ');
const line=(p:Point,q:Point)=>'M'+p.join()+'L'+q.join();
function Edge({p,q,color}:{p:Point;q:Point;color:string}) {
  return <path d={line(p,q)} stroke={color} strokeWidth="7" strokeLinecap="round" fill="none"/>;
}
export function StepShapePicture({tool:t,step,fraction}:{tool:StepShape;step:number;fraction:number}){
  const {at,a,b,y,corner,pair,base,points,cut}=stepPlot(t);
  const stage=step+fraction, {width:w,height:h,mode}=t;
  const split=mode==='分成两块',area=mode==='剪去一块'||mode==='补成整块';
  const progress=stage-(area?3:1);
  const u=clamp(progress),v=clamp(progress-1),view=!(split||mode==='补成整块');
  return <g strokeLinejoin="round">
    {pair&&<g transform="translate(-380 0)">
      <polygon points={poly(base)} fill={light} stroke={outline} strokeWidth="4"/>
      {stage>0&&<path d={'M'+base.map(p=>p.join()).join('L')+'Z'} fill="none" stroke={sea} strokeWidth="6"/>}
    </g>}
    <polygon points={poly(points)} fill={light} stroke={outline} strokeWidth="4"/>
    {area&&stage<3&&<polygon points={poly(cut)} fill={stage<=1?light:'#ffd197'} stroke={stage<=1?outline:orange}
      strokeWidth="3" strokeDasharray="9 6" opacity={clamp(stage)*clamp(3-stage)}/>}
    {split&&<>
      <path d={line(at(b,y),at(b,y+clamp(stage)*(h-y)))} stroke={orange} strokeWidth="5" strokeDasharray="8 5"/>
      {stage>1&&<polygon points={poly([at(b,0),at(w,0),at(w,h),at(b,h)])} fill="#80d6c6" stroke={sea} strokeWidth="5"/>}
      {stage>2&&<polygon points={poly([at(0,y),at(b,y),at(b,h),at(0,h)])} fill="#ffe2ab" stroke={orange} strokeWidth="5"/>}
    </>}
    {!pair&&<g fontSize="25" fill="#184a60" textAnchor="middle">
      {mode==='分成两块'||mode==='补成整块'?<>
        <text x={at((w+b)/2,0)[0]} y={at(0,0)[1]-13}>{w-b}</text>
        <text x={at(w,0)[0]+(t.right?-30:30)} y={at(w,h/2)[1]+8}>{h}</text>
        <text x={at(b/2,0)[0]} y={at(b,y)[1]-12}>{b}</text>
        <text x={at(0,0)[0]+(t.right?30:-30)} y={at(0,(h+y)/2)[1]+8}>{h-y}</text>
      </>:<>
        <text x={at(w/2,h)[0]} y={at(w/2,h)[1]+33}>{w}</text>
        {mode==='算周长'&&<text x={at(0,0)[0]-35} y={at(0,h/2)[1]+8}>{h}</text>}
        <text x={at(b,0)[0]+(t.right?-27:27)} y={at(b,y/2)[1]+8}>{t.depth}</text>
        {mode==='剪去一块'&&<text x={at((a+b)/2,y)[0]} y={at(0,y)[1]+31}>{b-a}</text>}
      </>}
    </g>}
    {view&&progress> -1&&<>
      <Edge p={at(0,h)} q={at(w,h)} color={sea}/>
      <Edge p={at(a,y*(1-u))} q={at(b,y*(1-u))} color={blue}/>
      {u>0&&<path d={line(at(a,y),at(b,y))} stroke={blue} fill="none" strokeWidth="4" strokeDasharray="7 6"/>}
      {progress>=1&&(corner?
        <Edge p={at(b*(1-v),0)} q={at(b*(1-v),y)} color={orange}/>:
        <g opacity={.45+.55*v}>{[a,b].map(x=><Edge key={x} p={at(x,0)} q={at(x,y)} color={orange}/>)}</g>)}
      {corner&&v>0&&<path d={line(at(b,0),at(b,y))} stroke={orange} strokeWidth="4" strokeDasharray="6 7"/>}
    </>}
  </g>;
}
export function StepShapeLab({tool:t}:{tool:StepShape}){
  const edges=['移横边',t.shape==='缺角'?'移竖边':'看竖边'];
  const cut=['补齐','看小块','去掉小块'];
  const moves=t.mode==='分成两块'?['划一条线','看一块','看另一块']:
    t.mode==='补成整块'?cut:t.mode==='剪去一块'?[...cut,...edges]:['找底边',...edges];
  return <MathTrial label={t.shape+'图形'} moves={moves}>
    {(step,fraction)=><StepShapePicture tool={t} step={step} fraction={fraction}/>}
  </MathTrial>;
}
