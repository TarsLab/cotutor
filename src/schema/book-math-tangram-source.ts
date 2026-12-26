/** 七巧板按题图的颜色辨形。教师端单独核对连线和拼合后外轮廓的角。 */
import { z } from 'zod';
import { edgeKey } from './book-math-network.ts';
import type { MathBlank } from './book-math-lesson.ts';
import { directionSize } from './book-math-angle.ts';
import { pairTiles, puzzle, tileNames, type Tangram } from './book-math-tangram.ts';

export const tangramTool=z.strictObject({kind:z.literal('tangram'),mode:z.enum(['辨形','比角','拼板'])});
export function tangramProblem(t:Tangram, fields:MathBlank[], demo:string[], keys:string[][]) {
  const matches=(i:number,answer:string)=>keys[i]?.length===1 && keys[i][0]===answer;
  if(t.mode==='辨形'){
    const links=fields[0];
    const names=[...tileNames,'三角形','正方形','平行四边形'];
    const result=edgeKey(puzzle.map(([a,b,c,d],i)=>[i,!d?7:directionSize(b,a,c)?.name==='直角'?8:9]));
    if(fields.length!==1 || links.kind!=='links' || links.rule!=='match' || links.split!==7 ||
      links.dots.length!==10 || links.dots.some((dot,i)=>dot.name!==names[i]) || !matches(0,result) ||
      demo[0]!=='5块三角形、1块正方形、1块平行四边形') return '七巧板的颜色和形状配对不符';
  }else if(t.mode==='比角'){
    if(fields.length!==1 || fields[0].kind!=='choice' || !matches(0,'一样大') ||
      demo[0]!=='五块板的直角一样大，锐角也一样大') return '请比较五块三角形板上对应的角';
  }else{
    const [left,right]=pairTiles(1),[a,,b]=left,c=right[2];
    const top=directionSize(b,a,c)!.name, bottom=directionSize(a,b,c)!.name;
    if(fields.length!==2 || fields.some(f=>f.kind!=='choice') || !matches(0,top) || !matches(1,bottom) ||
      demo[0]!=='上面是'+top+'，左下是'+bottom) return '请比较拼好后外轮廓上的两个角';
  }
}
