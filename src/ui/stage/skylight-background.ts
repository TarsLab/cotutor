/**
 * 《天窗》以原图的四个窗角定位玻璃。窗内只给一粒星、一朵云和一道掠影；
 * 写到想象才让风、云和群星越过房梁。横滑停在黑影处能看清它，时间不会重放它。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, paperWash, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light, margin } from './scene-margin.ts';
import { softEdge } from './scene-edge.ts';

type Art = Extract<LandscapeDesign,{renderer:'skylight'}>['art'];
const { sin, cos, PI }=Math;

function glimmer(c:Pen,x:number,y:number,r:number) {
  c.save(); c.translate(x,y); c.scale(r,r);
  light(c,0,0,5,'#fff8d999','#ffe29000');
  shape(c,'M0 -1.5Q.13 -.13 1 0Q.13 .14 0 1.58Q-.13 .14 -1 0Q-.13 -.14 0 -1.5','#fffbe5');
  dot(c,0,0,.33,.33,'#fff');
  c.restore();
}

// 雨线在玻璃外，水珠黏住、汇合再滑行。由窗面法线反出的亮边和水珠一起动。
function drops(c:Pen,t:number,rain:number) {
  c.save(); c.globalAlpha=rain;
  for(let k=0;k<51;k++) {
    const v=(seed(73*k)+t*(.68+.27*seed(k)))%1;
    const x=seed(k+225)*205-3*v, y=v*153-11;
    stroke(c,'M'+x+' '+y+'l-3 15','#e7f8ff70',.75+seed(k+12));
  }
  for(let i=0;i<48;i++) {
    const u=(t*(.33+seed(i+341)*.16)+seed(3*i))%1;
    const x=194*seed(i+28)+4+sin(i+1.6*u), y=124*seed(i+81)+27*ease(.38,.84,u);
    const r=(1+seed(i*3+7)*2.7)*ease(0,.12,u)*(1-ease(.76,1,u));
    if(r<.18) continue;
    if(i%4===0) ring(c,x,y,16,10,u*1.29,'#f9fdffc7');
    dot(c,x,y,r,r*(1.24+.76*sin(u*PI)), '#14344e8c',.13);
    dot(c,x-.12*r,y-r*.34,r*.94,r*1.32,'#ecf9ff90');
    dot(c,x-r*.3,y-r*.72,r*.38,r*.59,'#fff');
    dot(c,x+r*.34,y+r*.76,r*.42,r*.25,'#5d839d');
  }
  c.restore();
}

function sky(c:Pen,a:Art,t:number,d:number,night:number,flash:number) {
  const rain=ease(a.shut+.043,a.rain,d)*(1-ease(a.storm,a.night,d));
  const star=ease(a.night,a.star,d);
  c.save();
  // 教材原图的窗沿上边约从 (244,56) 到 (344,85)，下边到 (188,134)。
  c.transform(.506,.145,-.445,.612,244,56);
  c.beginPath(); c.rect(-2,-2,204,130); c.clip();
  c.fillStyle=wash(c,-4,128,'#709fc3','#abe2f4','#fff8d7'); c.fillRect(-2,-2,204,130);
  if(rain>0) {
    c.globalAlpha=rain; c.fillStyle=wash(c,0,126,'#36465b','#6d879d','#9aacb8');
    c.fillRect(-2,-2,204,130); c.globalAlpha=1;
    drops(c,t,rain);
  }
  if(flash>0) {
    c.globalAlpha=flash;
    light(c,111,51,113,'#feffffec','#b4d5fd38');
    shape(c,'M42 -9L116 47L91 50L156 91L128 60L178 84L106 38L123 38Z','#fffce6');
    stroke(c,'M83 22L76 32L56 31L25 52','#fbffffbd',1.62);
    c.globalAlpha=1;
  }
  if(night>0) {
    c.globalAlpha=night; c.fillStyle=wash(c,-2,130,'#10234b','#355c9a','#9288bb'); c.fillRect(-2,-2,204,130);
    c.globalAlpha=star;
    glimmer(c,116,41,7+1.24*sin(t*2));
    const cloud=ease(a.star,a.cloud-.048,d);
    c.globalAlpha=.85*cloud;
    c.save(); c.translate(242-141*cloud+6*sin(.44*t),91);
    shape(c,'M-98 24Q-95 8 -69 6C-64 -13 -48 -13 -34 -5Q-19 -39 14 -13Q33 -21 43 -1Q57 -9 75 12Q84 12 93 29Z',
      wash(c,-27,26,'#fff8e7','#d9d6f5cc','#d9d4ef36'));
    c.restore();
    // 一条连在一起的影。形状里不加耳朵、眼睛或鸟嘴。
    const u=ease(a.shadow-.036,a.shadow+.034,d);
    if(u>0 && u<1) {
      c.save(); c.translate(-73+u*351,41+16*cos(u*4)); c.rotate(-.24);
      c.scale(1,.82+sin(6*PI*u)*.27);
      shape(c,'M-71 -8Q-26 -9 -6 1Q3 -8 7 2Q21 -10 66 -15Q31 -4 14 14L0 11L-14 16Q-34 1 -71 -8','#152034ef');
      c.restore();
    }
    c.globalAlpha=1;
  }
  c.fillStyle=wash(c,0,24,'#10192d73','#10192d00'); c.fillRect(-2,-2,204,25);
  c.restore();
}

function shutters() {
  const wall=layer(176,204);
  wall.fillStyle=wash(wall,0,184,'#8db6ca','#e7d997','#6d9658'); wall.fillRect(0,0,176,204);
  light(wall,93,78,78,'#ffffef','#fff4c300');
  const wood=layer(98,204);
  wood.fillStyle=wash(wood,0,204,'#4e3527','#846448','#423027'); wood.fillRect(0,0,98,204);
  for(let i=0;i<139;i++) {
    const x=98*seed(i*7);
    stroke(wood,'M'+x+' 0q'+(9*seed(i)-5)+' 93 -1 204',i%4?'#fbbf7836':'#1e182463',.7);
  }
  for(const x of [2,32,66,96]) stroke(wood,'M'+x+' 0v204','#342425',2);
  for(const y of [29,165]) {
    wood.fillStyle='#594231'; wood.fillRect(0,y,98,9);
    for(let j=0;j<3;j++) dot(wood,14+j*33,y+4,2,2,'#241f20');
  }
  return (c:Pen,closed:number) => {
    c.save(); c.transform(.74,-.06,.01,.72,609,108);
    c.drawImage(wall.canvas,0,0);
    for(let j=0;j<2;j++) {
      c.save(); c.translate(176*j,0);
      const s=.07+.83*closed;
      c.transform(j?-s:s,.16*(1-closed),0,1,0,0);
      c.drawImage(wood.canvas,0,0); c.restore();
    }
    stroke(c,'M0 209V-6H179V202','#3b3029',11);
    stroke(c,'M-3 205H190','#c19060',6);
    c.restore();
  };
}

export function createSkylightPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), room=cut(ink,0,0,714,342), clouds=cut(ink,0,342,729,233);
  const day=paperWash(1414,'#cfcbbe','#fbf3df','#f8efda','#e0c8a7');
  const late=paperWash(1414,'#7894b5','#e0edfa','#f0eefc','#c6d3ee');
  const door=shutters(), lens=margin(521,242,.61), upper=softEdge(1071,472,
    [[0,1],[.6,1],[.77,.79],[.905,.23],[1,0]]);
  if(!page) upper.reserve(564,367,341,141,.18,.45);
  const p=upper.pen, grainy=grain(p);
  p.scale(1.5,1.5);
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0) => {
    const shut=ease(.094,a.shut,d), night=ease(a.storm+.007,a.night,d);
    const flash=ease(a.flash-.032,a.flash,d)*(1-ease(a.flash,a.flash+.025,d));
    const storm=ease(a.flash+.022,a.storm,d)*(1-night);
    const dream=ease(a.cloud-.044,a.cloud,d)*(1-.73*ease(a.cloud,a.shadow-.027,d))+.72*ease(a.shadow+.066,1,d);
    const pull=ease(0,.067,d), close=ease(a.shut,a.rain,d);
    c.drawImage(day,0,0,1000,1414);
    c.globalAlpha=night; c.drawImage(late,0,0,1000,1414); c.globalAlpha=1;
    if(!presence) return;
    p.clearRect(0,0,714,315);
    p.save();
    const zoom=1.02+.09*pull+.14*close;
    p.translate(267,113); p.scale(zoom,zoom); p.translate(-267,-113);
    p.drawImage(room,0,0);
    if(!page) door(p,shut);
    p.fillStyle='rgba(16,19,41,'+(.29*shut+.31*night+.12*storm)+')'; p.fillRect(-1,-1,718,320);
    sky(p,a,t,d,night,flash);
    const shaft=(1-.84*shut)*.44+.29*flash+.18*night;
    p.globalAlpha=shaft;
    shape(p,'M188 134L290 164L433 322L209 322Z',wash(p,137,317,'#fffbdf86','#fff7da00'));
    for(let k=0;k<27;k++) {
      const y=(seed(k*13)+.052*t)%1;
      dot(p,201+91*seed(k)+y*68,141+166*y,1.42,.86,'#fffef6dc');
    }
    p.restore();
    // 先把星和云留在玻璃内。想到许多景物才显出原页的整片天空。
    if(dream>0) {
      p.globalAlpha=dream*.46;
      p.drawImage(clouds,-20+13*sin(.19*t),-16,766,331);
      p.fillStyle=wash(p,0,258,'#18357db8','#524f8919');
      p.fillRect(0,0,714,280);
      p.globalAlpha=dream*.81;
      for(let i=1;i<=78;i++) {
        const x=716*seed(i), y=229*seed(i+116);
        if(x>139 && x<358 && y>41 && y<169) continue;
        glimmer(p,x,y,(i%7?.98:2.7)*(1.38+.52*cos(i+1.6*t)));
      }
      p.globalAlpha=1;
      p.save(); p.translate(267,113); p.scale(zoom,zoom); p.translate(-267,-113);
      stroke(p,'M181 137L242 52L352 83L289 168Z','#453735a9',6);
      stroke(p,'M182 137L289 168L351 85','#ddbd9296',2.3);
      sky(p,a,t,d,night,flash); p.restore();
    }
    if(storm>0) {
      p.globalAlpha=storm;
      p.fillStyle=wash(p,0,316,'#233343ab','#3f50771b'); p.fillRect(0,0,715,317);
      const wind=new Path2D();
      for(let i=0;i<113;i++) {
        const x=(seed(17*i)+.37*t)%1, y=(seed(53*i)+.62*t)%1;
        wind.moveTo(780*x-22,386*y-58); wind.lineTo(780*x+9,386*y-17);
      }
      stroke(p,wind,'#dbeafe74',1.22); p.globalAlpha=1;
    }
    p.fillStyle=grainy; p.fillRect(0,0,714,316);
    // 页眉滚出屏幕时，用注脚的空处接过同一个窗孔，旁批的文字与气泡始终在 PDF 层。
    if(foot>.001) {
      const m=lens.pen;
      m.clearRect(0,0,521,242); m.drawImage(p.canvas,178,0,457,317,0,0,521,242);
      c.globalAlpha=presence*foot;
      if(page) c.drawImage(lens.finish(),411,1187,534,176);
      else c.drawImage(lens.finish(),454,1164,562,204);
      c.globalAlpha=1;
    }
    const top=upper.finish();
    c.globalAlpha=presence;
    if(page) {
      c.drawImage(top,92,14,889,458,0,0,1000,315);
    } else c.drawImage(top,0,0,1000,461);
    c.globalAlpha=1;
    if(night+storm<.01 && d<a.shut) return;
    const power=night*dream+.55*storm;
    c.globalAlpha=power*.76;
    for(let i=0;i<61;i++) {
      const x=i%2 ? 10+65*seed(i) : 925+78*seed(i);
      const y=224+1101*seed(i+333);
      if(storm>0) stroke(c,'M'+x+' '+(y+49*((.94*t+seed(i))%1))+'l14 22','#627eaf77',1.74);
      else glimmer(c,x+3*sin(i+t),y,3+4.7*seed(i+23)+sin(i+1.87*t));
    }
    c.globalAlpha=1;
  };
}
