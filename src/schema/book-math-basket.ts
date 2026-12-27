/**
 * 选购不同图书、成套餐饭和大包装。份数与一份含有的件数分别计，记录顺序不影响所选方案。
 * 每一笔对应一种买法，横坐标从 1、11、21 起分别为试摆、已记和已选。纵坐标为份数加一。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { tap, swipe,type Point } from './book-lesson-story.ts';

export type Basket = Extract<MathTool,{kind:'basket'}>;
export type BasketRow = { counts:number[]; chosen:boolean };
export type BasketState = {draft:number[]; rows:BasketRow[]};
export const basketCount=(t:Basket,ns:number[])=>ns.reduce((s,n,i)=>s+n*t.items[i].size,0);
export const basketPrice=(t:Basket,ns:number[])=>ns.reduce((s,n,i)=>s+n*t.items[i].price,0);
export const basketCode=(list:number[][])=>list.map(ns=>ns.join('+')).sort().join(',');
export const basketLine=(t:Basket,ns:number[])=>ns.flatMap((n,i)=>n?[t.items[i].name+(t.distinct?'':'×'+n)]:[]).join('、')+
  '，共'+basketPrice(t,ns)+'元';
export function baskets(t:Basket) {
  const rows:number[][]=[];
  function choose(left:number,list:number[]) {
    if(rows.length>16) return;
    const {size}=t.items[list.length];
    if(list.length===t.items.length-1) {
      if(left%size===0 && (!t.distinct||left<=size)) rows.push([...list,left/size]);
      return;
    }
    const max=t.distinct?Math.min(1,left):Math.floor(left/size);
    for(let i=max;i>=0;i--) choose(left-i*size,[...list,i]);
  }
  choose(t.need,[]);
  const limit=t.limit??Math.min(...rows.map(ns=>basketPrice(t,ns)));
  const fits=rows.filter(ns=>basketPrice(t,ns)<=limit);
  const groups=t.limit?rows.map(r=>[r]):[...new Set(rows.map(r=>r[0]))].sort((a,b)=>a-b)
    .map(n=>rows.filter(r=>r[0]===n).sort((a,b)=>basketPrice(t,a)-basketPrice(t,b)));
  return {rows,fits,groups,limit};
}
export function basketDrawing(t:Basket,plan:ReturnType<typeof layout>) {
  const {groups}=baskets(t);
  plan.add('ready',tap(398,40),undefined,'先看买足的数量和每份的价钱');
  for(const [i] of groups.entries()) {
    const y=basketY(i,groups.length);
    plan.add('group',swipe([145,y],[650,y]),undefined,t.limit?'算一种买法，把钱数与预算比':'固定整箱数量，看剩下的怎样买更便宜');
  }
  plan.add('result',tap(395,300),undefined,t.limit?'找出所有不超过预算的买法':'比较相同数量的总价');
}
export const basketY=(i:number,n:number)=>148+(i-(n-1)/2)*49;
export function basketDemo(t:Basket) {
  const {fits}=baskets(t);
  return fits.map(counts=>basketLine(t,counts));
}
export const emptyBasket=(n:number):BasketState=>({draft:Array<number>(n).fill(0),rows:[]});
export function basketInk({draft,rows}:BasketState):Point[][] {
  const mark=(ns:number[],base:number)=>ns.map((n,i):Point=>[base+i,n+1]);
  return [...(draft.some(Boolean)?[mark(draft,1)]:[]),...rows.map(r=>mark(r.counts,r.chosen?21:11))];
}
export function readBaskets(n:number,ink:Point[][]) {
  if(ink.length>17) return;
  const state=emptyBasket(n);
  for(const [i,line] of ink.entries()) {
    if(line.length!==n) return;
    const base=line[0][0];
    if (![1,11,21].includes(base)||base===1&&i!==0||line.some(([x,y],j)=>x!==base+j||!Number.isInteger(y)||y<1||y>21)) return;
    const ns=line.map(([,y])=>y-1);
    if(!ns.some(Boolean)||state.rows.some(r=>r.counts.join()===ns.join())) return;
    if(base===1) state.draft=ns;
    else state.rows.push({counts:ns,chosen:base===21});
  }
  return state;
}
export function basketMark(n:number,ink:Point[][]) {
  const state=readBaskets(n,ink);
  const chosen=state?.rows.filter(r=>r.chosen).map(r=>r.counts);
  return chosen?.length?basketCode(chosen):undefined;
}
