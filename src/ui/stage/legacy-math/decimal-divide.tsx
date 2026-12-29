/** 除法竖式的各列和商共用横坐标。滚到下一步只带下当前一位，旁边写明本列的乘法和余数。 */
import { useState } from 'react';
import { digitPlace,divisionLayout,divisionWork,type DecimalDivide,type DivisionWork } from '../../../schema/legacy-math/decimal-divide.ts';
import { shiftDecimal } from '../../../schema/legacy-math/metric.ts';

const ink='#173f55',green='#07695c',coral='#af4117',lite='#dff4ed';
const textFit=(s:string,width=280,size=32)=>Math.min(size,width/Array.from(s).reduce((n,c)=>n+(/[\d.]/.test(c)?0.62:1),0));

function Moved({tool:t,w,progress:p}:{tool:DecimalDivide;w:DivisionWork;progress:number}){
  return <g textAnchor="middle" fill={ink}>
    <text x="198" y="46" fontSize="29">被除数</text><text x="602" y="46" fontSize="29">除数</text>
    <text x="400" y="106" fontSize="43">÷</text>
    <text x="400" y="267" fontSize="43">÷</text>
    {[t.a,t.b].map((v,i)=>{
      const x=198+i*404,r=i?w.right:w.left;
      const stage=Math.max(0,Math.min(1,p-(i?0:1))),y=130+stage*70;
      return <g key={i}>
        <rect x={x-152} y="62" width="304" height="62" rx="13" fill={i?lite:'#edf4fc'}/>
        <text x={x} y="108" fontSize="45">{v}</text>
        <g opacity={Math.min(1,stage*3)} fill={green}>
          <path d={'M'+(x-88)+' 130V'+y+'m-10 -10l10 10 10 -10'} stroke={green} strokeWidth="4" fill="none"/>
          <text x={x+15} y="181" fontSize="35">×{10**w.move}</text>
        </g>
        <text x={x} y="267" fontSize="45" fill={stage>=1?green:ink}>
          {stage>=1?r:stage?shiftDecimal(v,Math.floor(stage*w.move),true):'？'}</text>
      </g>;
    })}
    <text x="400" y="322" fontSize="29" fill={coral}>{p>=2?'同时乘相同的数，商不变':p>=1?'被除数的小数点也要向右移':'先把除数变成整数'}</text>
  </g>;
}

