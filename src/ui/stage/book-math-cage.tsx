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

export const CagePicture = { solveCage, cageStart, putRabbits, cagePlace, Animal, cageValue };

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

export const CageTablePicture = { columnX, groundFeet };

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
