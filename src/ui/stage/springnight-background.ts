/**
 * 给《春夜喜雨》的卷末朗读页。远山、岸、灯船各自取自原画，夜色压低远岸时仍照得见水里的灯影。
 * 晓看才有湿花，花头的重量落在可弯曲的梗上，连着枝和萼一起低下去。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { cut, dot, leaf, liftPaper, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { glitter, ripples } from './upper-river.ts';
import { drizzle, verseWindow } from './verse-window.ts';

type Art = Extract<LandscapeDesign,{renderer:'springnight'}>['art'];
const { sin, cos, PI } = Math;

function flower(k:number) {
  const p=layer(185,178);p.translate(92,83);
  for(let j=0;j<17;j++){
    const r=j<8?1:j<13?.71:.46,phase=2.4*j+.72*k;
    p.save();p.rotate(phase);p.scale(r*(.84+.17*seed(j+1)),r);
    const path='M-1 5Q-48 -11 -34 -53Q-20 -84 1 -70Q14 -82 30 -62Q45 -30 -1 5Z';
    const hue=['#d45460','#dc7072','#ce4354','#eda098'][(j+k)%4];
    shape(p,path,wash(p,-74,-2,'#f6b3ab',hue,'#aa3045'),'#a8313833',1);
    for(let n=0;n<11;n++){
      const x=27*(2*seed(j*72+n)-1);
      stroke(p,'M0 -2Q'+x*.83+' -21 '+x+' '+(-32-34*seed(j+n*7)),'#78213720',.9);
    }
    p.restore();
  }
  for(let j=0;j<29;j++){
    const s=11+10*seed(j+k),x=s*cos(j*3.7),y=s*sin(j*3.7);
    stroke(p,'M0 6L'+x+' '+y,'#f8d496',.86);
    dot(p,x,y,1.1+seed(j),1.5,'#ffe2a4');
  }
  for(let j=0;j<18;j++){
    const r=30+31*seed(j+k),x=r*cos(j*5.4),y=r*sin(j*5.4),w=1.6+3*seed(7*j+3);
    dot(p,x+1,y+1,w,w*1.17,'#741f3354');
    dot(p,x,y,w,w,'#ffd6c378');dot(p,x-w*.4,y-w*.42,.38*w,.35*w,'#fff8dd');
  }
  return p.canvas;
}

function sprig(p:Pen,bloom:HTMLCanvasElement,t:number,load:number,phase:number){
  const bend=load*71+2.4*sin(t*.83+phase),y=-192+bend,x=183-13*load;
  stroke(p,'M-45 232Q-34 150 -31 47Q-28 -206 75 -247Q146 -275 '+x+' '+y,'#49533e',6.8);
  stroke(p,'M-41 232Q-27 120 -27 47Q-21 -177 52 -231Q95 -264 134 -243','#84935e',2.4);
  for(let j=0;j<9;j++){
    const x0=[-22,-11,-5,11,22,55,64,91,121][j],y0=[-58,-104,-133,-179,-198,-231,-239,-251,-249][j];
    leaf(p,x0,y0,69+37*seed(j+phase),39+19*seed(j+3),j%2?-.57+.046*sin(t+j):3.72+.064*sin(t+j),
      j%2?'#719057':'#4e7053');
  }
  p.save();p.translate(x,y);p.rotate(.4+.78*load);p.scale(1,1-.22*load);
  for(let j=0;j<4;j++)leaf(p,-26,0,82,24,2.2+.67*j,'#56754a');
  p.drawImage(bloom,-81,-76,185,178);p.restore();
  const u=(t*.33+phase)%1;
  if(load>.56){
    const fall=Math.max(0,u-.68);
    const r=3.1+2.1*sin(PI*u);
    dot(p,x-13,y+55+94*fall+1701*fall*fall,r,1.55*r,'#90afaab3');
    dot(p,x-14,y+53+94*fall+1701*fall*fall,1.36,1.72,'#faffff');
  }
}

export function createSpringnightPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_page:number){
  const frame=verseWindow(canvas),p=frame.p;
  const mist=liftPaper(cut(ink,0,0,675,240),34,253);
  const hills=liftPaper(cut(ink,0,376,675,251),98,250);
  const bank=liftPaper(cut(ink,0,578,675,336,'M0 336V278L74 259L143 241L224 205L295 197L319 146L272 93L314 37L460 11L494 74L542 53L576 4L675 0V336Z'),147,227);
  const skiff=liftPaper(cut(ink,133,619,114,73,'M0 55L37 49L55 6L71 7L65 47L113 48L105 64L60 69L22 69Z'),141,236);
  const blooms=[flower(1),flower(3),flower(6)];
  return (_read:number,t:number,d:number,_manual:boolean,_presence=1,foot=0)=>{
    const h=frame.start(foot),s=h/866;
    const wet=ease(0,a.arrival,d),drift=ease(a.arrival,a.dark,d),rain=ease(a.arrival,a.rain,d);
    const veil=ease(a.dark,a.night,d),dark=ease(a.damp,a.path,d),night=(.59*veil+.41*dark)*(1-ease(a.reflect,a.morning,d));
    const glow=ease(a.path,a.lamp,d)*(1-ease(a.reflect,a.morning,d));
    const pink=ease(a.reflect,a.wet,d),heavy=ease(a.wet,a.heavy,d);
    const river=h*.507+42*foot;
    p.fillStyle=wash(p,0,river,'#dde8e6','#edf2eb','#fffbef');p.fillRect(0,0,1000,944);
    p.save();p.globalAlpha=pink;
    p.fillStyle=wash(p,0,river,'#eedacf','#fae5cd','#fff5e1');p.fillRect(0,0,1000,907);p.restore();
    p.drawImage(mist,-66-68*drift+26*sin(t*.123),44+56*rain,1244,307*s);
    p.drawImage(hills,-71+18*wet-78*pink,river-206*s,1188,288*s);
    p.fillStyle=wash(p,river-41,river+397,'#e9f8f000','#8aaeb298','#75a2ac9c','#e6e9cf');
    p.fillRect(0,river-41,1000,954-river);
    ripples(p,t,1000,river,h-river+73,114,'#fffef0a6','#476b6d57');
    const y=river+87*s+2.7*sin(t*1.46),x=364+24*drift-109*pink+4*sin(.67*t),size=(1.08+.22*drift+.49*glow)*(.58+.42*s);
    p.save();p.translate(x,y);p.rotate(.025*sin(t*1.56));p.scale(size,size);p.drawImage(skiff,-57,-68);
    p.save();p.scale(1,-.34);p.globalAlpha=.31;p.drawImage(skiff,-57,-68);p.restore();p.restore();
    for(let j=0;j<21;j++){
      const py=river+(h-river)*seed(j+56);
      ring(p,seed(j)*1000,py,11+42*seed(j+4),3+4*seed(j+9),.81*t+seed(j*7),'#eff8f688');
    }
    const w=1076+172*drift+327*pink;
    p.drawImage(bank,-27-89*drift-302*pink,river-67*s+25*foot,w,w*.471*(.35+.65*s));
    if(night>0){
      p.save();p.globalAlpha=night;
      p.fillStyle=wash(p,107,h,'#627784ed','#263b50e8','#14293ad9','#0c2334e1');p.fillRect(0,0,1000,941);
      p.globalAlpha=night*.4;p.drawImage(mist,-156-68*drift+44*sin(t*.25),98,1322,374*s);p.restore();
    }
    if(night>0){
      // 江心只留桅杆、船舷和篷下的一点暖光，不给岸上的房子点灯。
      p.save();p.globalAlpha=.72*night;p.translate(x,y);
      p.rotate(.025*sin(t*1.56));p.scale(size,size);
      shape(p,'M-53 -9Q-12 -7 52 -12L34 -2Q-6 3 -41 -3Z','#122634');
      stroke(p,'M3 -6L5 -58M-12 -6L5 -51','#1a2c34',1.3);
      stroke(p,'M-8 -12Q-5 -22 17 -15L20 -10','#172d34',3);
      p.restore();
    }
    if(glow>0){
      const lx=x-16*size,ly=y-11*size,light=38*size*(1+.043*sin(3.9*t));
      p.save();p.globalAlpha=glow;
      const g=p.createRadialGradient(lx,ly,0,lx,ly,light);
      g.addColorStop(0,'#fff5b6');g.addColorStop(.16,'#ffbd55ae');g.addColorStop(.57,'#ffaa5138');g.addColorStop(1,'#ee994400');
      dot(p,lx,ly,light,light,g);dot(p,lx,ly,5.5,6.5,'#fff9cc');
      glitter(p,t,lx,y+2,13*size,81*s+18,'#ffde89');p.restore();
    }
    drizzle(p,t,(.29+.58*rain)*(1-.84*pink),-.026-.16*drift+.032*sin(t),night>.5?'#c8dee2':'#748b8d');
    if(pink>.06){
      const z=(.47+.54*s)*mix(.31,1,pink),dx=446*(1-pink);
      for(const [j,gx,gy,k] of [[0,118,h+2,.83],[1,896,h-14,-1.09],[2,655,h+9,-.73]]){
        p.save();p.globalAlpha=ease(.06,.74,pink);
        p.translate(gx-Math.sign(k)*dx,gy-65*s+17*(1-heavy)+139*(1-pink));
        p.scale(z*k,z*Math.abs(k));sprig(p,blooms[j],t,heavy,j*.37);p.restore();
      }
    }
    frame.finish();
  };
}
