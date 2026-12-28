/**
 * 《江南》把对开两页的墨荷并入一个池面。近处一片带花的莲叶固定方向，
 * 红鱼穿过叶底时被真正挡住。横屏读诗句时把同一处水面移到右边的空白。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, grain, liftPaper, mix, paperWash, ring, seed, stroke } from './scene-watercolor.ts';
import { bloom, carplet, pearl, ripple } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'lotusfish'}>['art'];
const {sin,cos,PI}=Math;

// 以莲叶中心为原点，画面上方始终是北。换页或移近都不转动这个坐标系。
export function minnow(a:Art,d:number){
  let x:number,y:number,turn:number;
  if(d<=a.east){
    const f=ease(a.inlet,a.east,d);
    x=mix(-255,212,f);y=41*sin(f*PI*2)-13;turn=.43*cos(f*PI*2);
  }else if(d<=a.west){
    const f=ease(a.east+.021,a.west,d);
    x=212-424*f;y=-13-31*sin(PI*f);turn=PI*ease(a.east,a.east+.034,d)+.21*cos(PI*f);
  }else if(d<=a.south){
    const f=ease(a.west,a.south,d)*PI/2;
    x=-212*cos(f);y=-13+173*sin(f);turn=PI-.2-1.37*ease(a.west,a.west+.039,d)-f*.89;
  }else{
    const f=ease(a.south+.014,a.north,d);
    x=34*sin(f*PI)+71*ease(a.north,a.rest,d);y=160-314*f;
    turn=-.2-1.38*ease(a.south,a.south+.039,d)+1.47*ease(a.north-.02,a.rest,d);
  }
  return {x,y,turn};
}

export function createLotusfishPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefb','#fffefb','#f5f9f3','#e0f0ec');
  const texture=grain(p);
  const frogLeaf=liftPaper(cut(ink,198,191,328,235,'M5 144L21 118L81 90L94 57Q129 0 176 15Q272 -4 306 30L297 57Q341 74 314 141Q293 194 209 225L46 212L15 191Z'),142,238);
  const flower=liftPaper(cut(ink,185,214,109,116,'M4 96L32 80L29 45L57 21L79 11L106 32L89 72L64 75L32 106L6 110Z'),175);
  const edgeA=liftPaper(cut(ink,0,0,221,448,'M0 44H142L162 119L216 126L210 255L170 345L188 448H0Z'),158);
  const edgeB=liftPaper(cut(ink,390,598,354,401,'M0 189L69 178Q87 149 71 145L50 78L73 46L126 42L172 56L223 24L353 0V401H132L99 265L48 198L0 225Z'),174);
  const over=liftPaper(cut(ink,252,448,490,152,'M0 0H490V148H209L194 129L61 111Z'),163);
  const leaflets=liftPaper(cut(ink,0,448,395,390,'M0 0L122 9L218 64L289 60L397 123L373 193L229 204L218 357L0 389Z'),165);
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0,local=0)=>{
    const near=ease(0,a.under,d),sway=sin(t*.73);
    p.drawImage(paper,0,0,1000,1414);
    p.save();p.globalAlpha=.77;p.drawImage(over,820-65*near,-9+3*sway,447,143);p.restore();
    p.save();p.globalAlpha=.66;p.drawImage(leaflets,-119-57*d,-31+5*sin(t),371,360);p.restore();
    bloom(p,447,1194,690,357,'#bfdfd7');
    p.save();p.globalAlpha=.8;
    for(let j=0;j<18;j++){
      const x=1000*seed(j+33)+23*sin(.51*t+j)-80*d,y=993+453*seed(j);
      ring(p,x,y,48,14,t*.18+seed(17+j),'#fffee6');
    }
    p.restore();
    const mini=ease(.06,.92,fold),cx=mix(499,822,mini),cy=mix(1149,Math.max(372,Math.min(1040,local+354)),mini);
    const z=(.72+near*.26)*(1-.395*mini);
    p.save();p.translate(cx,cy);p.scale(z,z);
    bloom(p,2,28,310,231,'#b9dcd5');
    p.save();p.globalAlpha=.36;
    for(let j=0;j<4;j++){
      const k=t*.27+j*3.65;
      p.save();p.translate(179*cos(k)-48*d,136*sin(k));p.rotate(k+1.57);p.scale(.59,.6);
      carplet(p,t+j,false);p.restore();
    }
    p.restore();
    const f=minnow(a,d);
    p.save();p.translate(f.x+3*sin(t),f.y+4*cos(t*1.21));p.rotate(f.turn+.049*sin(t*3));
    p.save();p.globalAlpha=.12;p.translate(1,10);carplet(p,t,false);p.restore();
    carplet(p,t);p.restore();
    ripple(p,f.x+7,f.y,42,24,t*.42%1);
    stroke(p,'M-13 33Q-25 128 -71 185','#3e776665',4);
    p.save();p.globalAlpha=.14;p.drawImage(frogLeaf,-133,-71,283,189);p.restore();
    p.save();p.rotate(.019*sway);
    p.drawImage(frogLeaf,-144,-93,288,188);
    stroke(p,'M-112 -70Q-83 -84 -78 -23','#407062ad',2.6);
    p.drawImage(flower,-146,-113-3*sway,92,98);
    pearl(p,38+5*sway,15,6,.87);pearl(p,44+4*sway,25,2.4);p.restore();p.restore();
    p.save();p.globalAlpha=.93;
    p.drawImage(edgeA,-23-84*near,802+13*sway,336,641);
    p.drawImage(edgeB,598+149*near,874+21*cos(t*.75),508,570);
    p.translate(8-69*near,1396);p.rotate(-.21+.036*sway);p.drawImage(frogLeaf,-17,-124,359,244);
    p.restore();
    p.save();p.globalAlpha=.61;p.fillStyle=texture;p.fillRect(0,890,1000,525);p.restore();
  };
}
