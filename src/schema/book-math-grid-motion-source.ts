/** 格点作图只下发题设。编稿时先把整个图形依次翻折、平移，检查每一步是否都能在纸上画出来。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {fishPaths,gridWork,insideGrid,gridAnswer,type GridMotion} from './book-math-grid-motion.ts';
const dot=z.tuple([z.int().min(0).max(22),z.int().min(0).max(20)]);
const change=z.tuple([z.int().min(-22).max(22),z.int().min(-20).max(20)]).refine(([x,y])=>!!x!==!!y);
const spec=z.strictObject({
  width:z.int().min(4).max(22),height:z.int().min(4).max(20),
  paths:z.array(z.array(dot).min(2).max(14)).min(1).max(4),
  axis:z.union([z.int().min(1).max(21),z.enum(['斜','反斜'])]).optional(),
  turn:z.strictObject({center:dot,name:z.enum(['O','A','B']),way:z.enum(['顺','逆','任选'])}).optional(),
  separate:z.array(change).min(2).max(3).optional(),
  moves:z.array(change).min(1).max(2).optional(),
  fish:z.literal(true).optional(),dotted:z.literal(true).optional()
});
export type GridSpec=z.infer<typeof spec>;
const map=spec.refine(m=>{
  if(m.fish&&(m.width!==14||m.height!==8||m.axis||m.turn||m.separate||m.dotted||
    m.moves?.length!==1||JSON.stringify(m.paths)!==JSON.stringify(fishPaths)))return false;
  if(m.dotted&&(m.axis||m.moves?.length!==2))return false;
  if(m.turn){
    if(m.axis||m.moves||m.separate||!insideGrid(m,m.turn.center))return false;
  }else if(m.separate){
    if(m.moves||m.axis||m.paths.length!==m.separate.length)return false;
  }else if(!m.axis&&!m.moves)return false;
  if(typeof m.axis==='string'?m.width!==m.height:m.axis&&m.axis>=m.width)return false;
  if(m.paths.some(p=>p.some((a,i)=>i>0&&String(p[i-1])===String(a))))return false;
  const w=gridWork(m);
  return (!m.axis||w.pairs.length>0)&&w.lines.length<=64&&
    [...m.paths,...w.lines,...w.alternative].every(p=>p.every(q=>insideGrid(m,q)))&&
    w.translations.every(({from,to})=>Math.hypot(from[0]-to[0],from[1]-to[1])*w.scale>=56);
},'方格里的原图、折线及移动后的位置须合理并在格内');
export const latticeTraceShape={kind:z.literal('latticeTrace'),map};
export const gridMotionTool=z.strictObject({kind:z.literal('gridMotion'),map,freeSheet:z.literal(true).optional()});
export function gridMotionProblem(t:GridMotion,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=gridWork(t.map),b=blanks[0],d=blanks[1];
  if(b?.kind!=='latticeTrace'||JSON.stringify(b.map)!==JSON.stringify(t.map)||keys[0].join()!==gridAnswer||
     demo.join('|')!==w.demo.join('|')||blanks.length!==(t.map.dotted?2:1)||
     t.map.dotted&&(d?.kind!=='digits'||keys[1].join()!==String(w.translations[0].count)))
    return '核对格点、补画范围、先后移动的方向和距离';
}
