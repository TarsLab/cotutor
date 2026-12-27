/** 每一条记录都有归属。核对分段内的记录数和按列的合计，同值的两人仍要算两次。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { binCounts,binIndex,binNames,combinedCounts,type Frequency } from './book-math-frequency.ts';
const label=z.string().trim().min(1).max(4).regex(/^\S+$/);
const number=z.int().min(0).max(999);
const series=z.strictObject({
  name:z.string().trim().min(1).max(6).regex(/^\S+$/),
  ids:z.array(z.int().min(1).max(99)).min(1).max(30).optional(),
  data:z.array(z.union([number,label])).min(1).max(30),
  limits:z.array(number).min(1).max(3).optional(),
});
export const frequencyTool=z.strictObject({
  kind:z.literal('frequency'),groups:z.array(series).min(1).max(2),
  names:z.array(label).min(2).max(4).optional(),unit:label.optional(),
  ask:z.enum(['分组','查等级','合计','最多和首项','比较']),
}).refine(({names,groups,ask})=>{
  if(groups.length!==(ask==='分组'?1:2)||new Set(groups.map(g=>g.name)).size<groups.length)return false;
  if(names&&new Set(names).size<names.length)return false;
  if(ask==='查等级'&&(!names||groups.some(g=>!g.limits||g.data.length!==1)))return false;
  const first=groups[0].limits;
  return groups.every(({data,limits,ids})=>{
    if(ids&&(ids.length!==data.length||new Set(ids).size!==data.length))return false;
    if(!!limits!==!!first)return false;
    if(!limits)return !!names&&data.every(v=>typeof v==='string'&&names.includes(v));
    if(!names&&limits.join()!==first!.join()||names&&limits.length+1!==names.length)return false;
    return limits.every((v,i)=>v<999&&(i===0||v>limits[i-1]))&&data.every(v=>typeof v==='number');
  });
},'同组内每条记录要有唯一编号和所属范围，按列比较时各组的分类项目必须相同');
export function frequencyProblem(t:Frequency,blanks:MathBlank[],keys:string[][]){
  const labels=binNames(t),sum=combinedCounts(t),peak=Math.max(...sum);
  if(t.ask==='最多和首项'&&sum.indexOf(peak)!==sum.lastIndexOf(peak))return '有多项并列最多，应当分别说明';
  const answers=t.ask==='查等级'?t.groups.map(g=>labels[binIndex(t,g,g.data[0])]):
    t.ask==='比较'?[]:t.ask==='最多和首项'?[labels[sum.indexOf(peak)],sum[0]]:
    t.ask==='合计'?sum:binCounts(t,t.groups[0]);
  if(answers.length!==blanks.length||answers.some((a,i)=>blanks[i].kind!==(typeof a==='number'?'digits':'choice')||
    keys[i].length!==1||keys[i][0]!==String(a)))
    return '按各组自己的范围逐条统计，汇总时核对相同的项目';
}
