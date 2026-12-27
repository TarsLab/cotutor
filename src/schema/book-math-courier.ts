/**
 * 送餐图以取餐口为原点，向右、向上为正。原笔保存整段指令和循环次数，
 * 跟学、独立运行和老师回看共用逐格模拟。按顺序经过各桌并恢复初始朝向就可以，有多种编法。
 */
import { swipe, tap, type Point } from './book-lesson-story.ts';
import type { layout } from './book-lesson-layout.ts';
import type { MathTool } from './book-math-lesson.ts';

export type Courier=Extract<MathTool,{kind:'courier'}>;
export type Program={codes:number[];repeat:number};
export type Stop={x:number;y:number;face:number;served:number[];edge?:boolean};
export const tables:Point[]=[[0,0],[3,0],[6,0],[6,3],[3,3],[0,3]];
const delta:Point[]=[[1,0],[0,1],[-1,0],[0,-1]];
export const faces=['右','上','左','下'];
export const limitCodes=16;
export const commandName=(n:number)=>n>6?'左转'+(n-6)*90+'°':'直行'+n+'格';
export const programText=(p:Program)=>p.codes.map(commandName).join('，')+(p.repeat>1?'，整段循环'+p.repeat+'次':'');
export function commandsInk(p:Program):Point[][] {
  return p.codes.length || p.repeat!==1 ? [[[p.repeat,41],...p.codes.map((n):Point=>[n,42])]] : [];
}
export function readCommands(ink:Point[][]):Program|undefined {
  if(ink.length!==1 || !ink[0].length || ink[0].length>limitCodes+1) return;
  const [[repeat,tag],...rows]=ink[0];
  if(tag!==41 || !Number.isInteger(repeat) || repeat<1 || repeat>4 ||
    rows.some(([v,h])=>!Number.isInteger(v) || v<1 || v>9 || h!==42)) return;
  return {codes:rows.map(v=>v[0]),repeat};
}

export function courierTrack(p:Program) {
  let x=0,y=0,face=0;
  const served:number[]=[], stops:Stop[]=[{x,y,face,served:[]}];
  for(let k=0;k<p.repeat;k++) for(const n of p.codes) {
    if(n>6) face=(face+n-6)%4;
    else for(let i=0;i<n;i++) {
      const [dx,dy]=delta[face];
      if(x+dx<0||x+dx>6||y+dy<0||y+dy>3) {
        stops.push({x,y,face,served:served.slice(),edge:true});
        return stops;
      }
      x+=dx;
      y+=dy;
      const table=tables.findIndex(([a,b])=>a===x&&b===y);
      if(table>0&&!served.includes(table)) served.push(table);
    }
    stops.push({x,y,face,served:served.slice()});
  }
  return stops;
}
export function reportStop(s:Stop) {
  const at=tables.findIndex(([x,y])=>x===s.x&&y===s.y);
  return (s.served.length?s.served.join('→'):'暂未送餐')+'，'+
    (s.edge?'到图边':at<0?'途中':at===0?'取餐口':at+'号桌')+'，朝'+faces[s.face];
}
export function commandMark(ink:Point[][]) {
  const p=readCommands(ink);
  if(p?.codes.length) return reportStop(courierTrack(p).at(-1)!);
}

// 从任务中的相邻站点推导直行和左转，找出整段重复的最短单元。独立作答不用这段示范。
export function exampleProgram(t:Courier):Program {
  let prev=0,face=0;
  const codes:number[]=[];
  function turn(next:number) {
    const d=(next-face+4)%4;
    if(d) codes.push(6+d);
    face=next;
  }
  for(const next of [...t.orders,0]) {
    const dx=tables[next][0]-tables[prev][0],dy=tables[next][1]-tables[prev][1];
    turn(dx>0?0:dx<0?2:dy>0?1:3);
    codes.push(Math.abs(dx||dy));
    prev=next;
  }
  turn(0);
  for(let repeat=4;repeat>1;repeat--){
    const n=codes.length/repeat;
    if(Number.isInteger(n)&&codes.every((a,i)=>a===codes[i%n])) return {codes:codes.slice(0,n),repeat};
  }
  return {codes,repeat:1};
}
export const courierDemo=(t:Courier)=>programText(exampleProgram(t));
export const courierPoint=(x:number,y:number):Point=>[86+68*x,263-68*y];
export function courierDrawing(t:Courier,plan:ReturnType<typeof layout>) {
  const p=exampleProgram(t), route=courierTrack(p);
  plan.add('ready',tap(...courierPoint(0,0)),undefined,'取餐口出发，朝向一号桌');
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],cmd=p.codes[(i-1)%p.codes.length];
    const from=courierPoint(a.x,a.y), to=courierPoint(b.x,b.y);
    plan.add(cmd>6?'ready':'move',cmd>6?tap(...to):swipe(from,to),undefined,commandName(cmd)+'，'+reportStop(b));
  }
}
