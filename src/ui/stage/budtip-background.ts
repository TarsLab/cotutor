/**
 * 《小池》顺着泉眼的水纹看见柳影和近处卷起的荷叶。蜻蜓从半空收脚，足尖和叶尖共用落点。
 * 近处的叶柄有弧度，横屏只缩短池面的纵深，诗题和四句的行距始终取原页。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, paperWash, seed, shape, stroke, wash, willow, type Pen } from './scene-watercolor.ts';
import { bloom, softEdges, dragonfly, ripple } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'budtip'}>['art'];
const { sin }=Math;

export function tipView(a:Art,d:number){
  const near=ease(a.shade,a.tip,d),touch=ease(a.hover,a.feet,d);
  return {near,touch,shade:ease(a.spring,a.shade,d),rise:ease(a.tube,a.hover,d),
    look:ease(a.feet,a.rest,d),spring:ease(a.pool,a.spring,d)};
}

function reflection(p:Pen,x:number,y:number,t:number,k:number){
  p.save();p.translate(x,y);p.scale(k,k);
  for(let j=0;j<7;j++){
    const w=142+21*sin(13*j+t*1.7);
    dot(p,22*sin(1.2*t+j),29*j,w,14+2*sin(j),'#41746f1b',.019*sin(t+j));
    for(let u=0;u<7;u++){
      const n=j*11+u;
      dot(p,(seed(n)*2-1)*w+8*sin(n+t),29*j+8*sin(n),25,5,u%2?'#7595563e':'#0b68632c');
    }
  }
  p.restore();
}

export function createBudtipPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefc','#fffefb','#ebf7f6'),grainy=grain(p);
  const stream=softEdges(liftPaper(cut(ink,0,130,229,285),180,247),77);
  const bankGrass=softEdges(liftPaper(cut(ink,403,100,315,312),191,248),75);
  const high=liftPaper(cut(ink,180,288,124,114,'M10 101Q18 20 120 8Q88 85 10 101Z'),186,243);
  const pad=liftPaper(cut(ink,323,440,143,63,'M0 16Q62 17 68 10Q93 10 120 42L141 53L110 59Q47 57 0 16Z'),188,237);
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    const q=tipView(a,d),at=q.spring,b=q.shade,z=q.near;
    const bank=714-37*fold-42*z,scale=1.27+.25*at;
    const x=78+107*at-145*b-73*z,y=bank+121-53*fold;
    p.drawImage(paper,0,0,1000,1414);
    bloom(p,513,1106,866,544,'#a6d7df');
    p.save();p.globalAlpha=.65+.28*at;
    p.drawImage(stream,x-96*scale,y-214,229*scale,337);
    p.drawImage(bankGrass,x+307*scale,y-251,315*scale,381);p.restore();
    // 水从石缝流出的一段很短，亮纹在水面继续向外散开。
    const h=x-4;
    for(let j=0;j<9;j++){
      const v=(t*.85+j/9)%1;
      dot(p,h+32*v,y+15*v+3*sin(j),4+11*v,1.7,'#fffffec5');
    }
    for(let j=0;j<4;j++)ripple(p,h+25,y+17,172,28,(t*.38+.25*j)%1);
    p.save();p.globalAlpha=.11+.84*b;
    reflection(p,641-94*b,y+87,t,1.22-.21*fold);
    for(let j=0;j<4;j++)willow(p,1050-51*j-24*b,287+13*j,252+42*j,-59+26*sin(t*.79+j*.76),1.44,t*.44+j);
    p.restore();
    for(let j=0;j<26;j++)dot(p,32+935*seed(j)+4*sin(t+j),y+135+301*seed(j+30),13+29*seed(4*j),1.7,'#edfffa9c');
    p.save();p.globalAlpha=.84;
    for(let j=0;j<5;j++){
      const tx=75+241*j-98*z,ty=1193+103*sin(j*2)-48*fold+4*sin(t+j);
      p.save();p.translate(tx,ty);p.rotate(.29*sin(2*j)-.18);
      p.scale(j%2?1:-1,.54+seed(71+j)*.5);
      p.drawImage(pad,-93,-37,151+67*seed(j),67-21*seed(j*2));p.restore();
    }
    const leafX=409-279*z,leafY=1032-97*z+4*sin(t);
    // 与随书图层共用局部坐标，避免将动点写进路径字符串时丢失亚像素精度。
    p.save();p.translate(leafX+81,leafY+5);
    stroke(p,'M0 0q117 135 119 269','#568781',6);p.restore();
    p.drawImage(high,leafX-22,leafY-73,176,148);p.restore();
    const tx=717-202*z+7*sin(t),ty=1063-174*z-92*fold+3*sin(1.14*t);
    const k=.62+.84*z+.28*q.look;
    p.save();p.translate(tx,ty);p.scale(k,k);
    stroke(p,'M-19 88Q2 141 -7 203','#56877c',4.9);
    stroke(p,'M-20 88Q0 141 -8 201','#b9dd98',1.86);
    shape(p,'M0 0Q8 40 -34 111Q-48 76 -23 43Q-7 23 0 0Z',
      wash(p,0,106,'#8fb85f','#459983','#2f8784'),'#246b63',1.85);
    shape(p,'M0 0Q-17 38 -16 59Q-17 86 -35 108Q-10 58 0 0Z','#a3d598');
    stroke(p,'M0 0Q-21 68 -34 111M-30 89L-25 61M-19 55L-26 51','#2d7160',1.4);
    const fly=1-q.touch;
    if(q.rise>0){
      p.save();p.translate((246-114*q.rise+18*sin(3*t))*fly,(-71-41*(1-q.rise)+11*sin(t*5))*fly);
      p.globalAlpha=q.rise;dragonfly(p,t,.64+.36*q.touch,fly);p.restore();
    }
    p.restore();
    bloom(p,578,1348,714,102,'#d6eeec');
    ripple(p,tx-7*k,ty+203*k,149,26,(t*.35)%1);
    p.fillStyle=grainy;p.globalAlpha=.69;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
