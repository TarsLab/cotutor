/**
 * 《动物儿歌》按半空、花间、土里、地上、池中和房前走一圈。高处的翅膀、地面和土洞各有自己的景深。
 * 蛛网按经线和螺旋丝逐段接上，蜘蛛停在正在结的那一段。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { bloom, lily, dragonfly, ripple } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'insectyard'}>['art'];
const { sin, cos, PI }=Math;

export function yardView(a:Art,d:number){
  const wing=ease(a.high,a.skim,d),soil=ease(a.flowers,a.dig,d),ants=ease(a.burrow,a.row,d);
  return {wing,soil,ants,hide:ease(a.skim,a.flowers,d),worm:ease(a.flowers,a.burrow,d),
    pond:ease(a.row,a.pond,d),swim:ease(a.pond-.05,a.tail,d),roof:ease(a.tail,a.thread,d),web:ease(a.thread-.017,a.web,d)};
}

function weave(p:Pen,z:number,t:number){
  p.save();p.scale(1,.94);
  const spot=(j:number,u:number)=>[116*cos(j*PI/6)*u,133*sin(j*PI/6)*u];
  for(let j=0;j<12;j++){
    const [x,y]=spot(j,1);
    stroke(p,'M0 0L'+x+' '+y,'#84644ca8',1.31);
  }
  const n=5+51*z;
  const line=new Path2D();line.moveTo(0,0);
  let x=0,y=0;
  for(let j=1;j<=Math.ceil(n);j++){
    const u=Math.min(1,n-j+1),[a,b]=spot(j,(j+2)/58);
    const dx=x,dy=y;
    x+=(a-x)*u;y+=(b-y)*u;
    line.quadraticCurveTo((x+dx)*.44,(y+dy)*.44,x,y);
  }
  stroke(p,line,'#805739cc',1.74);p.translate(x,y);p.rotate(t*.14);
  for(const side of [1,-1])for(let j=0;j<4;j++){
    const sway=sin(t*11+j*7);
    stroke(p,'M0 0Q'+side*(26+2*sway)+' '+(j*14-30)+' '+side*(22+4*sway)+' '+(18*j-18),'#573924',2.58);
  }
  dot(p,0,4,15,17,'#4a3125');dot(p,0,-11,10,9,'#624030');
  for(const k of [-1,1])dot(p,k*4,-14,1.8,2,'#fff7ca');
  p.restore();
}

function swimmer(p:Pen,t:number){
  const beat=sin(9*t),tail=sin(9*t-.97);
  const fin=new Path2D();fin.moveTo(-7,-5);
  fin.quadraticCurveTo(-21,4+12*beat,-51,13*tail);
  fin.quadraticCurveTo(-31,19*beat,-5,5);fin.closePath();
  p.fillStyle='#203e48';p.fill(fin);
  dot(p,0,0,15,11,'#233440');dot(p,7,-4,2.5,2.6,'#cde3dd');
}

export function createInsectyardPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fefefe','#fffefa','#fbf7df'),dust=grain(p);
  const garden=liftPaper(cut(ink,0,525,328,301,'M0 0H132L84 111L133 153L199 99H328L325 221L206 278L195 301H0Z'),205,250);
  const bank=liftPaper(cut(ink,490,719,209,165,'M0 0H209V165H122L97 100L53 76L0 75Z'));
  const tile=cut(ink,0,41,191,105,'M0 0H110L191 67L0 101Z');
  const butterfly=liftPaper(cut(ink,97,598,81,71),198,246);
  const soil=layer(1200,579);
  soil.fillStyle=wash(soil,0,452,'#b88849','#d5a658','#d8ad71');soil.fillRect(0,0,1200,579);
  for(let j=0;j<1255;j++)dot(soil,1200*seed(j+11),461*seed(j),1+5*seed(j+1),1+3*seed(j+7),j%3?'#fff0c732':'#69331324',2*j);
  const tunnel='M203 -20Q171 51 234 96Q298 155 254 201C299 247 386 106 502 147Q654 237 722 152Q840 81 1011 193';
  soil.lineJoin=soil.lineCap='round';
  stroke(soil,tunnel,'#7d542d',87);stroke(soil,tunnel,'#f7dbab',80);
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    const q=yardView(a,d),base=1118-114*fold-99*q.soil+40*q.ants+181*q.roof;
    p.drawImage(paper,0,0,1000,1414);
    bloom(p,505,base-132,768,285,'#cfeada');
    p.drawImage(bank,747-806*q.pond,base-197+11*fold,245,211);
    p.save();p.translate(251-92*q.wing,252+398*q.wing+59*sin(t*1.7));
    p.scale(1.42,1.42);p.globalAlpha=1-q.hide;dragonfly(p,t,1,1,false);p.restore();
    const g=1.25+.32*q.hide;
    p.save();p.globalAlpha=q.hide*(1-q.soil);p.translate(217+48*sin(2*t)-48*q.hide,base-352-91*(1-q.hide)+39*cos(4*t));
    p.rotate(.31*sin(t*3));p.scale(.87+.47*sin(t*11),1.29);p.drawImage(butterfly,-40,-35);p.restore();
    p.drawImage(garden,-103-65*q.soil-87*q.roof,base-283*g+119*q.roof,268*g,298*g);
    p.save();p.translate(-34-76*q.ants-611*q.pond,base);p.scale(1,1-.42*fold);
    p.drawImage(soil.canvas,0,0);
    if(fold>.1){p.fillStyle='#d8ad71';p.fillRect(0,578,1200,571);}
    for(let j=21;j>=0;j--){
      const u=473-122*q.worm+15*sin(t*2.4)+j*(7.2-.69*cos(2.4*t));
      const y=165-27*cos((u-431)*.019)+4*sin(t*4+j*.29);
      dot(p,u,y,12,13,j%2?'#e36728':'#ef8033');
      if(!j)dot(p,u-5,y-3,2.6,2.4,'#813521');
    }
    p.restore();
    p.save();p.globalAlpha=(.37+.63*q.ants)*(1-q.pond);
    for(let j=0;j<5;j++){
      const x=278+149*j-168*q.ants-29*sin(t*.9);
      p.save();p.translate(x,base-50+2.6*sin(12*t+j));p.rotate(.033*sin(t*12));
      for(const k of [-1,0,1])for(const dir of [1,-1]){
        const s=k*13+8,f=s+dir*18+9*sin(t*12+k+j);
        stroke(p,'M'+s+' 17L'+f+' 29L'+(f+4*k)+' 49h-6','#58432c',3);
      }
      dot(p,28,14,19,14,'#634537',.16);dot(p,31,10,8,4,'#806153',.14);
      dot(p,4,13,11,9,'#77503a');dot(p,-13,2,15,14,'#6d4936');
      stroke(p,'M-19 -10Q-23 -31 -34 -31M-9 -9Q-7 -29 -16 -34','#52372a',2.39);
      dot(p,-18,-2,6,6,'#fffee7');dot(p,-21,-3,3,3,'#281718');
      p.save();p.translate(-32,14+2*sin(t*10+j));
      if(j===3)leaf(p,0,0,44,23,-2.57,'#b4b944');
      else dot(p,-8,2,18,12,'#fff5b8',-.57);
      p.restore();
      stroke(p,'M-2 8L-8 21L-29 19','#58432c',3.6);p.restore();
    }
    p.restore();
    if(q.pond>0){
      p.save();p.translate(1087-836*q.pond,base-46);
      shape(p,'M0 0Q63 -71 431 -82L881 -129V618H-59Q44 243 0 0Z',wash(p,-104,312,'#b2e8e5','#6ec6c5','#4eacb9'));
      lily(p,601,-46,119,39,-.166);lily(p,145,186,96,34,.31);
      // 抬头看屋檐时，蝌蚪游到右岸，身体和尾巴都避开左下角的小字。
      const width=244-125*q.roof;
      for(let j=0;j<6;j++){
        const f=j*1.87+.63*t+q.swim*2.1;
        const u=385+130*q.roof+width*sin(f),v=104+96*cos(f)+33*sin(j);
        p.save();p.translate(u,v);p.rotate(Math.atan2(-96*sin(f),width*cos(f)));p.scale(1.38,1.38);
        swimmer(p,t+.31*j);p.restore();ripple(p,u,v+7,57,15,(.55*t+j*.41)%1);
      }
      p.restore();
    }
    // 横屏滚到末句时，檐下的网也要落到工具栏下方，整张网留在注音左边。
    const ty=92+672*q.roof,tx=-47+80*q.roof;
    p.save();p.translate(109+tx,ty+248);p.scale(.67+.31*q.roof,.67+.31*q.roof);
    weave(p,q.web,t);p.restore();
    p.drawImage(tile,tx-41,ty-37*q.roof,291,164);
    p.fillStyle=dust;p.globalAlpha=.61;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
