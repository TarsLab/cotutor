/**
 * 表盘指针只记录所指的第几小格，读数由量程和总格数计算。用船做等量替换时，
 * 船外水面始终不变，红色记号留在船身上，换物后要让两者再次重合。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';

export type Dial = Extract<MathTool,{kind:'dial'}>;
export type Boat = Extract<MathTool,{kind:'boat'}>;
export const dialValue = (t:Dial, tick = t.tick) => t.capacity * tick / t.divisions;
export const replacement = (b:Boat) => b.load === '大象' ? '石块' : '盐包';
export function weighDemo(t:Dial|Boat) {
  if(t.kind==='dial'&&t.grams){
    const grams=t.tick*50;
    return dialValue(t)+'千克＝'+(t.grams==='克'?grams+'克':Math.floor(grams/1000)+'千克'+grams%1000+'克');
  }
  return t.kind === 'dial' ? dialValue(t) + t.unit : t.load + '的质量＝' + replacement(t) + '的总质量';
}

export function dialCentre(t:Dial):Point { return t.arc ? [224,241] : [223,170]; }
export function dialPoint(t:Dial, tick:number, radius:number):Point {
  const f = tick/t.divisions, a = (t.arc ? (f-.5)*130 : f*360) * Math.PI/180;
  const [x,y] = dialCentre(t);
  return [x+Math.sin(a)*radius, y-Math.cos(a)*radius];
}

export function weighDrawing(t: Dial|Boat, plan: ReturnType<typeof layout>) {
  if (t.kind === 'dial') {
    plan.add('ready',tap(607,72),undefined,'先找秤上的质量单位');
    plan.add('ready',tap(...dialPoint(t,t.major,t.arc ? 149:106)),undefined,'看相邻两条标数的刻度相差多少');
    plan.add('group',swipe(dialCentre(t),dialPoint(t,t.tick,t.arc ? 179:131)),undefined,'沿指针找到对应的刻度');
    if(t.grams)plan.add('group',tap(603,248),undefined,'千克换成克，先想一千克有多少克');
    return;
  }
  const box = t.load === '盆花';
  plan.add('group',swipe([171,246],[519,246]),undefined,box ? '空盒载着盆花时，沿水面在盒上做记号' : '重物在船上时，沿水面在船身上做记号');
  plan.add('move',drag([331,122],[674,119]),undefined,'移开重物，看记号和水面的相对位置');
  plan.add('move',drag([674,180],[336,151]),undefined,'换上便于称量的物品，直到水面与记号齐平');
  plan.add('ready',tap(331,163),undefined,box ? '看有几袋盐，想想每袋有多重' : '分批称量，把每次的质量合起来');
}
