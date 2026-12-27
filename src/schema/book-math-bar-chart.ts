/**
 * 条形统计图的坐标、读数、直条原笔由跟学和作答共用。编号先按横轴项目，再按图例。
 * 已印的直条只给作图参照，调查时不预置数据。未画与明确记录零区分保存。
 */
import { swipe, tap, type Point } from './book-lesson-story.ts';
import type { layout } from './book-lesson-layout.ts';
import type { MathBlank, MathTool } from './book-math-lesson.ts';

export type BarChart=Extract<MathTool,{kind:'barChart'}>;
export type BarHeights=Extract<MathBlank,{kind:'barHeights'}>;
type Heights=(number|undefined)[];
export const topOfChart=(t:BarChart)=>(t.skipTo??0)+t.step*t.ticks;
// 省略段只占一个格距，可画零或从第一条实刻度开始。拖动、点按、微调都换回实际数值。
export function chartScale(t:BarChart) {
  const base=t.skipTo??0, offset=base?1:0, count=t.ticks+offset;
  const ticks=Array.from({length:count+1},(_,i)=>i?base+(i-offset)*t.step:0);
  const proportion=(v:number)=>!base?v/topOfChart(t):(v<base?v/base:1+(v-base)/t.step)/count;
  const read=(ratio:number)=>{
    const n=Math.min(1,Math.max(0,ratio))*count;
    return base&&n<1?n<.5?0:base:base+Math.round((n-offset)*t.step);
  };
  return {ticks,proportion,read};
}
export function adjustBar(t:BarChart,v:number,delta:number,max=topOfChart(t)){
  const goal=Math.min(max,Math.max(0,v+delta));
  return t.skipTo&&goal<t.skipTo?(delta<0?0:t.skipTo):goal;
}
// 只在跟学和制包核对时取名录里的正式项目。孩子的补图和读图依次接自己的表、自己的图。
export function chartSeries(t:BarChart) {
  const {catalog}=t;
  if(!catalog) return t.series;
  return t.series.map(s=>({...s,values:[...s.values!,...catalog.map(f=>f.rows.find(r=>r[0]===s.name)![1])]}));
}
export function chartSlots(t:BarChart) {
  const series=chartSeries(t);
  return t.items.flatMap((item,col)=>series.map((s,row)=>{
    const i=col*t.series.length+row;
    return {i,item,col,row,name:s.name,value:s.values?.[col],given:t.given?.includes(i)??false};
  }));
}
export const barInk=(values:Heights):Point[][]=>values.flatMap((h,j):Point[][]=>h===undefined?[]:[[[j+1,h+1]]]);
export function barValues(count:number,max:number,ink:Point[][]):Heights|undefined {
  const values:Heights=Array(count).fill(undefined);
  for(const stroke of ink) {
    if(stroke.length!==1) return;
    const [x,y]=stroke[0];
    if(!Number.isInteger(x)||!Number.isInteger(y)||x<1||x>count||y<1||y>max+1||values[x-1]!==undefined) return;
    values[x-1]=y-1;
  }
  return values;
}
export function barMark(t:BarHeights,ink:Point[][]) {
  const values=barValues(t.count,t.max,ink);
  if(values?.every(v=>v!==undefined)) return values.join('、');
}
const sum=(ns:number[])=>ns.reduce((a,b)=>a+b,0);
export function chartAnswers(t:BarChart):string[] {
  const values=chartSeries(t).map(r=>r.values??[]), row=values[t.row??0];
  const top=(ns:number[],low=false)=>{
    const best=low?Math.min(...ns):Math.max(...ns);
    return t.items.filter((_,i)=>ns[i]===best).join('、');
  };
  const totals=t.items.map((_,i)=>sum(values.map(a=>a[i])));
  const gaps=t.items.map((_,i)=>Math.abs(values[0][i]-values[1]?.[i]));
  switch(t.ask){
    case '查表':return values.flatMap(v=>v.slice(-2).map(String));
    case '调查':case '一格':return [String(t.step)];
    case '半格':return [String(t.step/2)];
    case '作图':return [chartSlots(t).filter(a=>!a.given).map(a=>a.value).join('、')];
    case '读数':return [String(row[t.col!])];
    case '合计':return [String(sum(row))];
    case '分组合计':return values.map(ns=>String(sum(ns)));
    case '最多':return [top(row)];
    case '最少':return [top(row,true)];
    case '最多和最少':return [top(row),top(row,true)];
    case '合起来比较':return [top(totals),top(totals,true)];
    case '相差':return [String(gaps[t.col!])];
    case '相差最多和最少':return [top(gaps),top(gaps,true)];
  }
}
export function chartDemo(t:BarChart) {
  if(t.ask==='查表')return chartSeries(t).map(s=>s.name+' '+s.values!.slice(-2).join('、')).join('，');
  if(t.ask==='作图'||t.ask==='调查'||t.ask==='一格') return (t.skipTo?t.skipTo+t.unit+'以上':'')+'每格表示'+t.step+t.unit;
  if(t.ask==='半格') return '半格表示'+t.step/2+t.unit;
  return chartAnswers(t).join('，');
}

