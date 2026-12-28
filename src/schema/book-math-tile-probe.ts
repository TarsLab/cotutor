/** 同一顶点附近的拼片取自实际的铺面。任意凸四边形用半转副本和平移生成，三角形沿对边补成平行四边形。 */
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import type {MathTool} from './book-math-lesson.ts';
export const tileForms=['圆','三角形','正方形','梯形','平行四边形','一般四边形','正五边形','正六边形'] as const;
export type TileProbe=Extract<MathTool,{kind:'tileProbe'}>;
type Form=typeof tileForms[number];
export type TilePiece={ps:Point[];vertex:number;shade:number;angle:number};
const add=(p:Point,r:Point):Point=>[p[0]+r[0],p[1]+r[1]];
const scale=(a:number,p:Point):Point=>[a*p[0],a*p[1]];
function wedge(ps:Point[],k:number){
  if(k<0)return 0;
  const left=ps[(k+1)%ps.length],right=ps[(k+ps.length-1)%ps.length];
  return Math.acos(Math.max(-1,Math.min(1,(left[0]*right[0]+left[1]*right[1])/Math.hypot(...left)/Math.hypot(...right))))*180/Math.PI;
}
export function testTiles(name:Form,bend=0){
  const all:TilePiece[]=[];
  const put=(ps:Point[],n:number)=>{
    const vertex=ps.findIndex(p=>Math.hypot(...p)<.00001);
    all.push({ps,vertex,shade:(n%4+4)%4,angle:wedge(ps,vertex)});
  };
  const q=Math.sqrt(.75),o:Point=[0,0];
  if(name==='正五边形'){
    for(let k=0;k<4;k++){
      const ps=[o];
      for(let j=0;j<4;j++){
        const a=(k*108+j*72-18)*Math.PI/180;
        ps.push(add(ps[j],[Math.cos(a),Math.sin(a)]));
      }
      put(ps,k);
    }
    return all;
  }
  const skew=Math.max(-1,Math.min(1,bend));
  if(name==='圆'){
    for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)
      put([[i+.5+(Math.abs(j)%2)*Math.abs(skew)*.5,(j+.5)*Math.sqrt(1-skew*skew/4)]],i+2*j);
    return all;
  }
  const tri=name==='三角形',hex=name==='正六边形';
  const ps:Point[]=tri?[o,[1.42,0],[.43+.53*skew,1]]:
    hex?[o,[1,0],[1.5,q],[1,2*q],[0,2*q],[-.5,q]]:
    name==='正方形'?[o,[1,0],[1,1],[0,1]]:
    name==='平行四边形'?[o,[1.32,0],[1.69+.55*skew,1],[.37+.55*skew,1]]:
    name==='梯形'?[o,[1.7,0],[1.2+.34*skew,1],[.32+.34*skew,1]]:
    [o,[1.25,.13],[1.46+.38*skew,.94],[.17,1.3]];
  const u:Point=tri?ps[1]:ps[2],v:Point=tri?ps[2]:hex?[0,2*q]:add(ps[3],scale(-1,ps[1]));
  const pivot=tri?add(u,v):ps[1];
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
    const shift=add(scale(i,u),scale(j,v));
    const piece=ps.map(p=>add(p,shift));
    put(piece,hex?i+2*j:2*(i+j));
    if(!hex)put(ps.map(p=>add(shift,add(pivot,scale(-1,p)))),2*(i+j)+1);
  }
  return all;
}
export function tileAnswers(t:TileProbe){
  const {name}=t;
  if(name==='圆')return {keys:['有空隙','不能'],demo:['相邻的圆相切，之间还有空隙','只用同样大的圆不能密铺']};
  if(name==='正五边形')return {keys:['324','36','重叠','不能'],demo:['108°×3=324°，还差36°','108°×4=432°，发生重叠','只用同样的正五边形不能密铺']};
  const tri=name==='三角形',hex=name==='正六边形';
  const count=tri?6:hex?3:4;
  const rule=tri?'三个角各用两次':hex?'三个120°的角':name==='正方形'?'四个90°的角':'四个内角各用一次';
  return {keys:[String(count),'360','能'],demo:[rule+'，合起来360°','这种'+name+'能密铺']};
}
export function tileProbeDrawing(t:TileProbe,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(241,156),undefined,'先看一块的边和角');
  plan.add('group',swipe([107,162],[260,162]),undefined,'拼到相邻的边旁');
  plan.add('move',tap(261,154),undefined,t.name==='圆'?'仔细看圆与圆之间':'绕着交点转一圈');
  plan.add('result',swipe([268,154],[407,209]),undefined,'看看铺开以后有没有空隙或重叠');
}
