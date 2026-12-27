/**
 * 跟学只露出走过的路线。孩子可改任一条指令、循环整段、走一步或从头运行。
 * 播放进度留在页面上，写回答卷的是孩子编排的指令，重开可以重新运行。
 */
import { useEffect, useState } from 'react';
import { commandName, commandsInk, courierPoint, courierTrack, exampleProgram, faces, limitCodes,
  readCommands, reportStop, tables, type Courier, type Program, type Stop } from '../../schema/book-math-courier.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import './book-math-courier.css';

const ink='#163e51', green='#027b71';
function Board({route,p,k,fraction=1}:{route:Stop[];p:Program;k:number;fraction?:number}){
  const from=route[Math.max(k-1,0)], to=route[k], cmd=p.codes[(k-1)%p.codes.length];
  const x=from.x+(to.x-from.x)*fraction,y=from.y+(to.y-from.y)*fraction;
  const c=courierPoint(x,y), angle=from.face*90+(cmd>6?(cmd-6)*90*fraction:0);
  const trail=[...route.slice(0,k).map(s=>courierPoint(s.x,s.y)),c];
  return <g textAnchor="middle" fontFamily="system-ui,sans-serif" fill={ink} fontWeight="650" fontSize="25">
    <g stroke="#90b6c4" strokeWidth="1.8" strokeDasharray="5 4">
      {Array.from({length:7},(_,i)=><path key={i} d={'M'+(86+68*i)+' 35v252'}/>)}
      {Array.from({length:4},(_,i)=><path key={i} d={'M62 '+(59+68*i)+'h456'}/>)}
    </g>
    <polyline points={trail.map(a=>a.join(',')).join(' ')} fill="none" stroke={green}
      strokeWidth="7" strokeLinejoin="round" strokeLinecap="round"/>
    {tables.map(([a,b],i)=>{
      const [u,v]=courierPoint(a,b),visited=(fraction<1?from:to).served.includes(i);
      return <g key={i} transform={'translate('+u+' '+v+')'}>
        <circle r={i?21:9} fill={visited?'#97e0c2':'#ffe2b0'} stroke={ink} strokeWidth="1.8"/>
        {i>0?<text y="8">{i}</text>:<text y="59">取餐口</text>}
      </g>;
    })}
    <g transform={'translate('+c.join(' ')+') rotate('+(-angle)+')'}>
      <path d="M-23-21Q-31 0-23 21 M17-23L39 0L17 23L23 0Z" fill="#0b7795" stroke="white" strokeWidth="6" strokeLinejoin="round"/>
      <path d="M-23-21Q-31 0-23 21 M17-23L39 0L17 23L23 0Z" fill="#0b7795" stroke="#0b5679" strokeWidth="2.5" strokeLinejoin="round"/>
    </g>
  </g>;
}

export function CourierPicture({tool,step,fraction}:{tool:Courier;step:number;fraction:number}){
  const p=exampleProgram(tool),route=courierTrack(p),k=Math.min(step,route.length-1);
  return <g textAnchor="middle" fill={ink} fontWeight="600" fontSize="24">
    <Board route={route} p={p} k={k} fraction={step>k?1:fraction}/>
    <rect x="556" y="58" width="220" height="199" rx="21" fill="#e5f5ef"/>
    <text x="666" y="108">{k?'第 '+Math.ceil(k/p.codes.length)+' 轮':'取餐口出发'}</text>
    <text x="666" y="171" fontSize="30" fill={green}>{k?commandName(p.codes[(k-1)%p.codes.length]):'朝右'}</text>
    <text x="666" y="224">{k?'第 '+k+' 步':'看箭头'}</text>
  </g>;
}

type Props={tool:Courier;id:string;disabled:boolean;ink:Point[][];onChange(strokes:Point[][]):void};
export function CourierLab({tool,id,disabled,ink:strokes,onChange}:Props) {
  const p=readCommands(strokes)??{codes:[],repeat:1}, route=courierTrack(p);
  const [index,move]=useState(0),[running,run]=useState(false),[replace,select]=useState<number>();
  const k=Math.min(route.length-1,index),cur=route[k],len=p.codes.length;
  const active=k?(k-1)%len:-1, editing=replace!==undefined&&replace<len;
  useEffect(()=>{
    if(!running) return;
    if(k>=route.length-1 || disabled){run(false);return;}
    const timer=setTimeout(()=>move(k+1),760);
    return ()=>clearTimeout(timer);
  },[disabled,k,route.length,running]);
  function save(codes:number[],repeat=p.repeat){
    if(disabled) return;
    move(0);run(false);select(undefined);
    onChange(commandsInk({codes,repeat}));
  }
  function add(n:number){
    const codes=p.codes.slice();
    if(editing) codes[replace]=n;
    else if(len<limitCodes) codes.push(n);
    save(codes);
  }
  return <div className="bk-courier" data-paper-cell={id}>
    <div>取餐口 → {tool.orders.map(n=>n+'号桌').join(' → ')} → 取餐口</div>
    <svg viewBox="32 12 513 320" aria-label="方格送餐路线">
      <Board route={route} p={p} k={k}/>
    </svg>
    <div className="bk-courier-read" aria-live="polite">{k?
      '第'+Math.ceil(k/len)+'轮 · '+commandName(p.codes[active])+' · '+reportStop(cur):
      '从取餐口出发 · 朝'+faces[cur.face]}</div>
    <div className="bk-math-options">
      <button disabled={disabled||!len} onClick={()=>{
        select(undefined);if(k===route.length-1)move(0);run(!running);
      }}>{running?'暂停':k===route.length-1?'再运行':k?'继续':'运行'}</button>
      <button disabled={disabled||k===route.length-1} onClick={()=>{run(false);select(undefined);move(k+1);}}>走一步</button>
      <button disabled={disabled||!k&&!running} onClick={()=>{move(0);run(false);}}>回到起点</button>
    </div>
    <div className="bk-courier-program">
      <div className="bk-math-options">{!len?'点下方指令，排出路线':p.codes.map((n,j)=>
        <button key={j} disabled={disabled} data-active={j===active||undefined}
          aria-pressed={j===replace} onClick={()=>{run(false);select(replace===j?undefined:j);}}>
          {j+1} · {commandName(n)}
        </button>)}</div>
      <div className="bk-math-options">
        <span>整段循环</span>{[1,2,3,4].map(n=><button key={n} aria-pressed={p.repeat===n} disabled={disabled}
          onClick={()=>save(p.codes,n)}>{n}次</button>)}
      </div>
    </div>
    <div className="bk-math-options">
      <span>{editing?'替换第'+(replace+1)+'条':len===limitCodes?'点已有指令可修改':'添加指令'}</span>
      <button onClick={()=>save(p.codes.filter((_,i)=>i!==(editing?replace:len-1)))} disabled={disabled||!len}>
        {editing?'删这一条':'退一条'}</button>
      {editing&&<button disabled={disabled} onClick={()=>select(undefined)}>取消替换</button>}
    </div>
    {[ [1,2,3,4,5,6], [7,8,9] ].map((row,i)=>
      <div key={i} className="bk-math-options">
        {row.map(n=><button key={n} disabled={disabled||!editing&&len===limitCodes} onClick={()=>add(n)}>{commandName(n)}</button>)}
      </div>)}
    {len>0&&!editing&&<small>点已排的指令可以修改</small>}
  </div>;
}
