/**
 * 四上探索积的规律。只依据给出的乘数排竖式或分段，最多九个 1 避免同列相加出现进位。
 * 结果以字符串保存，连续的零、两位尾数和超过安全整数的末位不能丢。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe, tap } from './book-lesson-story.ts';

export type ProductPattern = Extract<MathTool,{kind:'productPattern'}>;
export function patternParts({a,b}: ProductPattern) {
  const chars=String(a), n=chars.length;
  if (n>9) return;
  if (a===b && /^1{2,9}$/.test(chars)) {
    const columns=Array.from({length:2*n-1},(_,i)=>n-Math.abs(n-1-i));
    return {kind:'叠一' as const, n, columns, result:columns.join('')};
  }
  const pair=(left:string,right:string,labels:[string,string],notes:[string,string])=>
    ({kind:'分段' as const, n,left,right,labels,notes,result:left+right});
  if (a===b && /^9+$/.test(chars))
    return pair('9'.repeat(n-1)+'8','0'.repeat(n-1)+'1',
      [n===1?'先看十位':'前一段以 8 结尾',n===1?'再看个位':'后一段以 1 结尾'],
      [n===1?'9 × 9':'8 前面有 '+(n-1)+' 个 9',n===1?'个位是几':'1 前面有 '+(n-1)+' 个 0']);
  if (a+1===b && /^([36])\1*$/.test(chars)) {
    const d=a%10===3?'1':'4';
    return pair(d.repeat(n),'2'.repeat(n),['前一段','后一段'],[n+' 个 '+d,n+' 个 2']);
  }
  if (n===2 && Math.floor(a/10)===Math.floor(b/10) && a%10+b%10===10) {
    const t=Math.floor(a/10);
    return pair(String(t*(t+1)),String(a%10*(b%10)).padStart(2,'0'),
      ['十位数字相同','个位相加得 10'],[t+' × '+(t+1),a%10+' × '+b%10+'，写两位']);
  }
  if (b===25 && /^9{2,9}$/.test(chars))
    return pair('24'+'9'.repeat(n-2),'75',['先添上一个','再少算一份'],['1 后面 '+n+' 个 0','减去 25']);
}

export function productPatternDrawing(tool:ProductPattern,plan:ReturnType<typeof layout>) {
  const parts=patternParts(tool);
  if (!parts) return;
  plan.add('ready',tap(400,36),undefined,'看两个乘数有什么特点');
  if (parts.kind==='叠一') {
    plan.add('group',swipe([400,73],[400,242]),undefined,'看中间一列有几个一');
    plan.add('result',swipe([110,295],[690,295]),undefined,'数每一列，从左往右看变化');
  } else {
    plan.add('group',tap(214,155),undefined,'先看积的前一段');
    plan.add('result',tap(586,155),undefined,'再看后一段怎样接上');
  }
}
