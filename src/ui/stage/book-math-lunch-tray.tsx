/** 书上的菜按编号原序呈现。同一组数据可以读表或做搭配，独立操作只显示数量，让孩子自己与题设比较。 */
import type {Point} from '../../schema/book-lesson-story.ts';
import {type LunchTray,mealAmounts,mealCode,readTray,trayInk} from '../../schema/book-math-lunch-tray.ts';

const inkBlue='#174a70',green='#096654';
export function LunchTrayPicture({tool,step,fraction}:{tool:LunchTray;step:number;fraction:number}){
  const p=step+fraction,free=tool.mode==='选菜',sum=mealAmounts(tool,'123');
  const xs=[75,220,409,552,683];
  return <g textAnchor="middle" fontSize="24" fill={inkBlue}>
    <rect x="39" y="21" width="719" height="48" rx="10" fill="#dcf2f5"/>
    {['编号','菜名','热量/千焦','脂肪/克','蛋白质/克'].map((s,i)=><text key={s} x={xs[i]} y="53">{s}</text>)}
    {tool.dishes.slice(0,3).map((row,i)=><g key={i} opacity={free&&i!==1&&p>=1?.38:1}>
      <rect x="39" y={73+i*54} width="719" height="50" rx="6" fill={free&&i===1&&p>=1?'#fff2cb':'#f4f8fa'}/>
      {[i+1,...row].map((v,j)=><text key={j} x={xs[j]} y={106+i*54}
        fill={free&&i===1&&j===4&&p>=3?green:inkBlue}>{v}</text>)}
    </g>)}
    {free?<text x="400" y="291" fill={green}>{p>=3?'2号菜有 '+tool.dishes[1][3]+' 克蛋白质':'沿着一行读数，留意单位'}</text>:<>
      <text x="215" y="265">合计</text>
      {[sum.heat,sum.fat,sum.protein].map((v,i)=>p>=i+3&&<g key={i}>
        <rect x={xs[i+2]-60} y="74" width="120" height="204" rx="9" fill="none" stroke={green} strokeWidth="3"/>
        <text x={xs[i+2]} y="265" fill={green}>{v}</text>
      </g>)}
      <text x="400" y="315" fontSize="23">题中要求　热量不低于{tool.minHeat}千焦　脂肪不超过{tool.maxFat}克</text>
    </>}
  </g>;
}
export function LunchTrayLab({tool,ink,id,onChange,disabled}:{
  tool:LunchTray;ink:Point[][];id?:string;onChange(v:Point[][]):void;disabled:boolean
}){
  const free=tool.mode==='选菜';
  const {saved,draft}=readTray(ink,free)??{saved:[],draft:''};
  const {heat,fat,protein}=mealAmounts(tool,draft),code=mealCode(draft),repeat=saved.includes(code);
  return <div data-paper-cell={id} style={{width:'100%',maxWidth:620}}>
    <p data-paper-nav>{free?'点菜名选喜欢的菜，再点可以放回。':'按编号选三种菜，再点一次可以放回。记下搭配后，还可以继续选。'}</p>
    <div className="bk-math-options" style={{gap:5}}>
      {tool.dishes.map(([name,a,b,c],i)=>{
        const s=String(i+1),on=draft.includes(s);
        return <button key={i} type="button" aria-pressed={on} aria-label={s+'号'+name}
          disabled={disabled||!free&&!on&&draft.length>=3}
          style={{flex:'1 1 160px',padding:5,fontSize:'max(17px,.87em)',whiteSpace:'normal',lineHeight:1.45}}
          onClick={()=>onChange(trayInk(saved,on?draft.replace(s,''):draft+s))}>
          <strong>{s}　{name}</strong><br/>
          <span style={{fontSize:16}}>热量{a}千焦<br/>脂肪{b}克　蛋白质{c}克</span>
        </button>;
      })}
    </div>
    {draft&&<p>{[...draft].join('、')}号　共{heat}千焦，脂肪{fat}克，蛋白质{protein}克</p>}
    {!free&&<>
      <p>题中要求　热量不低于{tool.minHeat}千焦，脂肪不超过{tool.maxFat}克</p>
      <div className="bk-math-options" data-paper-nav>
        <button type="button" disabled={disabled||draft.length!==3||repeat} onClick={()=>onChange(trayInk([...saved,code]))}>{repeat?'已记下':'记下搭配'}</button>
        <button type="button" disabled={disabled||!draft} onClick={()=>onChange(trayInk(saved))}>放回这几种</button>
      </div>
      <p>记下了 {saved.length} 种搭配{saved.length?'。点编号可以取回这一组重新选。':''}</p>
      <div className="bk-math-options">
        {saved.map(s=>{
          const totals=mealAmounts(tool,s);
          return <button type="button" key={s} disabled={disabled||!!draft} aria-label={'取回搭配'+s}
            style={{fontSize:'max(16px,.83em)',whiteSpace:'normal',padding:5}}
            onClick={()=>onChange(trayInk(saved.filter(k=>k!==s),s))}>
            {[...s].join('、')}号　{totals.heat}千焦<br/>脂肪{totals.fat}克　蛋白质{totals.protein}克
          </button>;
        })}
      </div>
    </>}
  </div>;
}
