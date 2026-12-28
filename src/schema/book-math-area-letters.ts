/** 一周的边与里面的面分开观察，分割线两旁共用同一高度或同一组边长。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {exactStep} from './book-math-decimal-expression.ts';
export type AreaLetters=Extract<MathTool,{kind:'areaLetters'}>;
export const areaTasks=['剪纸','正方形','长方形','左块','右块','两块合并','大方块','小方块','四块合并'] as const;
export function areaRelations(t:AreaLetters){
  const p=t.task,cut=p==='剪纸',big=p==='四块合并'||p==='大方块'||p==='小方块';
  const split=p==='两块合并'||p==='左块'||p==='右块';
  const single=p==='正方形',measure=cut&&t.length!=='x';
  const keys=cut?[measure?exactStep('3','×',t.length!)!:'3x']:
    p==='正方形'?['4a','a²']:p==='长方形'?['2(a+b)','ab']:p==='左块'?['左边']:p==='右块'?['右边']:
    p==='大方块'?['左下']:p==='小方块'?['右上']:p==='两块合并'?['(a+b)c']:['a+b','(a+b)²'];
  const demo=cut?['宽3厘米，长'+t.length+'厘米','面积为'+keys[0]+'平方厘米']:
    p==='两块合并'?['(a+b)c','也可写成ac+bc']:
    p==='四块合并'?['大正方形面积为(a+b)²','四块合计a²+2ab+b²']:
    big?[(p==='大方块'?'a²':'b²')+'是'+keys[0]+'角的正方形面积']:
    split?[(p==='左块'?'ac':'bc')+'是'+keys[0]+'的面积']:
    ['周长C='+keys[0],'面积S='+keys[1]];
  return {big,cut,split,single,measure,keys,demo};
}
export function areaLettersDrawing(_t:AreaLetters,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(400,278),undefined,'把每个字母对应到实际长度');
  plan.add('move',swipe([303,275],[497,275]),undefined,'顺着边看一周或沿分割线拆开看');
  plan.add('group',tap(400,160),undefined,'找围成这一块的两条相邻边');
  plan.add('result',tap(400,60),undefined,'用式子说明对应的量');
}
