/**
 * 《村居》原页。河堤取书上的孩子和柳树，纸鸢的线绑在原画举起的手上。
 * 镜头沿线抬升。柳梢、燕尾和绷紧的线都随同一阵东风摆动。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, mix, seed, shape, songbird, stroke, wash, willow, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer:'kite' }>['art'];
const { sin, cos, PI } = Math;

// 纸鸢两翼对称，面上的花纹跟竹骨一同倾侧，飘带另算。
function swallow() {
  const p = layer(490,390);
  p.translate(245,170); p.scale(2,2);
  p.lineJoin = p.lineCap = 'round';
  const black = '#2f4144', red = '#c6543b';
  for (const sign of [1,-1]) {
    p.save(); p.scale(sign,1);
    shape(p,'M0 -29Q52 -52 106 -67Q90 -6 27 12L60 86Q19 70 0 40Z',
      wash(p,-70,79,'#2f3f44','#356360','#28393b'),black,2);
    shape(p,'M7 -22Q65 -43 95 -58Q72 -12 18 1L5 27Z','#fff0c8',red,1.7);
    shape(p,'M8 -18Q63 -42 81 -46Q69 -14 29 -10Q21 -17 36 -23Q42 -25 40 -19Q58 -22 65 -34L9 -7Z','#499799');
    shape(p,'M2 12Q26 47 49 73Q19 63 0 30Z','#ecb346');
    shape(p,'M0 16Q12 47 36 59L0 40Z',red);
    for (let j=0;j<4;j++) dot(p,21+13*j,-10-j*j*.8,3.2,2.1,j===0?black:red,-.35);
    stroke(p,'M0 -15L106 -66M0 5L55 81','#f8cf958a',1.3);
    p.restore();
  }
  dot(p,0,-25,22,29,'#243336');
  dot(p,0,-18,19,21,red);
  dot(p,0,9,18,27,'#fff0c8',-.01);
  for(const x of [-10,10]) {
    dot(p,x,-31,8.3,9,'#f5bb51'); dot(p,x,-31,6.8,6,'#fff4d3');
    dot(p,x*.87,-33,3.8,3.8,black); dot(p,x*.87-1,-34,1.4,1.4,'#fff');
  }
  shape(p,'M-7 -20L0 -26L7 -20L0 -12Z','#f6bc4d',black);
  stroke(p,'M-16 -9Q0 3 16 -9M-14 -3Q0 7 14 -3',red,2);
  shape(p,'M0 4Q21 6 0 29Q-21 6 0 4Z','#38908a');
  dot(p,0,12,4,6,'#f6bf50');
  return p.canvas;
}

function ribbon(c: Pen, x: number, y: number, t: number, wind: number, hue: string) {
  const tail = new Path2D();
  tail.moveTo(x,y);
  for (let i=1;i<=18;i++) {
    const q=i/18;
    tail.lineTo(x+q*(25*wind+12+16*sin(9*q-3*t+x)),y+q*119+q*7*sin(q*5-4*t+x));
  }
  stroke(c,tail,hue,3.1);
}

export function createKitePainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  const c = brush(canvas), kite = swallow(), texture = grain(c);
  // 从原画两根线下方沿堤岸取景，把旧的纸鸢留在裁框外。
  const bank = liftPaper(cut(ink,0,0,715,911,'M0 332H446L460 681L534 672L596 662L642 567V394H715V911H0Z'),180,233);
  const sky = wash(c,0,1400,'#d8eae7','#f7f3ea','#f8f4ed','#d9e5d0');
  return (time: number,t: number,d: number,manual: boolean) => {
    const wind = .68*sin(1.37*t)+.31*cos(2.7*t);
    c.fillStyle=sky; c.fillRect(0,0,1000,1414);
    c.save();
    c.translate(-24*d,44*d);
    for (let i=0;i<26;i++) {
      const x=1120*seed(i)+10*sin(t*.16+i), y=116+seed(i+91)*750;
      dot(c,x,y,80+seed(i+44)*174,10+seed(i+28)*21,'#fffef535',-.06);
    }
    shape(c,'M0 904Q239 822 321 876Q502 841 586 886Q816 790 1060 885V1460H0Z',
      wash(c,827,1080,'#bdccbc94','#faf2de','#e0e0c4'));
    stroke(c,'M0 946Q387 883 1013 922M711 903L1016 912','#96aca040',2.8);
    c.restore();
    const s=mix(1.62,1.51,d), left=662-488*s, top=mix(1182,1225,d)-759*s;
    c.drawImage(bank,left,top,715*s,911*s);
    const startX=left+art.hand[0]*s, startY=top+art.hand[1]*s;
    // 远处的小鸢与手中另一根线相连。主鸢升高时两者的视差拉开。
    const x2=752-61*d+12*wind, y2=816+177*d+13*sin(t*1.54);
    stroke(c,'M'+(left+475*s)+' '+startY+' Q'+(712-48*d+wind*12)+' '+(y2+128)+' '+x2+' '+y2,'#7053449c',1.15);
    c.save(); c.translate(x2,y2); c.rotate(.2+wind*.11); c.scale(.2,.2);
    shape(c,'M0 -81L70 -13L0 90L-70 -13Z','#cd6d57','#60493f',6);
    shape(c,'M0 -81L-70 -13H0V90L70 -13H0Z','#f5dea4');
    ribbon(c,0,90,t,wind,'#b14737'); c.restore();
    const x=mix(824,852,d)+wind*18+7*sin(.87*t), y=mix(808,308,d)+13*cos(t*1.76);
    const line = new Path2D();
    line.moveTo(startX,startY);
    line.quadraticCurveTo((startX+x)*.5+30+wind*20,(startY+y)*.5+32,x,y);
    stroke(c,line,'#fff8df9e',3); stroke(c,line,'#685a4dcb',1.3);
    c.save(); c.translate(x,y); c.rotate(.14+.14*wind);
    const wing = mix(54,art.wings,d)/212;
    c.scale(wing,wing*(.94+sin(t*2.7)*.04));
    ribbon(c,-58,81,t,wind,'#bc664a'); ribbon(c,58,81,t+.2,wind,'#438b85');
    c.drawImage(kite,-122.5,-85,245,195);
    c.restore();
    c.save();
    c.translate(-60*d,-144+157*d);
    shape(c,'M-10 99Q92 156 375 60Q253 114 161 131L255 143L125 141L-10 151Z','#4c503cbb');
    for(let j=0;j<9;j++) {
      const w=wind*.79+.21*sin(t*1.43+j);
      willow(c,j*39,123-38*(j/9)**2,235+seed(j+2)*278,54+39*w-7*j,1.28+.37*seed(j),j+t);
    }
    c.restore();
    // 第一句先看莺从岸边飞向近柳，末句才追着纸鸢抬头。回滑可沿原路找莺。
    const flight=manual?ease(0,.4,d):ease(.94,2.12,time);
    const branch=236+129*d+6*wind, perch=200-35*d+5*wind;
    const twig=new Path2D();
    twig.moveTo(-4,branch-54); twig.quadraticCurveTo(102,branch+16,perch,branch);
    twig.lineTo(perch+34,branch-6);
    stroke(c,twig,'#626544dc',3.6);
    willow(c,perch+32,branch-6,94,15+15*wind,1.06,t);
    c.save();
    c.translate(mix(-60,perch,flight)+57*sin(flight*PI),mix(660,branch,flight)-92*sin(flight*PI)+9*sin(t*6)*(1-flight));
    c.rotate(-.37*sin(flight*PI));
    const scale=.78+.54*flight;
    c.scale(scale,scale);
    songbird(c,'warbler',t,1-ease(.84,1,flight)); c.restore();
    for(let i=0;i<13;i++) dot(c,(seed(i+21)*1020+22*t)%1050-25,
      376+seed(i+75)*624+24*sin(i+t),3.8,1.8,'#fbf9d8ce',t+i);
    c.fillStyle=texture; c.fillRect(0,0,1000,1414);
  };
}
