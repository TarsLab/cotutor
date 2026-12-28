/** 图的序号与项数并非总相同。棋盘第一幅已有两行，连桌和堆叠始终只保留一组外端。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type GrowthRows=Extract<MathTool,{kind:'growthRows'}>;
export const growthTasks=['接桌','拼桌','长桌','顺数','双点','末行少一','方阵','摆圆片','垒方块','数棋','棋盘','棋数','连加'] as const;
export function rowScene(task:GrowthRows['task']){
  const chairs=task==='接桌'||task==='拼桌'?1:task==='长桌'?2:0;
  const stones=task==='数棋'||task==='棋盘'||task==='棋数'||task==='连加';
  const sequence=task==='顺数'||task==='双点'||task==='末行少一'||task==='方阵';
  const limit=chairs?(chairs===1?15:10):stones?15:10;
  const target=task==='数棋'?3:task==='棋盘'?15:task==='垒方块'?7:4;
  return {chairs,stones,sequence,limit,target};
}
export function rowPieces(task:GrowthRows['task'],n:number){
  const {chairs,stones}=rowScene(task);
  const total=chairs?2+2*chairs*n:stones?(n+1)*(n+2):task==='垒方块'?4*n+1:
    task==='顺数'?n:task==='末行少一'?2*n-1:task==='方阵'?n*n:2*n;
  return {total,black:stones?total/2:0};
}
export function growthAnswers({task:t}:GrowthRows){
  const {chairs,sequence}=rowScene(t);
  if(t==='接桌')return {keys:['2','10'],demo:['多接1张，净增2座','4张可坐10人']};
  if(chairs){
    const rhs=chairs===1?'2m+2':'4m+2';
    return {keys:['n='+rhs],demo:['两头2座，中间每张有'+(2*chairs)+'座','n='+rhs]};
  }
  if(sequence){
    const rule=t==='顺数'?'n':t==='双点'?'2n':t==='末行少一'?'2n−1':'n²';
    const u=String(rowPieces(t,5).total),v=String(rowPieces(t,6).total);
    return {keys:[u,v,rule],demo:['第5、6个数为'+u+'、'+v,'第n个数为'+rule]};
  }
  if(t==='摆圆片')return {keys:['2n','50'],demo:['第n行有2n个','100÷2=50（行）']};
  if(t==='垒方块')return {keys:['29','4n+1'],demo:['7个露出4×7+1=29个面','n个露出4n+1个面']};
  if(t==='连加')return {keys:['5050'],demo:['1+2+…+100','100×101÷2=5050']};
  if(t==='棋数')return {keys:['(n+1)(n+2)÷2','(n+1)(n+2)'],demo:['黑棋有(n+1)(n+2)÷2枚','共(n+1)(n+2)枚']};
  const k=t==='数棋'?3:15,{total,black}=rowPieces(t,k);
  return {keys:[String(black),String(total)],demo:['第'+k+'幅有'+(k+1)+'行、'+(k+2)+'列','黑棋'+black+'枚，共'+total+'枚']};
}
export function growthRowsDrawing(_t:GrowthRows,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(400,160),undefined,'看第一组是怎样摆的');
  plan.add('move',swipe([344,148],[454,148]),undefined,'增加一组时留意新出现的部分');
  plan.add('group',tap(490,168),undefined,'再试几组，什么始终不变');
  plan.add('result',tap(400,264),undefined,'用一组具体的数检验规律');
}
