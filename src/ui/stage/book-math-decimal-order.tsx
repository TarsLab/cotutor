/** 同一张卡的长度、姓名、人民币数随卡移动。独立作答可交换任意两张，不替孩子选名次或符号。 */
import { useState } from 'react';
import { amountPlaces,firstDifference,hundredths,orderAfter,orderRow,orderSign,positionX,type DecimalOrder } from '../../schema/book-math-decimal-order.ts';
import './book-math-paper-cut.css';
const ink='#153e55',green='#086657',amber='#a24720',blue='#205d90';

function Strips({t,s}:{t:DecimalOrder;s:number}){
  return <g textAnchor="middle">
    {t.items.map((a,i)=>{
      const count=hundredths(a)/10,whole=Math.floor(count/10),lit=s>=i+1;
      return <g key={i} transform={'translate(0 '+(i*149+37)+')'}>
        <text x="112" y="81" fill={ink} fontSize="54">{a.value}</text>
        {Array.from({length:Math.max(1,Math.ceil(count/10))},(_,k)=>
          <g key={k} transform={'translate('+(201+k*152)+' 0)'}>
            {Array.from({length:10},(_,j)=>
              <rect key={j} x={j*13} width="13" height="118" fill={k*10+j<count?(k<whole?'#86c7de':'#a5dec9'):'#fafcfd'}
                stroke="#679aab" strokeWidth="1"/>)}
            <rect width="130" height="118" fill="none" stroke={lit?green:'#6998a8'} strokeWidth={lit?4:2}/>
          </g>)}
      </g>;
    })}
    <text x="112" y="192" fontSize="48" fill={green}>{s>=2?orderSign(t):'？'}</text>
  </g>;
}
function Columns({t,s}:{t:DecimalOrder;s:number}){
  const diff=firstDifference(t),lit=s>=1,done=s>=2;
  const rows=t.items.map(amountPlaces);
  const scales=t.items.map(v=>v.unit==='分米'||v.value.endsWith('/10')?1:
    v.value.endsWith('/100')?2:v.value.split('.')[1]?.length??0);
  const skipTens=rows.every(d=>d[0]==='0');
  const unit=t.items[0].unit==='分米'?'米':t.items[0].unit;
  return <g textAnchor="middle">
    {['十位','个位','十分位','百分位'].map((name,j)=>(j===0&&skipTens||j>=2+Math.max(...scales))?null:<g key={name}>
      <text x={positionX(j)} y="33" fontSize="26" fill={ink}>{name}</text>
      <rect x={positionX(j)-42} y="51" width="84" height="254" rx="13" fill={done&&diff===j?'#ffdfa3':'#edf6f9'}/>
    </g>)}
    {t.items.map((a,i)=><g key={i} transform={'translate(0 '+(i*129+129)+')'}>
      <text x="134" y="0" fontSize="42" fill={ink}>{a.value}{a.unit}</text>
      {lit&&<>
        {rows[i].map((n,j)=>(j===0&&n==='0'||j>=2+scales[i])?null:<text key={j} x={positionX(j)}
          y="0" fontSize="58" fill={done&&diff===j?amber:green}>{n}</text>)}
        {scales[i]>0&&<circle cx={positionX(1)+63} cy="-5" r="6" fill={amber}/>}
        <text x={positionX(Math.max(...scales)+1)+82} y="0" fontSize="39" fill={blue}>{unit}</text>
      </>}
    </g>)}
    <text x="134" y="197" fontSize="48" fill={green}>{done?orderSign(t):'？'}</text>
  </g>;
}

export function DecimalOrderPicture({tool:t,step,fraction}:{tool:DecimalOrder;step:number;fraction:number}){
  const s=step+fraction;
  if(t.mode==='compare')return t.strips?<Strips t={t} s={s}/>:<Columns t={t} s={s}/>;
  const n=t.items.length,old=orderAfter(t,step),next=orderAfter(t,step+1),height=288/n-8;
  const moving=next[step],changed=moving!==old[step];
  return <g textAnchor="middle">
    <text x="400" y="28" fontSize="26" fill={ink}>{t.mode==='ascending'?'从小到大':'从大到小'}</text>
    {[...old.filter(i=>i!==moving),...(moving===undefined?[]:[moving])].map(i=>{
      const row=next.indexOf(i),first=old.indexOf(i),moved=row<s;
      const x=changed&&i===moving?Math.sin(fraction*Math.PI)*45:0;
      const y=orderRow(first+(row-first)*fraction,n);
      const a=t.items[i],cm=a.unit==='米',color=moved?green:ink;
      const crossing=changed&&i!==moving&&row!==first;
      return <g key={i} transform={'translate('+x+' '+y+')'} fontSize="38" fill={color}
        opacity={crossing?1-.85*Math.sin(fraction*Math.PI):1}>
        <rect x="93" y={-height/2} width="647" height={height} rx="11" fill={moved?'#c7ede3':'#e6f0f6'} stroke={moved?green:'#7ba7bb'} strokeWidth="2"/>
        {moved&&<text x="51" y="13">{row+1}</text>}
        {a.name&&<text x="193" y="13">{a.name}</text>}
        <text x="416" y="14" fontSize="44">{a.value}{a.unit}</text>
        {cm&&<text x="627" y="12" fontSize="33">{hundredths(a)}厘米</text>}
      </g>;
    })}
  </g>;
}

export function DecimalOrderLab({tool:t}:{tool:DecimalOrder}){
  const [cards,setCards]=useState(t.items),[selected,set]=useState<number>();
  function choose(i:number){
    if(selected===undefined){set(i);return;}
    const next=[...cards];
    [next[i],next[selected]]=[next[selected],next[i]];
    setCards(next);set(undefined);
  }
  return <div className="bk-cutout bk-decimal-sort" data-paper-nav="">
    <small>点两张卡交换位置，再填到下面</small>
    <div>{cards.map((a,i)=><button type="button" key={i} aria-pressed={selected===i}
      style={{background:selected===i?'#a8e4d0':undefined}} onClick={()=>choose(i)}>{a.name} {a.value}{a.unit}</button>)}</div>
  </div>;
}
