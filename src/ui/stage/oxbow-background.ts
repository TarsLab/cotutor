/**
 * 《村晚》。山口与倒影共用一枚太阳，水波只改变倒影。中间生字取原纸，选做题沿用原字。
 * 从教材分出同一笔画下的牧童和水牛，横屏看不到图脚时借诗右侧的空坡。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, leaf, liftPaper, mix, ring, seed, shape, stroke, wash, willow, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'oxbow'}>['art'];
const { sin, cos } = Math;

function bank(c:Pen,t:number,phase:number,n:number){
  for(let j=0;j<n;j++){
    const u=seed(j+75)*175, v=seed(j+59),x=u-43*phase,y=482+34*v-.26*u;
    const len=(24+seed(j*5)*69)*(1-u/270);
    const bend=sin(1.5*t+.012*u+v)*.21;
    leaf(c,x,y,len,4+v*4,-1.34+bend+.57*sin(j*45),
      ['#7d9157c2','#78843ca4','#3e68498a','#a2ad62a8','#5a7b60b9'][j%5]);
    if(j%12===0) {
      stroke(c,'M'+x+' '+y+'q-8 -41 '+(12+21*bend)+' -77','#7c794d',1.3);
      leaf(c,x+12+21*bend,y-77,29,10,-1.32+bend,'#96704e');
    }
  }
}

export function createOxbowPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const c=brush(canvas),paper=grain(c);
  const hills=liftPaper(cut(ink,0,587,717,274),182,249);
  const rider=cut(ink,344,298,373,249,
    'M14 102Q19 81 28 88L70 97L93 95Q122 74 141 99L117 90L111 98L140 114L160 118L201 103L223 88L219 76L209 67L206 44L193 42L193 36L236 36L233 24Q245 8 256 19L263 43L266 50L264 82L305 86L321 91Q363 110 358 174L346 176L350 146L323 187L288 223L246 235L234 225L253 219L268 200L190 210L156 212L166 238L153 242L121 213L81 239L56 240L123 181L87 145L42 129Q14 120 14 102Z');
  const ducks=liftPaper(cut(ink,222,472,109,41,'M4 18L17 11L37 16L52 3L107 12L97 30L35 40L24 34L23 22Z'),149,231);
  const green=cut(ink,0,206,539,169);
  const ground=softEdge(1000,301,[[0,0],[.2,.7],[.42,1],[.9,1],[1,.38]]);
  const p=ground.pen;
  const ridge=new Path2D('M-41 189Q43 113 98 154T210 170Q263 133 339 198T470 202Q584 134 668 199Q713 219 782 165Q862 89 955 137L1123 181V288H-41Z');
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const low=(.38*ease(a.pond-.097,a.sink,d)+.62*ease(a.sink,a.mirror+.08,d)),travel=ease(a.mirror-.086,a.home,d);
    const breeze=ease(a.lip-.07,a.mirror+.14,d);
    const sx=118+47*low,sy=77+128*low;
    c.fillStyle=wash(c,0,260,'#dfebea','#fdf2d3','#ffe3bc','#ecf1df');c.fillRect(0,0,1000,256);
    c.drawImage(hills,-29-60*d,21,1150,291);
    const glow=c.createRadialGradient(sx,sy,20,sx,sy,130);
    glow.addColorStop(0,'#feae5c99');glow.addColorStop(1,'#ffc06400');
    dot(c,sx,sy,130,130,glow);dot(c,sx,sy,37,37,'#eb744a');
    // 先画远山和落日后画近山，太阳从山脊背后落下。
    c.save();c.translate(-34*d,0);
    shape(c,ridge,wash(c,129,238,'#91adac','#99b4aa','#d5dbc3'));
    c.globalAlpha=.46;c.drawImage(hills,-62,115,1226,211);c.restore();
    c.fillStyle=wash(c,224,522,'#d2dbbf','#d2e2db','#e3ede3','#fdfff6');c.fillRect(0,221,1000,299);
    c.save();c.globalAlpha=.59;
    c.drawImage(green,-76*d,218,1079,70);c.restore();
    for(let j=0;j<130;j++){
      const v=seed(31+j),x=1000*seed(j)-50*d,y=289+185*v;
      const r=(9+v*31)*(1+.26*sin(1.41*t+j));
      dot(c,x+8*cos(t+j),y,r,1.2,j%3===0?'#9fae9242':'#ffffff8c');
    }
    c.save();c.globalAlpha=.57*(1-ease(a.mirror,a.home,d));
    for(let j=0;j<32;j++){
      const v=j/32,spread=sin(t*1.15+v*37),w=Math.sqrt(1-(2*v-1)**2);
      dot(c,sx+spread*(4+12*breeze),377+(167-sy)*.35+v*65-41,
        28*w+5*seed(j),1.74,j%3?'#e28b50':'#fff1a4');
    }
    c.restore();
    ring(c,135,406,138,18,t*.29,'#92a57a');
    for(let j=0;j<4;j++)ring(c,99+51*j,359+25*j,73,12,t*.37+.32*j,'#ecfaf4');
    c.save();c.globalAlpha=.39;c.drawImage(hills,-90-141*d,130,1255,196);c.restore();
    bank(c,t,ease(a.lip,a.reed,d),82);
    if(foot>0){
      c.save();c.globalAlpha=foot*ease(a.mirror-.09,a.rider,d);
      c.drawImage(rider,934-337*travel,67+2*sin(5*t),272,179);c.restore();
    }
    for(let j=0;j<4;j++)willow(c,963+14*j+42*travel,-5,131+40*seed(j),-36+17*cos(t*.72),.71,t+j);
    c.save();c.globalAlpha=.19;
    c.drawImage(green,-104*d,805,1112,255);c.restore();
    c.fillStyle=wash(c,786,1073,'#fff','#ffffff00','#ffffff00','#fff');c.fillRect(0,787,1000,298);
    p.clearRect(0,0,1000,301);p.save();p.translate(0,71);
    p.fillStyle=wash(p,0,226,'#b7d8cf','#dce8e2','#e8ece1','#bcc3af');p.fillRect(0,-71,1000,301);
    p.save();p.globalAlpha=.45;p.drawImage(green,-73*d,-93,1073,196);p.restore();
    shape(p,'M0 234Q275 172 489 181T1044 138V242H0Z',wash(p,136,229,'#ccd29c','#97a58d','#a5927a'));
    const dx=300-150*travel;
    p.drawImage(ducks,dx,126+2*cos(2*t),111,42);
    for(let j=0;j<3;j++)ring(p,dx+61+18*j,163-j*2,86,8,t*.4+.22*j,'#718c7b');
    const x=mix(632,347,travel),s=.71+.15*travel;
    dot(p,x+158,189,161*s,13,'#6c685544');
    p.save();p.translate(x,191+2*sin(3*t));p.rotate(.007*cos(3*t));p.scale(s,s);
    p.drawImage(rider,0,-246);p.restore();
    for(let j=0;j<6;j++)willow(p,979+21*j-23*travel,-10,128+64*seed(j+43),-53+20*sin(t),.89,t+2*j);
    p.save();p.translate(-15,-279);bank(p,t+.4,d,64);p.restore();
    p.restore();c.drawImage(ground.finish(),0,1070);
    c.fillStyle=paper;c.fillRect(0,0,1000,1372);
  };
}
