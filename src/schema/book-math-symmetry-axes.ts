/** 折痕用等分圆上的一对端点表示。跟学逐条翻折，答卷保留偏心的尝试，方便老师看出从哪里开始折的。 */
import type {MathTool,MathBlank} from './book-math-lesson.ts';
import {drag,swipe,tap,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {spin,overlapsExactly} from './book-math-mirror.ts';
import {diagonalInk,readDiagonals} from './book-math-polygon-fan.ts';

export type SymmetryAxes=Extract<MathTool,{kind:'symmetryAxes'}>;
type Marks=Extract<MathBlank,{kind:'axisMarks'}>;
export function axisOutline(shape:SymmetryAxes['shape']):Point[]{
  switch(shape){
    case '长方形':return [[-91,-56],[91,-56],[91,56],[-91,56]];
    case '正方形':return [[-77,-77],[77,-77],[77,77],[-77,77]];
    case '等腰三角形':return [[0,-92],[92,92],[-92,92]];
    case '格上六边形':return [[-49,-98],[49,-98],[98,0],[49,98],[-49,98],[-98,0]];
    case '正六边形':return Array.from({length:6},(_,i)=>spin([109,0],60*i));
    case '等边三角形':return Array.from({length:3},(_,i)=>spin([0,-114],120*i));
    case '风筝形':return [[0,-102],[68,34],[0,102],[-68,34]];
    case '四条鱼':return [0,90,180,270].flatMap(deg=>
      [[-1,-1],[0,-2],[-1,-3],[1,-3],[0,-2]].map(([x,y])=>spin([x*32,y*32],deg)));
    case '四角星':return Array.from({length:8},(_,i)=>spin([0,i%2?-49:-104],45*i));
    case '直行标志':return [[0,-83],[39,-43],[39,-14],[13,-39],[13,79],[-13,79],[-13,-39],[-39,-14],[-39,-43]];
    case '警告标志':return [[0,-93],[98,77],[-98,77]];
    case '双喜剪纸':return [[-107,-23],[-78,-23],[-78,-47],[78,-47],[78,-23],[107,-23],[107,6],[96,6],[82,42],[0,57],[-82,42],[-96,6],[-107,6]];
    case '对开门':return [[-79,-78],[79,-78],[79,78],[-79,78]];
  }
}
const describe=(lines:[number,number][])=>lines.map(([a,b])=>[a+1,b+1].join('连')).join('、');
export function axisWork(t:SymmetryAxes){
  const n:4|6=t.shape==='正六边形'||t.shape==='等边三角形'?6:4;
  const boundary=axisOutline(t.shape);
  const points=Array.from({length:n*2},(_,i)=>spin([0,-134],i*180/n));
  const lines:[number,number][]=[];
  for(let i=0;i<n;i++){
    // 门上方有窗格。其余图形逐点翻折，检查轮廓是否反向重合。
    if(t.shape==='对开门'&&i!==0)continue;
    if(overlapsExactly(boundary,i*180/n))lines.push([i,i+n]);
  }
  const count=lines.length;
  const keys=[describe(lines),...t.count?[String(count)]:[]];
  return {n,points,boundary,lines,count,keys,demo:[t.shape+'有'+count+'条对称轴']};
}
export const axesInk=diagonalInk;
export function axisMarksMark(b:Pick<Marks,'directions'>,ink:Point[][]){
  const lines=readDiagonals(b.directions*2,ink);
  if(lines?.length)return describe(lines.sort(([a,x],[b,y])=>a-b||x-y));
}
export function describeAxes(b:Marks,ink:Point[][]){
  const mark=axisMarksMark(b,ink);
  return mark?'沿图外的点连了'+mark+'。':'尚未画出折痕。';
}
export function fishTurn(target:2|3|4){
  const degrees=target===4?-90:(target-1)*90;
  const choices=['顺时针90°','旋转180°','逆时针90°'],answer=choices[target-2];
  return {choices,answer,degrees,demo:['绕四条鱼的公共顶点',answer+'，从①到'+'①②③④'[target-1]]};
}

export function symmetryAxesDrawing(t:SymmetryAxes,plan:ReturnType<typeof layout>){
  if(t.target){
    plan.add('ready',tap(400,170),undefined,'固定四条鱼的公共顶点');
    plan.add('move',tap(400,85),undefined,'看第一条鱼的尾巴朝哪边');
    plan.add('turn',swipe([533,266],[712,266]),undefined,'按最小角度转过去，比较眼睛和尾巴');
    return;
  }
  const {n,lines,points}=axisWork(t);
  function place([x,y]:Point):Point{return [Math.round(233+x),Math.round(170+y)];}
  for(const [i,j] of lines){
    plan.add('ready',swipe(place(points[i]),place(points[j])),undefined,'连接两个点，试一条折痕');
    plan.add('move',drag(place(spin([-76,0],180*i/n)),place(spin([76,0],180*i/n))),undefined,'沿着折痕翻过去，看两边能否完全重合');
  }
  plan.add('result',tap(585,170),undefined,'展开，数一数不同的折痕');
}
