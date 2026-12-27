/**
 * 先照书摆读法，再转自己的数。只写实际转出的数字，读法按需要在本机显示。
 * 遮住数字时也遮住指针，方便同伴看读法把整个数写回去。
 */
import { useState } from 'react';
import type { Point } from '../../schema/book-lesson-story.ts';
import { turnDigit, wheelGroups, wheelInk, wheelText } from '../../schema/book-math-number-wheel.ts';
import { readLarge } from '../../schema/book-math-place-value.ts';
import './book-math-number-wheel.css';

type Props={disabled:boolean;size:number;ink:Point[][];onChange(ink:Point[][]):void};
const inks=['#b4dfce','#fff0bc','#f7cbb2','#c7e4f9','#e1d8f5'];
const point=(n:number,r:number)=>[128+Math.sin(Math.PI*n/5)*r,128-Math.cos(Math.PI*n/5)*r];
export function NumberWheel({size,disabled,ink,onChange}:Props){
  const digits=wheelText(ink,size)??'', full=digits.length===size;
  const [reading,read]=useState(false), [hidden,hide]=useState(false);
  const [rotation,turn]=useState(36*Number(digits.at(-1)??0));
  function spin(){
    if(full||disabled) return;
    const digit=turnDigit(!digits,Math.random());
    turn(r=>r-r%360+720+36*digit);
    save(digits+digit);
  }
  function save(s:string){
    hide(false);read(false);
    if(s.length<digits.length) turn(Number(s.at(-1)??0)*36);
    onChange(wheelInk(s));
  }
  return <div className="bk-place-wheel">
    <strong>再转一个{size}位数，和同伴轮流读写</strong>
    <div className="bk-wheel-play">
      <button type="button" className="bk-wheel-dial" aria-label="转数字转盘" disabled={full||disabled} onClick={spin}>
        <svg viewBox="0 0 256 256" aria-hidden="true">
          {Array.from({length:10},(_,i)=>{
            const [x,y]=point(i,91);
            return <g key={i}>
              <path d={'M128 128L'+point(i-.5,122).join(' ')+'A122 122 0 0 1 '+point(i+.5,122).join(' ')+'Z'}
                fill={!i&&!digits?'#e9eae9':inks[i%5]} stroke="#fff" strokeWidth="3"/>
              <text x={x} y={y+11} fontSize="34" textAnchor="middle" fill={!i&&!digits?'#808786':'#163e51'}>{i}</text>
            </g>;
          })}
          <circle cx="128" cy="128" r="122" stroke="#24596c" strokeWidth="3" fill="none"/>
          {digits&&!hidden&&<path className="bk-wheel-point" style={{transform:'rotate('+rotation+'deg)'}}
            d="M119 133L128 55L137 133Z" fill="#0a4258" stroke="white" strokeWidth="2"/>}
          <circle cx="128" cy="128" r="11" fill="#0a4258"/>
        </svg>
      </button>
      <div>
        <div className="bk-wheel-digits" aria-live="polite">{hidden?'数字已盖住':wheelGroups(digits,size)}</div>
        {!digits&&<small>最高位从 1 到 9 中转</small>}
        {reading&&full&&<div>{readLarge(Number(digits))}</div>}
        <div className="bk-math-options">
          {!full?<button disabled={disabled} onClick={spin}>转第 {digits.length+1} 位</button>:<>
            <button disabled={disabled} onClick={()=>read(!reading)}>{reading?'收起读法':'看读法'}</button>
            <button disabled={disabled} onClick={()=>hide(!hidden)}>{hidden?'揭开数字':'盖住数字'}</button>
          </>}
          {digits&&<button disabled={disabled} onClick={()=>save(digits.slice(0,-1))}>退一个数位</button>}
          {full&&<button disabled={disabled} onClick={()=>save('')}>再来一组</button>}
        </div>
      </div>
    </div>
  </div>;
}
