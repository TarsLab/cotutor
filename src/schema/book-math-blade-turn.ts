/** 方格中的四次作图共用点 O。多步旋转从上一幅图的顶点继续算，涂色检查实际覆盖的单位格。 */
import {gridAnswer,gridWork,latticeTraceMark} from './book-math-grid-motion.ts';
import type {GridSpec} from './book-math-grid-motion-source.ts';
import type {MathTool,MathBlank} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap,type Point} from './book-lesson-story.ts';
export type BladeTurn=Extract<MathTool,{kind:'bladeTurn'}>;
export type BladeInk=Extract<MathBlank,{kind:'bladeInk'}>;
export const bladeStages=['②','③','④','涂色'] as const;
type Stage=typeof bladeStages[number];
export const pivot:Point=[6,6];
// 一条线从中心到长方形的近端，长方形的四条边闭合。
export const firstBlade:Point[][]=[[pivot,[6,4],[6,1],[5,1],[5,4],[6,4]]];
const grid=(paths:Point[][],way:'顺'|'逆'):GridSpec=>({
  width:12,height:12,paths,turn:{center:pivot,name:'O',way}
});
export const bladeGrid=grid(firstBlade,'逆');
export function bladeModel(stage:Stage){
  const second=gridWork(bladeGrid).other;
  return stage==='④'?grid(second,'逆'):stage==='③'?grid(firstBlade,'顺'):bladeGrid;
}
export const blades=[firstBlade,...bladeStages.slice(0,3).map(s=>gridWork(bladeModel(s)).other)];
export const bladeCells=blades.map(([path])=>{
  const xs=path.slice(1).map(p=>p[0]),ys=path.slice(1).map(p=>p[1]);
  const out:Point[]=[];
  for(let y=Math.min(...ys);y<Math.max(...ys);y++)for(let x=Math.min(...xs);x<Math.max(...xs);x++)out.push([x,y]);
  return out;
});
export const bladeKey=(stage:Stage)=>stage==='涂色'?'四个长方形已涂红':gridAnswer;
export const bladeDemo=(s:Stage)=>s==='涂色'?['4个长方形都涂红','外形像风车，也可以说说别的想法']:
  ['图'+(s==='④'?'②':'①')+'绕点O'+(s==='③'?'顺':'逆')+'时针转90°','图'+s+'在点O的'+(s==='②'?'左':s==='③'?'右':'下')+'方'];
export function bladeSample(stage:Stage):Point[][]{
  return stage==='涂色'?bladeCells.flat().map(p=>[p]):gridWork(bladeModel(stage)).lines;
}
export function redSquares(strokes:Point[][]){
  const used=new Set<number>();
  for(const line of strokes){
    if(line.length!==1||!line[0].every(n=>Number.isInteger(n)&&n>=0&&n<12))return;
    const [x,y]=line[0],k=x+y*12;
    if(used.has(k))return;
    used.add(k);
  }
  return used;
}
export function bladeInkMark({stage}:Pick<BladeInk,'stage'>,strokes:Point[][]){
  if(!strokes.length)return;
  if(stage!=='涂色')return latticeTraceMark({map:bladeModel(stage)},strokes);
  const filled=redSquares(strokes),cells=bladeCells.flat();
  if(!filled)return;
  return filled.size===cells.length&&cells.every(([x,y])=>filled.has(x+y*12))?bladeKey(stage):'涂色范围有变化';
}
export function describeBlade(b:BladeInk,strokes:Point[][]){
  const mark=bladeInkMark(b,strokes);
  if(!mark)return '还没有作图。';
  return '从左上角起，向右向下从零数。'+(b.stage==='涂色'?
    '涂了'+strokes.length+'格，最近涂的格子左上角':
    '图'+b.stage+'共画了'+strokes.length+'段，最近几笔')+strokes.slice(-12).map(s=>s.map(p=>'（'+p+'）').join('到')).join('、')+'。'+mark+'。';
}
export function bladeTurnDrawing(t:BladeTurn,plan:ReturnType<typeof layout>){
  const paint=t.stage==='涂色';
  plan.add('ready',tap(400,170),undefined,paint?'先找四个长方形':'认准点 O 和原图');
  plan.add('move',swipe([399,126],[399,66]),undefined,paint?'先给第一片上色':'沿长边找离中心近和远的两个点');
  plan.add('turn',swipe([313,274],[456,274]),undefined,paint?'把其余几片依次涂满':'让整幅图转过直角');
  plan.add('result',tap(400,170),undefined,paint?'转动看看，像什么':'保留连到中心的直线');
}
