/**
 * 《金色的草地》原页。草叶始终是绿的，远处每朵花和眼前这朵一起开合。
 * 兄弟俩吹的是已经结籽的白绒球，留在玩耍那一段。横滑时始终看同一株黄花。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, mix, seed, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'meadow'}>['art'];
const { sin, cos, PI, sqrt, abs } = Math;
const tau = 2 * PI;

// 花托定在原点。窄舌状花在花托上分层排开，边缘留齿，顶端沿弧线向外展开。
function blossom(c: Pen, opening: number) {
  const f = opening;
  const bract = (i: number) => {
    const k = i / 5, h = 79 - 12*abs(k) + 4*sin(i*5);
    const x = k*(13+20*f), y = -h*(1-f) - f*(11-7*abs(k)), b = k*(22+11*f);
    c.beginPath();
    c.moveTo(k*2, 9);
    c.bezierCurveTo(b-8,-7,b-5,y*.65,x,y);
    c.bezierCurveTo(b+5,y*.72,b+8,-4,k*3,9);
    c.fillStyle = wash(c,y,10,i%2 ? '#cedb60' : '#c4d666',i%3 ? '#7ca433' : '#588934','#3e692c');
    c.fill();
    c.beginPath();
    c.moveTo(k,7); c.quadraticCurveTo(b*1.1,y*.67,x,y+2);
    c.strokeStyle='#fcfa9c87'; c.lineWidth=.84; c.stroke();
  };
  for (let i=-3;i<=3;i++) {
    const x = i*11;
    stroke(c,'M0 7Q'+x+' -5 '+(x*1.14)+' '+(9+sin(i*7)*6),'#618633',2);
  }
  for(let i=-5;i<=5;i++) bract(i);
  if (f > .002) {
    const cy=-27-5*f;
    dot(c,0,cy,8+54*f,13+22*f,'#ed951c');
    for (let row=0;row<5;row++) {
      const count=54-7*row;
      for(let i=0;i<count;i++) {
        const n=181*row+7*i, a=tau*(i+.28*seed(n))/count + row*.27;
        const x=cos(a), y=sin(a), L=100-13.4*row+10*seed(n+1);
        const q=f+(seed(n+2)-.5)*.31*f*(1-f);
        const endX=x*mix(6,L,q);
        const endY=cy-(1-q)*(40+6*seed(n+3))-(4+row*3+seed(n+4)*7)*q+y*(.035+.522*q)*L;
        const startX=x*(2+12*q), startY=cy+y*9*q+9;
        const midX=mix(startX,endX,.55)+(seed(n)-.5)*9*q, midY=mix(startY,endY,.55)+7*q;
        const w=(5+seed(n+2)*2)*(.31+.69*q), u=-y*w,v=x*w*.63;
        c.beginPath();
        c.moveTo(startX,startY); c.quadraticCurveTo(midX-u*.52,midY-v*.52,endX-u,endY-v);
        for(let j=1;j<=6;j++) {
          const s=j/3-1, notch=j%2 ? 2.2 : 0;
          c.lineTo(endX+u*s-x*notch,endY+v*s-y*notch*.67);
        }
        c.quadraticCurveTo(midX+u*.58,midY+v*.58,startX,startY);
        c.fillStyle=['#ffda32','#f6b51e','#f9c70e','#ffdf47','#ffe875','#f4a519'][Math.floor(seed(n+5)*6)];
        c.fill();
        c.beginPath(); c.moveTo(startX,startY); c.quadraticCurveTo(midX,midY,endX*.946,mix(endY,startY,.084));
        c.strokeStyle=i%4 ? '#fff49aab' : '#d58127a6'; c.lineWidth=.86; c.stroke();
      }
    }
    dot(c,0,cy-4,19*f+1,13*f+1,'#ef9719');
    for(let i=0;i<117;i++) {
      const a=i*2.4, r=sqrt(i/117)*f;
      const x=cos(a)*r*24, y=cy-4+sin(a)*r*16;
      dot(c,x,y,1.4,3.2,i%3 ? '#ffcd11':'#f2a321',-.2*x/8);
      dot(c,x+.6,y-2.6,1.2,1.4,i%3 ? '#ffe36f' : '#ffefad');
    }
  }
  c.globalAlpha*=1-ease(.45,.8,f);
  for(let i=5;i>0;i--) { bract(i); bract(-i); }
  bract(0);
}

// 基生叶从草丛里长出，锯齿向根部。茎在微风里弯曲，叶柄不随花头漂移。
function plant(c: Pen,x: number,y: number,scale: number,f: number,t: number) {
  c.save(); c.translate(x,y); c.scale(scale,scale);
  for (const sign of [-1,1]) for(let n=0;n<3;n++) {
    c.save(); c.translate(0,184);
    c.rotate(sign*(.62+n*.36+.07*sin(t+n)));
    const h=95+11*n;
    const p=new Path2D();
    for (const side of [-1,1]) {
      p.moveTo(0,0);
      for(let i=1;i<=6;i++) {
        const j=i/8, w=side*(9+10*sin(3*j));
        p.lineTo(side*4,-j*h); p.lineTo(w,6-j*h);
        p.quadraticCurveTo(w*.85,-j*h-4,side*7,-j*h-10);
      }
      p.lineTo(0,-h);
    }
    c.fillStyle=wash(c,-h,0,'#bdd65c','#679635','#517752'); c.fill(p);
    stroke(c,'M0 0L0 '+(-h*.94),'#d4de6e',1.4); c.restore();
  }
  const bow=6*sin(t*1.43), tip=-16+bow;
  const stem=new Path2D('M0 187C-13 107 20 49 '+tip+' 0');
  stroke(c,stem,'#476b35',9.5); stroke(c,stem,'#81a642',6.8);
  c.save(); c.translate(-2,0); stroke(c,stem,'#cedd79',2); c.restore();
  c.translate(tip,0); c.rotate(-.17+.01*bow);
  blossom(c,f);
  c.restore();
}

// 远花使用一组预画的小花头。各自沿同一花茎开合，花期略有先后。
function smallHead(n: number) {
  const p=layer(64,64), f=n/24;
  p.translate(32,37);
  dot(p,0,0,6+f*5,8,'#6c8e2a');
  if (f > 0) {
    dot(p,0,-6,2+f*21,3+10*f,'#edac1a');
    for(let i=0;i<29;i++) {
      const a=2.4*i;
      const x=(3+f*(20+5*seed(i)))*cos(a),y=-16+f*(9+13*sin(a))-4*seed(i+1);
      stroke(p,'M0 -2Q'+(x/2)+' -2 '+x+' '+y,i%3?'#ffda34':'#ffed89',3.7);
    }
    dot(p,0,-7,2+5*f,2+3*f,'#eba516');
  }
  if(f<.55)for(let i=-2;i<3;i++)
    stroke(p,'M0 5Q'+(6*i)+' 0 '+(2*i)+' '+(-19+42*f+3*abs(i)),i%2?'#709e32':'#92b044',3.8);
  return p.canvas;
}

function field() {
  const p=layer(1180,421), heads=Array.from({length:25},(_,i)=>smallHead(i));
  p.fillStyle=wash(p,0,390,'#d6df7300','#c7da6b','#a1c34d','#65953b','#4a792c');
  p.fillRect(0,0,1180,421);
  for(let i=0;i<4380;i++) {
    const x=seed(i*4)*1180,y=seed(i*4+1)*391+30,q=y/421;
    p.globalAlpha=(.15+seed(i*4+3)*.48)*ease(26,121,y);
    const h=9+q*q*71*seed(i+135), dx=h*(seed(i*4+2)-.46);
    p.beginPath(); p.moveTo(x,y); p.quadraticCurveTo(x+dx*.26,y-h*.75,x+dx,y-h);
    p.quadraticCurveTo(x+dx*.21+3,y-h*.55,x+1+q*3,y);
    p.fillStyle=i%3 ? '#466e28' : '#e5ec7e'; p.fill();
  }
  const flowers: {x:number; y:number; size:number; q:number; bias:number}[]=[];
  for(let j=0;j<14;j++) {
    const q=j/13, r=5+18*q*q;
    for(let i=0;i<1180/(r*1.81);i++) {
      const k=j*315+i*2,x=(i+seed(k)*1.14)*r*1.81;
      const y=88+288*q**1.52+43*sin(3.57*x/1180+1)+q*14*cos(x/76)+(seed(k+1)-.5)*(29+q*62);
      const size=r*(1.57+seed(k+11)*1.5);
      p.globalAlpha=.3+.29*q;
      stroke(p,'M'+x+' '+y+'q-2 '+size+' 5 '+(size*1.3),'#4d7926',.8+q);
      flowers.push({x,y,size,q,bias:seed(k+36)-.5});
    }
  }
  flowers.sort((a,b)=>a.y-b.y);
  return (c:Pen,f:number,t:number,near:number)=>{
    c.save();
    const top=1094-23*near, alpha=c.globalAlpha;
    c.translate(-72-49*near,top); c.scale(1+.061*near,1);
    c.drawImage(p.canvas,0,0);
    // 原画里顺着地势留一条浅草带，页脚正落在这一带。花头避开，文字层不加衬色。
    c.fillStyle=wash(c,1195-top,1369-top,'#dce88700','#d5e680aa','#e0ec9df7','#cddf7cc7','#abc45100');
    c.fillRect(0,1195-top,1180,174);
    for(const {x,y,size,q,bias} of flowers) {
      const a=f+bias*f*(1-f)*1.35;
      const path=ease(13,52,abs(y+top-1270+sin(x/96)*7+bias*15));
      c.globalAlpha=alpha*(.5+.48*q)*ease(18,85,y)*path;
      c.drawImage(heads[Math.round(a*24)],x-size/2+q*2*sin(1.45*t+x/90),y-size*.58,size,size);
    }
    c.restore();
  };
}

function down(c:Pen,x:number,y:number,a:number,s:number) {
  c.save(); c.translate(x,y); c.rotate(a); c.scale(s,s);
  stroke(c,'M0 0Q3 12 -2 21','#968052',.97);
  dot(c,-2,22,1.7,4.6,'#655334',.32);
  for(let j=-7;j<=7;j++) stroke(c,'M0 0l'+(j*1.93)+' '+(-13+abs(j)*1.06),'#fffef5e6',1.25);
  c.restore();
}

export function createMeadowPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), paper=grain(c);
  const sky=cut(ink,0,0,756,461);
  // 两个孩子、地上的影子和彩色远丘留在同一幅原画里，下面的花带另画。
  const play=cut(ink,0,468,758,488);
  const legs=cut(ink,0,468,758,488,
    'M105 204L151 216L135 264L136 274L100 299L84 317Q96 336 70 325L68 297L76 288L79 257L105 257Z '+
    'M272 240L313 242L319 294L328 319Q344 311 333 352Q324 354 294 307L271 309Q259 338 256 290L283 289Z');
  const grass=page===0 ? field() : null;
  return (time:number,t:number,d:number,manual:boolean,presence=1) => {
    const close=manual ? 1 : ease(a.observe[0],a.observe[1],time);
    const f=ease(a.open,.44,d)*(1-ease(.56,a.close,d));
    c.fillStyle='#fff'; c.fillRect(0,0,1000,1414);
    if(page===1) {
      c.save();
      c.fillStyle=wash(c,0,421,'#e4f4fa','#fffff8','#fffffa','#fafce8','#fff');
      c.fillRect(0,0,1000,434);
      c.translate(818,397);
      c.scale(1,.92);
      for(let i=0;i<125;i++) {
        const x=seed(i)*472-238,h=(10+22*seed(i+67))*ease(-230,-100,x);
        stroke(c,'M'+x+' 18q1 '+(-h*.35)+' '+(6*sin(t+i))+' '+(-h),'#8eb44774',2.5);
      }
      c.restore();
      c.save(); c.globalAlpha=presence;
      plant(c,803,379,.64,f,t);
      c.restore();
      c.fillStyle=wash(c,407,433,'#ffffff00','#fff'); c.fillRect(0,407,1000,27);
      return;
    }
    c.save();
    c.globalAlpha=.83;
    c.drawImage(sky,-68-19*sin(.17*t)-27*d,-44,1164,529);
    c.globalAlpha=1;
    c.fillStyle=wash(c,0,380,d>.5?'#fdb17264':'#aac8dc64','#ffebc329','#fffbf000');
    c.globalAlpha=abs(d-.5)*1.74; c.fillRect(0,0,1000,380); c.globalAlpha=1;
    const sunX=68+831*d, sunY=65+abs(d-.5)*221;
    const light=c.createRadialGradient(sunX,sunY,10,sunX,sunY,134);
    light.addColorStop(0,'#fff6d2cc'); light.addColorStop(1,'#fff6d200');
    dot(c,sunX,sunY,134,134,light);
    dot(c,sunX,sunY,26,26,d>.64?'#ffcf80':'#fff3b1');
    const before=Math.max(ease(1.9,4.8,time)*ease(7,5.8,time),ease(18.8,20.86,time));
    const observe=manual?1:before;
    const x=-6+4*close,y=751+32*close,w=1015-123*close,h=652-79*close;
    c.drawImage(play,x,y,w,h);
    if(observe<1) {
      // 远丘上的浅色草径延续到原画右下的花丛，绕过脚注和页码。
      c.globalAlpha=1-observe;
      c.fillStyle=wash(c,1217,1348,'#e3e99e00','#e6efa9c4','#e1eca6e6','#dfeb9d66','#ebee9900');
      c.fillRect(0,1217,1000,132);
    }
    // 玩耍段保留原画里的绒球；进入观察段后，远近都只随花瓣改变。
    if(!manual) for(let i=0;i<2;i++) for(let j=0;j<8;j++) {
      const u=(time-a.blows[i]-.086*j)/1.92;
      if(u<0 || u>1) continue;
      c.globalAlpha=ease(0,.09,u)*ease(1,.63,u);
      down(c, i ? 352-156*u : 275+245*u,967-128*u+31*sin(u*4+j),.34*sin(j+t),.7+seed(j)*.5);
    }
    c.globalAlpha=observe;
    if(observe>0) {
      // 盖住原画最下方不再随时段变化的花，不碰两兄弟的轮廓。
      c.fillStyle=wash(c,1086,1316,'#dce68a00','#c4d76a','#adca58');
      c.fillRect(0,1086,1000,328);
      grass!(c,f,t,close);
      for(const u of [88,335]) {
        c.save(); c.translate(x+w*u/758,y+(u===88?327:350)*h/488);
        c.rotate(-.22); c.scale(1,.17);
        const shade=c.createRadialGradient(44,0,3,44,0,85);
        shade.addColorStop(0,'#48633774'); shade.addColorStop(1,'#56743900');
        dot(c,44,0,85,85,shade); c.restore();
      }
      c.drawImage(legs,x,y,w,h);
    }
    const scale=.49+.61*close;
    c.globalAlpha*=presence;
    plant(c,861,1175-24*close,scale,f,t);
    c.globalAlpha=1;
    c.fillStyle=paper; c.fillRect(0,0,1000,1414);
    c.restore();
  };
}
