/** 同一组积木从斜视转到正视，跟学和试摆共用三维模型。正投影时重合的格只显示一次。 */
import {useRef,useState} from 'react';
import {mathSelections,toggleChoice,type MathBlank} from '../../schema/book-math-options.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import {looking} from '../../schema/book-math-observe.ts';
import {lerp,type View} from '../../schema/book-math-space.ts';
import {assembleFaces,cubeBuildBoard,cubeBuildExample,cubeInk,cubeLabels,cubeObjects,cubePuzzles,cubeCode,cubeRows,cubeSides,layerCount,readCubes,trimCubes,
  type CubeViews,type CubeSide,type Matrix} from '../../schema/book-math-cube-views.ts';
import {TurnPicture,TurnLab} from './book-math-cube-turn.tsx';
import {Solids} from './book-math-solids.tsx';
import './book-math-cube-views.css';

const initial={yaw:.46,elevation:.37};
function faceCamera(side:CubeSide,t:number):View{
  const dest=looking(side);
  return {yaw:lerp(initial.yaw,dest.yaw,t),elevation:lerp(initial.elevation,dest.elevation,t)};
}
const inkColor='#214157',accent='#086b62';
function Model({m,view,layer=0,beam=false}:{m:Matrix;view:View;layer?:number;beam?:boolean}){
  const objects=cubeObjects(m,beam,layer);
  return objects.length?<Solids objects={objects} view={view} wide/>:
    <text x="400" y="190" textAnchor="middle" fill="#5b7777" fontSize="43">在格子里摆一摆</text>;
}
export function CubeFace({s}:{s:string}){
  const rows=cubeRows(s),w=rows[0].length,h=rows.length,d=Math.min(67,198/w,159/h);
  return <g transform={'translate('+(-d*w/2)+' '+(-d*h/2)+')'}>
    {rows.map((r,i)=>r.map((v,j)=>{
      if(!v||v===2&&r[j-1]===2)return null;
      const a=v===2?r.slice(j).filter(x=>x===2).length:1;
      return <rect key={i*10+j} x={j*d} y={i*d} width={a*d} height={d} fill={v===2?'#ffcc99':'#afe2d4'}
        stroke={v===2?'#975125':'#276e6a'} strokeWidth="3"/>;
    }))}
  </g>;
}
function Trio({tool,lit=-1}:{tool:CubeViews;lit?:number}){
  return <g textAnchor="middle" fontSize="36">{tool.pictures!.map((s,i)=>
    <g key={i} transform={'translate('+(156+i*244)+' 144)'}>
      {lit===i&&<rect x="-111" y="-93" width="222" height="187" fill="#fff1ca" stroke="#c28622" strokeWidth="4" rx="10"/>}
      <CubeFace s={s}/>
      <text y="141" fill={lit===i?accent:inkColor}>{tool.mode==='搭建'?cubeSides[i]+'面':'图'+'一二三'[i]}</text>
    </g>)}</g>;
}
function ModelRow({tool,view}:{tool:CubeViews;view:View}){
  const models=tool.models!,cols=models.length>6?Math.ceil(models.length/2):Math.min(3,models.length),h=models.length>3?140:260;
  return <g>{models.map((s,i)=>{
    const x=400+(i%cols-(cols-1)/2)*(740/cols),y=models.length>3?Math.floor(i/cols)*146+4:14;
    return <g key={i}>
      <svg x={x-365/cols} y={y} width={730/cols} height={h-18} viewBox="0 0 800 340">
        <Model m={cubeRows(s)} view={view} beam={tool.beam}/>
      </svg>
      {models.length>1&&<text x={x} y={y+h-7} fontSize="31" fill={inkColor} textAnchor="middle">{cubeLabels[i]}</text>}
    </g>;
  })}</g>;
}
export function CubeViewsPicture({tool,step,fraction}:{tool:CubeViews;step:number;fraction:number}){
  if(tool.mode==='转体')return <TurnPicture models={tool.models!} step={step} fraction={fraction}/>;
  if(tool.mode==='出题'){
    const view=tool.side!,look=tool.look!,m=cubeRows(cubePuzzles(tool.goal!.count,view,look).models[0]);
    return <g fill={inkColor} fontSize="29" textAnchor="middle">
      <text x="179" y="60">从{view}面看</text>
      <g transform="translate(179 157)"><CubeFace s={look}/></g>
      <text x="179" y="295">共 {tool.goal!.count} 块</text>
      {step===0?<text x="552" y="165">这些方块能叠起来吗？</text>:step>=3?
        <g transform="translate(557 158)"><CubeFace s={cubeCode(m)}/></g>:
        <svg x="315" y="12" width="458" height="253" viewBox="0 0 800 340">
          <Model m={m} view={step===2?faceCamera('上',fraction):initial}/>
        </svg>}
      {step>0&&<text x="548" y="295" fill={accent}>{step===1?'摆法可以不同':'这次从上面看'}</text>}
    </g>;
  }
  if(tool.mode==='试搭'){
    const goal=tool.goal!;
    const sample=trimCubes(cubeBuildExample(goal,cubeBuildBoard(goal))!), side=goal.front?'前':'上';
    const finished=step>=3;
    const angle=step===2?fraction:0;
    const view=faceCamera(side,angle);
    const layers=step===1&&fraction<.55?1:0;
    return <g textAnchor="middle" fill={inkColor} fontSize="32">
      <text x="176" y="49">{goal.count} 块小正方体</text>
      {goal.front?<g transform="translate(176 149)"><CubeFace s={goal.front}/>
        <text y="118">从前面看</text></g>:<text x="176" y="147">面贴着面</text>}
      <text x="176" y="313">{goal.top?'再对上面图':goal.front?'试着换一种摆法':'摆成一个整体'}</text>
      {step===0&&goal.top?<g transform="translate(565 149)"><CubeFace s={goal.top}/><text y="120">从上面看</text></g>:
        step===0?<text x="557" y="164" fill={accent}>你想先摆哪一块？</text>:
        <svg x="325" y="15" width="454" height="236" viewBox="0 0 800 340">
          <Model m={sample} view={view} layer={layers}/>
        </svg>}
      {step>0&&<text x="546" y="304" fill={accent}>{finished?'这是一种摆法':step===1?'先摆底层，再往上叠':'从'+side+'面比一比'}</text>}
    </g>;
  }
  if(tool.mode==='搭建'){
    if(step<3)return <Trio tool={tool} lit={[1,0,2][step]}/>;
    return <Model m={assembleFaces(tool.pictures!)!} view={initial}/>;
  }
  if(tool.mode==='分层'){
    const m=cubeRows(tool.models![0]),counts=layerCount(m),n=Math.min(step+1,counts.length);
    return <g textAnchor="middle" fill={inkColor}>
      <svg x="30" y="13" width="430" height="312" viewBox="34 0 732 340">
        <Model m={m} layer={step>=counts.length?0:n} view={{yaw:.57,elevation:lerp(.43,1.08,step>=counts.length?0:fraction)}}/>
      </svg>
      <text x="602" y="64" fontSize="33">{step>=counts.length?'合起来数':'从下数第 '+n+' 层'}</text>
      {counts.slice(0,step+Number(fraction===1)).map((v,i)=>
        <text key={i} x="602" y={288-50*i} fontSize="32" fill={i===step?accent:inkColor}>第 {i+1} 层　{v} 个</text>)}
    </g>;
  }
  const match=tool.mode==='连线';
  if(match&&step>=3)return <Trio tool={tool}/>;
  const side=match?cubeSides[step]:tool.side!,t=match?fraction:step===0?0:step===1?fraction:1;
  const view=faceCamera(side,t);
  if(match)return <g textAnchor="middle" fill={inkColor}>
    <svg x="38" y="34" width="460" height="266" viewBox="34 0 732 340">
      <Model m={cubeRows(tool.models![0])} view={view} beam={tool.beam}/>
    </svg>
    <text x="622" y="97" fontSize="39">从{side}面看</text>
    <text x="622" y="176" fontSize="29">找相同的图</text>
    <path d="M533 261H721" stroke="#accfcc" strokeWidth="9" strokeLinecap="round"/>
    <circle cx={533+188*t} cy="261" r="16" fill={accent}/>
  </g>;
  return <>
    <ModelRow tool={tool} view={view}/>
    <text x="400" y="324" textAnchor="middle" fill={accent} fontSize="32">
      {step?'从'+side+'面看':'观察摆法'}
    </text>
  </>;
}

