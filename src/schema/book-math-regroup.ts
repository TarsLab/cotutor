/** 连加、连减和连乘除中的首步选择。符号随数移动，合并两个减数或除数时保留外面的减号或除号。 */
import {exactStep} from './book-math-decimal-expression.ts';
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type Regroup=Extract<MathTool,{kind:'regroup'}>;
export type Pair={a:number;b:number;line:string;sign:string;value:string;rest:string;score:number};
export const termX=(i:number,n:number)=>400+(i-(n-1)/2)*706/n;
// 小数连乘时，每对因数的小数位数未必相同。逐对用原写法相乘，保留所有可选的首步。
function decimalPairs(nums:string[],digits:number){
  const terms=nums.map((v,i)=>i?'×'+v:v);
  let total='1';
  for(const v of nums){
    const product=exactStep(total,'×',v);
    if(!product||product.length>14)return;
    total=product;
  }
  const pairs:Pair[]=[];
  for(let a=0;a<nums.length;a++)for(let b=a+1;b<nums.length;b++){
    const value=exactStep(nums[a],'×',nums[b]);
    if(!value||value.length>14)continue;
    const sign=a?'×':'', line=nums[a]+'×'+nums[b];
    const rest=terms.map((s,i)=>i===a?sign+value:i===b?'':s).join('');
    const score=value==='1'?6:/^10+$/.test(value)?5:value.endsWith('0')?4:
      !value.includes('.')?3:1-(value.split('.')[1]?.length??0)*.01;
    pairs.push({a,b,line,sign,value,rest,score});
  }
  if(!pairs.length)return;
  const best=pairs.reduce((a,b)=>a.score>=b.score?a:b);
  return {terms,pairs,choices:[...new Set(pairs.map(p=>p.line))],best,total,digits};
}
export function groupWork(expression:string){
  if(!/^(0|[1-9]\d{0,3})(\.\d{1,3})?([+−×÷](0|[1-9]\d{0,3})(\.\d{1,3})?){2,4}$/.test(expression))return;
  const nums=expression.split(/[+−×÷]/),signs=['',...expression.match(/[+−×÷]/g)!];
  const digits=Math.max(...nums.map(x=>x.split('.')[1]?.length??0));
  const mul=signs[1]==='×',div=signs[1]==='÷';
  if(mul&&digits&&signs.slice(1).every(s=>s==='×'))return decimalPairs(nums,digits);
  if(mul||div){
    if(digits||signs.slice(1).some(x=>x!==signs[1]))return;
  }else if(/[×÷]/.test(expression))return;
  const scale=10**digits,values=nums.map(v=>Math.round(Number(v)*scale));
  if(div&&values.slice(1).includes(0))return;
  const fmt=(v:number)=>String(v/scale);
  const total=values.reduce((a,b,i)=>div?a/b:mul?a*b:signs[i]==='−'?a-b:a+b);
  if(!Number.isInteger(total)||total<0||total>999999*scale)return;
  const terms=nums.map((x,i)=>signs[i]+x),pairs:Pair[]=[];
  for(let a=0;a<nums.length;a++)for(let b=a+1;b<nums.length;b++){
    const u=values[a],v=values[b];
    let sign=signs[a],line='',t=0;
    if(div||mul){
      const divide=div&&a===0;
      line=nums[a]+(divide?'÷':'×')+nums[b];t=divide?u/v:u*v;
    }else if((signs[a]==='−')===(signs[b]==='−')){
      line=nums[a]+'+'+nums[b];t=u+v;
    }else{
      if(!a&&u<v)continue;
      const pos=u>=v?a:b,neg=pos===a?b:a;
      line=nums[pos]+'−'+nums[neg];sign=a===0?'':signs[pos];t=Math.abs(u-v);
    }
    if(!Number.isInteger(t)||t>999999*scale)continue;
    const value=fmt(t);
    const rest=terms.map((s,i)=>i===a?sign+value:i===b?'':s).join('');
    const round=t===0?6:t%(1000*scale)===0?5:t%(100*scale)===0?4:t%(10*scale)===0?3:t%scale===0?2:1;
    const score=round+(a>0&&div ? .6 : 0)+(a>0&&signs[a]!==signs[b]&&!mul&&!div ? .1 : 0);
    pairs.push({a,b,line,sign,value,rest,score});
  }
  if(!pairs.length)return;
  const best=pairs.reduce((a,b)=>a.score>=b.score?a:b);
  const choices=[...new Set(pairs.map(p=>p.line))];
  return {terms,pairs,choices,best,total:fmt(total),digits};
}
export function regroupDemo(expression:string){
  const w=groupWork(expression)!;
  return [w.best.line+'＝'+w.best.value,w.best.rest+'＝'+w.total];
}
export function regroupDrawing(t:Regroup,plan:ReturnType<typeof layout>){
  const {best,terms}=groupWork(t.expression)!;
  for(const i of [best.a,best.b])plan.add('ready',tap(termX(i,terms.length),73),undefined,'找出可以放在一起算的两项');
  plan.add('group',swipe([223,168],[579,168]),undefined,'先算这两项，符号要跟着数一起走');
  plan.add('result',tap(400,269),undefined,'把这一步的数放回去，接着算');
}
