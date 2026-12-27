/**
 * 《记金华的双龙洞》随原字读游程。先降低视线，船开后才移动岩顶。仰卧时略仰看前方，
 * 船舷始终在眼前，水纹继续向外，读到出洞再转向教材照片里的树林。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, dot, grain, mix, paperWash, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light, margin } from './scene-margin.ts';
import { softEdge } from './scene-edge.ts';
import { caveRoad } from './cave-road.ts';
import { outwardLight, gasLight, vault } from './cave-rock.ts';

type Art = Extract<LandscapeDesign, {renderer:'cave'}>['art'];
const { sin, cos }=Math;

function bow(c:Pen, x:number, y:number, rope:number, fixed:number) {
  c.save();
  c.translate(x,y);
  c.scale(fixed,fixed);
  shape(c,'M-443 274L-83 12L-65 -4H65L83 12L443 274Z',wash(c,0,260,'#6e4732','#372523','#2d1b1a'),'#201e1a',4);
  for(let i=0;i<7;i++) {
    const a=i/7, b=(i+1)/7;
    shape(c,'M'+(a*120-60)+' 30L'+(b*120-60)+' 30L'+(b*682-341)+' 285L'+(a*682-341)+' 285Z',
      wash(c,53,237,'#784f36','#482d25'),'#271e1d',1.8);
  }
  for(const side of [-1,1]) {
    c.save(); c.scale(side,1);
    shape(c,'M62 30L82 12L443 274L351 266Z',wash(c,16,212,'#402727','#5d3930','#795238'));
    shape(c,'M70 20L91 8L458 271L423 271Z','#c18b56','#6b4b32',2);
    stroke(c,'M82 15L434 268','#ffd98c9e',3);
    for(let k=0;k<4;k++) {
      const h=38+k*k*17;
      dot(c,55+h*1.39,h,3,2.5,'#482926');
    }
    c.restore();
  }
  shape(c,'M-85 9L-70 -6H70L85 9L65 32H-65Z','#915e38','#cf9659',3);
  stroke(c,'M-63 1L68 1','#ffce86',2);
  c.fillStyle='#30201e'; c.fillRect(-6,-22,12,23);
  for(let i=0;i<4;i++) dot(c,0,-7-i*3,9,2.5,'#d09c61');
  // 从岸边看，船尾和第二根牵绳也露在水面之上。躺平后它们才退出视线。
  if(fixed<.9) {
    shape(c,'M-443 274L-229 392H229L443 274Z','#482b20','#231c18',4);
    shape(c,'M-351 267L-212 350L220 350L351 267Z','#533524','#281c17',4);
    shape(c,'M-441 270L-215 367H215L441 270L391 272L208 347H-208L-391 272Z','#bd8051','#e4a869',3);
    stroke(c,'M-208 361H208','#784427',12);
    stroke(c,'M0 359Q71 438 -34 699','#dfb676',5.7);
    dot(c,0,360,17,12,'#281d1d');
  }
  const length=26+rope*49;
  const path='M0 -14Q'+(-48*rope)+' '+(-length*.26)+' '+(-110*rope-23)+' '+(-length);
  stroke(c,path,'#573821',4); stroke(c,path,'#dab773',1.7);
  c.restore();
}

function water(c:Pen,t:number,near:number,horizon:number,from:number) {
  c.fillStyle=wash(c,horizon,520,'#51695f','#375a54','#193c3c','#284448');
  c.fillRect(0,horizon,1080,540-horizon);
  for(let j=0;j<198;j++) {
    const u=(seed(j)+.086*t)%1, v=u*u;
    const x=mix(from,540,v)+(seed(j+12)-.5)*(331+1124*v);
    dot(c,x,mix(horizon,532,v),1.1+u*22,.65+1.8*u,j%3?'#e0efbf50':'#101e28ac');
  }
  for(let k=0;k<4;k++) ring(c,329+117*k,horizon+24+(k%2)*28,48,7,.41*t+seed(k*17),'#e1e9b7a1');
  if(near>.02) light(c,634,horizon+181,229,'#57887d70','#a1a99e00');
}

function underground(ink:HTMLImageElement,a:Art) {
  const arch=[0,1,2].map(n=>vault(ink,n)), illuminate=gasLight();
  return (c:Pen,t:number,d:number,leaving:number) => {
    const hall=ease(a.mouth,a.hall,d), channel=ease(a.hall,a.rope,d);
    const down=ease(a.rope,a.recline,d), move=ease(a.recline,a.dark,d);
    const enter=ease(a.recline,a.narrow,d), inside=ease(a.narrow,a.dark,d);
    const doorway=mix(548,291,hall)+(247*channel);
    const horizon=259+124*down, open=1-inside;
    c.fillStyle=wash(c,0,520,'#191b21','#293331','#36453c'); c.fillRect(0,0,1080,520);
    light(c,doorway-44,248,329,'#7a9e8baf','#728d6900');
    water(c,t,down,horizon,doorway);
    // 远端的低孔在左。随着视角转到孔的中线，先看到船头和两头的绳，再贴着水面看。
    c.save(); c.globalAlpha=open;
    const gate=.58+.72*channel, ht=.56+.37*down;
    const back=wash(c,0,horizon,'#1c2525','#655647','#726152','#38332e');
    c.fillStyle=back; c.fillRect(0,0,1080,horizon);
    c.save(); c.translate(doorway,horizon); c.scale(gate,ht);
    shape(c,'M-392 0Q-334 -220 -127 -154L22 -188L238 -132L346 -91L378 0Z','#172322');
    c.restore();
    c.drawImage(arch[0],doorway-gate*600,horizon-358*ht,1200*gate,580*ht);
    c.fillStyle=wash(c,12,horizon,'#0c131cbf','#18232366','#1d252634');
    c.fillRect(0,0,1080,horizon);
    const stone=1.15+channel*.31;
    c.drawImage(arch[1],doorway-600*stone,horizon-354*stone,1200*stone,580*stone);
    for(let i=0;i<7;i++) {
      const x=i*210-124+135*hall+65*channel, w=74+37*seed(i+44);
      if(Math.abs(x-doorway)<213+163*channel) continue;
      shape(c,'M'+(x-w)+' '+(horizon+64)+'l18 -77 69 -37 62 14 26 74 47 17Z',
        wash(c,horizon-71,horizon+47,'#886649','#47463c','#1b2624'),'#312d2b',4);
    }
    light(c,934-245*channel,162,527,'#ffcf8038','#fac96700');
    if(enter>0) {
      // 各道横棱的世界坐标不随时间变。视点前移时按纵深投影，最近的一道越过头顶后移出画面。
      for(let j=6;j>=0;j--) {
        const depth=1.19+j*.76-move*5.42;
        if(depth<.19) continue;
        const k=1/depth;
        const x=540+53*sin(j*3.7)*k, r=1.22*k;
        const h=(.487+.12*sin(j*2.75))*k;
        c.globalAlpha=enter*open*(1-ease(1.55,2.69,depth))*ease(.19,.39,depth);
        if(c.globalAlpha>0) c.drawImage(arch[j%3],x-600*r,horizon-360*h+14,1200*r,580*h);
      }
    }
    c.restore();
    c.fillStyle='rgba(6,14,24,'+(.82*inside+.35*enter*(1-inside))+')'; c.fillRect(0,0,1080,520);
    if(leaving>0) {
      // 转身后灯留在身后。重新躺进船，向着出口走，不能倒放提灯照过双龙的动作。
      illuminate(c,t,1-ease(0,.22,leaving),1,1,1);
      outwardLight(c,ink,t,leaving);
      const lift=ease(.07,.36,leaving);
      if(lift>0) {
        c.save(); c.globalAlpha=lift;
        bow(c,540+4*sin(t*1.33),mix(473,367,lift)+4*cos(t*.92),.25,1.13);
        c.restore();
      }
      return;
    }
    if(channel>0 && open>0) {
      c.save(); c.globalAlpha=channel*open;
      const x=mix(doorway,540,down)+4*sin(t*1.33);
      const y=mix(259,389,down)+4*cos(t*.92);
      bow(c,x,y,1-.75*down,.38+.79*down);
      c.restore();
    }
    c.fillStyle='rgba(4,11,20,'+(.39*enter+.41*inside)+')'; c.fillRect(0,0,1080,520);
    illuminate(c,t,ease(a.dark,a.lamp,d),ease(a.lamp,a.roof,d),ease(a.roof,a.spring,d),ease(a.spring,1,d));
  };
}

export function createCavePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), p=layer(1080,520), road=caveRoad(), cave=underground(ink,a);
  const paper=paperWash(1414,'#e4edde','#fff9e8','#f5f4e7','#cddfcf');
  const washout=paperWash(1414,'#bcc4c8','#ece7dc','#e9ebe8','#c6d6d5');
  const texture=grain(p), vignette=margin(856,418,.535);
  const top=softEdge(1080,520, page===1 ? [[.68,1],[.78,.83],[.9,.124],[.985,0]] :
    [[0,1],[.56,1],[.745,.925],[.86,.29],[1,0]],
    page===0 ? [[0,0],[.16,.057],[.32,.197],[.478,1],[1,1]] : []);
  const passage=softEdge(720,815,[[0,0],[.19,.87],[.84,1],[1,.24]],[
    [0,.95],[.045,.72],[page===1?.113:.085,.096],[.28,.046],[.71,.07],[page===1?.925:.86,.12],[.981,.65],[1,.97],
  ]);
  // 洞壁延伸到页脚，石棱斜向掠过。边上的近枝独立于山路，不能再复制一个洞口。
  const rock=vault(ink,3);
  const paintEdges=(t:number,d:number,indoors:number) => {
    const e=passage.pen;
    e.clearRect(0,0,720,815);
    const travel=ease(0,a.hall,d);
    if(indoors<1) {
      e.globalAlpha=.96*(1-indoors);
      const drift=travel*186;
      e.drawImage(road.red,-245-34*travel,264+drift+4*sin(t),412,390);
      e.save(); e.translate(718,446-1.32*drift); e.scale(-1,1);
      e.drawImage(road.white,-272,-20,440,401); e.restore();
    }
    if(indoors>0) {
      e.globalAlpha=indoors;
      const shift=ease(a.recline,a.narrow,d), widen=ease(a.narrow,a.dark,d);
      for(let j=0;j<3;j++) {
        const width=864-153*shift+206*widen+25*cos(j*12+7*d);
        e.drawImage(rock,360-width/2,j*299-69-shift*132,width,497);
      }
    }
    e.globalAlpha=1;
    c.drawImage(passage.finish(),0,page===1?248:10,1000,page===2?603:page===1?1113:1372);
  };
  const land=layer(1080,520);
  return (time:number,t:number,d:number,manual:boolean,presence=1,foot=0,viewportTop=0) => {
    const indoor=ease(a.mouth,a.hall,d);
    const leaving=manual?0:ease(a.leave[0],a.leave[1],time);
    const exit=ease(.66,.97,leaving);
    c.drawImage(paper,0,0,1000,1414);
    if(indoor>0) { c.globalAlpha=indoor; c.drawImage(washout,0,0,1000,1414); c.globalAlpha=1; }
    if(!presence) return;
    const enter=ease(a.mouth,a.hall-.011,d);
    if(enter>0) cave(p,t,d,leaving);
    if(enter<1 && exit<1) {
      const target=enter ? land : p;
      road.draw(target,t,ease(0,a.mouth+.05,d));
      if(enter) { p.globalAlpha=1-enter; p.drawImage(land.canvas,0,0); p.globalAlpha=1; }
    }
    if(exit>0) {
      p.save(); p.globalAlpha=exit;
      const zoom=1+.24*exit;
      p.drawImage(ink,540-540*zoom,270-287*zoom,1080*zoom,635*zoom);
      p.restore();
    }
    p.fillStyle=texture; p.fillRect(0,0,1080,520);
    c.globalAlpha=presence;
    paintEdges(t,d,Math.max(indoor,exit));
    if(page<2) {
      // 横屏读到“挤压”时岩顶快滚出去了，视线再仰起一点。固定字层与页脚不随它移动。
      const shift=page===1 ? 52*ease(171,344,viewportTop) : 0;
      if(shift) top.pen.clearRect(0,0,1080,54);
      top.pen.drawImage(p.canvas,0,shift);
      if(page===0) {
        c.drawImage(top.finish(),416,0,776,345);
        c.globalAlpha=presence*(1-indoor);
        c.drawImage(road.red,-138,-73-106*ease(.024,a.mouth,d),395,341);
        c.globalAlpha=1;
      }
      else c.drawImage(top.finish(),0,0,1000,572);
      c.globalAlpha=1;
    }
    // 横屏下半页、内洞最后一行右侧两处留白。只截眼前的一段，字的行距和位置不变。
    if(page===2 || foot>0) {
      const m=vignette.pen;
      const x=page===2 ? 853 : page===0 ? 735 : 730;
      const y=page===2 ? 532 : page===0 ? 1271 : 1294;
      const w=page===2 ? 376 : 619, h=page===2 ? 186 : page===0 ? 202 : 132;
      const zoom=page!==2 ? 0 : leaving ? 1-ease(0,.16,leaving) : ease(a.lamp,a.roof,d);
      m.drawImage(p.canvas,68+183*zoom,68-68*zoom,934-403*zoom,432-144*zoom,0,0,856,418);
      c.globalAlpha=presence*(page===2 ? 1 : foot);
      c.drawImage(vignette.finish(),x-w/2,y-h/2,w,h); c.globalAlpha=1;
    }
  };
}
