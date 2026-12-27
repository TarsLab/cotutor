/** 跟学图显示每一次进退位。独立答卷的竖式只露题目，不印进位、退位或运算结果。 */
import type { ReactNode } from 'react';
import { sumParts, sumWork, sumX, type PlaceSum } from '../../schema/book-math-place-sum.ts';
import './book-math-place-sum.css';

const teal = '#087363', blue = '#12698c', clay = '#a44918', ink = '#193f50';
export function PlaceSumPicture({ tool,step,fraction }:{ tool:PlaceSum; step:number; fraction:number }) {
  const { turns,place,scale,width,left,right,result,total } = sumWork(tool);
  const turn = turns[step], col = turn?.col ?? 0, active = sumX(col);
  const end = !turn || fraction >= 1;
  const seen = turns.slice(0,step + Number(end));
  const extras = new Map<number,number>(), solved = new Set<number>();
  for (const t of seen) {
    if (t.kind === 'solve') {
      solved.add(t.col);
      if (t.amount >= 10) extras.set(t.col+1,1);
    }
    if (t.kind === 'borrow') {
      extras.set(t.col,t.before-1);
      extras.set(t.col-1,t.receive+10);
    }
  }
  const digits = (s:string,y:number) => [...s].reverse().map((v,i) => <text key={i} x={sumX(i)} y={y}>{v}</text>);
  const line = sumX(scale) + (scale ? 26 : 0);
  const align = turn?.kind === 'align', borrow = turn?.kind === 'borrow';
  const head = align ? scale ? '小数点对齐' : '个位对齐' :
    borrow ? '从' + place(col) + '退一' : turn ? '算' + place(col) : '从高位读起';
  const formula = !turn ? total : align ? '从' + place(0) + '算起' :
    turn.kind === 'borrow' ? turn.receive + ' + 10' + (end ? ' = ' + (turn.receive + 10) : '') :
    col === width ? '进来的 1' : turn.top + ' ' + tool.op + ' ' + turn.bottom + (turn.carry ? ' + 1' : '') +
      ' = ' + (end ? turn.amount : '？');
  const detail = !turn ? '检查每个数位' : align ? '相同数位排在一列' : turn.kind === 'borrow' ?
    place(col-1) + '多了十个单位' : end ? turn.amount >= 10 ? '写 ' + turn.digit + '，向前进 1' :
    col >= result.length ? '开头的零不写' : '写下 ' + turn.digit : turn.carry ? '别漏掉进来的 1' : '这一位怎么写？';
  return <g fontFamily="ui-rounded,system-ui,sans-serif" textAnchor="middle" fill={ink} fontSize="39">
    {Array.from({length:Math.max(width,result.length)},(_,i)=>
      <path key={i} d={'M'+(sumX(i)-26)+' 24V302'} stroke="#d8e4e1" strokeDasharray="5 6" strokeWidth="2"/>)}
    {turn && !align && <rect x={active-23} y="64" width={borrow?99:46} height={borrow?72:225} rx="12"
      fill={borrow?'#ffebcd':'#def4eb'}/>}
    {align && <path d={'M'+line+' 73V'+(95+185*fraction)} stroke={blue} strokeDasharray="5 5" strokeWidth="3"/>}
    {digits(left,117)}{digits(right,193)}
    {scale > 0 && [109,185,...(seen.length ? [270] : [])].map(y=><circle key={y} cx={line} cy={y} r="5" fill={teal}/>)}
    <text x={sumX(width)} y="193" fill={blue}>{tool.op}</text>
    <path d={'M'+(sumX(width)-16)+' 214H400'} stroke={ink} strokeWidth="3"/>
    {[...extras].map(([i,n])=><g key={i} fill={clay}>
      {tool.op==='−' && <path d={'M'+(sumX(i)-16)+' 118l32 -36'} stroke={clay} strokeWidth="3"/>}
      <text x={sumX(i)} fontSize="31" y="54">{n}</text>
    </g>)}
    {borrow && !end && <circle cx={active+53*fraction} cy="69" r="6" fill={clay}/>}
    {turn?.kind==='solve' && !end && <rect x={active-22} y="232" width="44" height="53" rx="9"
      fill="none" stroke={teal} strokeWidth="2.5" strokeDasharray="5 3"/>}
    {result.map((v,i)=>solved.has(i) && <text key={i} x={sumX(i)} y="275" fill={teal}>{v}</text>)}
    <rect x="431" y="43" width="350" height="250" rx="22" fill="#eff7f5"/>
    <text x="606" y="105" fontSize="31" fill={teal}>{head}</text>
    <text x="606" y="184" fontSize={formula.length>11?33:39}>{formula}</text>
    <text x="606" y="244" fontSize="27" fill={blue}>{detail}</text>
  </g>;
}

export function PlaceSumPaper({ tool,count,field }:{ tool:PlaceSum; count:number; field(i:number):ReactNode }) {
  const { scale,left,right } = sumParts(tool.a,tool.b);
  const line = (cells:ReactNode[],sign='') => <div className="bk-place-line">
    {sign && <span>{sign}</span>}
    {cells.map((cell,i)=><span key={i} data-dot={scale>0 && i===cells.length-scale-1 || undefined}>{cell}{scale>0 && i===cells.length-scale-1 && <b>.</b>}</span>)}
  </div>;
  return <div className="bk-place-pad">
    <div>
      {line([...left])}
      {line([...right],tool.op)}
      {tool.paper==='digits' ? line(Array.from({length:count},(_,i)=>field(count-i-1))) :
        <div className="bk-place-total">{field(0)}</div>}
    </div>
  </div>;
}
