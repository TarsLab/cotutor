/**
 * 园地三《小儿垂钓》。在原画的竿尖下接上浮子、鱼线和钩，镜头贴着线入水。
 * 水面上下共用浮子的位置。鱼只游近，不咬钩，把孩子为什么摆手留给读者想。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, {renderer:'fishing'}>['art'];
type Pen = CanvasRenderingContext2D;
const { cos, sin, PI } = Math;

function wash(c:Pen, top:number, bottom:number, ...stops:string[]) {
  const g=c.createLinearGradient(0,top,0,bottom);
  stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));
  return g;
}

function dab(c:Pen,x:number,y:number,rx:number,ry:number,color:string,a=0) {
  c.fillStyle=color;
  c.beginPath(); c.ellipse(x,y,rx,ry,a,0,2*PI); c.fill();
}

// 纸白只从原画外缘淡出，衣衫和面部保留原色。细线改由竿尖向下画。
function shore(ink:HTMLImageElement) {
  const bank=layer(292,415);
  bank.drawImage(ink,0,0);
  const pixels=bank.getImageData(0,0,292,415), a=pixels.data;
  for(let n=0;n<a.length;n+=4) {
    const x=n/4%292, y=Math.floor(n/1168);
    if ((x>198 && y>328) || (x>235 && y>305)) { a[n+3]=0; continue; }
    const alpha=ease(252,196,Math.min(a[n],a[n+1],a[n+2]));
    if(alpha>0) for(let j=0;j<3;j++) a[n+j]=255-(255-a[n+j])/alpha;
    a[n+3]*=alpha*ease(292,251,x);
  }
  bank.putImageData(pixels,0,0);
  return bank.canvas;
}

function hills(c:Pen) {
  c.fillStyle=wash(c,0,710,'#d3e8e8','#f9f8e9','#fffbee','#cbdcd3','#90c4c0');
  c.fillRect(0,0,1000,720);
  dab(c,349,206,50,50,'#f3c69775');
  for(let j=0;j<3;j++) {
    const y=303+77*j;
    c.fillStyle=wash(c,y-95,y+70,['#94b0af70','#99bcb899','#7ca89c99'][j],'#f1f0dd00');
    c.beginPath(); c.moveTo(0,655);
    for(let x=0;x<=1010;x+=2) {
      const h=25*sin(x*.019+j*8)+8*sin(x*.041+j)+47*sin(x*.008-j*.6);
      c.lineTo(x,y+h+1.2*sin(x*9));
    }
    c.lineTo(1010,655); c.fill();
  }
  for(let i=0;i<370;i++){
    const x=(i*57.3)%1000,y=476+5*sin(i*7)+20*cos(x/123);
    dab(c,x,y,12+7*sin(i*8),3+2*cos(i*5),'#31806f0e');
  }
  c.fillStyle=wash(c,476,650,'#d9e3cb00','#a3cbc997','#78b4af8e');c.fillRect(0,476,1000,180);
}

// 尾柄先摆，尾鳍稍后跟上。胸鳍、鳃、鳞片在鱼体局部坐标中绘制。
function fish(c:Pen,x:number,y:number,size:number,t:number,gold:boolean) {
  c.save(); c.translate(x,y); c.rotate(.09*sin(t*1.28)); c.scale(size,Math.abs(size));
  const fin=gold?'#c27345ac':'#346e7594', back=gold?'#884738':'#295964';
  const twitch=sin(t*4.2), tail=sin(t*4.2-1);
  c.fillStyle=fin;
  c.beginPath(); c.moveTo(-28,0); c.quadraticCurveTo(-49,-6,-66+7*tail,-20+7*tail);
  c.quadraticCurveTo(-66,-13,-60,tail*4); c.quadraticCurveTo(-65,6,-67-7*tail,20+7*tail);
  c.quadraticCurveTo(-49,5,-28,0); c.fill();
  c.fill(new Path2D('M-29 -6Q-18 -15 -9 -25Q5 -25 20 -10M-24 7Q-25 18 -12 22L-7 8'));
  c.fillStyle=wash(c,-17,17,back,gold?'#d98c4c':'#609498',gold?'#ffdb8b':'#abd1bb','#faf2d6');
  c.beginPath();c.moveTo(43,0);c.bezierCurveTo(32,-20,-4,-25,-40,-3+twitch*3);
  c.lineTo(-40,3+twitch*3);c.bezierCurveTo(-6,21,24,26,43,0);c.fill();
  c.strokeStyle='#fffae857'; c.lineWidth=.8;
  for(let j=-1;j<2;j++)for(let k=-3;k<=1;k++){
    const u=k*7+3*(j%2);
    c.beginPath(); c.arc(u,6*j,4,PI*.66,PI*1.34); c.stroke();
  }
  c.strokeStyle=back;c.lineWidth=1.25;
  c.beginPath(); c.moveTo(23,-10); c.quadraticCurveTo(13,0,23,10); c.stroke();
  c.fillStyle=fin;c.beginPath();c.moveTo(16,4); c.quadraticCurveTo(5,3,-3,15+5*twitch);
  c.quadraticCurveTo(9,19,16,4);c.fill();
  dab(c,31,-3,3.8,3.8,'#ffe9b2');dab(c,31,-3,2.7,2.7,'#18353a');dab(c,32,-4,.9,.9,'white');
  c.restore();
}

function reeds(c:Pen,x:number,y:number,h:number,t:number) {
  for(let i=0;i<17;i++) {
    const u=x+i*10,dx=(i-8)*9+15*sin(i*313+t*.52),dy=h*(.62+.37*sin(i*72));
    c.fillStyle=i%2?'#205c56a8':'#589261b8';
    c.beginPath(); c.moveTo(u-5,y);
    c.bezierCurveTo(u-20,y-dy*.55,u+dx,y-dy*.52,u+dx,y-dy);
    c.bezierCurveTo(u+dx+14,y-dy*.6,u-4,y-dy*.45,u+6,y); c.fill();
  }
}

export function createFishingPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art) {
  canvas.width=1400; canvas.height=1979;
  const c=canvas.getContext('2d')!;
  c.scale(1.4,1.4);
  c.beginPath(); c.rect(0,0,1000,719); c.clip();
  const bank=shore(ink), distant=layer(1000,720);
  hills(distant);
  return (_time:number,t:number,z:number)=>{
    const down=ease(.17,.985,z), water=650-630*down, x=399-65*z;
    const ripple=(u:number)=>water+art.wave*(4*sin(.024*u+1.3*t)+1.5*cos(.04*u+2*t));
    const y=ripple(x), scale=1.34+.5*z, bx=x-296*scale, by=y-366*scale;
    c.fillStyle='#f9f9f3'; c.fillRect(0,0,1000,720);
    c.drawImage(distant.canvas,0,-down*388);
    // 从岸边潜下时，石岸离开日积月累的栏目字，竿尖仍然对准浮子。
    c.globalAlpha=1-ease(.55,.77,z)*.87;
    c.drawImage(bank,bx,by,292*scale,415*scale);
    c.globalAlpha=1;
    c.strokeStyle='#654e3b';c.lineWidth=1.6;
    c.beginPath(); c.moveTo(bx+191*scale,by+281*scale);
    c.quadraticCurveTo(x-71,by+278*scale,x,by+286*scale);c.stroke();
    c.strokeStyle='#425559a6';c.lineWidth=1.1;
    c.beginPath();c.moveTo(x,by+286*scale);c.lineTo(x,y);c.stroke();
    c.save();
    c.beginPath(); c.moveTo(0,ripple(0));
    for(let u=4;u<=1000;u+=4)c.lineTo(u,ripple(u));
    c.lineTo(1000,720); c.lineTo(0,720); c.closePath();c.clip();
    c.fillStyle=wash(c,water,water+725,'#a4dad2','#cae9df','#b3ded8','#98cec7','#478a91');
    c.fillRect(0,0,1000,720);
    // 水面下抬头时，斜射的光束和水波向相反方向漂移。
    for(let i=0;i<14;i++){
      const u=i*91+54*cos(i*11+t*.3);
      c.fillStyle=wash(c,water,water+440,'#ffffe535','#ffffea00');
      c.beginPath(); c.moveTo(u,water); c.lineTo(u+20,water);
      c.lineTo(u-155,water+440); c.lineTo(u-287,water+440); c.fill();
    }
    for(let i=0;i<105;i++){
      const u=(i*137+150+15*sin(i*11+t*.66))%1000,v=water+2+(i*39.17)%49;
      dab(c,u,v,23+15*sin(i),1.2,'#f3fff480',.032*cos(t+i));
    }
    const floor=872-177*down;
    for(let i=0;i<115;i++){
      const u=(i*89+400-231*z)%1080-40,v=floor-34+(i*31)%70+20*cos(u*.009);
      dab(c,u,v,27+13*sin(i*78),12+6*sin(i*91),['#416e7199','#557f74c9','#b6bf93bd','#749e96db'][i%4],.3*sin(i));
    }
    reeds(c,850+55*z,floor,277,t-2);
    for(let i=0;i<art.shoal;i++) {
      const u=830-(t*13+76*i)%675;
      c.globalAlpha=.32;
      fish(c,u,water+466+i%3*29+16*sin(i+t*.8),-.45-.13*cos(i*17),t+i,false);
    }
    c.globalAlpha=1;
    const hx=x+16*sin(.64*t)+27*z,hy=y+198+140*z+5*cos(t);
    c.strokeStyle='#27474eac'; c.lineWidth=1.6;
    c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(x+6,y+123,hx,hy);c.stroke();
    c.strokeStyle='#34595c'; c.lineWidth=2.8;c.beginPath();c.moveTo(hx,hy);
    c.bezierCurveTo(hx,hy+31,hx-25,hy+19,hx-15,hy+7);c.stroke();
    dab(c,hx-14,hy+9,5,4,'#df9454');
    const s=1.03+1.25*z, approach=22+21*cos(t*.83);
    fish(c,hx-43*s-26-approach,hy+26+13*sin(t),s,t,true);
    fish(c,92+60*cos(t*.34),hy+112+26*sin(t*.7),1.26,t*.73,false);
    reeds(c,-110-51*z,floor,242,t);
    for(let j=0;j<25;j++){
      const h=(j*33+t*24)%353, u=178+j*113%230+12*sin(t+j*.21);
      const v=hy+111-h;
      if(v<water+12)continue;
      c.strokeStyle='#fcfffa90';c.lineWidth=1;c.beginPath();
      c.arc(u,v,1.6+2*(1+cos(j*8)),0,2*PI);c.stroke();
    }
    c.restore();
    for(let i=0;i<3;i++){
      const f=(t*.47+i/3)%1;
      c.globalAlpha=1-f;c.strokeStyle='#fffbee';c.lineWidth=2;c.beginPath();
      c.ellipse(x,y,9+69*f,3+8*f,0,0,2*PI);c.stroke();
    }
    c.globalAlpha=1;
    dab(c,x,y-5,3.5,9,'#fcf7da');dab(c,x,y-10,3.4,5,'#c84a37');
    c.fillStyle=wash(c,657,718,'#ffffff00','#ffffff'); c.fillRect(0,657,1000,62);
  };
}
