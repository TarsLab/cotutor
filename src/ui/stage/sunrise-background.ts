/**
 * 《海上日出》在一条不动的海平线上分开“红”和“亮”。两处“有时”各有一段光路，
 * 薄云遮日，光落在水上。厚云先勾出金边，再把红紫色接到云层上。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, dot, grain, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light } from './scene-margin.ts';
import { morning, seaLine, shortView, swells } from './sunrise-sea.ts';

type Art = Extract<LandscapeDesign,{renderer:'sunrise'}>['art'];
const { sin, cos, PI }=Math;

function cloud(color:string[]) {
  const c=layer(864,264);
  for(let j=0;j<94;j++) {
    const x=92+685*seed(j), height=15+65*sin((x-85)*PI/712), y=151+height*(seed(119+j)-.87);
    const w=38+63*seed(j+550), h=22+36*seed(11*j+2);
    c.globalAlpha=.57;
    dot(c,x,y,w,h,wash(c,y-h,y+h,...color));
    for(let k=0;k<15;k++){
      const phase=k*1.67, u=sin(phase), v=cos(phase);
      c.globalAlpha=.19+.32*seed(11*k+j);
      dot(c,x+u*.95*w,y+.94*h*v,6+seed(j+k)*21,5+12*seed(j+k+66),v<-.35 ? color[0] : color[1]);
    }
  }
  c.globalAlpha=1; c.globalCompositeOperation='source-atop';
  c.fillStyle=grain(c); c.fillRect(0,0,864,264);
  return c.canvas;
}

function bank() {
  const pale=cloud(['#fffbe3','#f4ded3','#c48481']), dark=cloud(['#473d51','#363544','#604764']);
  const copper=cloud(['#ffba77','#cc6670','#714e86']);
  const rim=layer(dark.width,dark.height);
  rim.drawImage(dark,0,0); rim.globalCompositeOperation='source-in';
  rim.fillStyle='#fff7ac'; rim.fillRect(0,0,864,264);
  return (c:Pen,x:number,y:number,t:number,thin:number,thick:number,gold:number,red:number) => {
    c.save();
    const wind=6*sin(t*.18);
    if(thin>0) {
      c.save(); c.globalAlpha*=thin;
      c.drawImage(pale,x-143+wind,y-111,466,205);
      c.drawImage(pale,x-239+wind*.5,y-64,337,118);
      c.restore();
    }
    if(thick>0) {
      c.save(); c.translate(x+wind-269,y-107);
      c.globalAlpha*=thick;
      if(gold>0) {
        c.save(); c.globalAlpha*=gold;
        c.drawImage(rim.canvas,-1,-5,552,199);
        c.restore();
      }
      c.drawImage(dark,0,0,549,196);
      if(red>0) {
        c.globalAlpha*=red;
        c.drawImage(copper,0,0,549,196);
      }
      c.restore();
    }
    c.restore();
  };
}

function rays(c:Pen,x:number,y:number,r:number,intensity:number,t:number) {
  if(intensity<=0) return;
  c.save(); c.globalAlpha*=intensity;
  c.translate(x,y); c.rotate(.017*sin(.43*t));
  light(c,0,0,r*3.3,'#fffeb4f7','#ffb83600');
  const g=wash(c,0,r*3.65,'#fffcbfcd','#fff9d24d','#ffeb9a00');
  for(let k=0;k<21;k++){
    c.save(); c.rotate(PI*2*k/21);
    const w=r*(.12+.3*seed(k*3)), h=r*(2.6+seed(k*5)*2.84);
    shape(c,'M0 0L'+w+' '+h+'H'+(-w)+'Z',g); c.restore();
  }
  c.restore();
}

function surface(c:Pen,x:number,y:number,r:number,bright:number) {
  dot(c,x,y,r,r,wash(c,y-r,y+r,'#f64829','#e44730','#cf4239'));
  if(bright>0) {
    c.save(); c.globalAlpha*=bright;
    dot(c,x,y,r,r,wash(c,y-r,y+r,'#fffdec','#fffbbb','#ffd75c'));
    c.strokeStyle='#fffef4c0'; c.lineWidth=1.75; c.stroke(); c.restore();
  }
}

export function createSunrisePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas);
  c.scale(1000/727,1414/1017);
  const {warm,cool}=morning(ink,page), mini=shortView(warm,cool), clouds=bank();
  const paint=(t:number,d:number,small:boolean)=>{
    const blush=ease(a.blush-.017,a.edge,d), dawn=ease(a.blush,a.shine,d);
    const rise=ease(a.edge,a.lift,d), jump=ease(a.jump-.026,a.jump+.033,d);
    const gleam=ease(a.shine-.023,a.shine+.017,d);
    const thin=ease(a.veil-.039,a.veil,d)*(1-ease(a.veil+.076,a.overcast,d));
    const thick=ease(a.overcast-.051,a.overcast,d);
    const gold=ease(a.overcast+.03,a.gold,d), clear=ease(a.gold,a.clear,d), ruby=ease(a.clear,1,d);
    const shade=thick*(1-.84*clear);
    const x=page ? 579 : small ? 553 : 461+114*thick, line=page ? 75 : small ? 155 : seaLine;
    const r=page ? 19 : small ? 25 : 52-17*thick;
    // 先是小半边；分两次用力挪到海面上，再越过最后的一小截。
    const climb=rise*.83+.46*ease(a.lift,a.jump-.022,d)+.87*jump+.17*gleam;
    const base=line+r*(1.02-climb);
    const top=page?49:line-r*(1.37-.1*thin);
    const y=mix(base,top-r*(page?1.43:small?1.61:1.83)*clear,thick);
    const shine=gleam*(1-shade);
    c.save();
    c.beginPath(); c.rect(0,0,727,line+.35); c.clip();
    if(blush>0) {
      c.save(); c.translate(x,line);
      c.globalAlpha=blush*(1-.91*thick); c.scale(1.5+blush*2.21,.26+.47*dawn);
      light(c,0,-34,188,'#ee694485','#f56b4700'); c.restore();
    }
    if(thick>0) {
      c.save(); c.globalAlpha=shade;
      c.fillStyle=wash(c,line-277,line,'#4c517f09','#634c6b5e',page?'#63466e00':'#63466e67');
      c.fillRect(0,line-277,727,277);
      c.restore();
    }
    for(let j=0;j<37;j++) {
      const u=seed(j), v=seed(j+86);
      const pos=u*791-61+6*sin(j+t*.18), h=line-v*v*3.22*r-4;
      if(Math.abs(pos-x)<103 && h>y-r-5) continue;
      dot(c,pos,h,12+32*seed(j+5),.37+1.85*v,blush>.11?'#ffbe8163':'#e3f0ef8c',.031*sin(j));
    }
    rays(c,x,y,r,shine+gold*shade*.62,t);
    // 厚云里没有透出日轮，越过云沿才让整个圆面显出来。
    const uncovered=1-ease(.34,.93,thick);
    if(d>a.edge && uncovered>0) { c.globalAlpha=uncovered; surface(c,x,y,r,gleam); c.globalAlpha=1; }
    c.save(); c.translate(x,top);
    c.scale(r*(page?1.64:small?.96:.9)/52,r*(page?1.32:1.16-.23*thin)/52);
    clouds(c,0,0,t,thin,thick,gold*(1-.89*ruby),ruby);
    c.restore();
    if(clear>0) {
      c.globalAlpha=ease(.25,.98,clear);
      surface(c,x,y,r,gleam); c.globalAlpha=1;
    }
    if(thin>0) {
      c.save(); c.globalAlpha=thin*ease(a.veil,a.veil+.076,d);
      for(let j=-6;j<=5;j++) {
        const dx=j*r*.32;
        shape(c,'M'+(x+dx)+' '+(top+9)+'l'+(dx*.98+41)+' '+(line-top)+'h'+(-12-23*seed(j))+'Z',
          wash(c,top,line,'#fff6c800','#fffdd7a3'));
      }
      light(c,x,line,r*2.96,'#fffde5de','#ffeb9900'); c.restore();
    }
    c.restore();
    if(!page) {
      c.save();
      if(small) { c.beginPath(); c.rect(0,line,727,44); c.clip(); }
      stroke(c,'M0 '+line+'H727','#7c5c6270',.72);
      swells(c,t,x,line,shine,shade); c.restore();
    } else swells(c,t,x,seaLine,shine,shade);
  };
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0) => {
    // 保持浮现、跃出、亮起三处可停。原书第二页的识字栏和两道题由舞台直接留在原纸上。
    const sun=ease(a.blush-.023,a.shine,d);
    c.drawImage(cool,0,0);
    if(sun>0) {
      c.globalAlpha=sun; c.drawImage(warm,0,0); c.globalAlpha=1;
    }
    // 竖屏能同时看见两张纸。前后页交接时先收起上一页的日轮，海和底色保持不断。
    if(presence<=.5) return;
    if(!page && foot>.01) mini(c,foot,sun);
    paint(t,d,!page && foot>.46);
    if(presence<1) {
      c.globalAlpha=1-ease(.5,1,presence); c.drawImage(sun>.5?warm:cool,0,0); c.globalAlpha=1;
    }
  };
}
