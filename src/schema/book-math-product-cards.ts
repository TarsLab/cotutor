/**
 * 五张不同的卡各用一次。定下给两位数的两张卡后，两边都从大到小排，积不会比同组别的排法小。
 * 每条已存算式一笔五点。横坐标 1～5 表示已记，11～15 表示正在摆，21 表示最后选中的序号。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe,tap,type Point } from './book-lesson-story.ts';

export type ProductCards = Extract<MathTool,{kind:'productCards'}>;
export const productOf = (s:string) => Number(s.slice(0,3))*Number(s.slice(3));
export const productLine = (s:string) => s.slice(0,3)+'×'+s.slice(3)+'＝'+productOf(s);
export function cardCases(cards:string) {
  const desc=[...cards].sort().reverse();
  const cases = desc.flatMap((d,i)=>desc.slice(i+1).map(e=>desc.filter(c=>c!==d && c!==e).join('')+d+e));
  const max=Math.max(...cases.map(productOf));
  return {cases,max,top:cases.filter(s=>productOf(s)===max)};
}

export type Picks = {list:string[]; draft:string; chosen?:string};
export const startPicks = ():Picks=>({list:[],draft:'_____'});
export function pickInk({list,draft,chosen}:Picks) {
  const make=(s:string,offset:number)=>[...s].flatMap((d,i):Point[]=>d==='_'?[]:[[offset+i,20+Number(d)]]);
  const ink=list.map(s=>make(s,1));
  if (draft!=='_____') ink.push(make(draft,11));
  if (chosen) ink.push([[21,list.indexOf(chosen)+1]]);
  return ink;
}

export function readPicks(cards:string, ink:Point[][]) {
  if(ink.length>74) return;
  const state=startPicks();
  for (const [j,stroke] of ink.entries()) {
    if (!stroke.length || stroke.length>5) return;
    const [x,y]=stroke[0];
    if (x===21) {
      if (stroke.length!==1 || j!==ink.length-1 || !Number.isInteger(y) || !state.list[y-1]) return;
      state.chosen=state.list[y-1];
      continue;
    }
    const draft=x>=11;
    if (state.draft!=='_____' || !draft&&stroke.length!==5) return;
    const slots=[...'_____'];
    for (const [pos,n] of stroke) {
      const i=pos-(draft?11:1), d=String(n-20);
      if (slots[i]!=='_' || d.length!==1 || !cards.includes(d) || slots.includes(d) ||
          d==='0'&&(i===0||i===3)) return;
      slots[i]=d;
    }
    const line=slots.join('');
    if (draft) state.draft=line;
    else if (state.list.includes(line)) return;
    else state.list.push(line);
  }
  return state;
}
export function cardMaximumMark(cards:string, ink:Point[][]) {
  const chosen=readPicks(cards,ink)?.chosen;
  if (chosen) return productOf(chosen)===cardCases(cards).max?'已选最大积':'另有更大的积';
}
export function productCardsDrawing(_t:ProductCards, plan:ReturnType<typeof layout>) {
  plan.add('ready',swipe([180,53],[620,53]),undefined,'五张卡各用一次，两个首位都不能放零');
  plan.add('group',tap(562,151),undefined,'先给两位数选两张卡，各自从大到小排');
  for(let i=0;i<5;i++) plan.add('group',swipe([143,99+i*50],[655,99+i*50]),undefined,'比较这两组里能得到的最大积');
  plan.add('result',tap(395,50),undefined,'比较各组的积，看看有几种摆法达到最大');
}
