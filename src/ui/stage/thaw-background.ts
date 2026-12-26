/**
 * 《雪孩子》前三页。图集按雪地、屋子、雪坡、回望的兔子竖排，练习页不参与。
 * 随读到末段才跟水汽上升。手动可在三张纸上来回对照水洼、围巾和天上的云。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, {renderer:'thaw'}>['art'];
type Pen = CanvasRenderingContext2D;
const { sin,cos,PI }=Math;

function tint(c:Pen,y:number,end:number,...colors:string[]) {
  const g=c.createLinearGradient(0,y,0,end);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function oval(c:Pen,x:number,y:number,w:number,h:number,col:string,a=0) {
  c.fillStyle=col; c.beginPath(); c.ellipse(x,y,w,h,a,0,2*PI); c.fill();
}
function glow(c:Pen,x:number,y:number,r:number,col:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,col); g.addColorStop(1,col.slice(0,7)+'00');
  c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
}

// 在一团水汽的外围留松散的毛边，云底用冷色压暗。
function cotton() {
  const c=layer(680,304);
  for(let i=0;i<118;i++){
    const x=336+213*sin(i*40.1),y=140+47*sin(i*37.56)+.0012*(x-335)**2;
    glow(c,x,y,47+58*(.5+.5*cos(82*i)),i%2?'#fffcf2d7':'#e8f2ffdf');
  }
  for(let i=0;i<76;i++) {
    const x=338+207*sin(28*i),y=119+52*sin(i*37)+.00165*(x-343)**2;
    const r=27+11*cos(i*72);
    c.fillStyle=tint(c,y-r,y+r,'#fffffbaf','#fffdf5d0','#e4ecf360');
    c.beginPath();c.ellipse(x,y,r*1.8,r,0,0,2*PI);c.fill();
  }
  return c.canvas;
}

function pool(c:Pen,t:number,x:number,y:number,f:number) {
  if(f<=.003)return;
  c.save();c.translate(x,y);c.scale(Math.sqrt(f),Math.sqrt(f));
  c.fillStyle=tint(c,-19,24,'#83aab9','#a3cedd','#d3e7ed');
  c.beginPath();
  for(let i=0;i<=88;i++){
    const a=2*PI*i/88,r=(1+.11*sin(a*4+t*.61)+.06*cos(a*9));
    c.lineTo(87*r*cos(a),18*r*sin(a));
  }
  c.fill(); c.strokeStyle='#7ba6bb97';c.lineWidth=2;c.stroke(); c.clip();
  for(let k=0;k<21;k++){
    const u=sin(19.5*k)*70+6*cos(k+t*1.7),v=14*cos(13*k);
    oval(c,u,v,4+3*sin(k*72),1.3,'#fffefa9c');
  }
  for(let i=0;i<3;i++){
    const a=(t*.44+i*.37)%1;
    c.globalAlpha=1-a;c.strokeStyle='#fffef7';
    c.beginPath();c.ellipse(-24+29*i,i-1,2+40*a,1+10*a,0,0,PI*2);c.stroke();
  }
  c.restore();
}

// 地上的光点渐隐，云的轮廓在高处逐渐聚拢。水汽本身是透明的。
function skyward(c:Pen,t:number,z:number,cloud:HTMLCanvasElement,x:number,y:number) {
  const rise=ease(.3,.9,z), gather=ease(.61,.98,z);
  const dx=-93*rise+16*sin(t*.28),h=170+82*rise;
  c.save();c.globalAlpha=ease(.23,.55,z)*(1-.91*gather);
  for(let i=0;i<57;i++){
    const v=(i*.7181+t*.154)%1;
    const u=x+v*dx+cos(i*68)*(33+140*v)+13*sin(i+v*8+t*.47);
    const b=y-v*h;
    if(v>rise+.14)continue;
    const r=1.8+1.65*sin(i*19+t*2);
    glow(c,u,b,r*4,'#ffebaeaf');
    oval(c,u,b,r,r,'#fffcdb');
  }
  c.globalAlpha=gather;
  const size=.42+.47*gather;
  c.drawImage(cloud,x+dx-size*340,y-h-size*151+3*sin(t*.41),680*size,304*size);
  c.restore();
}

function snowfall(c:Pen,t:number,n:number,wind:number) {
  for(let j=0;j<n;j++){
    const d=(j%13)/13,r=1+3.6*d;
    const x=(j*197+180+47*sin(.46*t+j)+t*(7+13*d)*wind)%1080-40;
    const y=(j*331+t*(20+49*d))%1440-11;
    oval(c,x,y,r,r,'#a6bfd342');
    oval(c,x-.3,y-.8,r*.88,r*.88,'#ffffffd9');
  }
}

export function createThawPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art,page:number){
  canvas.width=1250;canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  const cloud=cotton(), snow=layer(745,650);
  // 山坡和兔子移动时，不能在天上露出原图矩形的上沿和右沿。
  const hill=layer(page===2?669:744,page===2?404:436), w=hill.canvas.width, h=hill.canvas.height;
  hill.drawImage(ink,0,page===2?1693:650,w,h,0,0,w,h);
  hill.globalCompositeOperation='destination-in';
  hill.fillStyle=tint(hill,0,h,'#fff0','#fff','#fff','#fff','#fff','#fff0');
  hill.fillRect(0,0,w,h);
  if(page!==2){
    const edge=hill.createLinearGradient(417,0,739,0);
    edge.addColorStop(0,'#fff');edge.addColorStop(1,'#fff0');
    hill.fillStyle=edge;hill.fillRect(0,0,w,h);
  }

  if(page===0){
    snow.drawImage(ink,0,0);
    // 留下前树和脚印，把两个伙伴单独绘回雪坡。
    snow.fillStyle='#fff';
    snow.fill(new Path2D('M325 318H553V438L508 489L507 506H480L473 469H347L329 443Z'));
  }
  return (time:number,t:number,z:number,manual:boolean)=>{
    const last=page===2, start=page===0;
    const sun=manual?ease(.12,.52,z):ease(3.84,5.36,time);
    const altitude=manual?z:time<art.melt-2?0:z;
    const melt=manual?ease(.04,.3,z):ease(art.melt-1.1,art.melt+.88,time);
    const high=manual?ease(.38,.98,z):ease(art.vapor-.87,art.cloud+.31,time);
    c.fillStyle=tint(c,0,1414,'#d3e2ef','#fff','#fff','#ddeaf0');
    c.fillRect(0,0,1000,1414);
    if(start){
      c.drawImage(hill.canvas,-199-36*z,-64,955,565);
      c.fillStyle=tint(c,300,491,'#ffffff00','#ffffff'); c.fillRect(0,300,1000,270);
      const y=560+94*high;
      c.drawImage(snow.canvas,-31*z,y,1000+46*z,872);
      const gy=y+629;
      // 前树移动较快，兔子起跳时脚下的影子留在雪地。
      c.save();c.translate(537,gy);
      const built=manual||time===0?1:ease(14.84,15.84,time);
      if(!manual && time>0 && time<1.2)c.globalAlpha=1-ease(0,1.2,time);
      else c.globalAlpha=built*(1-melt);
      c.beginPath();c.rect(-100,-217*(.08+.92*built),200,234); c.clip();
      c.drawImage(ink,334,313,129,158,-89,-205,173,212);c.restore();
      const hop=(.2+.8*ease(14.38,15.84,time))*(1-ease(20,21,time));
      const jump=hop*Math.max(0,sin(4*t))*25;
      oval(c,680,gy+43,41,7,'#83a9bc3d');
      c.save();c.translate(676,gy+46-jump);c.rotate(.05*hop*sin(4*t+1));
      c.drawImage(ink,462,364,88,140,-61,-182,118,188);c.restore();
      pool(c,t,545,gy,melt*(1-high));
      if(high>0){
        c.fillStyle=tint(c,838,1395,'#a1d4f000','#8fc5eec5','#e3f5fd48');
        c.globalAlpha=high;c.fillRect(0,838,1000,565);c.globalAlpha=1;
      }
      skyward(c,t,altitude,cloud,545,gy);
    } else if(last){
      // 兔子和围巾是观察的出发点。越过树梢，山坡退到下方，留下同一片蓝天。
      const top=-28+56*high;
      c.fillStyle=tint(c,0,535,'#78b5e2','#a1d4ed','#f8fcfc','#fff'); c.fillRect(0,0,1000,542);
      c.globalAlpha=1-.89*high;
      c.drawImage(hill.canvas,-8,top,1016,584-47*high);
      c.globalAlpha=1;
      c.fillStyle=tint(c,300,548,'#ffffff00','#ffffff'); c.fillRect(0,300,1000,545);
      const x=654-32*high,y=top+361-37*high;
      pool(c,t,x,y,melt*(1-ease(.43,.8,z)));
      skyward(c,t,altitude,cloud,x,y+27+38*high);
    } else {
      c.drawImage(ink,0,1086,745,607,-38-42*z,0,1094,800);
      // 用远处屋窗的暖光和一小缕烟回应中段，避免火焰遮住孩子正在读的字。
      const warm=ease(23,26,time)*(1-ease(49,52,time));
      const smoke=ease(31,37,time)*(1-ease(50,55,time));
      c.drawImage(hill.canvas,0,-13,348,201);
      c.globalAlpha=warm;glow(c,168,44,20,'#ff9545');c.globalAlpha=smoke;
      for(let i=0;i<23;i++){
        const f=(i*.77+t*.16)%1;
        glow(c,168+f*193+sin(i*39)*15,51-28*f+7*cos(t+i),12+21*f,'#5c646b37');
      }
      c.globalAlpha=1;
      c.fillStyle=tint(c,1093,1413,'#ffffff00','#b9d8e7');c.fillRect(0,1093,1000,321);
      pool(c,t,536,1345,melt*(1-high));
      skyward(c,t,altitude,cloud,536,1375);
    }
    if(sun>0){
      c.globalAlpha=sun;
      const x=last?158:816,y=last?111:84;
      glow(c,x,y,182,'#ffe4a3cd');oval(c,x,y,35,35,'#fffbdf');c.globalAlpha=1;
    }
    const flakes=manual ? 1-high : (1-ease(3.35,5,time))*.8+.2*(1-melt);
    snowfall(c,t,Math.round(art.flakes*flakes),1+z);
  };
}
