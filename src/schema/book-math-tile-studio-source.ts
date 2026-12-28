
/** 设计活动只核对是否完成剪、移、铺，不限定风格或颜色。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {methods,studioStory,type TileStudio} from './book-math-tile-studio.ts';
const mode=z.enum(methods);
export const tileStudioTool=z.strictObject({kind:z.literal('tileStudio'),mode});
export const tileDraftShape={kind:z.literal('tileDraft'),mode};
export function tileStudioProblem(t:TileStudio,blanks:MathBlank[],demo:string[],keys:string[][]){
  const b=blanks[0];
  if(blanks.length!==1||b.kind!=='tileDraft'||b.mode!==t.mode||keys[0].join()!=='完成密铺'||
     demo.join('|')!==studioStory(t.mode).join('|'))return '让自己的剪口在相邻拼片上吻合，保存铺出的作品';
}
