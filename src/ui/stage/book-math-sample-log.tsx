/** 试验按次保留颜色和先后。计数格、正字格与实物记录互相独立，可回看和修改。硬币另设一组不写入班级数据的试抛。 */
import {useState} from 'react';
import {type Point} from '../../schema/book-lesson-story.ts';
import {drawInk,exampleSequence,readTally,readTrials,sampleInfo,samplePool,tallyInk,tallyWord,type SampleLog} from '../../schema/book-math-sample-log.ts';
import {tallyStrokes} from '../../schema/book-math-tally.ts';
import {Counter} from './book-math-chance-draw.tsx';
const ink='#163e5a';
function Tally({n}:{n:number}){
  return <svg viewBox="0 0 270 60" width="100%" role="img" aria-label={tallyWord(n)}>
    {Array.from({length:n},(_,i)=>{
      const [[x,y],[u,v]]=tallyStrokes[i%5];
      const offset=54*Math.floor(i/5)+27;
      return <line key={i} x1={offset+(x-400)*.155} y1={30+(y-170)*.18} x2={offset+(u-400)*.155} y2={30+(v-170)*.18}
        stroke={ink} strokeWidth="3" strokeLinecap="round"/>;
    })}
    {!n&&<text x="22" y="41" fontSize="30" fill={ink}>0</text>}
  </svg>;
}
export function SampleLogPicture({tool:t,step,fraction}:{tool:SampleLog;step:number;fraction:number}){
  const p=step+fraction,{names,example,limit,unit}=sampleInfo(t.mode),coin=!limit;
  let sequence=exampleSequence(t.mode);
  if(coin)sequence=Array.from({length:example[0]+example[1]},(_,i)=>i<example[1]*2?i%2:0);
  const num=Math.min(sequence.length,Math.floor(Math.max(0,p-1)*1.5)+Math.floor(Math.max(0,Math.min(1,p-2))*(sequence.length-3)));
  const n=p>=3?sequence.length:num;
  const current=sequence[Math.max(0,n-1)];
  return <g fill={ink} textAnchor="middle">
    <text x="400" y="37" fontSize="27">{coin?'试抛举例，每人1次':'试摸举例，每次放回摇匀'}</text>
    <rect x="65" y="64" width="669" height="198" rx="12" stroke="#6197ae" strokeWidth="2" fill="#f3fafc"/>
    <path d="M65 121H734 M65 191H734 M228 64V262 M588 64V262" stroke="#89afc0" strokeWidth="2"/>
    {['看到的', '正字记录',coin?'人数':'次数'].map((s,i)=><text key={s} x={[145,406,659][i]} y="103" fontSize="25">{s}</text>)}
    {names.map((name,i)=>{
      const m=sequence.slice(0,n).filter(v=>v===i).length;
      return <g key={name} transform={`translate(0 ${i*70})`}>
        {!coin&&<g transform="translate(108 156)"><Counter item={t.mode==='摸棋子'?'棋子':'球'} name={name}/></g>}
        <text x={coin?145:167} y="166" fontSize="26">{name}</text>
        {m>0&&<svg x="261" y="123" width="284" height="65"><Tally n={m}/></svg>}
        {p>=3&&<text x="659" y="166" fontSize="31" fill="#006f67">{m}</text>}
      </g>;
    })}
    <text x="400" y="308" fontSize="26">{p>=4?example.join(' ＋ ')+' ＝ '+sequence.length+unit:
      p>=3?'把两个数加起来，与总数比一比':p>=1?'看到'+names[current]+'，添到对应的一行':coin?'先约定怎样记两个面':'只记摸出来的那一个'}</text>
  </g>;
}
type LogInk={tool:SampleLog;ids:string[];at:(id:string)=>Point[][];change:(id:string,v:Point[][])=>void;disabled:boolean};
function TallyField({name,id,at,change,disabled}:{name:string;id:string}&Pick<LogInk,'at'|'change'|'disabled'>){
  const n=readTally(at(id));
  return <div style={{marginTop:8}}>
    <div>{name}球的记号</div>
    <div data-paper-cell={id} style={{border:'1px solid #97b5bc',borderRadius:10,margin:'4px auto',minHeight:42,maxWidth:240,display:'flex'}}>
      {n!==undefined?<Tally n={n}/>:null}
    </div>
    <div className="bk-math-options" data-paper-nav>
      {[1,5,-1,0].map((a,i)=><button type="button" key={i}
        disabled={disabled||(n??0)+a>25||a<0&&n===undefined||!a&&!!n}
        onClick={()=>change(id,(n??0)+a<0?[]:tallyInk((n??0)+a))}>
        {['添一笔','添一个正','退一笔','记作0'][i]}</button>)}
    </div>
  </div>;
}
function CoinTry(){
  const [value,flip]=useState<number[]>([]);
  return <div data-paper-nav>
    <div>自己试抛（另记，不计入全班人数）</div>
    <div aria-live="polite" style={{margin:'6px auto'}}>
      {value.length?'第'+value.length+'次　'+(value.at(-1)?'图案面':'数字面')+'朝上':'轻轻抛起，落定后看朝上的一面'}
    </div>
    <div className="bk-math-options">
      <button type="button" onClick={()=>flip([...value,Math.floor(Math.random()*2)])}>抛一次</button>
      <button type="button" onClick={()=>flip([])}>重新试抛</button>
    </div>
    {!!value.length&&<div>数字面 {value.filter(x=>!x).length} 次　图案面 {value.filter(Boolean).length} 次</div>}
  </div>;
}
export function SampleLogLab(props:LogInk){
  const {tool:t,ids,at,change,disabled}=props,{mode}=t;
  const [hand,switchTo]=useState(false),[clear,confirm]=useState(false),[openBox,show]=useState(false);
  const id=ids[0],log=readTrials(mode,at(id)),manual=log?.manual??hand;
  const {limit,names}=sampleInfo(mode),seq=log?.values??[],n=seq.length;
  const pool=samplePool(mode);
  function add(v:number[]){
    confirm(false);
    show(false);
    change(id,drawInk(v,manual));
  }
  function simulate(k:number){
    add([...seq,...Array.from({length:Math.min(limit-n,k)},()=>names.indexOf(pool[Math.floor(Math.random()*pool.length)]))]);
  }
  return <div style={{maxWidth:396,width:'100%',textAlign:'center',color:ink}}>
    {!limit?<CoinTry/>:<>
      <div className="bk-math-options" data-paper-nav>
        {['在这里试摸','按实物记'].map((s,i)=><button type="button" key={i} aria-pressed={manual===!!i}
          disabled={disabled||n>0} onClick={()=>switchTo(!!i)}>{s}</button>)}
      </div>
      <div style={{margin:'8px 0'}}>{manual?'每摸一次点一下相应的颜色':mode==='猜盒子'?'模拟暗盒，先猜再打开':mode==='摸球'?'袋里有8个红球、2个蓝球':'盒里有4枚红棋子、1枚蓝棋子'}</div>
      <div data-paper-cell={id} style={{border:'1px solid #88b3cc',borderRadius:10,padding:5}}>
        <div aria-live="polite">{manual?'实物':'模拟'} {n} / {limit}　{!!n&&'刚摸出'+names[seq[n-1]]}</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:3,margin:'4px auto'}}>
          {Array.from({length:limit},(_,i)=><span key={i} style={{borderRadius:5,padding:'3px 0',
            background:i>=n?'#edf2f4':!seq[i]?'#ffd5cd':names[1]==='蓝'?'#c3e4ff':'#ffe69b',fontSize:'.9em'}}>
            {i<n?names[seq[i]]:i+1}
          </span>)}
        </div>
        {mode!=='摸球'&&log&&names.map((name,i)=><div key={name} style={{display:'flex',alignItems:'center',gap:8,justifyContent:'center'}}>
          {name}<div style={{flex:1,maxWidth:195}}><Tally n={log.counts[i]}/></div>
        </div>)}
      </div>
      <div data-paper-nav style={{marginTop:7}}>
        <div className="bk-math-options">
          {manual?names.map((s,i)=><button type="button" key={s} disabled={disabled||n>=limit} onClick={()=>add([...seq,i])}>记{s}色</button>):
            [1,5,limit].map((k,i)=><button type="button" key={k} disabled={disabled||n>=limit||k===5&&n+5>limit}
              onClick={()=>simulate(k)}>{['摸一次','摸5次','摸完这轮'][i]}</button>)}
        </div>
        <div className="bk-math-options" style={{marginTop:6}}>
          {manual&&<button type="button" disabled={disabled||!n} onClick={()=>add(seq.slice(0,-1))}>撤回一次</button>}
          <button type="button" disabled={disabled||!n} onClick={()=>clear?add([]):confirm(true)}>{clear?'清空试摸记录':'重新试摸'}</button>
          {clear&&<button type="button" onClick={()=>confirm(false)}>保留</button>}
        </div>
        {!manual&&mode==='猜盒子'&&n===limit&&<div className="bk-math-options">
          {openBox?<div>模拟盒中有3个红球和1个黄球</div>:<button type="button" onClick={()=>show(true)}>打开模拟盒</button>}
        </div>}
        <div style={{fontSize:'.85em'}}>每次放回摇匀。重新试摸会保留下面已填的内容。</div>
      </div>
      {mode==='摸球'&&names.map((name,i)=><TallyField key={name} name={name} id={ids[1+i*2]} {...{at,change,disabled}}/>)}
    </>}
  </div>;
}
