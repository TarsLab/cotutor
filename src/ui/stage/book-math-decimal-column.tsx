/** 在同一个列网格上排小数。独立作答只移原数，跟学再显示补零、进退位、得数与验算。 */
import type {Point} from '../../schema/book-lesson-story.ts';
import {decimalKeysMark} from '../../schema/book-math-decimal-keys.ts';
import {mathChoice} from '../../schema/book-math-options.ts';
import {columnWork,initialSeats,seatInk,seatOffsets,type DecimalColumn} from '../../schema/book-math-decimal-column.ts';
const blue='#1b4968',gold='#99450c',teal='#006d62';
function Stack({tool:t,w,offsets,pad}:{tool:DecimalColumn;w:ReturnType<typeof columnWork>;offsets:number[];pad:boolean}){
  const {x,pitch,left,padded}=w;
  return <g textAnchor="middle" fontSize="44">
    {t.values.map((v,i)=>{
      const [a,b='']=v.split('.'),y=157-(t.values.length-i-1)*(t.values.length===3?47:53);
      const digits=(pad?padded[i]:v).replace('.','');
      return <g key={i} fill={i?teal:blue}>
        {i===t.values.length-1&&<text x={x(offsets.length?-3:-1.55)} y={y}>{t.sign}</text>}
        <g transform={'translate('+(i?(offsets[i-1]??0)*pitch:0)+' 0)'}>
          {[...digits].map((d,j)=><text key={j} x={x(j+left-a.length)} y={y}
            fill={j>=a.length+b.length?gold:undefined}>{d}</text>)}
          {(pad||!!b)&&<circle cx={x(left-.5)} cy={y-4} r="5" fill={gold}/>}
        </g>
      </g>;
    })}
  </g>;
}
export function DecimalColumnPicture({tool,step,fraction}:{tool:DecimalColumn;step:number;fraction:number}){
  const w=columnWork(tool),{cols,x,n,padded,left,digits,sub,pitch}=w;
  const at=step+fraction,prep=1+Number(tool.values.some((v,i)=>v!==padded[i]));
  const k=Math.max(0,Math.floor(at-prep)),done=k>n,check=k>n+1&&tool.verify;
  const last=cols[Math.min(n,k)-1],base=digits.length-n,ix=last?.index;
  const columnText=!last?'':sub?(last.next?'退1当10　':'')+(last.terms[0]+10*last.next)+
    (last.carry?'−1':'')+'−'+last.terms[1]+'＝'+last.digit:last.terms.join('+')+
    (last.carry?'+'+last.carry:'')+(last.next?'　进'+last.next:'')+'　写'+last.digit;
  const show=check?'验算　'+w.inverse:done?w.line:k===0?
    (at<1?'相同数位对齐':prep>1?'缺少的末位可以补零':'从最右边一列算起'):last.place+'　'+columnText;
  return <g textAnchor="middle">
    {ix!==undefined&&!done&&<rect x={x(ix)-pitch*.45} y="20" width={pitch*.9} height="226" rx="9" fill="#ffefc4"/>}
    <path d={'M'+x(-2)+' 184H'+x(n-.4)} stroke={blue} strokeWidth="4"/>
    {at>=1&&<path d={'M'+x(left-.5)+' 23V250'} stroke={gold} strokeDasharray="6 7" strokeWidth="2"/>}
    <Stack tool={tool} w={w} offsets={[]} pad={at>=prep}/>
    {ix!==undefined&&!done&&last.next!==0&&<text x={x(ix-1)} y={tool.values.length===3?23:50} fill={gold} fontSize="23">{(sub?'−':'+')+last.next}</text>}
    {[...digits].map((d,j)=>{
      if(j-base>n-1||j-base<n-k&&(j>=base||k<n))return null;
      const leading=j<left+base-1&&Number(digits.slice(0,j+1))===0;
      if(leading)return null;
      return <text x={x(j-base)} y="235" fill={teal} fontSize="45" key={j}>{d}</text>;
    })}
    {done&&<circle cx={x(left-.5)} cy="231" fill={gold} r="5"/>}
    <text x="400" y="307" fontSize={show.length>21?25:30} fill={blue}>{show}</text>
  </g>;
}
export function DecimalColumnLab({tool,id,ink,disabled,onChange}:{
  tool:DecimalColumn;id:string;ink:Point[][];disabled:boolean;onChange(ink:Point[][]):void;
}){
  const w=columnWork(tool),{x,n,pitch}=w,rows=tool.values.length;
  const offsets=seatOffsets({rows},ink)??initialSeats(tool.values);
  const width=pitch*(n+5.5);
  return <div style={{width:'100%',maxWidth:540}}>
    <svg data-paper-cell={id} role="img" aria-label="小数竖式" viewBox={[x(-3.75),rows===3?0:50,width,rows===3?205:155].join(' ')} style={{width:'100%'}}>
      {Array.from({length:n+5},(_,i)=><path d={'M'+x(i-2.5)+' 8V183'} key={i} stroke="#bed1d9" strokeWidth="2" strokeDasharray="3 5"/>)}
      <path d={'M'+x(-3.5)+' 182H'+x(n+1.5)} stroke={blue} strokeWidth="4"/>
      <Stack tool={tool} w={w} offsets={offsets} pad={false}/>
    </svg>
    {offsets.map((off,i)=><div data-paper-nav className="bk-math-options" key={i} style={{margin:'4px 0'}}>
      {[-1,1].map(d=><button type="button" key={d} disabled={disabled||Math.abs(off+d)>2}
        onClick={()=>onChange(seatInk(offsets.map((v,j)=>j===i?v+d:v)))}>
        第{i+2}行{d<0?'左移':'右移'}</button>)}
    </div>)}
  </div>;
}

// 只把孩子已填的数与选的算法放在一起。算式即使不成立，也由孩子自己回算。
export function DecimalVerify({tool,value,choice}:{tool:DecimalColumn;value:Point[][];choice:Point[][]}){
  const n=decimalKeysMark('等值',value);
  const action=mathChoice(choice,columnWork(tool).choices);
  if(!n||!action)return null;
  const expression=action.replace('第二个数',tool.values[1]).replace('减数',tool.values[1]).replace(/[和差]/,n);
  return <div style={{textAlign:'center',overflowWrap:'anywhere',marginTop:6}} aria-live="polite">
    验算　{expression}＝？</div>;
}