export function CubeViewsLab({tool,field,id,ink,onChange,disabled}:{
  tool:CubeViews;field:MathBlank;id:string;ink:Point[][];onChange(ink:Point[][]):void;disabled:boolean
}){
  const [side,set]=useState<CubeSide>(),[level,limit]=useState(0),[yaw,rotate]=useState(initial.yaw);
  if(tool.mode==='转体')return <TurnLab models={tool.models!}/>;
  const view=side?looking(side):{yaw,elevation:initial.elevation};
  const mat=field.kind==='cubeMarks'?readCubes(field,ink)??readCubes(field,[])!:undefined;
  const build=tool.mode==='搭建'||tool.mode==='试搭'||tool.mode==='出题',layers=tool.mode==='分层'?layerCount(cubeRows(tool.models![0])).length:0;
  const respond=(i:number,j:number)=>{
    if(disabled||!mat||field.kind!=='cubeMarks')return;
    const next=mat.map(row=>[...row]);
    next[i][j]=(next[i][j]+1)%(field.limit+1);
    onChange(cubeInk(next));
  };
  return <div className="bk-cube-views">
    <div data-paper-nav>
      {tool.goal&&<>
        <strong>用 {tool.goal.count} 块，已经摆了 {mat!.flat().reduce((a,x)=>a+x,0)} 块</strong>
        {tool.mode==='出题'&&<svg viewBox="0 0 800 205" role="img" aria-label={'从'+tool.side+'面看'}>
          <g transform="translate(400 78)"><CubeFace s={tool.look!}/>
            <text y="110" fill={inkColor} textAnchor="middle" fontSize="33">从{tool.side}面看</text>
          </g>
        </svg>}
        {tool.goal.front&&<svg viewBox="0 0 800 218" role="img" aria-label="给定的视图">
          {[tool.goal.front,tool.goal.top].map((s,i)=>s&&<g key={i} transform={'translate('+(tool.goal!.top?250+i*300:400)+' 83)'}>
            <CubeFace s={s}/><text y="123" fill={inkColor} textAnchor="middle" fontSize="33">从{i?'上':'前'}面看</text>
          </g>)}
        </svg>}
      </>}
      {tool.mode==='搭建'&&<svg viewBox="0 0 800 312" role="img" aria-label="按前面、上面、左面依次排列的三张图"><Trio tool={tool}/></svg>}
      <svg viewBox={tool.models?.length===1&&!layers?'0 10 800 250':'0 0 800 340'} role="img" aria-label="可转动的积木">
        {build?<Model m={mat!} view={view}/>:layers?<Model m={cubeRows(tool.models![0])} view={view} layer={level}/>:
          <ModelRow tool={tool} view={view}/>}
      </svg>
      <div className="bk-math-options">
        {cubeSides.map(s=><button type="button" key={s} aria-pressed={side===s} onClick={()=>set(s)}>{s}面</button>)}
        <button type="button" aria-pressed={!side} onClick={()=>{set(undefined);rotate(initial.yaw);}}>斜看</button>
      </div>
      <input type="range" min="-180" max="180" aria-label="绕积木转动" value={Math.round(view.yaw*180/Math.PI)}
        onChange={e=>{set(undefined);rotate(+e.currentTarget.value*Math.PI/180);}}/>
      {!!layers&&<div className="bk-math-options">{Array.from({length:layers+1},(_,i)=>
        <button key={i} type="button" aria-pressed={level===i} onClick={()=>limit(i)}>{i?'看第'+i+'层':'看全部'}</button>)}</div>}
    </div>
    {mat&&field.kind==='cubeMarks'&&<div data-paper-cell={id}>
      <small data-paper-nav>{build?'每点一次加一层，到'+field.limit+'层再点清空。上边是后排。':'点一格涂一格，再点可以擦掉。'}</small>
      <div className="bk-cube-grid" style={{gridTemplateColumns:'repeat('+field.cols+',1fr)'}}>
        {mat.map((row,i)=>row.map((v,j)=><button type="button" key={10*i+j} onClick={()=>respond(i,j)}
          disabled={disabled} aria-pressed={v>0} aria-label={'第'+(i+1)+'行第'+(j+1)+'格'+(build?'，'+v+'层':'')}>{build&&v||''}</button>))}
      </div>
      {build&&<small>下边是前排</small>}
    </div>}
  </div>;
}

