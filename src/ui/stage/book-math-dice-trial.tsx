/** 骰子与两枚硬币。按颜色列出有序搭配，另存真实投掷和自订规则。试验图可以拷贝同页前一轮，再继续积累。 */
import {useState} from 'react';
import {bookPlan} from '../../schema/book-activity.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import {diePairs,readRolls,readRules,rollInk,rollLimit,rulesInk,scoreFor,shownRolls,
  simulateRoll,sums,teacherSums,trialChart,type DiceTrial} from '../../schema/book-math-dice-trial.ts';
import {BarChartLab} from './book-math-bar-chart.tsx';

const ink='#183859',green='#9be0c1',gold='#ffe199',light='#d5edf8',pink='#ffcfb7';
const tiles=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
function Die({n,x,y,color}:{n:number;x:number;y:number;color:string}){
  return <g transform={`translate(${x} ${y})`}>
    <rect x="-31" y="-31" width="62" height="62" fill={color} stroke={ink} strokeWidth="2" rx="10"/>
    {tiles[n].map(i=><circle key={i} cx={(i%3-1)*17} cy={(Math.floor(i/3)-1)*17} r="5.5" fill={ink}/>)}
  </g>;
}
function Pairs({targets,rows=6,focus,highlight}:{targets:number[];rows?:number;focus?:number;highlight?:Point}){
  return <g fill={ink} textAnchor="middle" fontSize="26">
    {Array.from({length:6},(_,i)=><g key={i}>
      <rect x="48" y={50+i*44} width="45" height="41" rx="8" fill={green}/>
      <text x="70" y={79+i*44}>{i+1}</text>
      <rect x={98+i*49} y="5" width="45" height="40" rx="8" fill={gold}/>
      <text x={121+i*49} y="33">{i+1}</text>
    </g>)}
    <text x="70" y="33">＋</text>
    {diePairs.map(([a,b])=>{
      const x=72+49*b,y=27+44*a,s=a+b,active=highlight?.[0]===a&&highlight[1]===b;
      return <g key={x+'-'+y} transform={`translate(${x} ${y})`}>
        <rect x="-22" y="-20" width="44" height="40" rx="5" stroke={active?ink:'#a8c9d4'} strokeWidth={active?4:1}
          fill={a>rows?'#f7f9fb':s===focus?gold:targets.includes(s)?pink:light}/>
        {a<=rows&&<text y="9">{s}</text>}
      </g>;
    })}
  </g>;
}
const coins=['正正','正反','反正','反反'];
const cards=['单数','双数'];
function CoinPairs({n=4,last}:{n?:number;last?:number}){
  return <g textAnchor="middle" fill={ink}>
    {coins.map((pair,k)=><g key={k} transform={`translate(${k%2*184+113} ${Math.floor(k/2)*138+90})`}>
      <rect x="-84" y="-58" width="168" height="118" rx="17" fill={k>=n?'#f4f8fb':k%3?light:pink}
        stroke={last===k?ink:'#89aabe'} strokeWidth={last===k?5:1}/>
      {k<n&&[...pair].map((s,i)=><g key={i}>
        <circle cx={i?36:-36} r="30" fill={i?gold:green} stroke={ink} strokeWidth="2"/>
        <text x={i?36:-36} y="10" fontSize="30">{s}</text>
      </g>)}
    </g>)}
  </g>;
}
export function DiceTrialPicture({tool:t,step,fraction}:{tool:DiceTrial;step:number;fraction:number}){
  const p=step+fraction,coin=t.mode==='双币',solo=t.mode==='一枚',game=t.mode==='游戏',chart=t.mode==='画图',create=t.mode==='自订';
  const n=p>=3?shownRolls.length:p>=1?Math.floor(1+(p-1)*11):0;
  const {counts,first,second}=scoreFor(shownRolls.slice(0,n));
  const rule=t.mode==='比机会',target=create?sums.filter(s=>s%2):rule?teacherSums:[];
  const [a,b]=shownRolls[Math.max(0,n-1)];
  if(game||chart)return <g fill={ink} textAnchor="middle">
    <Die n={a} x={74} y={55} color={green}/><Die n={b} x={181} y={55} color={gold}/>
    <text x="128" y="64" fontSize="29">＋</text>
    <text x="263" y="65" fontSize="31">{n?'＝'+(a+b):'？'}</text>
    <text x="521" y="47" fontSize="26">举例　已记{n}次</text>
    <text x="521" y="87" fontSize="24">{game?'老师'+first+'次，同学'+second+'次':'横轴是和，纵轴是次数'}</text>
    <path d="M54 115V276H750" stroke={ink} fill="none" strokeWidth="2"/>
    {counts.map((v,i)=><g key={i} transform={`translate(${91+i*62} 276)`}>
      <rect x="-21" width="42" y={-v*25} height={v*25} fill={game&&teacherSums.includes(i+2)?'#ef9163':'#62a9d8'}/>
      <text y={-v*25-8} fontSize="22">{v}</text>
      <text y="33" fontSize="24">{i+2}</text>
    </g>)}
  </g>;
  const statements=solo?['六个面','按单双分组','每面机会相同','数一数各几面','各3面，机会相同']:
    coin?['按两枚的顺序看','第一枚正面','第一枚反面','同面与异面各几种','各2种，机会相同']:
    rule?['老师选和5到9','先看第一行','沿列找其余搭配','橙色是老师选的','24种和12种']:
    create?['可以自己分配','例如按和的单双','按和标上颜色','橙色是单数和','双方各18种']:
    t.mode==='看组成'?['看每种和的搭配','同一个和还在哪儿','比较不同的斜排','浅黄标出和为7','和7有6种搭配']:['绿色点数看行','黄色点数看列','最小和与最大和','逐行看点数和','从2到12共11种'];
  return <g textAnchor="middle" fill={ink}>
    {coin?<CoinPairs n={p>=3?4:Math.floor(p*1.45)}/>:solo?<g>
      {Array.from({length:6},(_,i)=><Die key={i} x={98+i%3*112} y={86+Math.floor(i/3)*142}
        n={p>=1?i%3*2+1+Math.floor(i/3):i+1} color={p<1?light:i<3?gold:green}/>)}
      {p>=2&&cards.map((c,i)=><text key={c} x="210" y={153+i*142} fontSize="24">{c}</text>)}
    </g>:<Pairs rows={p>=3?6:p<1?0:Math.floor(1+(p-1)*2.5)} targets={p>=3?target:[]}
      focus={t.mode==='看组成'&&p>=3?7:undefined}/>}
    <text x="592" y="113" fontSize="27">{statements[Math.min(4,Math.floor(p))]}</text>
    {!solo&&!coin&&p>=2&&<text x="592" y="183" fontSize="26">6 × 6 ＝ 36</text>}
    {p>=3&&<text x="592" y="257" fontSize="24">{create||rule?'看搭配数，别只数和':coin?'正反和反正分开记':solo?'每个面都有机会':'沿斜排数一数'}</text>}
  </g>;
}
type Props={tool:DiceTrial;ids:string[];at:(id:string)=>Point[][];change:(id:string,v:Point[][])=>void;disabled:boolean};
function DiceFace({last,single=false}:{last?:Point;single?:boolean}){
  return <svg width={single?90:188} viewBox={single?'0 0 90 80':'0 0 188 80'} role="img" aria-label={last?'点数'+(single?last[0]:last.join('和')):'待投掷'}>
    <Die x={43} y={40} n={last?.[0]??0} color={green}/>
    {!single&&<Die x={144} y={40} n={last?.[1]??0} color={gold}/>}
  </svg>;
}
function RecordThrows({tool:t,ids,at,change,disabled}:Props){
  const [manual,pick]=useState(false),[pair,select]=useState<Point>([1,1]),[reset,clear]=useState(false);
  const graph=t.mode==='画图',id=ids[0],saved=readRolls(at(id))??[];
  const from=t.from&&bookPlan(t.from);
  const prev=t.from&&from&&from.layout==='mathLesson'&&from.parts[0]?.tool.kind==='diceTrial'&&
    from.parts[0].tool.mode==='游戏'&&from.groups[0]?.[0]&&from.page+'.'+from.groups[0][0];
  const copy=prev&&prev.split('.')[0]===id.split('.')[0]?readRolls(at(prev)):undefined;
  const {first,second,counts}=scoreFor(saved);
  const n=saved.length,last=saved.at(-1),chart=trialChart(counts);
  function save(rolls:Point[]){
    if(disabled)return;
    clear(false);
    change(id,rollInk(rolls));
  }
  return <>
    <div data-paper-nav>
      <div className="bk-math-options">
        <button type="button" aria-pressed={!manual} onClick={()=>pick(false)}>在这里掷</button>
        <button type="button" aria-pressed={manual} onClick={()=>pick(true)}>记实物点数</button>
      </div>
      {manual&&['绿','黄'].map((c,i)=><div key={c} className="bk-math-options" style={{marginTop:5}}>
        <b>{c}</b>
        {[1,2,3,4,5,6].map(d=><button type="button" key={d} aria-label={c+d} aria-pressed={pair[i]===d}
          disabled={disabled} onClick={()=>select(i?[pair[0],d]:[d,pair[1]])}>{d}</button>)}
      </div>)}
      <DiceFace last={manual?pair:last}/>
      <div className="bk-math-options">
        {manual?<button type="button" disabled={disabled||n>=rollLimit} onClick={()=>save([...saved,pair])}>记下这一次</button>:
          [1,10,36].map(m=><button type="button" key={m} disabled={disabled||n+m>rollLimit}
            onClick={()=>save([...saved,...Array.from({length:m},()=>simulateRoll())])}>{m===1?'掷一次':'掷'+m+'次'}</button>)}
      </div>
      <div className="bk-math-options" style={{margin:'5px 0'}}>
        {!!copy&&!n&&<button type="button" disabled={disabled} onClick={()=>save(copy)}>接着上题的{copy.length}次掷</button>}
        <button type="button" disabled={disabled||!n} onClick={()=>save(saved.slice(0,-1))}>撤回一次</button>
        <button type="button" disabled={disabled||!n} onClick={()=>reset?save([]):clear(true)}>{reset?'清空点数记录':'再来一轮'}</button>
        {reset&&<button type="button" onClick={()=>clear(false)}>保留</button>}
      </div>
    </div>
    <div data-paper-cell={id} style={{width:'100%',padding:6,borderRadius:12,background:'#f0f8fb'}}>
      <div aria-live="polite">已掷 {n} 次{last?'　'+last.join(' ＋ ')+' ＝ '+(last[0]+last[1]):''}</div>
      {!graph&&<div>老师 {first} 次　同学 {second} 次</div>}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(58px,1fr))',gap:5,marginTop:6}}>
        {counts.map((v,i)=><span key={i} style={{display:'grid',padding:4,borderRadius:8,fontSize:'.85em',
          background:!graph&&teacherSums.includes(i+2)?pink:light}}><span>和 {i+2}</span><b>{v}次</b></span>)}
      </div>
    </div>
    {!!n&&<details data-paper-nav style={{width:'100%',margin:'5px 0'}}>
      <summary>逐次查看点数</summary>
      <div style={{display:'flex',flexWrap:'wrap',gap:5,maxHeight:166,overflowY:'auto'}}>
        {saved.map(([a,b],i)=><span key={i}>{i+1}. {a}＋{b}＝{a+b}</span>)}
      </div>
    </details>}
    {graph&&<BarChartLab key={chart.step} tool={chart} id={ids[1]} paper={ids[1]}
      groups={[ids]} disabled={disabled||!n} {...{at,change}} note={change}/>}
    {graph&&!n&&<div>先记录点数，再画条形图。没有出现的和也要记0。</div>}
  </>;
}
function ChancePairs({tool:t,ids,at,change,disabled}:Props){
  const [last,cast]=useState<Point>(),[coin,toss]=useState<number>(),[focus,look]=useState(7),[expand,show]=useState(false);
  const solo=t.mode==='一枚',create=t.mode==='自订',rule=t.mode==='比机会';
  const id=ids[0],targets=create?readRules(at(id))??[]:rule?teacherSums:[];
  const {first,second}=scoreFor(diePairs,targets);
  if(t.mode==='双币')return <div data-paper-nav>
    <div>第一枚看绿色，第二枚看黄色</div>
    <svg viewBox="0 0 410 315" width="100%" style={{maxHeight:240}}><CoinPairs last={coin}/></svg>
    <div className="bk-math-options">
      <button type="button" onClick={()=>toss(Math.floor(Math.random()*4))}>同时抛两枚</button>
      {coin!==undefined&&<span aria-live="polite">{coins[coin]}</span>}
    </div>
  </div>;
  const rolled=last&&last[0]+last[1];
  function pick(s:number){
    if(create){
      if(disabled)return;
      const next=targets.includes(s)?targets.filter(n=>n!==s):[...targets,s];
      change(id,rulesInk(next));
      cast(undefined);
    }else{look(s);cast(undefined)}
  }
  return <>
    {create&&<div data-paper-nav>点选甲获胜的和，再点取消。其他和归乙。</div>}
    {!solo&&<div {...create?{'data-paper-cell':id}:{'data-paper-nav':''}}>
      <div className="bk-math-options" style={{gap:4}}>
        {sums.map(s=><button type="button" key={s} disabled={create&&disabled}
          aria-pressed={create?targets.includes(s):s===focus} onClick={()=>pick(s)}>
          {s}{create?(targets.includes(s)?' 甲':' 乙'):''}
        </button>)}
      </div>
      {create?<div>甲选 {targets.slice().sort((a,b)=>a-b).join('、')||'还没选'}　乙选其余</div>:
        <div>和为{focus}的搭配</div>}
      {!create&&<div>{diePairs.filter(([a,b])=>a+b===focus).map(p=>p.join('＋')).join('，')}</div>}
      <svg width="100%" style={{maxHeight:315}} viewBox="30 0 380 340" role="img" aria-label="绿色看行，黄色看列的点数和表">
        <Pairs targets={targets} focus={create?undefined:focus} highlight={last}/>
      </svg>
      <div style={{fontSize:'.91em'}}>绿色看行，黄色看列。{create?'橙底归甲，蓝底归乙。':rule?'橙底归老师，蓝底归同学，浅黄显示选中的和。':'浅黄标出选中的和。'}</div>
    </div>}
    <div data-paper-nav>
      {(create||rule)&&<div className="bk-math-options">
        <button type="button" aria-pressed={expand} onClick={()=>show(!expand)}>{expand?'收起搭配数':'清点双方的搭配数'}</button>
        {expand&&<span>{create?'甲':'老师'} {first} 种　{create?'乙':'同学'} {second} 种</span>}
      </div>}
      <DiceFace last={last} single={solo}/>
      <div className="bk-math-options">
        <button type="button" onClick={()=>{
          const v=simulateRoll();cast(v);look(v[0]+v[1]);
        }}>{solo?'掷一枚':'掷两枚'}</button>
        {last&&rolled&&<span aria-live="polite">{solo?last[0]+'点':last.join(' ＋ ')+' ＝ '+rolled+
          (rule||create?'　'+(targets.includes(rolled)?create?'甲':'老师':create?'乙':'同学')+'赢':'')}</span>}
      </div>
    </div>
  </>;
}
export function DiceTrialLab(props:Props){
  const mode=props.tool.mode;
  return <div style={{color:ink,width:'100%',maxWidth:mode==='画图'?650:409,textAlign:'center'}}>
    {mode==='游戏'||mode==='画图'?<RecordThrows {...props}/>:<ChancePairs {...props}/>}
  </div>;
}
