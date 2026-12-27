/** 辨方向按给出的参照点逐个核对。路线题只核对行走条件，不能把一种示例作为全体答案。 */
import {z} from 'zod';
import {compassNames} from './book-math-heading-dial.ts';
import type {MathBlank} from './book-math-lesson.ts';
import {fromHill,zooDemo,zooDirection,zoos} from './book-math-zoo-map.ts';
const mode=z.enum(['小丽','小红','互问','辨向']);
export const zooMapTool=z.strictObject({kind:z.literal('zooMap'),mode});
export type ZooMap=z.infer<typeof zooMapTool>;
export const zooTripShape={kind:z.literal('zooTrip'),mode:mode.exclude(['辨向'])};
export function zooMapProblem(t:ZooMap,blanks:MathBlank[],demo:string[],keys:string[][]){
  if(demo.join('|')!==zooDemo(t.mode).join('|'))return '请按图核对路线示范和每段的方向';
  if(t.mode==='辨向'){
    if(blanks.length!==fromHill.length||blanks.some((b,i)=>b.kind!=='choice'||b.many||b.onPage||
      b.label!==zoos[fromHill[i]]||b.choices.join()!==compassNames.join()||keys[i].join()!==zooDirection(4,fromHill[i])))
      return '请以狮虎山为参照，按场馆名称选择方位';
  }else if(blanks.length!==1||blanks[0].kind!=='zooTrip'||blanks[0].mode!==t.mode||keys[0].join()!=='按约定到达')
    return '请按首站和目的地核对实际路线';
}
