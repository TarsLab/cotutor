/** 摸取活动。抽签时背面相同的卡片按触摸次序翻开，两个盒子各自累计。答卷保留判断，试着摸不代替孩子选择。 */
import {useState} from 'react';
import {ballColors,leftInLot,pickFromLot,sortLot,wholeLot,type ChanceDraw,type Lot} from '../../schema/book-math-chance-draw.ts';

const ink='#213d56';
export function Counter({name,item}:{name:string;item:ChanceDraw['item']}){
  const fill=ballColors[name as keyof typeof ballColors];
  if(item==='节目卡')return <g>
    <rect x="-39" y="-26" width="78" height="52" rx="7" fill="#fff6d9" stroke="#91683c" strokeWidth="2"/>
    <text x="0" y="7" fontSize="21" fill={ink} textAnchor="middle">{name}</text>
  </g>;
  return <g stroke={ink} strokeWidth="1.6" fill={fill}>
    {item==='棋子'?<>
      <path d="M-6 -2 Q-7 12 -17 15 L-17 20 Q0 26 17 20 L17 15 Q7 12 6 -2Z"/>
      <circle cy="-9" r="12"/>
    </>:<circle r="20"/>}
    <circle cx="-5" cy={item==='棋子'?-13:-7} r="4" fill="white" stroke="none" opacity=".75"/>
  </g>;
}
function Rack({lot,item,p=2,taken=[]}:{lot:Lot;item:ChanceDraw['item'];p?:number;taken?:string[]}){
  const all=wholeLot(lot),wide=item==='节目卡',n=all.length,cols=wide?3:Math.min(n,5),rows=Math.ceil(n/cols);
  const dx=wide?94:63,dy=wide?59:56;
  const finishing=Math.max(0,Math.min(1,p-1));
  function place(i:number){
    const line=Math.floor(i/cols),width=Math.min(cols,n-line*cols);
    return [170+(i%cols-(width-1)/2)*dx,98+(line-(rows-1)/2)*dy];
  }
  return <svg role="img" aria-label={lot.map(g=>g.name+g.count).join('，')} viewBox="0 0 340 196" width="100%">
    <rect x="3" y="3" width="334" height="190" rx="22" stroke="#7698a8" strokeWidth="3" fill="#edf7fa"/>
    {all.map((name,i)=>{
      const [x,y]=place(i),[a,b]=place(i%2?Math.floor(n/2)+Math.floor(i/2):Math.floor(i/2));
      return <g key={i} opacity={taken.includes(name)?1-finishing*.9:1} transform={`translate(${a+(x-a)*finishing} ${b+(y-b)*finishing})`}>
        <Counter name={name} item={item}/>
      </g>;
    })}
  </svg>;
}
export function ChanceDrawPicture({tool:t,step,fraction}:{tool:ChanceDraw;step:number;fraction:number}){
  const p=step+fraction,rows=t.right?[t.lot,t.right]:[t.lot];
  const question=t.ask==='抽签'?'抽走的卡不放回':t.ask==='同取'?'一起取3枚，只看颜色组合，不计顺序':
    t.right?'哪一盒'+t.ask+'摸出'+t.target+t.item+'？':'每'+(t.item==='节目卡'?'张卡':'枚棋子')+'被抽中的机会相同';
  return <g textAnchor="middle" fill={ink}>
    <text x="400" y="36" fontSize="26">{question}</text>
    {rows.map((lot,i)=><g key={i}>
      <svg x={rows.length===1?220:i?417:23} y="48" width="360" height="209"><Rack lot={lot} p={p} item={t.item} taken={t.removed}/></svg>
      <text x={rows.length===1?400:i?597:203} y="300" fontSize="24">
        {t.right?(i?'右盒':'左盒')+'  ':''}
        {p>=2?t.ask==='抽签'?(t.removed?'已抽走'+t.removed.join('、'):'还没有抽走卡'):
          lot.map(g=>g.name+g.count).join('  '):''}
      </text>
    </g>)}
  </g>;
}
function Lottery({t}:{t:ChanceDraw}){
  const available=leftInLot(t.lot,t.removed??[])!;
  const [order,set]=useState<string[]>([]),[seen,flip]=useState<number[]>([]);
  const shuffle=()=>{set(pickFromLot(available,available.length));flip([])};
  return <>
    {t.removed&&<div>已抽走 {t.removed.join('、')}</div>}
    {!order.length?<Rack lot={t.lot.filter(g=>!t.removed?.includes(g.name))} item={t.item}/>:<>
      <div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:6,margin:'10px auto'}}>
        {order.map((name,i)=><button type="button" key={i} aria-label={seen.includes(i)?name:'第'+(i+1)+'张卡'}
          style={{borderRadius:8,padding:0,fontSize:'1em',minHeight:56,color:ink,background:seen.includes(i)?'#fff1ca':'#c5ebfa',border:'2px solid #6d999e'}}
          disabled={seen.includes(i)||t.ask==='最多'&&!!seen.length}
          onClick={()=>flip([...seen,i])}>{seen.includes(i)?name:'？'}</button>)}
      </div>
      <div aria-live="polite">{seen.length?'抽到 '+seen.map(i=>order[i]).join('、'):'点卡片，翻开看'}</div>
    </>}
    <div className="bk-math-options"><button type="button" onClick={shuffle}>{order.length?'重新洗牌':'洗牌扣好'}</button></div>
  </>;
}
function TryBox({t,lot,side}:{t:ChanceDraw;lot:Lot;side:string}){
  const [log,keep]=useState<string[]>([]),three=t.ask==='同取';
  const once=()=>sortLot(lot,pickFromLot(wholeLot(lot),three?3:1));
  return <div style={{flex:'1 1 160px',maxWidth:340}}>
    <Rack item={t.item} lot={lot}/>
    <div aria-live="polite">{log.length?side+'第'+log.length+'次 · '+log.at(-1):side}</div>
    <div className="bk-math-options" style={{margin:'6px auto'}}>
      <button type="button" onClick={()=>keep([...log,once()])}>{side+(three?'摸出3枚':'摸一次')}</button>
      <button type="button" onClick={()=>keep([...log,...Array.from({length:10},once)])}>{side+'连试10次'}</button>
      {!!log.length&&<button type="button" onClick={()=>keep([])}>{side+'重来'}</button>}
    </div>
    {log.length>0&&<div style={{fontSize:'.91em',overflowWrap:'anywhere'}}>
      {three?'摸到过 '+[...new Set(log)].join('、'):
        lot.map(({name})=>name+log.filter(s=>s===name).length+'次').join('  ')}
    </div>}
  </div>;
}
export function ChanceDrawLab({tool:t}:{tool:ChanceDraw}){
  return <div data-paper-nav style={{width:'100%',maxWidth:t.right?610:344,textAlign:'center',color:ink}}>
    {t.item==='节目卡'?<Lottery t={t}/>:<>
      <div style={{display:'flex',flexWrap:'wrap',gap:6,justifyContent:'center'}}>
        <TryBox t={t} lot={t.lot} side={t.right?'左盒':''}/>
        {t.right&&<TryBox t={t} lot={t.right} side="右盒"/>}
      </div>
      <div style={{fontSize:'.86em',marginTop:4}}>{t.ask==='同取'?'一次摸3枚，全部放回再试':'每次摸出后放回摇匀'}</div>
    </>}
  </div>;
}
