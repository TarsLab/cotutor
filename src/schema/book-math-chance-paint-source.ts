/** 同色格或扇区可不相邻。读盘必须从等分题图得到唯一极值；设计只核对要求，不要求复刻示范。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {byColor,colorSummary,designs,schemeExample,type ChancePaint} from './book-math-chance-paint.ts';
const mode=z.enum(designs);
export const chancePaintTool=z.strictObject({kind:z.literal('chancePaint'),mode:z.enum([...designs,'读盘']),
  sectors:z.string().regex(/^[红黄蓝绿青]{2,12}$/).optional(),ask:z.enum(['大','小','最大最小']).optional()
}).refine(t=>t.mode==='读盘'?!!t.ask&&!!t.sectors&&new Set(t.sectors).size>=2:!t.ask&&!t.sectors);
export const chanceFillShape={kind:z.literal('chanceFill'),mode};
export function paintConclusion(t:ChancePaint){
  if(t.mode==='读盘'){
    const ranks=byColor(t.sectors!).sort((a,b)=>b.count-a.count);
    if(t.ask!=='小'&&ranks[0].count===ranks[1].count||t.ask!=='大'&&ranks.at(-1)!.count===ranks.at(-2)!.count)return;
    const choices=t.ask==='大'?[ranks[0]]:t.ask==='小'?[ranks.at(-1)!]:[ranks[0],ranks.at(-1)!];
    return {keys:choices.map(o=>o.c+'色'),demo:['等分成'+t.sectors!.length+'份',colorSummary(t.sectors!),
      (t.ask==='小'?'':ranks[0].c+'色最大')+(t.ask==='最大最小'?'，':'')+(t.ask==='大'?'':ranks.at(-1)!.c+'色最小')]};
  }
  const explanation={方块:'每块都是蓝色',球:'没有一个黄球',棱锥:'有红色，也有其他颜色',
    方体面:'红面比蓝面多，两色都用',三色盘:'三种颜色都出现',蓝多红少:'蓝份数＞黄份数＞红份数',公平盘:'每色一方，份数相同，灰区重转'}[t.mode];
  return {keys:['符合条件'],demo:['一种涂法',colorSummary(schemeExample(t.mode)),explanation]};
}
export function chancePaintProblem(t:ChancePaint,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=paintConclusion(t);
  if(!a||a.keys.length!==blanks.length||demo.join('|')!==a.demo.join('|')||blanks.some((b,i)=>
    keys[i].join()!==a.keys[i]||(t.mode==='读盘'?b.kind!=='choice':b.kind!=='chanceFill'||b.mode!==t.mode)))
    return '核对各色所占份数、颜色种类与转盘或实物的要求';
}
