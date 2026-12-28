/** 用图形的真实顶点做刚体运动。剪拼只移动已有片块，双份拼图另取一个全等副本，拉框保持两边的长度。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type AreaTransform=Extract<MathTool,{kind:'areaTransform'}>;
export const transformTasks=['拉框','剪成两片','剪成梯形','拼成长方形','拼直角','拼三角','双份底高','三角公式','水平剪三角',
  '拼梯形','分两三角','分平三','梯形公式','水平剪梯形','折半底','折半高','改变上底','滑动顶点'] as const;
type Task=typeof transformTasks[number];
export type SheetPart={shape:Point[];copy?:boolean;moving?:boolean};
type Parts={tiles:SheetPart[];height?:[Point,Point];grid?:boolean};
const still=(...shape:Point[]):SheetPart=>({shape});
const movable=(shape:Point[]):SheetPart=>({shape,moving:true});
function rotated(ps:Point[],[cx,cy]:Point,t:number):Point[]{
  if(Math.abs(t)===1)return ps.map(([x,y])=>[2*cx-x,2*cy-y]);
  const a=Math.PI*t,s=Math.sin(a),c=Math.cos(a);
  return ps.map(([x,y])=>[cx+(x-cx)*c-(y-cy)*s,cy+(x-cx)*s+(y-cy)*c]);
}
// 坐标向右、向上。折半处绕斜边中点旋转半圈；剪下左片只做一次平移。
export function transformed(task:Task,t:number):Parts{
  const o:Point=[0,0];
  if(task==='拉框'){
    const a=Math.atan(3)+(Math.atan(1/3)-Math.atan(3))*t,u=Math.sqrt(10)*Math.cos(a),h=Math.sqrt(10)*Math.sin(a);
    return {tiles:[still(o,[4,0],[4+u,h],[u,h])],height:[[u,h],[u,0]],grid:true};
  }
  if(task==='滑动顶点'){
    const p:Point=[1+4*t,3];
    return {tiles:[still(o,[6,0],p)],height:[p,[p[0],0]],grid:true};
  }
  if(task==='改变上底'){
    const d=6*(1-t);
    return {tiles:[still(o,[6,0],[1+d,3],[1,3])],height:[[1,3],[1,0]]};
  }
  if(task==='剪成两片'||task==='剪成梯形'||task==='拼成长方形'){
    const u=task==='剪成梯形'?2.5:1;
    return {tiles:[still([u,0],[5,0],[6,3],[u,3]),
      movable([[5*t,0],[u+5*t,0],[u+5*t,3],...u===1?[]:[[1+5*t,3] as Point]])],
      height:[[u,3],[u,0]],grid:true};
  }
  if(task==='水平剪三角'||task==='水平剪梯形'){
    const tri=task==='水平剪三角',w=tri?4:6,q=w-1;
    const upper:Point[]=[[1,2],[q,2],[w-2,4]];
    if(!tri)upper.push([2,4]);
    return {tiles:[still(o,[w,0],[q,2],[1,2]),movable(rotated(upper,[q,2],t))],grid:true};
  }
  if(task==='折半底'||task==='折半高'){
    const half=task==='折半底';
    const a:Point=[2,0],b:Point=[6,0],c:Point=[6,2],d:Point=[2,2],p:Point=[4,4],e:Point=[8,0];
    const center=half?still(a,b,c,p,d):still(o,e,c,d);
    const first:Point[]=[d,half?o:[4,2],half?a:p],second:Point[]=[c,half?e:[4,2],half?b:p];
    return {tiles:[center,movable(rotated(first,d,half?-t:t)),movable(rotated(second,c,half?t:-t))],grid:true};
  }
  const tri=task==='拼直角'||task==='拼三角'||task==='双份底高'||task==='三角公式';
  const l:Point=[task==='拼直角'?0:tri?2:1,3],r:Point=tri?l:[3,3],b:Point=[tri?5:6,0];
  if(task==='分两三角'||task==='分平三'){
    const f:Point=task==='分两三角'?o:[2,0];
    return {tiles:[task==='分两三角'?still(o,r,l):still(o,f,r,l),
      movable([[f[0]+t,0],[b[0]+t,0],[r[0]+t,3]])],height:[[1,3],[1,0]]};
  }
  const shape=tri?[o,b,l]:[o,b,r,l];
  return {tiles:[{shape},{shape:rotated(shape,[(r[0]+b[0])/2,1.5],-t),copy:true,moving:true}],height:[[l[0],3],[l[0],0]]};
}
export function areaChange(task:Task){
  switch(task){
    case '拉框':return [['不变','改变'],['四条边的长度各自不变','高变了，面积也变了']];
    case '剪成两片':return [['平移','相等'],['沿高剪开，左片向右平移','拼成等面积的长方形']];
    case '剪成梯形':return [['直角梯形','相等'],['沿内侧的高剪成两个直角梯形','左片向右平移，面积不变']];
    case '拼成长方形':return [['底','高','底×高'],['长对应底，宽对应高','平行四边形面积=底×高']];
    case '拼直角':return [['长方形'],['两块完全一样的直角三角形','沿斜边合成长方形']];
    case '拼三角':return [['平行四边形'],['一块三角形和它的副本','旋转半圈拼成平行四边形']];
    case '双份底高':return [['相等','相等','2'],['拼前拼后底相等，高相等','拼成的面积是原来的一块的2倍']];
    case '三角公式':return [['底','高','底×高÷2'],['底与高分别对应','三角形面积=底×高÷2']];
    case '水平剪三角':return [['底','高的一半','相等'],['底不变，高变成原来的一半','只用一份，面积相等']];
    case '拼梯形':return [['平行四边形'],['将另一个完全一样的梯形转半圈','沿一条腰拼成平行四边形']];
    case '分两三角':return [['上底','下底'],['沿对角线分成两个三角形','底分别是上底、下底，高相同']];
    case '分平三':return [['上底','下底减上底'],['分成平行四边形和三角形','三角形的底是两底之差']];
    case '梯形公式':return [['上底加下底','高','(上底+下底)×高÷2'],['拼成的底是两底之和，高不变','梯形面积=(上底+下底)×高÷2']];
    case '水平剪梯形':return [['上底加下底','高的一半','相等'],['新底是原梯形上底加下底','新高是原高的一半，面积相等']];
    case '折半底':return [['底的一半','高'],['两边的角各补上一边的空缺','长方形的宽为原底的一半，高不变']];
    case '折半高':return [['底','高的一半'],['上方两块补到左右','长方形的底不变，高为原高的一半']];
    case '改变上底':return [['平行四边形','三角形'],['上底和下底一样长时是平行四边形','上底缩到一点时是三角形']];
    case '滑动顶点':return [['不变','不变'],['顶点在平行线上移动','对应的高不变，面积不变']];
  }
}
export function areaTransformDrawing(_t:AreaTransform,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(335,134),undefined,'先看原来的边与高');
  plan.add('group',tap(409,173),undefined,'分清是一份还是两份');
  plan.add('move',swipe([319,176],[531,176]),undefined,'观察每一块的位置');
  plan.add('result',tap(460,257),undefined,'比较原图和变换后的底、高与面积');
}