export function chartGeometry(t:BarChart,lab=false) {
  const h=!!t.horizontal, n=t.items.length, m=t.series.length;
  const left=h?158:t.step*t.ticks>=10000?118:75;
  const width=lab?Math.max(680,n*(h?0:m===1?70:m===2?102:126)+left+54):800;
  const height=lab?Math.max(410,h?n*m*56+125:t.ticks*24+134):340;
  const right=width-(h?74:47), top=lab?76:62, bottom=height-(lab?62:50);
  const breadth=(h?bottom-top:right-left)/n, length=h?right-left:bottom-top;
  const gap=breadth*(m===1 ? .45 : .2)/2, span=Math.min(80,(breadth-2*gap)/m);
  const group=(col:number)=>h?bottom-breadth*(col+.5):left+breadth*(col+.5);
  const {proportion,ticks,read}=chartScale(t);
  const axis=(v:number)=>h?left+proportion(v)*length:bottom-proportion(v)*length;
  const center=(i:number)=>group(Math.floor(i/m))+(i%m-(m-1)/2)*span;
  const at=(i:number,v:number):Point=>h?[axis(v),center(i)]:[center(i),axis(v)];
  return {h,width,height,left,right,top,bottom,breadth,span,group,axis,center,at,length,ticks,read};
}
export function chartFocus(t:BarChart) {
  if(t.ask==='调查') return [0,1];
  if(t.col!==undefined) return [t.col];
  const all=t.items.map((_,i)=>i);
  if(t.ask==='作图') return all.filter(col=>t.series.some((_,row)=>!t.given?.includes(col*t.series.length+row)));
  return all;
}
export function barChartDrawing(t:BarChart,plan:ReturnType<typeof layout>) {
  if(t.ask==='查表'&&t.catalog) {
    plan.add('ready',tap(400,38),undefined,'辨认批次与附件名称');
    t.series.forEach(s=>t.catalog!.forEach((f,j)=>{
      const row=f.rows.findIndex(r=>r[0]===s.name);
      plan.add('group',tap(243+314*j,106+row*46),undefined,f.batch+'主名录中的'+s.name);
    }));
    return;
  }
  const series=chartSeries(t);
  const {left,bottom,axis,h,at}=chartGeometry(t);
  plan.add('ready',tap(left,bottom),undefined,t.skipTo?'先认折线和省略的部分':'从零刻度起');
  const first:Point=h?[axis(t.step),bottom]:[left,axis((t.skipTo??0)+t.step)];
  plan.add('group',tap(...first),undefined,'相邻两条刻度线相差'+t.step+t.unit);
  if(t.series.length>1) plan.add('ready',tap(492,26),undefined,'图例和直条的次序对应');
  for(const col of chartFocus(t)) {
    const row=t.row??0,index=col*t.series.length+row,y=series[row].values?.[col];
    const to=y??0, short=Math.abs(axis(to)-axis(0))<38;
    plan.add('group',short?tap(...at(index,to)):swipe(at(index,0),at(index,to)),undefined,
      t.items[col]+(y===undefined?'，按自己的记录画':'，'+series.map(s=>s.name+s.values![col]+t.unit).join('、')));
  }
}

// 同一道作图题后面紧接着问读数时，只能回看孩子已经画出的直条。
// 更改过数据的假设题（如某一类多一人）不能借用原图。
export function sameChart(a:BarChart,b:BarChart){
  return a.unit===b.unit && a.items.join('、')===b.items.join('、') && a.series.length===b.series.length &&
    JSON.stringify(a.catalog)===JSON.stringify(b.catalog) &&
    a.series.every((s,i)=>s.name===b.series[i].name && s.values?.join()===b.series[i].values?.join());
}
export function drawnSource(rows:{tool:MathTool}[],index:number) {
  const chart=rows[index].tool;
  if(chart.kind!=='barChart' || chart.ask==='作图' || chart.ask==='调查'||chart.ask==='查表') return;
  for(let i=index-1;i>=0;i--){
    const other=rows[i].tool;
    if(other.kind==='barChart' && other.ask==='作图' && sameChart(other,chart))
      return {index:i,tool:other};
  }
}
