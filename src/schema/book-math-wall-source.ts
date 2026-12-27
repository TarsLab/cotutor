/** 分数墙的题面由行数确定。只在编稿时核对整排顺序、各行块数和所有不重复的凑一方案。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { denominators,fullRows,units,wallDemo,type Wall } from './book-math-wall.ts';

const max=z.int().min(5).max(9);
export const wallTool=z.strictObject({kind:z.literal('wall'),max,mode:z.enum(['排大小','数块','拼满'])});
export const bricksShape={kind:z.literal('bricks'),max,mode:z.enum(['排大小','拼满'])};
export function wallProblem(t:Wall,fields:MathBlank[],demo:string[],keys:string[][]) {
  if(demo[0]!==wallDemo(t)) return '分数墙示范和题图不符';
  const ns=denominators(t.max);
  if(t.mode==='数块'){
    if(fields.length!==ns.length || ns.some((n,i)=>fields[i].kind!=='digits' || keys[i]?.length!==1 || keys[i][0]!==String(n)))
      return '请按墙上的顺序依次数出每行的块数';
  }else{
    const b=fields[0], all=t.mode==='拼满'?fullRows(t.max):[ns.reverse()];
    if(!all.length || fields.length!==1 || b.kind!=='bricks' || b.mode!==t.mode || b.max!==t.max ||
      keys[0]?.length!==all.length || !all.every(row=>keys[0].includes(units(row).join(','))))
      return '选的分数与排列或拼满要求不符';
  }
}
