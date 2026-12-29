/** 单圈选数和跟学复用的整数圈。只选一个圈时不用取两圈重叠的画法。 */
import { integerRows } from '../../schema/book-math-integer-rings.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import './book-math-integer-rings.css';

const ink='#16445b',jade='#0d7165';
export function tag([x,y]:Point,text:string|number,color:string,size=28){
  return <text x={x} y={y+size*.35} textAnchor="middle" fill={color} fontSize={size}>{text}</text>;
}
export function Circle({ns,v=1}:{ns:number[];v?:number}){
  const rows=integerRows(ns);
  return <>
    <ellipse cx="400" cy="174" rx="340" ry="108" fill="#e4f6ee" stroke={jade} strokeWidth="4"/>
    {rows.flatMap((row,i)=>row.map((n,j)=><g key={n} opacity={ns.indexOf(n)<v*ns.length?1:0}>
      {tag([400+(j-(row.length-1)/2)*82,174+(i-(rows.length-1)/2)*52],n,ink,38)}
    </g>))}
  </>;
}