function Column({tool:t,w,progress:p}:{tool:DecimalDivide;w:DivisionWork;progress:number}){
  const {x,pitch:h,start}=divisionLayout(w);
  const {whole,part,rows,rounds}=w,n=rows.length;
  const at=Math.floor(p+.001),now=Math.min(n-1,Math.max(0,Math.floor((at-1)/2)));
  const active=rows[now],answer=at>=now*2+2,sub=at>=now*2+3;
  const col=active.col,num=Math.min(37,h*1.15),end=2*n+1;
  const check=at>=end+w.extra&&!!w.extra;
  const precision=rounds[at-end-w.extra-1];
  const bring=whole+part,max=Math.max(bring.length,rows.at(-1)!.col+1);
  const dot=x(whole.length-1)+h/2;
  const digit=(s:string,right:number,y:number,color=ink)=>
    [...s].map((v,i)=><text key={i} x={x(right-s.length+1+i)} y={y} fontSize={num} fill={color}>{v}</text>);
  const panel=precision?['看'+digitPlace(precision.places+1),'下一位是'+precision.digit,
    precision.up?'向前一位进一':'保留位不变','≈ '+precision.text]:
    check?w.cycling?['余数再次出现',String(rows.find(r=>r.previous!==undefined)!.remainder),
      t.mode==='展开'?'重复的数字':'循环节',w.cycle]:
    t.mode==='验算'?['乘回去核对',w.answer+'×'+t.b,'＝'+t.a,'与被除数相同']:
    ['给出的商',t.printed!,'重新计算',w.answer]:
    at===0?['找个位',w.left+'÷'+w.right,'对齐小数点','从左往右除']:
    [digitPlace(active.place)+(active.appended?' · 添0':''),active.value+'÷'+w.right,
      answer?active.digit+'×'+w.right+'＝'+active.product:'这一位商几？',
      sub?'余 '+active.remainder:answer?'再相减':''];
  return <g textAnchor="middle" fill={ink}>
    <rect x="486" y="15" width="302" height="307" rx="19" fill="#f0f6fa"/>
    {panel.map((s,i)=><text key={i} x="637" y={67+i*73} fill={i===3?coral:i===2?green:ink}
      fontSize={textFit(s,275,i===3?39:33)}>{s}</text>)}
    {at>0&&!check&&!precision&&<rect x={x(col)-h*.5} y="9" width={h} height="108" fill={lite} rx="8"/>}
    <path d={'M'+(start-14)+' 123q17 -17 10 -60H'+(start+h*max+4)} fill="none" stroke={ink} strokeWidth="3.2"/>
    {digit(w.right,-1,105)}
    {[...bring.padEnd(max,'0')].map((v,i)=>i<bring.length||at>0&&i<=col?
      <text key={i} x={x(i)} y="105" fill={i>=bring.length?coral:ink} fontSize={num}>{v}</text>:null)}
    {rows.map((r,i)=>at>=2*i+2&&<text key={i} x={x(r.col)} y="49" fontSize={num}
      fill={precision&&r.place===precision.places+1?coral:check&&w.cycling&&r.place>w.start?green:ink}>{r.digit}</text>)}
    {(part||rows.at(-1)!.place>0&&col>=whole.length&&at>0)&&<g fill={coral}>
      <circle cx={dot} cy="104" r="4.3"/>
      {at>=1&&<><path d={'M'+dot+' 53V96'} stroke={coral} strokeDasharray="4 5" strokeWidth="2"/>
        <circle cx={dot} cy="48" r="4.3"/></>}
    </g>}
    {at>0&&<g>
      {now>0&&digit(String(active.value),col,158,green)}
      {answer&&digit(String(active.product),col,now?209:158)}
      {answer&&<path d={'M'+(x(col-Math.max(String(active.value).length,String(active.product).length)+1)-h/2)+' '+(now?224:174)+'H'+(x(col)+h/2)}
        stroke={ink} strokeWidth="2.8"/>}
      {sub&&digit(String(active.remainder),col,now?265:217,coral)}
      {!sub&&active.appended&&<text x="235" y="317" fontSize="25" fill={green}>上一步余{rows[now-1]?.remainder??0}，添0继续除</text>}
      {now>0&&!sub&&!active.appended&&<text x="227" y="317" fontSize="24" fill={green}>上一步余{rows[now-1]?.remainder}，带下{active.bring}继续除</text>}
      {sub&&<text x="226" y="317" fill={green} fontSize="27">
        {active.remainder?'最后这一步余'+active.remainder:'余数为0，正好除尽'}</text>}
    </g>}
  </g>;
}

export function DecimalDividePicture({tool,step,fraction}:{tool:DecimalDivide;step:number;fraction:number}){
  const w=divisionWork(tool)!;
  const p=step+fraction;
  return w.convert||p<w.shift?<Moved tool={tool} w={w} progress={p}/>:<Column tool={tool} w={w} progress={p-w.shift}/>;
}

/** 两数同步移动。答卷只给转换前后的两个数，移动几位和商由孩子自己填。 */
export function DecimalDivideLab({tool:t}:{tool:DecimalDivide}){
  const [places,set]=useState(0);
  if(t.mode!=='转化'&&t.mode!=='移位')return null;
  return <div data-paper-nav style={{maxWidth:430,margin:'auto',textAlign:'center',color:ink}}>
    <div style={{fontSize:'1.05em',margin:'8px auto'}}>{shiftDecimal(t.a,places,true)} ÷ {shiftDecimal(t.b,places,true)}</div>
    <div className="bk-math-options">
      <button type="button" onClick={()=>set(Math.max(0,places-1))} disabled={!places}>退一位</button>
      <button type="button" onClick={()=>set(places+1)} disabled={places>=4}>一起右移</button>
      <button type="button" onClick={()=>set(0)}>复原</button>
    </div>
  </div>;
}
