/**
 * 《表里的生物》的怀表，给跟读和手动观察共用。表背原页没有插图，盖面用自绘车花。
 * 三个金轮的节半径与齿数成比例，外啮合交替换向。擒纵件左右摆，表盖沿左侧铰链开合。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'gears'}>['art'];
const { PI, cos, sin } = Math;

const tau=2*PI;
function gold(p:Pen,r:number){
  return wash(p,-r,r,'#865022','#e7ab4f','#fff0a5','#b87532','#ffd671','#935220');
}
function rim(p:Pen,r:number,col:string|CanvasGradient,w:number){
  p.beginPath();p.arc(0,0,r,0,tau);p.strokeStyle=col;p.lineWidth=w;p.stroke();
}

function wheel(count:number){
  const p=layer(288,288),r=count*1.94;
  p.translate(144,144);p.scale(2,2);
  const tone=gold(p,r),edge='#643d22';
  for(let j=0;j<count;j++){
    p.rotate(tau/count);
    shape(p,'M-4 '+(r-6)+'l1.5 9h5l1.5 -9Z','#ebbd5c',edge,.84);
  }
  for(let j=0;j<6;j++){
    p.rotate(tau/6);
    shape(p,'M-8 8L-3.8 '+(r-14)+'l-4 9H8l-4 -9L8 8Z','#e2af4e',edge,1.1);
    stroke(p,'M1 11L2 '+(r-6),'#ffdc74',3);
  }
  rim(p,r-6,edge,10);rim(p,r-6,tone,8.3);rim(p,r-3,'#fff3b5',1.2);
  dot(p,0,0,12,12,edge);dot(p,0,0,10,10,tone);
  return p.canvas;
}
function jewel(p:Pen,x:number,y:number,red:boolean){
  const g=p.createRadialGradient(x-3,y-4,1,x,y,8);
  g.addColorStop(0,'#fff3e1');g.addColorStop(.29,red?'#f8868c':'#7eb9ee');
  g.addColorStop(.59,red?'#b52648':'#165ba6');g.addColorStop(1,red?'#60051f':'#0f2747');
  dot(p,x,y,10,10,'#714522');dot(p,x,y,8,8,g);
}
function brassCase(){
  const p=layer(820,820);p.translate(410,410);p.scale(2,2);
  const brass=gold(p,158);
  dot(p,1,5,167,165,'#493421');
  dot(p,0,0,165,165,brass);
  rim(p,159,'#653c27',2);rim(p,155,'#fff0bc',2);
  dot(p,0,0,143,143,wash(p,-150,151,'#2a2924','#675232','#191f28','#44352b'));
  rim(p,145,'#774824',6);rim(p,141,'#f9c875',3);
  for(let j=0;j<100;j++){
    p.rotate(tau/100);p.fillStyle=j%5?'#8e633e':'#f9d995';p.fillRect(-1.37,149,2.74,5);
  }
  const base=wash(p,-120,130,'#8e6752','#eee0b7','#a6845c','#f4e2a7');
  shape(p,'M-129 -43Q-75 -163 71 -117C128 -91 164 -9 102 77L80 59L81 -26L21 -76Q-43 -118 -129 -43Z',base,'#805731',3);
  shape(p,'M-127 28C-101 65 -112 104 -16 126L57 102Q-19 89 -53 23Z',base,'#986f3a',2);
  for(const [x,y] of [[-5,-114],[112,4],[-83,92],[35,106],[-110,43],[88,-74]]){
    dot(p,x,y,7.4,7.4,'#44331f');dot(p,x-1,y-1,5.6,5.6,'#d4cfaf');
    stroke(p,'M'+(x-4)+' '+(y-5)+'l7 8','#574736',2.3);
  }
  return p.canvas;
}

function gearTrain(){
  const w0=wheel(30),w1=wheel(20),w2=wheel(24),bed=brassCase();
  return (p:Pen,t:number,d:number)=>{
    p.drawImage(bed,-205,-205,410,410);
    const phase=t*2,beat=cos(PI*phase),drop=phase%1;
    const teeth=.7*(Math.floor(phase)+ease(.19,.44,drop))+.1*d;
    function turn(im:HTMLCanvasElement,x:number,y:number,n:number,at:number,red:boolean){
      p.save();p.translate(x,y);p.rotate(at*tau/n);
      p.drawImage(im,-72,-72,144,144);p.restore();
      jewel(p,x,y,red);
    }
    turn(w0,-56,-39,30,teeth,false);
    turn(w1,41,-39,20,-teeth,true);
    turn(w2,41,46.36,24,.5+teeth,false);
    p.save();p.translate(-61,63);p.rotate(1.97*beat);
    rim(p,36,'#8a532d',8);rim(p,36,gold(p,38),5);
    stroke(p,'M-35 0H35M0 -35V35','#ffda76',4);
    p.beginPath();
    for(let j=0;j<118;j++){
      const r=7+j*.175,ang=j*(.32+.015*beat);p.lineTo(r*cos(ang),r*sin(ang));
    }
    p.strokeStyle='#beccd2';p.lineWidth=1.9;p.stroke();p.restore();
    jewel(p,-61,63,true);
    p.save();p.translate(-22,22);p.rotate(.31*beat);
    shape(p,'M-8 1L-12 -17L-4 -14L2 -6L11 -13L11 -4L4 5Q10 48 -19 61Q0 33 -8 1',
      wash(p,-15,64,'#d9e5e2','#85aec1','#f7fcf8'),'#1a343d',2.4);
    dot(p,0,0,4,4,'#b27932');p.restore();
  };
}

function chain(p:Pen,t:number){
  p.save();p.translate(157,0);
  p.fillStyle=gold(p,20);p.fillRect(3,-13,25,26);
  for(let j=0;j<7;j++)stroke(p,'M'+(9+3*j)+' -13v26','#7d4a25',1.5);
  p.translate(35,0);
  for(let j=0;j<37;j++){
    const x=j*15,y=41*sin(j*.39)-29*sin(j*.57)+6*sin(t*.43+.17*j);
    p.save();p.translate(x,(j<1?0:y));p.rotate(.49*cos(j*.45));
    p.beginPath();p.ellipse(0,0,14,j%2?4:10,0,0,tau);
    p.strokeStyle='#87502c';p.lineWidth=6;p.stroke();p.strokeStyle=gold(p,13);p.lineWidth=3.8;p.stroke();
    p.restore();
  }
  p.restore();
}

export function createGearsPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c),gears=gearTrain();
  const low=softEdge(1000,369,i===1?[[0,0],[.32,.08],[.477,.25],[.509,1],[.966,1],[1,.82]]:
    [[0,0],[.29,.17],[.397,1],[.9,1],[1,.4]]);
  if(!i)low.reserve(317,194,403,55,.16);
  low.reserve(i===1?905:78,240,85,63,.17);
  const side=softEdge(138,532,[[0,0],[.08,1],[.79,1],[1,0]]);
  const high=softEdge(1000,276,[[0,.96],[.42,.92],[.625,.75],[.82,.13],[1,0]]);
  if(!i)high.reserve(488,140,249,114,.19);
  else high.reserve(i===1?607:396,161,547,131,.13);
  function timepiece(p:Pen,t:number,d:number,x:number,y:number,s:number){
    const pocket=ease(a.sound,a.pocket,d),hear=ease(a.pocket,a.hear,d);
    const close=ease(a.hear,a.closer,d),refuse=ease(a.closer,a.refuse,d);
    const guess=ease(a.refuse,a.guess,d),ask=ease(a.guess,a.ask,d);
    const knife=ease(a.ask,a.knife,d),release=ease(a.knife,a.crack,d);
    const open=.39*release+.61*ease(a.crack,a.open,d)-ease(a.glass+.012,a.shut,d)+ease(a.wait,a.again,d);
    const bright=ease(a.open,a.jewels,d),zoom=ease(a.jewels,a.wheels,d);
    const tail=ease(a.wheels,a.tail,d),glass=ease(a.tail,a.glass,d);
    const danger=ease(a.again,a.caution,d),keep=ease(a.caution,a.story,d),pull=ease(a.story,a.wonder,d);
    const position=165*(1-cos(open*2.77));
    const mag=.92+.08*pocket+.11*close-.16*refuse+.085*guess+.045*ask+.097*zoom+.065*tail-.11*glass+.1*danger-.09*keep-.08*pull;
    const z=mag*s;
    p.save();p.translate(x+z*(29*hear+.494*position-28*close-18*ask),y);
    p.scale(z,z);
    dot(p,-position*.49,136,196+position*.5,44,'#56341129');
    chain(p,t);
    if(open>.002){
      gears(p,t,d);
      p.save();p.beginPath();p.arc(0,0,139,0,tau);p.clip();
      const u=88-251*bright+359*glass-238*danger;
      p.fillStyle='rgba(225,246,251,'+(.029+.052*glass)+')';p.fillRect(-141,-141,282,282);
      p.rotate(.54);p.translate(u,0);
      p.fillStyle='#fcffff3f';p.fillRect(-80,-160,47,320);p.fillRect(-25,-160,11,320);p.restore();
      rim(p,140,'#fffcce83',3);
    }else dot(p,0,4,166,166,'#734c26');
    const tilt=cos(open*2.77),middle=-165*(1-tilt);
    p.save();p.translate(middle,0);p.scale(Math.max(.027,Math.abs(tilt)),1);
    dot(p,0,4,166,165,'#684527');
    if(tilt>=0)p.drawImage(ink,-166,-166,332,332);
    else{
      dot(p,0,0,165,165,gold(p,165));
      dot(p,0,0,149,149,wash(p,-162,162,'#7d5330','#f2ca8a','#dcb276','#9a682e','#d5a870'));
      rim(p,153,'#704124',2);
      p.save();p.globalAlpha=.16;p.drawImage(ink,-145,-145,290,290);p.restore();
    }
    p.restore();
    p.fillStyle=gold(p,27);p.fillRect(-174,-28,18,56);
    if(knife>0&&open<.52&&d<a.open){
      p.save();p.globalAlpha=knife*(1-release);p.translate(212-76*knife,-23);
      p.rotate(-.58);
      shape(p,'M0 0Q29 -35 113 -22L115 2Z',wash(p,-25,3,'#909998','#fcfcf0'),'#434e4e',2);
      shape(p,'M111 -26H196Q219 -5 196 10H111Z','#805239');p.restore();
    }
    p.restore();
  }
  return (_read:number,t:number,d:number,_manual:boolean,presence=1,foot=0,local=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const top=high.pen,lower=low.pen;
    const show=ease(0,a.sound,d),full=ease(a.refuse,a.open,d);
    top.fillStyle=wash(top,0,265,'#dbc3a5','#f3e6d2','#fff');top.fillRect(0,0,1000,276);
    top.save();top.globalAlpha=(1-foot)*.77;
    top.translate(-423-121*d,31);top.scale(2.37,.75);chain(top,t);top.restore();
    c.drawImage(high.finish(),0,0);
    if(foot>0){
      // 在没有文字的一侧转成竖向，打开时表盖也留在页边，不遮住第一行。
      const v=side.pen;v.clearRect(0,0,138,532);v.save();
      v.translate(69,171+Math.max(0,Math.min(158,local)));
      v.rotate(PI*.5);timepiece(v,t,d,0,0,.302);v.restore();
      c.save();c.globalAlpha=foot*(.57+.43*show);
      c.drawImage(side.finish(),i===1?0:862,0);c.restore();
    }
    lower.fillStyle=wash(lower,0,359,'#fff','#f5ecdf','#caa681');lower.fillRect(0,0,1000,370);
    for(let j=0;j<43;j++){
      const y=128+218*Math.abs(sin(41*j));
      stroke(lower,'M-9 '+y+'q391 '+(8*sin(j))+' 1040 3','#87552c15',.5+(j%3));
    }
    timepiece(lower,t,d,i===0?756-48*full:516,i===1?218:i===2?219:197,i===1?.366:i===2?.348:.461);
    c.save();c.globalAlpha=.57+.43*presence;c.drawImage(low.finish(),0,1044);c.restore();
    c.fillStyle=paper;c.fillRect(0,0,1000,1386);
  };
}