// 同伴只能看到两幅图。试搭的实物和上色顺序留在原卷，关闭小窗以后仍可修改。
export function CubeQuestionLab({tool,blanks,ids,disabled,at,change}:{
  tool:CubeViews;blanks:MathBlank[];ids:string[];disabled:boolean;at(id:string):Point[][];change(id:string,ink:Point[][]):void
}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [model,dir,draw]=blanks,[base,pick,grid]=ids;
  if(dir.kind!=='choice'||draw.kind!=='cubeMarks')return null;
  const side=mathSelections(at(pick),dir.choices)[0];
  const marked=readCubes(draw,at(grid))??readCubes(draw,[])!,sketch=cubeCode(trimCubes(marked));
  const toggle=(i:number,j:number)=>{
    if(disabled)return;
    const next=marked.map(row=>[...row]);
    next[i][j]=1-next[i][j];
    change(grid,cubeInk(next));
  };
  return <div className="bk-cube-views">
    <CubeViewsLab field={model} tool={tool} id={base} disabled={disabled} ink={at(base)} onChange={v=>change(base,v)}/>
    <div data-paper-cell={pick}>
      <div>{dir.label}</div>
      <div className="bk-math-options">{dir.choices.map((s,i)=>
        <button type="button" key={s} disabled={disabled} aria-pressed={side===s}
          onClick={()=>change(pick,toggleChoice(dir,at(pick),i))}>画{s}</button>)}</div>
    </div>
    <div data-paper-cell={grid}>
      <div>{side?'从'+side+'看':'选好方向再画图'} · 点格子涂色或擦掉</div>
      <div className="bk-cube-grid" style={{gridTemplateColumns:'repeat('+draw.cols+',1fr)'}}>
        {marked.map((row,i)=>row.map((v,j)=><button type="button" key={i*10+j} onClick={()=>toggle(i,j)}
          disabled={disabled} aria-label={'画第'+(i+1)+'行第'+(j+1)+'格'} aria-pressed={!!v}/>))}
      </div>
    </div>
    <div data-paper-nav className="bk-math-options">
      <button type="button" disabled={!side||!sketch} onClick={()=>dialog.current?.showModal()}>只给同伴看两幅图</button>
      <dialog ref={dialog} className="bk-cube-puzzle" aria-label="猜一猜我的摆法">
        <div>用 {tool.goal!.count} 块积木，可以怎样摆？</div>
        <svg role="img" aria-label="两幅视图" viewBox="0 0 570 270">
          {[tool.look!,sketch].map((s,i)=>s&&<g key={i} transform={'translate('+(145+i*280)+' 105)'}>
            <CubeFace s={s}/>
            <text y="143" fill={inkColor} textAnchor="middle" fontSize="32">从{i?side:tool.side+'面'}看</text>
          </g>)}
        </svg>
        <button type="button" onClick={()=>dialog.current?.close()}>回到积木</button>
      </dialog>
    </div>
  </div>;
}
