/**
 * 旧量角器和通用射线答格共用的尺面。这里仅绘制两圈刻度，不接触题目、示范角和原笔。
 */
import { memo } from 'react';
import type { Point } from '../../schema/book-lesson-story.ts';
import { polar } from '../../schema/book-math-angle.ts';
import './book-math-protractor.css';

const green='#087366',blue='#215887',ink='#163e51';
const line=(a:Point,b:Point)=>'M'+a.join(' ')+'L'+b.join(' ');
const fine=Array.from({length:181},(_,i)=>i), tens=fine.filter(n=>n%10===0);
const home:Point=[0,0];
const ticks=fine.map(n=>line(polar(home,250,n),polar(home,n%10===0?225:n%5===0?231:239,n))).join('');
const guides=tens.map(n=>line(polar(home,56,n),polar(home,154,n))).join('');
export type Ring='内圈'|'外圈';
type Placement={x:number;y:number;r:number;base:number;ring?:Ring};
export const Scale=memo(function Scale({x,y,r,base}:Placement){
  return <g transform={'translate('+x+' '+y+') scale('+r/250+') rotate('+(-base)+')'} textAnchor="middle">
    <path d="M-250 0A250 250 0 0 1 250 0V14H-250Z" fill="#d8f0fa" fillOpacity=".54" stroke="#628f9e" strokeWidth="1.8"/>
    <path d="M-56 0A56 56 0 0 1 56 0" fill="#ffffff" stroke="#628f9e"/>
    <path d={guides} fill="none" stroke="#7895a7" strokeWidth=".9"/>
    <path d={ticks} fill="none" stroke={ink} strokeWidth="1.45"/>
    <path d="M-250 0H250M0 -13V13" stroke={blue} strokeWidth="2.5"/>
    <circle r="7" fill="white" stroke={green} strokeWidth="3"/>
  </g>;
});
export const Numbers=memo(function Numbers({x,y,r,base,ring,dialRotation=0}:Placement & {dialRotation?:number}){
  return <g transform={'translate('+x+' '+y+') scale('+r/250+') rotate('+(-base)+')'} textAnchor="middle"
    stroke="#f0f9fc" strokeWidth="3.8" strokeLinejoin="round" paintOrder="stroke" pointerEvents="none">
    {(['外圈','内圈'] as Ring[]).map(side=><g key={side} fill={side==='内圈'?green:blue}
      opacity={!ring || ring===side?1:.22} fontSize={side==='内圈'?15:17} fontWeight="650">
      {tens.map(n=>{
        const [u,v]=polar(home,side==='内圈'?168:204,n);
        // 答格的整把尺随起边转动。落在下半圆的数翻回来读，仍贴着原刻度。
        const flip=(dialRotation+n)%360>180?180:0;
        return <text key={n} transform={'translate('+u+' '+v+') rotate('+(90-n+flip)+')'} y="5"
          textLength={(side==='内圈'?n:180-n)>=100?24:undefined} lengthAdjust="spacingAndGlyphs">{side==='内圈'?n:180-n}</text>;
      })}
    </g>)}
  </g>;
});
