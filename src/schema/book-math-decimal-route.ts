/**
 * 在脱式板上演示小数的简便算法。只从原式产生合法改写，分别计算改写前后两式；
 * 作答题面不需要传入变形后的算式、各步得数或讲稿中的答案。
 */
import { decimalSteps, exactStep } from './book-math-decimal-expression.ts';

export type DecimalRoute = {
  expression:string;
  route?:'顺序'|'分配'|'提取'|'配对'|'拆乘';
  pivot?:number;
};

function rewrite({expression:s,route,pivot}:DecimalRoute) {
  const args=s.split('×');
  if (route==='顺序'&&!pivot) return s;
  if (route==='配对'&&args.length===3&&!pivot&&!/[+−÷()]/.test(s))
    return args[1]+'×('+args[0]+'×'+args[2]+')';
  if (route==='提取'&&!pivot){
    const [left,op,right,extra]=s.split(/([+−])/);
    if (!op||extra||/[÷()]/.test(s)) return;
    const l=left.split('×'),r=right.split('×');
    if(l.length>2||r.length>2)return;
    const common=l.find(v=>r.includes(v));
    if(!common)return;
    l.splice(l.indexOf(common),1);
    r.splice(r.indexOf(common),1);
    return '('+(l[0]??'1')+op+(r[0]??'1')+')×'+common;
  }
  if(!pivot||args.length!==2||!Number.isSafeInteger(pivot)||pivot<=0||/[+−÷()]/.test(s))return;
  const [a,b]=args,p=String(pivot);
  if(route==='拆乘'){
    if(!/^\d+$/.test(p))return;
    const head=exactStep(a,'÷',p);
    if(head)return head+'×('+p+'×'+b+')';
  }
  if(route==='分配'){
    const d=(x:string)=>Math.abs(Number(x)-pivot);
    const [n,other]=d(a)<d(b)?[a,b]:[b,a];
    if(d(n)===0)return;
    const down=Number(n)<pivot;
    const rest=down?exactStep(p,'−',n):exactStep(n,'−',p);
    if(rest)return other+'×'+p+(down?'−':'+')+other+'×'+rest;
  }
}
export function decimalRoute(t:DecimalRoute) {
  const original=decimalSteps(t.expression);
  if(!original||t.expression.length>34||!t.expression.includes('.')||!t.route)return;
  const line=rewrite(t);
  if(!line||line.length>35)return;
  const trace=decimalSteps(line);
  if(!trace||trace.result!==original.result||trace.rows.length>5||
    trace.rows.some(r=>r.line.length>35||r.formula.length>21||r.value.length>14))return;
  const {rows,result}=trace;
  const demo=[...(line!==t.expression?[t.expression+'＝'+line]:[]),line+'＝'+result];
  const values=t.route==='配对'?[...rows[1].formula.split('×'),result]:rows.map(r=>r.value);
  return {rows,result,values,demo,choices:[] as string[]};
}
