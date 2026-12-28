/** 四片扇叶的顺序不能互换。相邻小问在同一张练习纸读取前面的原笔，后问不预放任何未画的轮廓。 */
import {z} from 'zod';
import type {MathBlank,MathPart} from './book-math-lesson.ts';
import {bladeDemo,bladeKey,bladeStages,type BladeTurn} from './book-math-blade-turn.ts';
export const bladeTurnTool=z.strictObject({kind:z.literal('bladeTurn'),stage:z.enum(bladeStages)});
export const bladeInkShape={kind:z.literal('bladeInk'),stage:z.enum(bladeStages)};
export function bladeTurnProblem(t:BladeTurn,blanks:MathBlank[],demo:string[],keys:string[][],parts:MathPart[],index:number){
  const i=bladeStages.indexOf(t.stage),b=blanks[0];
  if(bladeStages.some((s,k)=>{
    const item=parts[index-i+k]?.tool;
    return item?.kind!=='bladeTurn'||item.stage!==s;
  }))return '先从图①分别画图②和图③，再从图②画图④，最后涂色';
  if(blanks.length!==1||b.kind!=='bladeInk'||b.stage!==t.stage||keys[0].join()!==bladeKey(t.stage)||
    demo.join('|')!==bladeDemo(t.stage).join('|'))return '逐片检查方格中的位置、连到中心的边和涂色';
}
