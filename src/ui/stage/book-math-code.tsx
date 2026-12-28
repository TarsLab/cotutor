/**
 * 跟学按位展开每段的作用。自己编学号时保留前导零，也能点中间的一位重写，
 * 交卷只拍编号栏，不把键盘或讲解中的补零过程印在答卷上。
 */
import type { MathPanel } from './book-math-pen.ts';
import { useState } from 'react';
import { codeBands, serialDigits, serialInk, type CodeTool } from '../../schema/book-math-code.ts';
import type { MathBlank } from '../../schema/book-math-lesson.ts';
import type { BookInk } from '../../schema/index.ts';

const colors = ['#0a7363','#1b6297','#975110','#6e4c9b','#8e414b'];
const ink = '#1c455a';
export function CodePicture({ pen, tool, step, fraction }: MathPanel<CodeTool>) {
  const bands = codeBands(tool), count = bands.length;
  const current = bands[step];
  return pen(0, {
    ink,
    content: current ? (current.places === 1 ? '第'+current.end+'位' : '第'+(current.start+1)+'位到第'+current.end+'位') :
          '共'+bands.at(-1)!.end+'位，分成'+count+'段',
    content2: bands.map((b,i)=>{
        const color = colors[i], done = i<step, now = i===step;
        const width = b.pitch-6, labelX = 400+(i-(count-1)/2)*740/count;
        const mid = b.x((b.places-1)/2);
        return pen(1, {
          i,
          content: b.cells.map((idx,j)=>{
              const x = b.x(j), lit = done || (now && fraction>0 && j<=fraction*(b.places-1));
              return pen(2, {
                idx, x, fill: lit || now ? color : '#536974', content: idx+1, x2: x-width/2, width,
                stroke: lit || now ? color : '#aac5c8', now, fill2: lit ? color : '#f7fbfa', fill3: lit ? 'white' : ink,
                content2: b.text ? b.text[j] : '·',
              });
            }),
          content2: done && <>
              {pen(3, {
                d: 'M'+(b.x(0)-width/2)+' 200v9h'+(width+(b.places-1)*b.pitch)+'v-9M'+mid+' 209L'+labelX+' 250', color,
              })}
              {pen(4, { labelX, fontSize: Math.min(30,689/count/b.name.length), color, name: b.name })}
              {pen(5, { labelX, color, places: b.places })}
            </>,
        });
      }),
  });
}

type Ink = BookInk['ink'];
interface Picker {
  field:Extract<MathBlank,{kind:'serial'}>; id:string;
  ink:Ink; disabled:boolean; onChange(ink:Ink):void;
}
export function CodePaper({field:{places,label},id,ink:input,disabled,onChange}: Picker) {
  const digits = serialDigits(places,input) ?? Array<string>(places).fill('');
  const [cursor,select] = useState<number>();
  const next = digits.indexOf('');
  const active = cursor ?? (next<0 ? places : next);
  const put = (v:string) => {
    if (disabled) return;
    let i = active;
    while (!v && i>=0 && !digits[i]) i--;
    if (i<0 || i>=places) return;
    const changed = digits.map((d,j)=>i===j ? v : d);
    select(v ? undefined : i);
    onChange(serialInk(changed));
  };
  const w = Math.max(400,places*60);
  return <div className="bk-math-code">
    <svg viewBox={'0 0 '+w+' 90'} data-paper-cell={id} role="group" aria-label={label} textAnchor="middle">
      {digits.map((d,i)=>{
        const x=w/2+(i-(places-1)/2)*60;
        return <g key={i} role="button" aria-disabled={disabled} aria-label={'第'+(i+1)+'位，'+(d || '空')}
          tabIndex={disabled?-1:0} data-slot={i} onClick={()=>{ if (!disabled) select(i); }}
          onKeyDown={e=>{ if (!disabled && (e.key==='Enter'||e.key===' ')) {e.preventDefault();select(i);} }}>
          <rect x={x-27} y="5" width="54" height="76" rx="9" fill={i===active&&!disabled?'#e7f5ee':'#fffefa'}
            stroke={i===active&&!disabled?colors[0]:'#86a7b2'} strokeWidth={i===active&&!disabled?3:2}/>
          <text x={x} y="57" fontSize="40" fill={colors[1]}>{d}</text>
        </g>;
      })}
    </svg>
    <div data-paper-nav className="bk-math-options">
      {Array.from('1234567890',v=><button type="button" key={v} disabled={disabled||active>=places}
        onClick={()=>put(v)}>{v}</button>)}
      <button type="button" disabled={disabled || !digits.some(Boolean)} onClick={()=>put('')}>退一格</button>
    </div>
  </div>;
}
