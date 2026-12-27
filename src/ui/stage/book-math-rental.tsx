/**
 * 每条船画出固定的座位，孩子可以增减船只，把想留下的组合逐行记到答卷。
 * 没记下的组合可继续试摆。交给老师时只呈现已经记录的方案。
 */
import type { Point } from '../../schema/book-lesson-story.ts';
import { cost, fleetInk, fleetName, readFleet, rentals, seats, trials, type Boats, type Fleet, type Rental } from '../../schema/book-math-rental.ts';

const ink='#1b4154',blue='#1765a2',teal='#087665';
function Deck({t,boats}:{t:Rental;boats:Boats}){
  return <>{boats.map((count,i)=>{
    const n=i?t.small:t.big,color=i?teal:blue,h=18*Math.ceil(n/2)+22;
    const w=Math.min(99,565/Math.max(1,count));
    return <g key={i} transform={'translate(0 '+(57+i*98)+')'}>
      <text fill={color} x="115" y="9" fontSize="30" textAnchor="middle">{i?'小':'大'}船 {count} 条</text>
      {Array.from({length:count},(_,k)=>
        <g key={k} transform={'translate('+(215+(k+.5)*w)+' 0)'}>
          <path d={`M0 ${-h/2} Q31 ${-h/3} 26 0 L22 ${h/2} H-22 L-26 0 Q-31 ${-h/3} 0 ${-h/2}Z`}
            fill={i?'#dbf4ec':'#deedfd'} stroke={color} strokeWidth="3" strokeLinejoin="round"/>
          {Array.from({length:n},(_,j)=><circle key={j} cx={j%2?10:-10} cy={-h/2+24+18*Math.floor(j/2)}
            r="6" fill={color}/>)}
        </g>)}
    </g>;
  })}</>;
}
export function RentalPicture({tool:t,step,fraction}:{tool:Rental;step:number;fraction:number}){
  const list=t.fee?rentals(t):trials(t), done=step>=list.length;
  const p=list[Math.min(step,list.length-1)],sum=seats(t,p);
  if(done) return <g textAnchor="middle">
    {rentals(t).map((row,i,all)=>{
      const pitch=Math.min(91,316/all.length),y=170+(i-(all.length-1)/2)*pitch;
      return <g key={i}>
        <rect x="62" y={y-pitch*.43} width="676" height={pitch*.86} rx="12" fill={i%2?'#e3f4ef':'#e7f0ff'}/>
        <text x="286" y={y+10} fontSize="29" fill={ink}>{fleetName(row)}</text>
        <text x="598" y={y+10} fontSize="30" fill={teal}>{t.fee?cost(t,row)+'元':seats(t,row)+'人'}</text>
      </g>;
    })}
  </g>;
  return <>
    <Deck t={t} boats={p}/>
    <g textAnchor="middle">
      <rect x="88" y="204" width="624" height="65" rx="14" fill="#e1f2ed"/>
      <text fill={ink} x="400" y="247" fontSize="32">
        {p[0]} × {t.fee?.[0]??t.big} ＋ {p[1]} × {t.fee?.[1]??t.small} ＝ {fraction>=1?(t.fee?cost(t,p):sum):'？'}
      </text>
      <text fill={teal} x="400" y="311" fontSize="27">
        {t.fee?'大船和小船合起来要多少元':fraction<1?'算一算，一共有几个座位':sum===t.people?'正好坐满':'还剩'+(t.people-sum)+'人'}
      </text>
    </g>
  </>;
}

export function FleetPaper({id,tool:t,field,ink:strokes,disabled,onChange}:{
  id:string;tool:Rental;field:Fleet;ink:Point[][];disabled:boolean;onChange(ink:Point[][]):void;
}){
  const {rows,draft}=readFleet(field,strokes)??{rows:[],draft:[0,0] as Boats};
  const store=(saved:Boats[],pending:Boats)=>{ if(!disabled) onChange(fleetInk(saved,pending)); };
  const change=(k:number,amount:number)=>{
    const next:Boats=[...draft];
    next[k]+=amount;
    store(rows,next);
  };
  const same=rows.some(([a,b])=>a===draft[0] && b===draft[1]);
  return <div className="bk-net-paper" data-paper-cell={id}>
    <div data-paper-nav="">
      <svg viewBox="0 0 800 205" role="img" aria-label={fleetName(draft)} style={{touchAction:'pan-y'}}>
        <Deck t={t} boats={draft}/>
      </svg>
      <div className="bk-math-options">
        {['大船','小船'].map((s,i)=><span key={s}>
          <button type="button" disabled={disabled || draft[i]===0} aria-label={'少一条'+s} onClick={()=>change(i,-1)}>−</button>
          {' '+s+' '+draft[i]+' '}
          <button type="button" disabled={disabled || draft[i]>=(i?field.little:field.large)}
            aria-label={'多一条'+s} onClick={()=>change(i,1)}>＋</button>
        </span>)}
      </div>
      <div className="bk-math-options">
        <span>现在有 {seats(t,draft)} 个座位</span>
        <button type="button" disabled={disabled || !draft.some(Boolean) || same || rows.length>=9}
          onClick={()=>store([...rows,draft],[0,0])}>{same?'已记下':'记一行'}</button>
        <button type="button" disabled={disabled || !draft.some(Boolean)} onClick={()=>store(rows,[0,0])}>重新摆</button>
      </div>
    </div>
    {rows.map((row,i)=><div key={row.join(',')} className="bk-math-options" data-recorded-fleet="">
      <span>{i+1}. {fleetName(row)}</span>
      <span data-paper-nav="">
        <button type="button" disabled={disabled} aria-label={'去掉第'+(i+1)+'行'}
          onClick={()=>store(rows.filter((_,k)=>k!==i),draft)}>去掉</button>
      </span>
    </div>)}
  </div>;
}
