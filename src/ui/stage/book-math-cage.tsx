/** 课本的圆头和线脚保留在同一位置。跟学演示添、减和抬脚，作答可以任意换一只，不预置解。 */
import type {BookInk} from '../../schema/index.ts';
import {cageColumns,columnX,groundFeet,type CageTable,cageInk,cagePlace,cageStart,cageValue,putRabbits,readCage,solveCage,type Cage,type Flock} from '../../schema/book-math-cage.ts';
import './book-math-cage.css';

function Animal({rabbit,half,pair=false,extra=false}:{rabbit:boolean;half:boolean;pair?:boolean;extra?:boolean}){
  const body='#245669',red='#b2421c';
  return <g strokeWidth="4.4" strokeLinecap="round">
    <path d="M-12 -2V32" stroke={pair?'#027366':body}/>
    <path d="M12 -2V32" stroke={half?'#bed1d7':body} strokeDasharray={half?'4 6':undefined}/>
    {rabbit&&<>
      <path d="M-14 -2L-32 32" stroke={red}/>
      <path d="M14 -2L32 32" stroke={half?'#e0c7bb':red} strokeDasharray={half?'4 6':undefined}/>
    </>}
    {pair&&<circle cx="-12" cy="33" r="7" fill="#027366"/>}
    {extra&&rabbit&&<circle cx="-32" cy="33" r="7" fill={red}/>}
    <circle cy="-16" r="20" fill={rabbit?'#ffebd2':'#e9f6fc'} stroke={body}/>
  </g>;
}

export function CagePicture({tool:t,step,fraction}:{tool:Cage;step:number;fraction:number}){
  const lift=t.mode==='抬脚',n=t.heads,k=solveCage(t),start=cageStart(t);
  const next=start+Math.sign(k-start);
  const at=step+fraction;
  const r=lift?k:at<1.5?start:at<=2?next:Math.round(next+(k-next)*Math.min(1,at-2));
  const half=lift&&at>=1.5,pair=half&&at>=2.5,extra=pair&&at>=3.5;
  return <g fill="#183e56" fontSize="30" textAnchor="middle">
    <text x="400" y="36">{half?'抬起一半的脚，虚线不数':n+' 个头　要凑 '+t.feet+' 只脚'}</text>
    {putRabbits(n,r).rabbits.map((isRabbit,i)=>{
      const {x,y,size}=cagePlace(n,i);
      return <g key={i} transform={'translate('+x+' '+y+') scale('+size/86+')'}>
        <Animal rabbit={isRabbit} half={half} pair={pair} extra={extra}/>
      </g>;
    })}
    <text x="400" y="320">{lift&&!extra?pair?'每个头先配一只脚，共 '+n+' 只':half?'留下 '+t.feet/2+' 只脚':'鸡有两只脚，兔有四只脚':
      extra?'多出 '+k+' 只脚，有 '+k+' 只兔':cageValue(n,r,false)}</text>
  </g>;
}

type Ink=BookInk['ink'];
export function CageLab({tool:t,disabled,id,ink,onChange}:{tool:Cage;disabled:boolean;id:string;ink:Ink;onChange(ink:Ink):void}){
  const f=readCage(t,ink)??putRabbits(t.heads,cageStart(t));
  const {rabbits,half}=f,draw=t.mode==='添脚',r=rabbits.filter(Boolean).length;
  const set=(state:Flock)=>{if(!disabled)onChange(cageInk(state));};
  const toggle=(i:number)=>set({half,rabbits:rabbits.map((v,j)=>i===j?!v:v)});
  const add=rabbits.indexOf(false),sub=rabbits.lastIndexOf(true);
  return <div className="bk-cage" data-paper-cell={id}>
    <small>{draw?'第一只已经添好。点别的圆，添上或擦掉一双脚。':
      '点一只动物换成另一种。鸡有两只脚，兔有四只脚。'}</small>
    <div className="bk-cage-grid">{rabbits.map((v,i)=>
      <button key={i} type="button" aria-label={'第'+(i+1)+'只，'+(v?'兔':'鸡')} disabled={disabled||draw&&i===0}
        data-fixed={draw&&i===0||undefined} onClick={()=>toggle(i)}>
        <svg viewBox="-40 -40 80 80"><Animal rabbit={v} half={half} pair={half} extra={half}/></svg>
      </button>)}</div>
    <output>{cageValue(t.heads,r,half)}</output>
    {half&&<small>虚线表示抬起的脚。每个头先配一只绿点标出的脚，再数红点。</small>}
    <div className="bk-math-options" data-paper-nav>
      <button type="button" disabled={disabled||add<0} onClick={()=>toggle(add)}>鸡换兔</button>
      <button type="button" disabled={disabled||sub<(draw?1:0)} onClick={()=>toggle(sub)}>兔换鸡</button>
      {t.mode==='抬脚'&&<button type="button" aria-pressed={half} disabled={disabled}
        onClick={()=>set({rabbits,half:!half})}>{half?'放下脚':'抬起一半的脚'}</button>}
      <button type="button" disabled={disabled||!ink.length} onClick={()=>onChange([])}>重来</button>
    </div>
  </div>;
}

export function CageTablePicture({tool:t,step,fraction}:{tool:CageTable;step:number;fraction:number}){
  const n=t.heads,h=80,w=680/(n+2),first=n-t.first;
  return <g fill="#183e56" fontSize="34" textAnchor="middle">
    {Array.from({length:n+2},(_,k)=>{
      const i=k-1,x=columnX(n,i),r=i-first;
      const active=step>0&&step===r+1;
      const data=i<0?['鸡','兔','脚']:[n-i,i,groundFeet(n,i,false)];
      return <g key={k}>{data.map((v,j)=>{
        const y=85+h*j;
        const visible=(!j&&i<(t.chickensGiven??n+1))||i<first||
          (r<t.columns&&(step>r+1||active&&fraction>=[.1,.35,.75][j]));
        return <g key={j}>
          <rect x={x-w/2} y={y-h/2} width={w} height={h} stroke="#7c9cab" strokeWidth="2"
            fill={active||j===2&&i>=first-1&&r<t.columns&&step>t.columns?'#ffedbd':i<0?'#d1efea':'#f8fbfb'}/>
          {visible&&<text x={x} y={y+12}>{v}</text>}
        </g>;
      })}</g>;
    })}
  </g>;
}

export function CageTablePaper({tool:t,field}:{tool:CageTable;field(i:number):React.ReactNode}){
  return <div className="bk-stat-fields">
    <div>每列都有 {t.heads} 个头</div>
    <div data-items>{cageColumns(t).map(({c,cells},i,cols)=>{
      const start=cols.slice(0,i).reduce((n,col)=>n+col.cells.length,0);
      const rabbit=start+cells.length-2;
      return <div key={i}>
        {cells.length===2?<span>鸡 {c} 只</span>:<><span>鸡（只）</span>{field(start)}</>}
        <span>兔（只）</span>{field(rabbit)}
        <span>脚（只）</span>{field(rabbit+1)}
      </div>;
    })}</div>
  </div>;
}
