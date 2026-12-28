/** 示意图和面积的计算共用题中给出的数。逆向题不向孩子发送缺的尺寸，用已知的面积和其他边反推。 */
import {tap,swipe} from './book-lesson-story.ts';
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {decimalSteps} from './book-math-decimal-expression.ts';
export const areaShapes=['三角形','平行四边形','梯形','正方形','长方形'] as const;
export const lengthUnits=['米','厘米','千米','分米','毫米'] as const;
export const areaViews=['正放','靠左','靠右','左斜','外高','朝下','竖放'] as const;
export type AreaNumbers=Extract<MathTool,{kind:'areaNumbers'}>;
export function areaNumbersWork(t:AreaNumbers){
  const {name,bottom:b,rise:h,top:a,area:s,unit}=t;
  const trap=name==='梯形',tri=name==='三角形',square=name==='正方形';
  if(trap!==!!a||square&&(!b||h||s)||!square&&[b,h,s].filter(Boolean).length!==2||
    s&&(!b&&!h||name==='长方形'))return;
  const times=tri||trap;
  const ask=!s?'面积':b?'高':trap?'下底':'底';
  const suffix=s?unit:'平方'+unit;
  const formula=s?s+(times?'×2':'')+'÷'+(b?(a?'('+a+'+'+b+')':b):h)+(a&&!b?'−'+a:''):
    (a?'('+a+'+'+b+')':b)+'×'+(square?b:h)+(times?'÷2':'');
  const words=!s?square?'边长×边长':trap?'(上底+下底)×高÷2':tri?'底×高÷2':name==='长方形'?'长×宽':'底×高':
    b?trap?'面积×2÷两底之和':tri?'面积×2÷底':'面积÷底':trap?'面积×2÷高−上底':tri?'面积×2÷高':'面积÷高';
  const steps=decimalSteps(formula);
  if(!steps)return;
  const value=steps.rows.at(-1)!.value;
  if(value==='0'||value.length>14||trap&&+(b??value)===+a!)return;
  return {ask,suffix,formula,value,words,demo:[ask+'='+words,formula+'='+value+'（'+suffix+'）']};
}
export function areaNumbersDrawing(_t:AreaNumbers,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(378,213),undefined,'从问题确定要找的量');
  plan.add('group',swipe([284,216],[529,216]),undefined,'指出配对的边与高');
  plan.add('move',swipe([362,195],[362,73]),undefined,'结合图形考虑取几份');
  plan.add('result',tap(400,277),undefined,'代入题目的量，检查单位');
}
