/** 实物测量由孩子填写物体和三段长度。老师核实物体和测量，程序只复算这一行的面积。 */
import type {MathTool} from './book-math-lesson.ts';
import {decimalKeyValue,decimalCanonical} from './book-math-decimal-keys.ts';
import {exactStep} from './book-math-decimal-expression.ts';
import {tap,swipe} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type MeasureTrap=Extract<MathTool,{kind:'measureTrap'}>;
export const trapExample=['纸片','4.5','7.5','3','18'];
export const trapDemo=['示例：梯形纸片','(4.5+7.5)×3÷2','18平方厘米'];
export function trapMismatch(values:string[]){
  if(values.length!==5||!values[0]?.trim()||values[0]==='?')return;
  const bad=values.flatMap((s,i)=>i&&(!decimalKeyValue('等值',s)||decimalCanonical(s)==='0')?[i]:[]);
  if(bad.length)return bad;
  const [,a,b,h,area]=values.map(decimalCanonical);
  if(a===b)return [1,2];
  const sum=exactStep(a,'+',b),pair=sum&&exactStep(sum,'×',h),answer=pair&&exactStep(pair,'÷','2');
  if(!answer)return;
  return answer===area?[]:[4];
}
export function measureTrapDrawing(_t:MeasureTrap,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(307,114),undefined,'找出一组平行的边');
  plan.add('group',swipe([224,219],[526,219]),undefined,'用同一长度单位记录两底');
  plan.add('move',swipe([376,87],[376,218]),undefined,'沿直角尺量出高');
  plan.add('result',tap(402,289),undefined,'把自己的数放到面积公式里');
}
