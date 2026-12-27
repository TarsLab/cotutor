/** 剪纸沿同一方向对折，剪线留下连接处，每展开一折，图案的半片数就加倍。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type FoldStrip=Extract<MathTool,{kind:'foldStrip'}>;
export function stripWork({folds}:FoldStrip){
  const layers=2**folds,count=layers/2;
  return {layers,count,keys:[String(layers),'蝴蝶',String(count)],demo:[
    '对折'+folds+'次，共'+layers+'层',layers+'个半片拼成'+count+'只相连的蝴蝶'
  ]};
}
export function foldStripDrawing(t:FoldStrip,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(216,170),undefined,'沿相同方向对折，注意前一折的纸层也跟着折');
  plan.add('move',swipe([465,97],[447,245]),undefined,'沿红线剪，保留半个图形与相邻图形的连接处');
  for(let i=0;i<t.folds;i++)plan.add('move',swipe([400,170],[400+Math.min(288,96*2**i),170]),undefined,'展开一折，看看两半拼成的图案');
  plan.add('result',tap(400,282),undefined,'数完整的图形');
}
