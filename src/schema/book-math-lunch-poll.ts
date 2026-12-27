/** 配餐实践用学生的调查表。前六格存个人选择，接着六行四列存班级统计，最后两格记个人偏好和比较。画条与填表独立保存。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {barInk,barValues,type BarChart} from './book-math-bar-chart.ts';
import {fitsMeal,mealCode,mealTriple,mealAmounts,type Menu} from './book-math-lunch-tray.ts';

export type LunchPoll=Extract<MathTool,{kind:'lunchPoll'}>;
export const menuSlot=(i:number)=>i<6||i<30&&(i-6)%4===0;
export function pollEntry(i:number,s:string){
  if(i>=30)return /^[1-6]*$/.test(s)&&s.length<=(i===30?1:6)&&new Set(s).size===s.length;
  if(menuSlot(i))return /^[1-9]{0,3}$/.test(s)&&new Set(s).size===s.length;
  return /^(?:0|[1-9]\d{0,2})?$/.test(s);
}
export const pollInk=(fields:string[],bars:Point[][]):Point[][]=>[
  ...fields.flatMap((s,i)=>s?[Array.from(s,(c):Point=>[i+1,Number(c)+1])]:[]),
  ...bars.map(row=>row.map(([x,y]):Point=>[32+x,y])),
];
export function readPoll(ink:Point[][]){
  const fields:string[]=Array(32).fill(''),chart:Point[][]=[];
  for(const stroke of ink){
    const ix=stroke[0]?.[0]-1;
    if(!Number.isInteger(ix)||ix<0||ix>=44)return;
    if(ix>=32){
      if(stroke.length!==1)return;
      chart.push([[ix-31,stroke[0][1]]]);
      continue;
    }
    if(fields[ix]||stroke.length>6||stroke.some(([a,b])=>a!==ix+1||!Number.isInteger(b)||b<1||b>10))return;
    const s=stroke.map(([,b])=>b-1).join('');
    if(!pollEntry(ix,s))return;
    fields[ix]=s;
  }
  const v=barValues(12,999,chart);
  if(v)return {fields,bars:barInk(v),values:v};
}
export function menuGroups(t:Menu,fields:string[]){
  return Array.from({length:6},(_,i)=>{
    const at=6+4*i;
    const [code,total,boys,girls]=fields.slice(at,at+4);
    const protein=mealTriple(code)?mealAmounts(t,code).protein:undefined;
    return {at,code,total,boys,girls,protein};
  });
}
export function pollChart():BarChart{
  return {kind:'barChart',ask:'调查',step:5,ticks:8,unit:'人',items:Array.from({length:6},(_,i)=>'方案'+(i+1)),
    series:[{name:'男生',color:'蓝'},{name:'女生',color:'红'}]};
}
export function pollSummary(t:LunchPoll,ink:Point[][]){
  const v=readPoll(ink);
  if(!v)return '';
  const {fields,values}=v,rows=menuGroups(t,fields),personal=fields.slice(0,6);
  const codes=rows.map(r=>r.code);
  const list=(a:string[])=>a.map(s=>s||'空').join('、');
  const compare=(ss:string[])=>ss.every(s=>fitsMeal(t,s))&&new Set(ss.map(mealCode)).size===6;
  const max=Math.max(...rows.map(r=>r.protein??0));
  const report=rows.map(({code,total,boys,girls,protein},i)=>
    '方案'+(i+1)+'，配菜、总数、男生、女生为'+list([code,total,boys,girls])+'，直条为'+
    (values[2*i]??'空')+'、'+(values[2*i+1]??'空')+(protein===undefined?'':'，蛋白质'+protein+'克'));
  return '孩子个人六选为'+list(personal)+(compare(personal)?'。':'，有待补充或核对。')+
    (fields.slice(6).some(Boolean)||values.some(v=>v!==undefined)?report.join('。')+'。最喜欢方案'+(fields[30]||'未选')+
      '，认为蛋白质最多的是'+(fields[31].split('').join('、')||'未选')+'。'+
      (compare(codes)?'这六种中蛋白质最多的是方案'+rows.flatMap((r,i)=>r.protein===max?[i+1]:[]).join('、')+'。':
        '先核对六种班级方案是否齐全、不同并符合题设。'):'没有班级记录。')+
    '人数与直条按真实调查讨论，未填与零分开。';
}
export function lunchPollDrawing(_t:LunchPoll,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(167,44),undefined,'每人选六种不同的搭配');
  plan.add('move',swipe([124,107],[658,107]),undefined,'每一行记录同一种方案的编号和喜欢人数');
  plan.add('group',swipe([535,111],[535,242]),undefined,'男、女生人数相加与总人数核对');
  plan.add('result',tap(400,291),undefined,'从每行各取一对数，按相同刻度画图');
}
