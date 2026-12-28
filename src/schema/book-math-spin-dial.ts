/**
 * 同一支指针从十二点起顺时针量。角度取正表示顺时针，反向的等效转法连同方向配对保存。
 * 只比较外轮廓时由等分数决定能否重合。风车有不同颜色的叶片，要看同一片。
 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {positiveTurn,handEnd} from './book-math-turn-series.ts';
export type SpinDial=Extract<MathTool,{kind:'spinDial'}>;
export const rotationalOrders={长方形:2,正方形:4,等边三角形:3,正六边形:6,圆:0};
export const petalSpots=['上角','尖端','下角'];
export function rotationOptions(delta:number){
  const cw=positiveTurn(delta),ccw=360-cw;
  return cw<=ccw?[['顺','逆'],[String(cw),String(ccw)]]:[['逆','顺'],[String(ccw),String(cw)]];
}
type Work={start:number;delta:number;keys:string[][];demo:string[];period?:number;steps?:number[]};
export function dialWork({task:t}:SpinDial):Work{
  const start=0;
  switch(t.item){
    case '指针':{
      const start=t.from%12*30,delta=t.degrees??positiveTurn(t.to!*30-start),end=(start+delta)/30%12||12;
      return {start,delta,keys:t.degrees?[[String(end)]]:[...t.full?[['O'],['顺']]:[],[String(delta)]],
        demo:['从'+t.from+'走到'+end+'，走'+delta/30+'大格','绕点O顺时针转'+delta+'°']};
    }
    case '车杆':return {start:90,delta:-90,keys:[['O₂'],['逆时针'],['90']],demo:['右杆的支点是O₂','从向右到向上，逆时针旋转90°']};
    case '钟摆':return {start:180,delta:t.side==='左'?10:-10,keys:[[t.side==='左'?'顺':'逆']],
      demo:['从正下方向'+t.side+'摆','绕点O'+(t.side==='左'?'顺':'逆')+'时针旋转']};
    case '三角尺':return {start,delta:90,keys:[['不动'],['不变']],demo:['直角顶点O不动，两条直角边各转90°','转前转后，对应边等长']};
    case '风车':
    case '花瓣':{
      const wind=t.item==='风车',a=wind?t.from*90:0,angle=wind?t.to*90-a:t.number*90;
      const keys=rotationOptions(angle),delta=Number(keys[1][0])*(keys[0][0]==='顺'?1:-1);
      const mark=!wind&&t.number===1;
      return {start:a,delta,keys:mark?[[petalSpots[0]]]:keys,demo:mark?
        ['绕点O顺时针转90°','A′在O右3格、上1格']:
        keys[0].map((s,i)=>(i?'也可以':'绕点O')+s+'时针旋转'+keys[1][i]+'°')};
    }
    case '重合':{
      const n=rotationalOrders[t.shape],period=n&&360/n;
      const steps=[90,180,360],angles=steps.filter(v=>!period||v%period===0).map(v=>v+'°').join('、');
      return {start,delta:360,keys:[[angles]],steps,period,demo:[angles+'时重合',
        period?'最小正旋转角是'+period+'°':'绕圆心转任意角度都重合']};
    }
  }
}
export function dialCenter({task:t}:SpinDial):Point{
  return t.item==='钟摆'?[400,99]:t.item==='车杆'?[418,230]:t.item==='风车'?[400,147]:[400,170];
}
export function dialStep(t:SpinDial,progress:number){
  const {steps,delta}=dialWork(t),stops=[0,...(steps??[delta])];
  const p=Math.max(0,Math.min(stops.length-1,progress-1)),i=Math.floor(p);
  return stops[i]+(p-i)*((stops[i+1]??stops[i])-stops[i]);
}
export function spinDialDrawing(t:SpinDial,plan:ReturnType<typeof layout>){
  const {start,delta,steps}=dialWork(t),c=dialCenter(t);
  plan.add('ready',tap(...c),undefined,'先找转动时不动的点');
  const r=t.task.item==='钟摆'?178:t.task.item==='车杆'?150:103;
  const spot=(a:number):Point=>handEnd(a+start,r,c).map(Math.round) as Point;
  for(const [i,angle] of (steps??[delta]).entries()){
    const from=spot(steps?.[i-1]??0),to=spot(angle);
    plan.add('move',Math.hypot(from[0]-to[0],from[1]-to[1])<58?tap(...to):swipe(from,to),undefined,'跟着同一个点观察朝向');
  }
  plan.add('result',tap(...c),undefined,'再检查一次中心、方向和角度');
}
