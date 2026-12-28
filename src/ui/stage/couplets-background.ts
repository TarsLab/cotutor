/**
 * 《对韵歌》把原山水分成远山、瀑流和岸边三层。云雨与雪风各有方向，
 * 花、树和鸟、虫分居短句两边，最后一起收在柳枝与桃花间的水面。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, paperWash, seed, songbird, stroke, willow, type Pen } from './scene-watercolor.ts';
import { bloom, ripple } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'couplets'}>['art'];
const { sin, PI }=Math;

function blossom(p:Pen,x:number,y:number,k:number,spread:number){
  p.save();p.translate(x,y);p.rotate((x+y)*.37);p.scale(k,k);
  for(let j=0;j<5;j++){
    p.rotate(PI*.4);
    dot(p,0,-7*spread,4.5+3*spread,5+4*spread,j%2?'#ea7988df':'#f78dafcf');
    dot(p,0,-9*spread,3.4,5.3,'#ffebe885');
    dot(p,1,-4*spread,1.2,1.3,'#802e39');
  }
  dot(p,0,0,2.6,2.6,'#fbdb6b');p.restore();
}

export function coupleView(a:Art,d:number){
  const wind=ease(a.rain,a.wind,d),clear=ease(a.wind,a.flower,d);
  return {rain:ease(a.mist,a.rain,d)*(1-wind),snow:wind*(1-clear),
    show:clear,flight:ease(a.flower,a.voice,d),bank:ease(a.voice,a.lake,d),near:ease(a.lake,a.willow,d)};
}

export function createCoupletsPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),paper=paperWash(1414,'#e8f1f3','#fffffc','#fff'),tex=grain(p);
  const hills=liftPaper(cut(ink,0,0,746,232,'M0 0H746V166Q610 181 487 189L367 214L0 222Z'),193,254);
  const shore=liftPaper(cut(ink,490,175,256,147),181,246);
  return (_time:number,t:number,d:number)=>{
    const q=coupleView(a,d),wet=1-q.show;
    p.drawImage(paper,0,0,1000,1414);
    p.save();p.globalAlpha=.71;
    const x=-168+102*q.bank-61*q.near,y=111+39*d;
    p.drawImage(hills,x,y,1119,348);
    const falls=x+368;
    for(let j=0;j<13;j++){
      const h=(seed(j+8)+t*.54)%1;
      p.globalAlpha=(.08+.21*q.bank)*sin(PI*h);
      const u=falls-44+seed(j+11)*70,v=y+151+174*h;
      dot(p,u,v,1.4+seed(j+24)*3,14+22*seed(j),'#699baa',-.02);
    }
    p.restore();bloom(p,182,553,339,91,'#b2dadb');
    for(let j=0;j<7;j++){
      const x=(seed(j+21)*357),y=527+56*seed(j);
      ripple(p,x,y,54+35*seed(j+15),7,(j*.317+t*.54)%1);
    }
    p.save();p.globalAlpha=.12+.63*wet;
    for(let j=0;j<5;j++)bloom(p,-90+83*j+64*d+18*sin(.4*t),89+24*sin(j*3),147,71,'#86acbe',.16*sin(j));
    p.restore();
    p.drawImage(shore,757-72*q.show+52*q.bank-47*q.near,372-76*q.near,366+103*q.near,211+71*q.near);
    for(let j=0;j<78;j++){
      const snow=j%2;
      const x=(1287*seed(j+37)+t*(snow?51:69))%1167-75;
      if(x>309&&x<758)continue;
      const y=(615*seed(j+3)+t*(snow?39:272))%613;
      p.globalAlpha=snow?q.snow:q.rain;
      if(snow){
        const u=x+29*sin(2*t+j);
        dot(p,u,y,4.5,4.5,'#92bcca');dot(p,u+1,y-1,3.9,3.9,'#fff');
      }else dot(p,x,y,1.35,13,'#45829eb8',-.23);
    }
    p.globalAlpha=1;
    p.save();p.translate(1119-161*q.show+116*q.bank-140*q.near,345-128*q.near);p.rotate(.026*sin(1.12*t));
    stroke(p,'M200 77C130 37 78 -31 10 -39L-75 -66','#624841',6);
    stroke(p,'M95 18Q44 8 -4 20L-46 12M27 -34L-4 -91L-30 -108','#80534a',3.9);
    for(const [u,v]of [[-68,-64],[-24,-50],[9,-36],[-14,-96],[-9,-81],[37,-28],[66,-4],[11,19],[-32,13],[47,17],[100,18]]){
      leaf(p,u,v,24,10,-1.66,'#7e9959');blossom(p,u,v,1.12+.28*sin(u),.28+.72*q.show);
    }
    p.restore();
    const flight=q.flight,stay=1-q.bank;
    if(flight>0){
      p.save();p.translate(1090-225*flight+246*q.bank,173-35*sin(PI*flight)+4*sin(3*t));p.scale(-1.12,1.12);
      songbird(p,'warbler',t,1);p.restore();
      p.save();p.translate(1089-306*flight+248*q.bank,256-12*sin(3*t));p.globalAlpha=stay;
      dot(p,0,0,11,6,'#594630');dot(p,5,0,2,6,'#eebe4f');
      dot(p,-6,0,2,5.9,'#dbaa46');dot(p,0,-7,5,9,'#58adbfbe',sin(t*21));p.restore();
    }
    p.save();p.translate(-173+239*q.near,0);
    for(let j=0;j<5;j++)willow(p,28*j,-8,251+112*seed(j),46*sin(t+j*.52),1.3,1.1*t+j);
    p.restore();p.fillStyle=tex;p.globalAlpha=.57;p.fillRect(0,0,1000,631);p.globalAlpha=1;
  };
}
