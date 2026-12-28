/** 格纸估算与种植设计。按原笔统计整格和零头格，曲边轻擦方格时保留判断余地，实物测量只复核记录与计算。 */
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {MathTool} from './book-math-lesson.ts';
import {decimalCanonical,decimalKeyValue} from './book-math-decimal-keys.ts';
import type {layout} from './book-lesson-layout.ts';
export type AreaPaint=Extract<MathTool,{kind:'areaPaint'}>;
export const paintModes=['估算','手掌','种植'] as const;
export type PaintSpec={mode:typeof paintModes[number];width:number;height:number;outlines?:Point[][]};
/** 估计各格覆盖比例，内外轮廓都以奇偶判定。结果只用来选讲解示例和排除明显不相符的涂法。 */
export function coverage(t:PaintSpec){
  const {width:w,height:h,outlines}=t;
  if(!outlines)return;
  const splits=20;
  const covered=Array(w*h).fill(0) as number[];
  for(let row=0;row<h*splits;row++){
    const y=(row+.5)/splits,ends:number[]=[];
    for(const ps of outlines){
      for(let i=0;i<ps.length;i++){
        const [x0,y0]=ps[i],[x1,y1]=ps[(i+1)%ps.length];
        if((y0>y)!==(y1>y))ends.push(x0+(y-y0)*(x1-x0)/(y1-y0));
      }
    }
    ends.sort((a,b)=>a-b);
    let at=0;
    for(let col=0;col<w*splits;col++){
      while(at<ends.length&&ends[at]<(col+.5)/splits)at++;
      if(at%2)covered[Math.floor(row/splits)*w+Math.floor(col/splits)]++;
    }
  }
  return covered.map(n=>n/(splits*splits));
}
export const palmOutline:Point[][]=[[[2.5,5],[3,1.5],[5.5,1],[8,1.5],[9,6],[8,9],[4,9],[3,7]]];
export function paintExample(t:PaintSpec){
  if(t.mode==='种植')return Array.from({length:t.width*t.height},(_,i)=>Math.floor(i/(t.width*3))+1);
  const c=coverage(t.mode==='手掌'?{...t,outlines:palmOutline}:t)!;
  return c.map(v=>v>=.95?1:v<=.05?0:2);
}
export function paintAreaInk(cells:number[]):Point[][]{
  const ps=cells.flatMap((v,i):Point[]=>v?[[i+1,v]]:[]);
  const ink:Point[][]=[];
  for(let i=0;i<ps.length;i+=60)ink.push(ps.slice(i,i+60));
  return ink;
}
export function readPaintArea(t:PaintSpec,ink:Point[][]){
  const n=t.width*t.height,limit=t.mode==='种植'?3:2;
  if(ink.length>Math.ceil(n/60))return;
  const cells=Array(n).fill(0) as number[];
  let prev=0;
  for(let j=0;j<ink.length;j++){
    const s=ink[j];
    if(!s.length||s.length>60||j<ink.length-1&&s.length!==60)return;
    for(const [i,v] of s){
      if(!Number.isInteger(i)||i<=prev||i>n||!Number.isInteger(v)||v<1||v>limit)return;
      cells[i-1]=v;
      prev=i;
    }
  }
  return cells;
}
export const paintTotals=(cells:number[])=>[1,2,3].map(c=>cells.filter(v=>v===c).length);
export function paintedAreaMark(t:PaintSpec,ink:Point[][]){
  const cells=readPaintArea(t,ink);
  if(!cells||!ink.length)return;
  const [a,b,c]=paintTotals(cells);
  if(t.mode==='种植')return a*b*c&&a+b+c===cells.length?'种植'+[a,b,c].join(','):'还需安排三种植物';
  if(t.mode==='估算'&&coverage(t)!.some((v,i)=>{
    const code=cells[i];
    return code===0?v>.16:code===1?v<.84:v===0||v===1;
  }))return '再看轮廓与方格';
  return '方格'+[a,b].join(',');
}
export function paintMismatch(t:PaintSpec,values:string[]){
  if(values.length!==4)return;
  const garden=t.mode==='种植';
  const m=(garden?/^种植(\d+),(\d+),(\d+)$/:/^方格(\d+),(\d+)$/).exec(values[0]);
  if(!m)return [0];
  const [a,b,c]=m.slice(1).map(Number);
  const targets=garden?[a*4,b*4,c*4]:[a,b,a+b/2];
  return targets.flatMap((v,i)=>decimalKeyValue('等值',values[i+1])&&String(v)===decimalCanonical(values[i+1])?[]:[i+1]);
}
export function describePaint(t:PaintSpec,ink:Point[][]){
  const cells=readPaintArea(t,ink);
  if(!ink.length||!cells)return '未涂格';
  const [a,b,c]=paintTotals(cells);
  return t.mode==='种植'?'红花'+a+'格，黄花'+b+'格，绿草'+c+'格':
    '整格'+a+'，不满格'+b+'，'+(paintedAreaMark(t,ink)==='再看轮廓与方格'?'请对照轮廓':'按孩子所涂计数');
}
export function paintWork(t:PaintSpec){
  const cells=paintExample(t),[a,b,c]=paintTotals(cells),mark=paintedAreaMark(t,paintAreaInk(cells));
  if(!mark||!a||!b)return;
  if(t.mode==='种植')return {cells,keys:[mark,...[a*4,b*4,c*4].map(String)],
    demo:['示例：三种各占'+a+'格','每格2×2=4（平方米）','每种'+a+'×4='+a*4+'（平方米）']};
  return {cells,keys:[mark,String(a),String(b),String(a+b/2)],
    demo:['示例：整格'+a+'个，零头'+b+'个',a+'+'+b+'÷2='+String(a+b/2)]};
}
export function areaPaintDrawing(t:AreaPaint,plan:ReturnType<typeof layout>){
  const g=t.mode==='种植';
  plan.add('ready',tap(260,162),undefined,g?'一个格子代表多大':'沿着轮廓看一圈');
  plan.add('group',swipe([175,112],[306,112]),undefined,g?'划出第一种植物':'先标完整的格子');
  plan.add('move',tap(252,226),undefined,g?'把剩下的格分给另外两种':'再标只占一部分的格子');
  plan.add('result',tap(496,243),undefined,g?'用总面积检验':'把零头合起来估算');
}
