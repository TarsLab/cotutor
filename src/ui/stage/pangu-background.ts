/**
 * 《盘古开天地》沿用课本页眉的赭色纸纹和四个姿势。裂缝先透光，挥斧以后才有升与降。
 * 盘古站立时每一帧都以脚下的地和头顶的天定身高，倒下后同一条轮廓接到山河。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light, margin } from './scene-margin.ts';

type Art = Extract<LandscapeDesign,{renderer:'pangu'}>['art'];
type Figures = ReturnType<typeof figures>;
const { cos, sin, PI } = Math;
const inkTone='#50301e';

function figures(ink:HTMLImageElement) {
  const pose=(x:number,y:number,w:number,h:number,path?:string)=>liftPaper(cut(ink,x,y,w,h,path),59,141);
  const curled=pose(545,95,75,49);
  const kneel=pose(910,90,84,70,'M0 0H54L50 13 30 24 48 34 66 43 68 55 84 61 84 70H0Z');
  const axe=pose(931,96,76,35,'M0 2L44 9 61 16 76 14V35H52L33 26 0 16Z');
  const stand=pose(1091,65,105,100);
  const weary=pose(1276,84,80,81,'M0 0H78V59L65 66 72 81H0Z');
  return {curled,kneel,axe,stand,weary};
}

function spiral(c:Pen,x:number,y:number,w:number) {
  c.save(); c.translate(x,y); c.scale(w/140,w/140);
  stroke(c,'M-69 4Q-33 -4 -21 -3C-33 -21 -3 -30 4 -14C13 -29 36 -17 25 -6Q41 0 68 -2Q35 2 24 2C-4 2 2 -13 13 -11Q22 -8 13 -5','#815034ad',2.3);
  stroke(c,'M-43 8C-20 0 -11 13 5 5C-13 4 -14 -9 -8 -11Q0 -12 -3 -8','#a4643e9b',1.7);
  c.restore();
}

function chaos(c:Pen,b:Figures,a:Art,t:number,d:number) {
  const wake=ease(.092,a.crack,d), crack=ease(a.crack,a.axe-.019,d);
  const wield=ease(a.axe-.032,a.axe+.018,d), swing=ease(a.axe+.022,a.sky-.022,d);
  const burst=ease(a.sky-.031,a.sky+.039,d);
  c.save(); c.globalAlpha*=1-burst;
  c.translate(0,7); c.scale(.99+wake*.098+burst*.57,.9+wake*.062+burst*.48);
  c.rotate(.046*sin(.84*t)-.11+wake*.108);
  const egg='M-89 12C-93 -43 -65 -74 2 -72C64 -71 101 -27 94 21Q85 77 -17 69Q-83 63 -89 12Z';
  shape(c,egg,wash(c,-72,67,'#76421a','#9e5628','#cb8646','#573019'),inkTone,6);
  stroke(c,'M-142 -88Q-74 -62 -98 -15C-111 28 -86 74 -21 78Q109 90 106 -13 M-119 37Q-109 63 -69 75 M51 -70Q117 -55 115 -8Q126 -26 174 -29','#512d1fce',3.6);
  stroke(c,'M-169 68Q-150 43 -74 77Q35 108 93 55Q139 26 222 29M89 -61Q119 -24 200 -31','#6a3722a1',2.5);
  c.save(); c.clip(new Path2D(egg));
  light(c,-11,5,93,'#fae1b3a9','#d4884500');
  for(let i=0;i<60;i++) {
    const phi=seed(i)*6.28+t*.048, r=66+seed(i+5)*15;
    dot(c,cos(phi)*r,sin(phi)*r,1.52,1.52,'#f7cc864b');
  }
  c.save(); c.globalAlpha*=1-wield;
  c.rotate(wake*.72); c.translate(-3,4-wake*11);
  c.drawImage(b.curled,-57,-35,121,79); c.restore();
  if(crack>0) {
    const start='M31 -75L17 -56 27 -41 12 -21 22 -19 9 -6 27 9 14 32 23 49 2 72';
    c.save(); c.beginPath(); c.rect(-2,-76,74,153*crack); c.clip();
    stroke(c,start,'#ffba42be',6+burst*7);
    stroke(c,start,'#fff6bb',1.8+burst*5); c.restore();
    light(c,21,-56+51*crack,102*crack+.5,'#fff9b581','#ffc76900');
  }
  c.restore();
  if (wield>0) {
    c.save(); c.globalAlpha*=wield;
    c.translate(0,18); c.scale(.8,.76);
    c.drawImage(b.kneel,-55,-46,124,103);
    c.translate(-17,-29);
    c.rotate(-1.43*ease(.03,1,wield)+1.56*swing);
    c.drawImage(b.axe,-4,-8,95,44); c.restore();
  }
  c.restore();
  if (burst>0 && burst<1) {
    c.save(); c.globalAlpha*=sin(burst*PI);
    for(let k=0;k<27;k++) {
      const theta=seed(k)*6.28, radius=66+burst*(92+seed(2*k+5)*116);
      c.save(); c.translate(cos(theta)*radius,sin(theta)*radius*.76);
      c.rotate(k+burst*5); shape(c,'M0 -6L13 -5 3 14 -6 2Z',k%2?'#74361d':'#b56b2d');
      c.restore();
    }
    c.restore();
  }
}

function mountains(c:Pen,x:number,t:number,d:number,a:Art) {
  const rise=ease(a.hill-.008,a.hill+.022,d), river=ease(a.hill+.022,a.hill+.045,d);
  const woods=ease(a.hill+.046,a.hill+.064,d), rain=ease(a.hill+.064,.995,d);
  if (rise<=0) return;
  c.save(); c.globalAlpha*=rise;
  for (let j=0;j<3;j++) {
    const width=224-j*24;
    for(let k=-6;k<=5;k++){
      const u=x+width*k+44*j-(d-a.hill)*121*j;
      const y=224+j*14, h=(74+83*seed(37*k+29*j)+16*sin(k))*rise*(1-j*.21);
      const top=u+38*cos(j+k), color=['#d59348','#b16a36','#784526'][j];
      shape(c,`M${u-width} ${y}Q${u-83} ${y-.32*h} ${u-39} ${y-.58*h}
        L${top} ${y-h} Q${u+47} ${y-.53*h} ${u+105} ${y-.38*h} L${u+width} ${y}Z`,
        wash(c,y-h,y,color,'#ebbf77'),color,1.8);
      if (h>15) for(let i=0;i<5;i++) {
        stroke(c,`M${top+i*5-2} ${y-h+i*7+6}q1 17 ${37+i*6} ${h*.46}`,'#ffe49b70',1.35);
      }
      if (woods>0) for(let i=0;i<6;i++) {
        const p=u+23*i, v=y-.17*h-17*seed(i+k);
        c.save(); c.translate(p,v); c.scale(.88,.98*woods);
        shape(c,'M0 -19L-9 -6 -4 -7 -12 4 -1 0 0 9 2 0 12 4 5 -7 10 -6Z','#594925');
        c.restore();
      }
    }
  }
  if (river>0) {
    c.save(); c.translate(x-15,173); c.globalAlpha*=river;
    shape(c,'M0 0Q-96 23 -3 38Q77 47 19 60Q-97 68 -150 103H71Q78 85 149 64Q196 34 41 31Q-64 28 0 0Z',
      '#ffe4a0','#865130',2.1);
    for(let i=0;i<21;i++) {
      const v=(t*.39+seed(i))%1;
      dot(c,seed(i+3)*92-23+50*sin(4*v),49+45*v,9+21*v,.86,'#ba753e',-.14);
    }
    c.restore();
  }
  if (rain>0) {
    c.globalAlpha*=rain;
    for(let k=0;k<110;k++) {
      const u=seed(k)*1050, y=47+((t*.92+seed(k+3))%1)*194;
      stroke(c,`M${u} ${y}l-3 9`,'#ffefb2cb',1.59);
    }
  }
  c.restore();
}

export function createPanguPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), b=figures(ink);
  const paper=paperWash(1414,'#ecd294','#fff8e7','#fffdf4','#fffef9','#f8eabe');
  const scroll=layer(1100,298), p=scroll, grit=grain(p), detail=margin(588,355,.73);
  const scene=(t:number,d:number)=>{
    const sky=ease(a.sky,a.earth,d), ground=ease(a.earth,a.hold-.024,d);
    const stand=ease(a.earth+.036,a.hold,d), tall=ease(a.hold,a.fall,d);
    const bow=ease(a.fall,a.fall+.03,d), fall=ease(a.fall+.032,a.cloud,d);
    const skyY=139-24*sky-19*tall, floor=164+32*ground+46*tall;
    const cloud=ease(a.cloud-.004,a.sun-.015,d), sun=ease(a.sun-.012,a.sun+.012,d), moon=ease(a.moon-.016,a.moon+.006,d);
    const after=ease(a.sky-.023,a.sky+.037,d);
    const x=(page?567:815)+14*sin(4*d);
    p.fillStyle='#f8e4b2'; p.fillRect(0,0,1100,298);
    p.drawImage(ink,0,0,472,a.height,0,0,580,298);
    p.save(); p.translate(1100,0); p.scale(-1,1);
    p.drawImage(ink,0,0,446,a.height,0,0,520,298); p.restore();
    light(p,x,126,290,'#ffeeb6aa','#ffdb7500');
    if(after<1) {
      p.save(); p.translate(x,156);
      chaos(p,b,a,t,d); p.restore();
    }
    if(after>0) {
      p.save(); p.globalAlpha=after;
      p.fillStyle=wash(p,skyY,floor,'#a7b6a8','#fae2a6','#fae4ae');
      p.fillRect(0,skyY,1100,floor-skyY);
      if (moon>0) {
        // “给夜晚带来光明”时，右半边天渐暗。留出两座山峰之间的月牙。
        const night=p.createLinearGradient(x-60,skyY,x+244,skyY+56);
        night.addColorStop(0,'#62758c00'); night.addColorStop(.72,'#465d7d'); night.addColorStop(1,'#364052');
        p.save(); p.globalAlpha*=moon;
        p.fillStyle=night; p.fillRect(0,skyY,1100,floor-skyY);
        for(let j=0;j<45;j++) {
          const u=x+69+seed(j+7)*490, v=skyY+seed(j+709)*(floor-skyY);
          dot(p,u,v,1.2,1.2,'#ffeda8bb');
        }
        p.restore();
      }
      stroke(p,`M0 ${skyY+3}Q${x} ${skyY-3} 1100 ${skyY}`,'#9e6846',2.5);
      for(let j=0;j<9;j++) spiral(p,(182*j+10*t)%1580-146,skyY+8+sin(j)*9,103+seed(j+7)*63);
      p.fillStyle=wash(p,floor,297,'#bc783d','#eabe69','#f7da95'); p.fillRect(0,floor,1100,298-floor);
      stroke(p,`M0 ${floor+5}Q${x} ${floor-2} 1100 ${floor+3}`,inkTone,3);
      for(let i=0;i<36;i++) {
        const u=seed(7*i+1)*1071, h=297-floor;
        stroke(p,`M${u} ${floor+9}q12 ${h*.28} ${(u-x)*.32} ${h}`,'#874b3694',1.5);
      }
      p.save(); p.translate(x,floor); p.globalAlpha*=1-ease(a.cloud,a.hill,d);
      const h=floor-skyY;
      if(stand<.55) {
        p.save(); p.globalAlpha*=1-ease(.02,.55,stand); p.scale(Math.min(1,h/102),Math.min(1,h/102));
        p.drawImage(b.kneel,-61,-102,124,102); p.drawImage(b.axe,-27,-92,104,48); p.restore();
      }
      if (stand>.37 && bow<1) {
        p.save(); p.globalAlpha*=ease(.37,.96,stand)*(1-bow);
        p.rotate(-.16*bow);
        p.drawImage(b.stand,-h*.578,-h,h*1.05,h); p.restore();
      }
      if (bow>0) {
        p.save(); p.globalAlpha*=bow;
        p.translate(-46*fall,16*fall); p.rotate(-fall*1.02);
        p.drawImage(b.weary,-76,-159,157,159); p.restore();
      }
      p.restore();
      if (cloud>0) {
        for(let j=0;j<4;j++) spiral(p,x+(j%2?1:-1)*(166+275*cloud+31*sin(t*.77+j)),93+j*12,136*cloud);
      }
      if (sun>0) {
        light(p,x-183,127,104*sun,'#fff3c3','#ffdf7700');
        dot(p,x-183,149-24*sun,34*sun,34*sun,'#da5a25');
        dot(p,x-183,149-24*sun,28*sun,28*sun,'#ee792b');
      }
      if (moon>0) {
        const u=x+(page?134:99), v=158-31*moon;
        light(p,u,v,71*moon,'#ffecd45b','#ffdf7700');
        p.save(); p.translate(u,v); p.scale(moon,moon); p.rotate(.37);
        shape(p,'M-11-27A29 29 0 1 1-13 26C17 18 18-18-11-27Z','#fffadd');
        p.restore();
      }
      mountains(p,x,t,d,a);
      p.restore();
    }
    p.fillStyle=grit; p.fillRect(0,0,1100,298);
    p.save(); p.globalCompositeOperation='destination-in';
    p.fillStyle=wash(p,163,297,'#fff','#fffffff7','#ffffffa6','#fff0'); p.fillRect(0,0,1100,298);
    if(!page) {
      p.globalCompositeOperation='destination-out';
      p.save(); p.translate(482,121); p.scale(2.21,1);
      light(p,0,0,143,'#000000ff','#00000000'); p.restore();
    }
    p.restore();
  };
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.drawImage(paper,0,0,1000,1414);
    scene(t,d);
    c.globalAlpha=presence;
    c.drawImage(scroll.canvas,-27,0);
    c.globalAlpha=1;
    if (page) {
      c.fillStyle=wash(c,363,571,'#ffffff00','#fff'); c.fillRect(0,363,1000,235);
    } else {
      c.save(); c.globalAlpha=.21;
      for(let k=0;k<14;k++) spiral(c,seed(k+3)*1000+16*sin(.75*t+k),356+879*seed(k),75+71*seed(k+6));
      c.restore();
      if(foot>0) {
        c.save(); c.globalAlpha=foot*presence;
        c.translate(0,1342); c.scale(1,-1);
        c.drawImage(ink,0,0,472,232,0,0,1000,206);
        c.fillStyle=wash(c,0,206,'#fff0dc5e','#fff4ddf1','#fff9e9'); c.fillRect(0,0,1000,208);
        c.restore();
        c.save(); c.globalAlpha=foot*presence;
        detail.pen.clearRect(0,0,588,355);
        detail.pen.drawImage(scroll.canvas,509,0,589,298,0,22,588,298);
        c.drawImage(detail.finish(),697,1209,302,165);
        c.restore();
      }
    }
  };
}
