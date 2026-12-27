/** 制包时检查七巧板示范也满足独立作答条件，示范布局不成为答卷的一部分。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {areaNames,assemblyMark,assemblyInk,samplePieces,tileDemo} from './book-math-tile-assembly.ts';
const count=z.union([z.literal(2),z.literal(3),z.literal(4)]);
export const assemblyShape={kind:z.literal('assembly'),count};
export const tileAssemblyTool=z.strictObject({kind:z.literal('tileAssembly'),count});
export type TileAssembly=z.infer<typeof tileAssemblyTool>;
export function tileAssemblyProblem(t:TileAssembly,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const n=t.count,[b]=blanks,goal=areaNames[n];
  if(blanks.length!==1||b.kind!=='assembly'||b.count!==n||keys[0].join()!==goal||
    assemblyMark(n,assemblyInk(samplePieces[n]))!==goal)return '请用指定数量的板拼出题中的四边形';
  if(demo.join('|')!==tileDemo(n).join('|'))return '核对七巧板取出的板和拼成的图形';
}
