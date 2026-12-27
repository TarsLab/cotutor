/** 图形代入和扑克牌凑数共用一排按键。保留孩子的原式，核对时再按先乘除后加减读出算式树。 */
import {tap,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {mathText} from './book-math-order.ts';
import type {MathBlank,MathTool} from './book-math-lesson.ts';
export type MakeFormula=Extract<MathTool,{kind:'makeFormula'}>;
export type FormulaKeys=Extract<MathBlank,{kind:'formulaKeys'}>;
type Task={cards:string;target?:number;ops?:string};
export const formulaSigns='+−×÷';
export const formulaPalette=(t:Task)=>t.cards+formulaSigns+'()';
export const formulaInk=(t:Task,line:string):Point[][]=>[...line].map(s=>[[formulaPalette(t).indexOf(s)+1,5]]);
export function formulaKeysMark(t:Task,ink:Point[][]){
  const keys=formulaPalette(t);
  if(!ink.length||ink.length>15||ink.some(row=>row.length!==1||row[0][1]!==5||
    !Number.isInteger(row[0][0])||row[0][0]<1||row[0][0]>keys.length))return;
  return ink.map(([[n]])=>keys[n-1]).join('');
}
type Value={n:number;d:number;tree:string};
function join(a:Value,op:string,b:Value):Value|undefined{
  const x=a.n*b.d,y=b.n*a.d,common=a.d*b.d;
  const [n,d]=op==='+'?[x+y,common]:op==='−'?[x-y,common]:op==='×'?[a.n*b.n,common]:[x,y];
  if(!d)return;
  const pair=[a.tree,b.tree];
  if(op==='+'||op==='×')pair.sort();
  return {n,d,tree:'('+pair.join(op)+')'};
}
function parse(t:Task,line:string){
  if(line.length>15||[...line].some(c=>!formulaPalette(t).includes(c)))return;
  let i=0;
  const used=new Set<string>();
  function read(level:number):Value|undefined {
    if(level===2){
      const token=line[i++];
      if(token==='('){
        const v=read(0);
        if(line[i++]===')')return v;
        return;
      }
      if(!token||!t.cards.includes(token)||used.has(token))return;
      used.add(token);
      return {n:t.target?Number(token):1,d:1,tree:token};
    }
    let left=read(level+1);
    while(left&&i<line.length&&(level?'×÷':'+−').includes(line[i])){
      const op=line[i++],right=read(level+1);
      if(!right)return;
      left=join(left,op,right);
    }
    return left;
  }
  const result=read(0);
  if(i===line.length&&used.size===4)return result;
}
// 图形题的上下两个圆可以互换参与乘法，减法与除法必须保留先后。不代入碰巧相等的一组数。
function pieces(cards:string,ops:string) {
  const [a,b,c,d]=cards,[p,q,r]=ops;
  const left=a+p+b,right=c+q+d;
  const first='×÷'.includes(r)&&'+−'.includes(p)?'('+left+')':left;
  const last='×÷'.includes(r)||!('×÷'.includes(q))?'('+right+')':right;
  return {left,right,line:first+r+last};
}
export function formulaSample(t:Task) {
  if(t.cards.length!==4)return;
  if(t.ops)return pieces(t.cards,t.ops);
  for(const a of t.cards)for(const b of t.cards)for(const c of t.cards){
    if(new Set([a,b,c]).size<3)continue;
    const d=[...t.cards].find(k=>k!==a&&k!==b&&k!==c);
    if(!d)continue;
    for(const p of '×+−÷')for(const q of '×+−÷')for(const r of '+×−÷'){
      const sample=pieces(a+b+c+d,p+q+r);
      const v=parse(t,sample.line);
      if(v&&v.n===v.d*t.target!)return sample;
    }
  }
}
export function formulaMatches(t:Task,raw:string) {
  const value=parse(t,mathText(raw));
  if(!value)return false;
  if(t.target)return value.n===t.target*value.d;
  const tree=parse(t,pieces(t.cards,t.ops!).line);
  return tree!==undefined&&tree.tree===value.tree;
}
export function makeFormulaDrawing(_t:MakeFormula,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(202,96),undefined,'用两张牌先写一个算式');
  plan.add('group',tap(598,96),undefined,'再用另两张牌写一个算式');
  plan.add('result',tap(400,243),undefined,'把两部分合成一个算式');
}
