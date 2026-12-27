/** 配餐按本题给出的表和两个界限计算。选菜的先后不算新方案，手里尚未记下的菜与已保存的搭配分开。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';

export type LunchTray=Extract<MathTool,{kind:'lunchTray'}>;
export type Menu={dishes:[string,number,number,number][]};
export type LunchRules=Menu&{minHeat:number;maxFat:number};
export const mealCode=(s:string)=>[...s].sort().join('');
export function mealAmounts(t:Menu,s:string){
  let heat=0,fat=0,protein=0;
  for(const id of s){
    const [,a,b,c]=t.dishes[Number(id)-1];
    heat+=a;fat+=b;protein+=c;
  }
  return {heat,fat,protein};
}
export const mealTriple=(s:string)=>/^[1-9]{3}$/.test(s)&&new Set(s).size===3;
export function fitsMeal(t:LunchRules,s:string){
  if(!mealTriple(s))return false;
  const {heat,fat}=mealAmounts(t,s);
  return heat>=t.minHeat&&fat<=t.maxFat;
}
export function mealList(t:LunchRules){
  const all:string[]=[];
  for(let a=1;a<=7;a++)for(let b=a+1;b<=8;b++)for(let c=b+1;c<=9;c++)all.push(''+a+b+c);
  return all.filter(s=>fitsMeal(t,s));
}

export const trayInk=(saved:string[],draft=''):Point[][]=>
  [...saved,...draft?[draft]:[]].map((s,i)=>Array.from(s,(n):Point=>[Number(n),i<saved.length?1:0]));
export function readTray(ink:Point[][],free=false){
  if(ink.length>(free?1:85))return;
  const codes=new Set<string>();
  let draft='';
  for(const [i,row]of ink.entries()){
    if(!row.length||row.length>(free?9:3))return;
    const tag=row[0][1];
    if(row.some(([x,y])=>!Number.isInteger(x)||x<1||x>9||y!==tag))return;
    const s=row.map(([x])=>x).join('');
    if(new Set(s).size!==s.length)return;
    if(tag===0&&i===ink.length-1)draft=s;
    else if(tag===1&&!free&&mealTriple(s)&&!codes.has(mealCode(s)))codes.add(mealCode(s));
    else return;
  }
  return {saved:[...codes],draft};
}
export function lunchCodesMark(t:LunchRules,ink:Point[][]){
  const v=readTray(ink);
  if(v?.saved.length&&!v.draft)return v.saved.every(s=>fitsMeal(t,s))?'兼顾两项':'复核搭配';
}
export function traySummary(t:LunchTray,ink:Point[][]){
  const v=readTray(ink,t.mode==='选菜');
  if(!v)return '';
  const {saved,draft}=v;
  if(t.mode==='选菜')return draft?'孩子选了'+[...draft].map(k=>t.dishes[Number(k)-1][0]).join('、')+'。只谈喜好，不作评判。':'还没选自己喜欢的菜。';
  const review=saved.filter(s=>!fitsMeal(t,s));
  const cases=review.slice(0,3).map(s=>{
    const {heat,fat}=mealAmounts(t,s);
    return s+'是'+heat+'千焦、'+fat+'克脂肪';
  });
  return '记下'+saved.length+'种搭配，编号为'+(saved.join('、')||'空')+'。'+(draft?'正在选'+draft+'。':'')+
    (review.length?'和孩子复算'+cases.join('，')+'。':'')+'只按题中两个条件讨论，不要求列尽所有方案。';
}
export function lunchTrayDrawing(t:LunchTray,plan:ReturnType<typeof layout>){
  const free=t.mode==='选菜';
  plan.add('ready',tap(156,46),undefined,'对照编号和菜名，看清三列表示什么');
  plan.add('move',swipe([97,free?152:95],[682,free?152:95]),undefined,'沿同一行，分别读千焦和克');
  if(!free){
    plan.add('group',swipe([409,80],[409,228]),undefined,'三种不同的菜，只把热量相加');
    plan.add('group',swipe([552,80],[552,228]),undefined,'脂肪另加，与题中上限比较');
  }
  plan.add('result',tap(671,free?155:248),undefined,free?'对着最后一列读蛋白质':'再合计蛋白质，记录搭配时不重复计数');
}
