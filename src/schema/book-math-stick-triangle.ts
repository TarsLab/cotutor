/** 取小棒时先按编号枚举，最后才按长度去重，既不多用同一根，也不把换朝向重复计算。 */
import type {StickTriangleSpec} from './book-math-stick-triangle-source.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,drag,type Point} from './book-lesson-story.ts';
export type StickTriangle=StickTriangleSpec;
export function rodSets(lengths:number[]){
  if(lengths.length===2)return Array.from({length:lengths[0]+lengths[1]},(_,i)=>[...lengths,i+1]);
  const seen=new Map<string,number[]>();
  lengths.forEach((x,i)=>lengths.slice(i+1).forEach((y,j)=>{
    for(const z of lengths.slice(i+j+2)){
      const row=[x,y,z].sort((a,b)=>a-b);
      seen.set(row.join(),row);
    }
  }));
  return [...seen.values()];
}
export function rodPose(sides:number[],fraction=1){
  const [a,b,c]=sides.slice().sort((x,y)=>x-y),can=a+b>c;
  const scale=Math.min(520/c,192/b),start:Point=[400-c*scale/2,254],end:Point=[400+c*scale/2,254];
  const x=can?(a*a+c*c-b*b)/(2*c):a,h=can?Math.sqrt(a*a-x*x):0;
  const arm=(from:Point,size:number,span:number,direction:number):Point=>{
    const theta=(1-fraction)*Math.PI/2+fraction*Math.atan2(h,span);
    return [from[0]+size*scale*Math.cos(theta)*direction,from[1]-size*scale*Math.sin(theta)];
  };
  const left=arm(start,a,x,1),right=arm(end,b,c-x,-1);
  const relation=can?'＞':a+b===c?'＝':'＜';
  return {a,b,c,can,start,end,left,right,scale,line:a+'＋'+b+relation+c};
}
export function stickWork(t:StickTriangle){
  const len=t.lengths.length,single=len===3,rows=rodSets(t.lengths),free=len===2;
  const possible=rows.map(r=>rodPose(r).can);
  const labels=rows.map(row=>free?row[2]+'厘米':row.join('、'));
  const choices=single?['能围成','不能围成']:labels.map(s=>s.replaceAll('、','，'));
  const valid=choices.filter((_,i)=>possible[i]),count=valid.length;
  const key=single?choices[Number(!possible[0])]:valid.join('、');
  const demo=single?[rodPose(rows[0]).line,key]:free?(valid.length<=5?['第三边可以是',valid.join('、')]:
    ['第三边可以是',valid.slice(0,6).join('、'),valid.slice(6).join('、')].filter(Boolean)):
    [valid.slice(0,2).join('　'),valid.slice(2).join('　'),'能围成'+count+'种三角形'].filter(Boolean);
  return {rows,possible,single,free,key,choices,count,demo};
}
export function stickTriangleDrawing(t:StickTriangle,plan:ReturnType<typeof layout>){
  const {rows,single}=stickWork(t);
  plan.add('ready',tap(400,255),undefined,'先挑出三根，把最长的一根作底边');
  for(const row of rows){
    // 右边是两根活动棒中较长的，合拢时至少转三十度。左边很短时，尖端在手机上可能只挪几像素。
    const {right}=rodPose(row),open=rodPose(row,0);
    plan.add('move',drag(open.right,right),undefined,'两边转向中间，看能否围住一块地方');
  }
  plan.add('result',tap(418,294),undefined,single?'两根较短的小棒合起来必须超过第三根':'检查每一种围法，同样的三边只数一次');
}
