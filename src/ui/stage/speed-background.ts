/**
 * 《什么比猎豹的速度更快》。滑杆走过的是共同的时间，按课文两项最大时速匀速示意，
 * 从身体下方的同一条起线量路程。步态只随位移变化。游隼的俯冲单独取景，不加到平跑的刻度里。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, mix, seed, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'speed'}>['art'];
const {sin,cos,PI}=Math;

function leg(p:Pen,x:number,y:number,j:number,k:number,phase:number,far:boolean,bird:boolean) {
  const paint=far?'#3e3c36':bird?'#716952':'#997958';
  const length=bird?50:32;
  const flex=cos(phase), spread=sin(phase);
  const foot=x+length*spread+(bird?0:j*7);
  const down=y+length*(.883+flex*.072)-Math.max(0,-flex)*length*.37;
  const knee=x+(foot-x)*.38+(bird?7:-j*8);
  const ankle=x+(foot-x)*.69+(bird?-9:j*4);
  const top=y+length*(.23+.16*spread);
  const hock=down-(bird?15:5)-Math.max(0,-flex)*5;
  stroke(p,`M${x} ${y}L${knee} ${top}`,paint,bird?6:8.9);
  stroke(p,`M${knee} ${top}L${ankle} ${hock}L${foot} ${down}l${k} 1`,'#39372e',bird?3.9:4.1);
  stroke(p,`M${knee} ${top}L${ankle} ${hock}L${foot} ${down}`,paint,bird?2.4:3.3);
  if(!bird&&!far)for(let i=0;i<4;i++)dot(p,mix(knee,ankle,i/4),mix(top,hock,i/4),1.35,1.14,'#2f2b22');
}

function run(p:Pen,body:HTMLCanvasElement,x:number,y:number,distance:number,bird:boolean) {
  const a=distance/(bird?127:188)*PI*2+.94;
  const up=bird?3.8*(1-cos(2*a)):4.2*(1-cos(a));
  p.save();p.translate(x,y-6);
  dot(p,0,0,(bird?46:72)-up,6,'#503b306a',-.03);
  p.translate(0,bird?-46-up*.46:-32-up*.58);
  if(bird){
    leg(p,4,1,0,11,a+PI,true,true);
    p.drawImage(body,-54,-88,109,98);
    leg(p,-7,3,0,12,a,false,true);
  } else {
    const wag=-9+6*sin(a);
    const tail=`M-31 0C-58 8 -81 ${wag+32} -92 ${wag+16}`;
    stroke(p,tail,'#5d5344',5);
    stroke(p,`M-81 ${wag+21}l-11 -5`,'#302f2d',5.2);
    for(let i=0;i<6;i++)dot(p,-39-i*7,4+i*2.7,1.6,1.6,'#221f1c');
    for(const f of [true,false]){
      const offset=f?-.68:.26;
      leg(p,-19,3,-1,6,a+offset,f,false);
      leg(p,21,3,1,7,a+PI+offset,f,false);
      if(f)p.drawImage(body,-36,-21,87,38);
    }
  }
  p.restore();
}
function measure(p:Pen,x:number,y:number,color:string) {
  stroke(p,`M55 ${y}H939`,'#fffcdb',4);
  for(let j=0;j<=11;j++)stroke(p,`M${138+64*j} ${y-5}v11`,'#896a47b5',1.7);
  stroke(p,`M138 ${y}H${x}`,color,4);
  dot(p,x,y,6.6,6.6,color);dot(p,x,y,3.4,3.4,'#fff5cc');
}

export function createSpeedPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number) {
  const page=brush(canvas),paper=grain(page);
  const card=softEdge(1000,451,[[0,0],[.183,.42],[.275,1],[.821,1],[1,0]]);
  const c=card.pen;c.lineJoin=c.lineCap='round';
  const ostrich=cut(ink,176,286,109,98,
    'M7 66Q15 57 33 63Q54 49 79 57C106 38 68 10 90 3L97 6 91 9C77 13 108 44 85 60Q93 86 72 88Q43 99 30 73L8 69Z');
  const cat=cut(ink,509,368,87,38,
    'M1 19 Q25 -2 44 7L68 12L73 8L78 11L83 10L85 24L71 23Q59 27 55 34Q41 39 35 28L21 26L8 23Z');
  const falcon=cut(ink,50,682,80,63,
    'M2 44L24 45L12 27L40 38L49 31L42 4Q44 2 56 12L71 25L73 35L65 48L78 57L65 60Q42 58 30 52Z');
  const jet=cut(ink,368,631,87,23,'M2 8L9 3 L34 7L69 11L82 16L50 20L11 18Z');
  return (_time:number,t:number,d:number,_manual:boolean,presence=1) => {
    page.fillStyle='#fff';page.fillRect(0,0,1000,1414);
    const start=ease(0,a.ready,d);
    const runTime=d<a.half ? .5*Math.max(0,(d-a.start)/(a.half-a.start)) :
      .5+.5*Math.min(1,(d-a.half)/(a.finish-a.half));
    const look=ease(a.finish,a.sky,d),dive=ease(a.sky,a.dive,d),jetTime=ease(a.dive,.913,d);
    const leave=ease(.922,a.far,d);
    const y=i?0:931;
    if(!i) {
      page.save();page.globalAlpha=.56;page.drawImage(ink,0,0,743,244,-18-61*start,621,1090,365);
      page.restore();page.globalAlpha=1-look;
      page.drawImage(ink,0,439,743,147,0,962,1000,456);page.globalAlpha=1;
    }
    c.clearRect(0,0,1000,451);
    c.save();c.translate(0,92);
    c.fillStyle=wash(c,0,338,'#95d0de','#f1d9b1','#f2dbb8','#fae8ce00');c.fillRect(0,-92,1000,451);
    c.drawImage(ink,0,197,741,91,-54-24*start,-99-11*look,1144,155);
    c.drawImage(ink,0,442,743,144,0,56-11*look,1000,317);
    for(let j=0;j<110;j++)dot(c,seed(j)*1000,76+213*seed(j+53),1+seed(7*j)*7,1.1,j%3?'#96663c31':'#ffffecb2',-.1);
    c.save();c.globalAlpha=presence*(1-look);
    const travel=704*runTime,fast=138+travel,slow=138+travel*72/110;
    stroke(c,'M138 47V290','#fffee6',2.4);
    measure(c,slow,172,'#266251');measure(c,fast,280,'#984527');
    run(c,ostrich,slow,166,slow-138,true);
    run(c,cat,fast,275,travel,false);
    c.restore();
    if(look>0) {
      c.save();c.globalAlpha=look;
      // 同一张天幕中只取无物的云层，轮廓另外分笔。
      c.drawImage(ink,131,655,363,224,-70-131*dive,-97,1252,465);
      c.fillStyle=wash(c,0,301,'#317ab4ac','#7bc5e85e','#fff0');c.fillRect(0,-92,1000,402);
      c.globalAlpha*=presence;
      const jetX=71+667*jetTime-141*leave;
      c.save();c.globalAlpha*=jetTime*(1-.41*leave);
      stroke(c,`M${jetX-402} 96L${jetX+5} 77`,'#ffffff98',2);
      c.drawImage(jet,jetX,55,160,42);c.restore();
      c.save();c.globalAlpha*=1-.33*jetTime;
      c.translate(156+385*dive-356*leave,78+152*dive-57*leave+4*sin(.86*t));
      c.rotate(.09+.49*sin(PI*dive)+.19*dive);
      c.drawImage(falcon,-58,-56,108,85);c.restore();
      c.restore();
    }
    c.restore();
    page.drawImage(card.finish(),0,y-92);
    page.fillStyle=paper;page.fillRect(0,0,1000,1414);
  };
}
