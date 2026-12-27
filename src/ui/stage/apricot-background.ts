/**
 * 《游园不值》原页动景。苔地、柴扉、墙头和伸向墙外的红杏各自取景。
 * 先看脚下，再抬头听门。门扉从未打开，墙的上缘始终遮着园内。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { cut, dot, leaf, liftPaper, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { verseWindow } from './verse-window.ts';

type Art = Extract<LandscapeDesign,{renderer:'apricot'}>['art'];
const { sin, cos, PI } = Math;

function mossStone() {
  const p=layer(760,320);
  for(let j=0;j<6;j++) {
    const y=j*52;
    const x=46+seed(j)*322;
    shape(p,'M-60 '+(y+8)+'L380 '+y+'L780 '+(y+6)+'v47L330 '+(y+55)+'L-60 '+(y+52)+'Z',
      j%2?'#b5bea9ab':'#bbc3acb6','#69796770',1.6);
    stroke(p,'M'+x+' '+y+'l-9 17 16 8 -23 27','#74887797',1.4);
  }
  for(let j=0;j<2220;j++){
    const x=760*seed(j+2), y=320*seed(j+3);
    const lush=sin(x*.17+y*.14)+sin(x*.042-y*.04)+cos(x*.075+y*.033);
    if(lush>1) continue;
    const s=(2-lush)*.92;
    dot(p,x,y,3*s+1,s+.8,['#58805260','#7f9f5381','#466c513b','#7591394e','#45694a65'][j%5],sin(j)*.36);
    dot(p,x-s,y-2,.59*s,.38*s,'#c6d467ba',.22);
  }
  return p.canvas;
}

function blossom(p:Pen,x:number,y:number,r:number,phase:number) {
  p.save();p.translate(x,y);p.rotate(phase);
  for(let j=0;j<5;j++){
    p.rotate(2*PI/5);
    dot(p,r*.54,0,.67*r,.48*r,j%3?'#de426bc9':'#ec6d7bcc',.25);
    dot(p,r*.88,-r*.19,r*.21,r*.13,'#ffded8a6');
    stroke(p,'M0 0l'+(.49*r)+' 1','#f8ce93ca',.85);
  }
  dot(p,0,0,r*.24,r*.28,'#f5ce76');p.restore();
}

export function createApricotPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number) {
  const frame=verseWindow(canvas),p=frame.p;
  const green=liftPaper(cut(ink,40,17,480,78),190,244);
  const gate=cut(ink,141,91,306,289,
    'M47 62L77 12Q163 5 261 9L293 54 279 55 278 226 271 247 165 256 161 267 87 272 92 246 83 193 85 73Z');
  const wall=layer(1156,240);
  wall.fillStyle=wash(wall,26,236,'#adb8b8','#e2e5e1','#bbc7bf','#a9b9a1');wall.fillRect(0,24,1156,223);
  for(let j=0;j<1950;j++){
    const x=1157*seed(j+22),y=35+seed(131+j)*185;
    dot(wall,x,y,5+seed(j+4)*26,1.7,j%3?'#324d6814':'#fffae928',.04*sin(j));
  }
  shape(wall,'M0 5Q492 9 1156 4V38H0Z',wash(wall,4,39,'#be8a5e','#e7c498','#9a8870'));
  for(let j=0;j<200;j++) {
    const x=6*j,v=4+3*sin(x*.011),z=34+4*seed(j+1);
    stroke(wall,'M'+x+' '+v+'l17 '+z,j%3?'#674f4394':'#774c4066',2+seed(j)*2);
    stroke(wall,'M'+(x+3)+' '+v+'l19 '+(z*.91),'#fce1b899',2);
  }
  stroke(wall,'M0 5Q492 9 1156 4','#716351',2.3);
  const rocks=liftPaper(cut(ink,11,253,559,193,'M9 36L39 30 136 41 206 48 213 110 290 108 308 95 386 96 407 32 482 0 559 30 559 192H2Z'),181,237);
  const branch=liftPaper(cut(ink,436,113,171,86,'M0 21H40L83 0L171 0 146 36 171 78 62 84 40 38 0 28Z'),153,228);
  const flowers=branch.getContext('2d')!,pixels=flowers.getImageData(0,0,171,86);
  for(let i=0;i<pixels.data.length;i+=4) {
    const b=pixels.data;
    b[i+3]*=ease(9,49,b[i]-b[i+1])*ease(1,27,b[i+2]-b[i+1]);
  }
  flowers.putImageData(pixels,0,0);
  const stones=mossStone();
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,foot=0)=>{
    const h=frame.start(foot),lift=ease(a.moss,a.door,d),ahead=ease(a.step,a.moss,d);
    const above=ease(a.wait,a.roof,d),reach=ease(a.roof,a.flower,d);
    const open=ease(a.edge,a.twig,d),end=ease(a.flower,a.still,d);
    const z=(2.02+ahead*1.23-1.17*lift-.23*above+1.08*reach-.24*end)*(1-.293*foot);
    const fx=mix(339,306,lift)+reach*172,fy=413-173*lift-64*above-29*reach;
    const cy=h*(.574-.068*above+.056*reach)+foot*(16+65*lift*(1-above));
    p.fillStyle=wash(p,36,h,'#f9f7e8','#ebf3d9','#eff3e4','#fff');p.fillRect(0,0,1000,944);
    p.save();p.translate(500-fx*z,cy-fy*z);p.scale(z,z);
    p.globalAlpha=.68;
    p.drawImage(green,-79+(fx-327)*.28,-69+(fy-224)*.22,689,250);p.globalAlpha=1;
    // 灰瓦和粉墙只延伸到读者眼前，视点始终在门外。
    p.drawImage(wall.canvas,-202,144);
    p.drawImage(stones,-117,333,966,255);
    for(let j=0;j<4;j++){
      const show=ease(a.step-.04+j*.045,a.print-.057+j*.045,d);
      if(!show)continue;
      p.save();p.globalAlpha=show;p.translate(326+(j%2?26:-34),509-j*34);p.rotate(j%2?.22:-.23);
      for(const y of [-9,8]){
        dot(p,0,y+1,14,4,'#d8d492a9');
        shape(p,'M-13 '+(y-2.55)+'l25 .3 1 5 -28 -.5Z','#31482fa6');
        for(let i=0;i<11;i++)dot(p,2.6*i-13,y+.68*sin(i),1.22,.96,'#2b573996');
      }
      p.restore();
    }
    p.drawImage(gate,141,91);
    p.save();p.globalAlpha=ease(.18,.89,lift);p.drawImage(rocks,11,253);p.restore();
    // 两下轻扣在同一扇门上，涟漪式的小笔触只在手指旁出现。
    for(const at of [a.tap-.019,a.tap+.009]){
      const u=(d-at)/.023;
      if(u>=0&&u<1){
        p.save();p.globalAlpha=sin(PI*u);
        for(let j=-1;j<2;j++){
          const x=341+6*u,y=170+j*(4+3*u);
          stroke(p,'M'+x+' '+y+'l6 '+(j*3),'#77402e',1.34);
        }
        p.restore();
      }
    }
    // 枝根在瓦后，枝梢才越过墙头。取原画的枝色，再添靠前的花瓣与嫩芽。
    if(d>a.roof){
      p.save();p.globalAlpha=ease(a.roof,a.twig,d);
      p.translate(430,145);p.rotate(.012*sin(t*1.4));
      p.drawImage(branch,0,-31);
      stroke(p,'M-14 7Q17 -8 35 -1T72 0Q110 -3 128 26','#724636db',1.7);
      stroke(p,'M48 2Q77 23 92 22M78 2Q95 -13 118 -16','#805945ce',1);
      for(let j=0;j<13;j++){
        const x=24+j*9.31,y=-3+sin(j*1.6)*5+(j>8?(j-8)*5:0);
        leaf(p,x,y,9+6*seed(j),2.7,j*2+sin(t*.94)*.13,'#809949a8');
        if(j%4!==1)blossom(p,x+2,y-2,3.4+seed(j+2)*4.3,j+.13*sin(t*.84+j));
      }
      blossom(p,117,-16,8,.4);blossom(p,91,22,6.5,1.1);
      p.restore();
    }
    p.restore();
    if(open>0)for(let j=0;j<7;j++){
      const f=(t*.082+seed(j+4))%1;
      p.save();p.globalAlpha=open*sin(PI*f)*.76;
      dot(p,441+seed(j)*439-126*f+23*sin(t*1.21+j),h*(.43+f*.62),3.6+3*cos(f*19),2.4,'#d4606d',f*12+j);
      p.restore();
    }
    frame.finish();
  };
}
