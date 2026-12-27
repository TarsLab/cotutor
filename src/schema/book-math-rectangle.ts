/**
 * 长方形的边、单位小格和纸片的排法都由同一个长宽关系生成。
 * 格数和实际边长分别保存，边长两厘米的六张纸片不能按六厘米来算。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { swipe,tap,type Point } from './book-lesson-story.ts';
import { spin } from './book-math-mirror.ts';

export type Rectangle=Extract<MathTool,{kind:'rectangle'}>;
export const rectAsks=['长','宽','列数','行数','块数','一长一宽','周长','面积','沿墙三边','正方形面积','正方形周长','另答'] as const;
export function rectMeasures(t:Rectangle){
  const {cols,rows,side=1}=t, w=cols*side, h=rows*side,small=Math.min(w,h);
  return {'长':Math.max(w,h),'宽':small,'列数':cols,'行数':rows,'块数':cols*rows,
    '一长一宽':w+h,'周长':2*(w+h),'面积':w*h,'沿墙三边':Math.max(w,h)+2*small,
    '正方形面积':small*small,'正方形周长':small*4,'另答':undefined};
}
export function rectPlot(t:Rectangle) {
  const {cols:a,rows:b,turn=0}=t,theta=Math.abs(turn)*Math.PI/180;
  const pitch=Math.min(526/(a*Math.cos(theta)+b*Math.sin(theta)),210/(a*Math.sin(theta)+b*Math.cos(theta)));
  const at=(x:number,y:number):Point=>{
    const [u,v]=spin([(x-a/2)*pitch,(y-b/2)*pitch],turn);
    return [400+u,172+v];
  };
  const vertices=[at(0,0),at(a,0),at(a,b),at(0,b)];
  const grid=t.mode==='面积'||t.mode==='拼摆'||t.mode==='面积和周长';
  return {at,vertices,pitch,grid};
}
export function rectangleDrawing(t:Rectangle,plan:LessonLayout){
  const {vertices:ps,at,grid}=rectPlot(t);
  if(t.mode==='剪方形'){
    plan.frames.push({phase:'ready',action:tap(...ps[0]),note:'选短边作正方形的边'});
    plan.frames.push({phase:'move',action:swipe(at(t.rows,0),at(t.rows,t.rows)),note:'沿短边等长的位置画剪线'});
    plan.frames.push({phase:'group',action:tap(...at(t.rows/2,t.rows/2)),note:'检查正方形的四条边'});
    return;
  }
  if(grid){
    plan.frames.push({phase:'move',action:swipe(at(0,.5),at(t.cols,.5)),note:'沿一行摆，数每行有几格'});
    plan.frames.push({phase:'group',action:t.rows===1?tap(...at(t.cols/2,.5)):swipe(at(.5,.5),at(.5,t.rows)),
      note:t.rows===1?'只摆一行':'一行一行摆，检查有没有重叠或空格'});
  }
  if(t.mode==='面积'){
    plan.frames.push({phase:'ready',action:tap(400,172),note:'用一行的格数乘行数'});
  }else if(t.mode==='拼摆'){
    plan.frames.push({phase:'move',action:swipe(ps[0],ps[1]),note:'只量两条横边'});
    plan.frames.push({phase:'move',action:swipe(ps[1],ps[2]),note:'再量两条竖边，里面的接缝不算'});
  }else ps.forEach((p,i)=>{
    const wall=i===0&&t.mode==='靠墙';
    plan.frames.push({phase:wall?'ready':'move',action:wall?tap(...at(t.cols/2,0)):swipe(p,ps[(i+1)%4]),
      note:wall?'让长边靠墙，不围这一边':'沿外面走过第'+(i+1)+'条边'});
  });
}
