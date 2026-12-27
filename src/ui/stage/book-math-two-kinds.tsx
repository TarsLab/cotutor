/** 卡片各代表一件物品。交换只改变一格的单位量，顺序不影响结果。试做时显示摆出的数量，不替孩子填写答案。 */
import type {Point} from '../../schema/book-lesson-story.ts';
import {exchangeCell,exchangeWork,exchangeInk,exchangeNow,readExchange,type TwoKinds} from '../../schema/book-math-two-kinds.ts';

const tint=['#d5f4f2','#ffebc7'],dark=['#096060','#804418'];
const amount=(x:number)=>x<0?'扣'+(-x):String(x);
const unitText=(t:TwoKinds,id:number)=>t.names[id]+' '+amount(t.values[id])+t.unit;
export function TwoKindsPicture({tool:t,step,fraction}:{tool:TwoKinds;step:number;fraction:number}){
  const {from,into,first,delta,amount:gap,times}=exchangeWork(t);
  const p=step+fraction,changed=step<2?0:step===2?+(fraction>=.5):step===3?1:step>=5?times:Math.round(1+fraction*(times-1));
  const {low,high,sum}=exchangeNow(t,from?t.count-changed:changed);
  const rate=t.values[0]<0?t.values[1]+'＋'+(-t.values[0]):t.values[1]+'−'+t.values[0];
  return <g textAnchor="middle" fontSize="23" fill="#19486a">
    {t.names.map((name,i)=><text key={i} x={213+i*374} y="39" fill={dark[i]} fontSize={Math.min(24,321/(name.length+t.unit.length+3))}>
      {unitText(t,i)}</text>)}
    {Array.from({length:t.count},(_,i)=>{
      const {x,y,w,h}=exchangeCell(t.count,i),id=i<changed?into:from;
      return <g key={i}>
        <rect x={x-w/2+2} y={y-h/2+2} width={w-4} height={h-4} rx="8" fill={tint[id]}
          stroke={dark[id]} strokeWidth={step===2&&!i?4:1.4}/>
        <text x={x} y={y+8} fill={dark[id]} fontSize="22">{amount(t.values[id])}</text>
      </g>;
    })}
    <text x="400" y="254">{p>=5?t.names[0]+low+t.piece+'，'+t.names[1]+high+t.piece+'，合计'+sum+t.unit:
      p>=2?'先算 '+t.count+'×'+t.values[from]+'＝'+first+t.unit:'共有 '+t.count+t.piece+'　目标 '+t.total+t.unit}</text>
    {p>=3&&<text x="400" y="303">{p>=4?'相差 '+gap+t.unit+'　':''}换一{t.piece}{from?'少':'多'} {rate}＝{delta}{t.unit}</text>}
  </g>;
}
export function TwoKindsLab({tool:t,ink,disabled,onChange}:{
  tool:TwoKinds;ink:Point[][];disabled:boolean;onChange(v:Point[][]):void
}){
  const {swapped,low,high,a,b,sum}=readExchange(t,ink)??readExchange(t,[])!;
  const {from,into}=exchangeWork(t);
  const use=(i:number)=>swapped.has(i)?into:from;
  const flip=(i:number)=>{
    if(swapped.has(i))swapped.delete(i);else swapped.add(i);
    onChange(exchangeInk([...swapped]));
  };
  const slots=Array.from({length:t.count},(_,i)=>i);
  const set=(n:number)=>onChange(exchangeInk(slots.slice(0,n)));
  return <div data-paper-nav style={{width:'100%',maxWidth:570,textAlign:'center'}}>
    <p>每一格代表一{t.piece}。点一格换一种，再点换回来。</p>
    <div style={{display:'flex',flexWrap:'wrap',justifyContent:'center',gap:6,marginBottom:6}}>
      {t.names.map((_,i)=><span key={i} style={{background:tint[i],color:dark[i],padding:'4px 8px',borderRadius:8}}>{unitText(t,i)}</span>)}
    </div>
    <div style={{display:'flex',flexWrap:'wrap',justifyContent:'center',gap:4}}>
      {slots.map(i=>{
        const j=use(i);
        return <button key={i} type="button" disabled={disabled} aria-pressed={swapped.has(i)}
          aria-label={'第'+(i+1)+t.piece+'，'+t.names[j]} onClick={()=>flip(i)}
          style={{width:50,minHeight:46,padding:0,borderRadius:8,fontSize:18,lineHeight:1.2,
            color:dark[j],background:tint[j],border:'1px solid '+dark[j]}}>{amount(t.values[j])}</button>;
      })}
    </div>
    <div className="bk-math-options" style={{marginTop:8}}>
      {[into,from].map(i=>{
        const next=slots.find(k=>use(k)!==i);
        return <button key={i} type="button" disabled={disabled||next===undefined}
          onClick={()=>next!==undefined&&flip(next)}>换成{t.names[i]}</button>;
      })}
      <button type="button" disabled={disabled||!swapped.size} onClick={()=>set(0)}>回到开始</button>
    </div>
    <output>{t.names[0]}{low}{t.piece}　{t.names[1]}{high}{t.piece}<br/>
      {t.values[0]<0?'加'+b+t.unit+'，扣'+(-a)+t.unit:a+'＋'+b}
      {sum>=0?'，共'+sum+t.unit:'，扣的多'+(-sum)+t.unit}</output>
    <p>题目给出的总量是 {t.total} {t.unit}</p>
  </div>;
}
