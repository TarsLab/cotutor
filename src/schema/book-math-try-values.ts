/**
 * 含字母的式子有两种试法。写式子时，把学生自己写的式子代入三组数。
 * 求值时只预印题给的式子与取值，第一组是原题，另两组用来比较哪一项随之变化。
 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap} from './book-lesson-story.ts';
import {letterValue} from './book-math-letters.ts';
export type TryValues=Extract<MathTool,{kind:'tryValues'}>;
export function substitute(expression:string,values:Record<string,number>){
  return expression.replace(/([a-zA-Z\d²)])(?=[a-zA-Z(])/g,'$1×')
    .replace(/[a-zA-Z]/g,name=>String(values[name]));
}
export const trialNames=(t:TryValues)=>t.columns.map(c=>c.letter).join('');
export function substitution(t:TryValues,i:number,expression=t.given){
  const env:Record<string,number>={};
  const line=t.columns.map(c=>{
    env[c.letter]=c.samples[i];
    return c.letter+'='+c.samples[i];
  }).join('，');
  const shown=expression?.split('=').map(s=>substitute(s,env)).join('=');
  const results=expression?.split('=').map(s=>letterValue(s,env));
  const value=results?.length&&results.length<=2&&results.every(v=>v!==undefined)?results.join('，'):undefined;
  return {line,shown,value,results,env};
}
export function valueDemo(t:TryValues,key:string){
  const {line,shown,value}=substitution(t,0);
  return t.given?[line,t.given+'='+shown,'得'+value+(t.unit?'（'+t.unit+'）':'')]:[line,t.name+'用式子表示',key];
}
export function tryValuesDrawing(_t:TryValues,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(177,80),undefined,'先看每个字母对应的量和单位');
  plan.add('group',swipe([115,141],[686,141]),undefined,'把一组数放回原来的语境');
  plan.add('move',swipe([404,142],[404,246]),undefined,'换一组数再观察，先算哪一部分');
  plan.add('result',tap(405,287),undefined,'回到第一组题设，对照字母和运算关系');
}
