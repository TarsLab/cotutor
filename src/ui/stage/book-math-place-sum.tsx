/** 跟学图显示每一次进退位。独立答卷的竖式只露题目，不印进位、退位或运算结果。 */
import type { MathPanel } from './book-math-pen.ts';
import type { ReactNode } from 'react';
import { sumParts, sumWork, sumX, type PlaceSum } from '../../schema/book-math-place-sum.ts';
import './book-math-place-sum.css';

const teal = '#087363', blue = '#12698c', clay = '#a44918', ink = '#193f50';
export function PlaceSumPicture({ pen, tool, step, fraction }: MathPanel<PlaceSum>) {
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
  const digits = (s:string,y:number) => [...s].reverse().map((v,i) => pen(0, { i, x: sumX(i), y, v }));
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
  return pen(1, {
    ink,
    content: Array.from({length:Math.max(width,result.length)},(_,i)=>
        pen(2, { i, d: 'M'+(sumX(i)-26)+' 24V302' })),
    content2: turn && !align && pen(3, { x: active-23, borrow }),
    content3: align && pen(4, { d: 'M'+line+' 73V'+(95+185*fraction), blue }), content4: digits(left,117),
    content5: digits(right,193),
    content6: scale > 0 && [109,185,...(seen.length ? [270] : [])].map(y=>pen(5, { y, line, y2: y, teal })),
    x: sumX(width), blue, op: tool.op, d: 'M'+(sumX(width)-16)+' 214H400', ink2: ink,
    content7: [...extras].map(([i,n])=>pen(6, { i, clay, content: tool.op==='−' && pen(7, { d: 'M'+(sumX(i)-16)+' 118l32 -36', clay }), x: sumX(i), n })),
    content8: borrow && !end && pen(8, { cx: active+53*fraction, clay }),
    content9: turn?.kind==='solve' && !end && pen(9, { x: active-22, teal }),
    content10: result.map((v,i)=>solved.has(i) && pen(10, { i, x: sumX(i), teal, v })), teal, head,
    active: formula.length>11, formula, detail,
  });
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
