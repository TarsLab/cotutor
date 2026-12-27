/**
 * 《宿新市徐公店》只用共页下半张。旧图上的两枚小蝶是静画里的两个位置，
 * 随读时让一只黄蝶飞完这段路，钻进前排花枝后才会被挡住。横滑回去也遵守这条遮挡关系。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, crown, cut, dot, grain, leaf, liftPaper, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { softEdge } from './scene-edge.ts';
import { wings } from './spring-insects.ts';

type Art=Extract<LandscapeDesign,{renderer:'butterfly'}>['art'];
const {sin,cos,abs}=Math;

function child(p:Pen,x:number,y:number,k:number,phase:number,reach:number) {
  p.save();p.translate(x,y);p.scale(k,k);
  const swing=sin(phase), skin='#d48e5c', edge='#513c2e';
  dot(p,3,-1,28,5,'#75562748');
  p.translate(0,-abs(swing)*3);p.rotate(.16*reach);
  for(const s of [-1,1]){
    const x=s*swing*26, y=-3-abs(cos(phase))*11*(s*swing<0?1:0);
    const line='M0 -31L'+(x*.4+3)+' -20L'+x+' '+y;
    stroke(p,line,edge,10);
    stroke(p,line,'#3b5763',7);
    stroke(p,'M'+x+' '+y+'l7 1','#2a2f2a',6);
  }
  shape(p,'M-11 -55Q-9 -60 9 -54L17 -28Q0 -23 -24 -28L-12 -44Z','#548697','#374c50',1.7);
  stroke(p,'M-15 -40L12 -40','#33383c',3);
  stroke(p,'M-9 -44Q-30 -31 -36 -37','#c85e28',4);
  const arm='M3 -51l17 '+(-4-8*reach);
  stroke(p,arm,'#375f6c',11);
  stroke(p,'M18 '+(-55-8*reach)+'l9 '+(-8*reach),skin,6);
  dot(p,1,-64,12,13,skin);
  dot(p,-2,-69,13,11,'#2d2922');dot(p,-6,-81,6,6,'#332c21');
  stroke(p,'M-7 -76l6 -2','#bc5223',3);
  dot(p,9,-64,1.6,1.6,edge);p.restore();
}

function spray() {
  const p=layer(143,184);
  stroke(p,'M71 185Q56 98 81 31M68 133Q87 75 112 69M68 104L31 65','#787c3c',3);
  leaf(p,61,137,52,18,-2.63,'#71854a');leaf(p,71,152,66,17,-.83,'#607243');
  for(const [x,y] of [[78,29],[111,67],[37,70],[85,56],[50,50]]) {
    for(let j=0;j<6;j++){
      const u=x+17*cos(2.39*j),v=y+17*sin(2.39*j);
      for(let m=0;m<4;m++) {
        const a=m*1.57+j*2;
        dot(p,u+6*cos(a),v+6*sin(a),8,5.3,m%2?'#f6d634':'#ffe887',a);
      }
      dot(p,u,v,3.2,3.1,'#bd8728');
    }
  }
  return p.canvas;
}

export function createButterflyPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art) {
  const c=brush(canvas),fly=wings(false);
  const world=softEdge(1000,717,[[0,0],[.14,1],[.93,1],[1,.95]]);
  world.reserve(303,310,364,392,.105,.5);
  world.reserve(726,360,179,97,.17,.52);
  const p=world.pen, buds=spray();
  const distant=crown(304,['#c5d884','#93aa56','#67965e']), tree=crown(310,['#adc36e','#658848','#406541']);
  // 黄花天空一带的原蝶另由活动翅膀接替。保留原画篱笆、矮叶和花田的干笔。
  const field=liftPaper(cut(ink,0,0,582,205,'M0 0H291V71L320 79L334 100L362 95L364 0H582V205H0Z'));
  const paper=grain(p);
  return (_time:number,t:number,d:number)=>{
    c.fillStyle='#fffefb';c.fillRect(0,698,1000,717);
    const e=(u:number,v:number)=>ease(u,v,d);
    const road=e(0,a.fresh), run=e(a.fresh,a.flowers),close=e(a.chase,1),lost=e(a.flowers,a.lost);
    p.clearRect(0,0,1000,717);p.fillStyle=wash(p,0,668,'#f1faee','#e1edd4','#faf4bc','#d6bc63');
    p.fillRect(0,0,1000,717);
    p.save();p.translate(-22*road,0);
    for(let j=0;j<7;j++)p.drawImage(distant,215*j-80,57+32*cos(j),317,203);
    const z=1+.27*road; p.translate(765,196);p.scale(z,z);
    shape(p,'M0 -10C-176 3 -20 104 -239 135Q-476 198 -382 462L-53 466C-307 173 -105 143 -93 87Q-112 12 6 -9Z',wash(p,0,444,'#dfd0a2','#ffffcd'));
    for(let j=0;j<9;j++){
      const u=j/9,x=-47-246*u*u,y=8+361*u*u,h=14+96*u;
      stroke(p,'M'+x+' '+(y-h*.77)+'l-3 '+h,'#66513b',3.1+8*u);
      stroke(p,'M'+x+' '+(y-h*.43)+'l'+(-5-47*u)+' '+(13+39*u),'#87654b',3+4*u);
    }
    p.restore();
    const treeX=941+24*road+141*close;
    stroke(p,'M'+treeX+' 560q-74 -405 82 -500','#666345',21);
    stroke(p,'M'+(treeX-24)+' 326l-82 -205','#706549',7);
    p.drawImage(tree,treeX-351,23+2*sin(t*.46),433,268);
    p.drawImage(tree,treeX-180,47,335,280);
    const at=e(.13,a.chase);
    p.drawImage(field,-141*at-31*run,395-36*close,1189+159*run,375+94*close);
    if(run>0) {
      p.save();p.globalAlpha=e(.411,a.chase);
      const x=737-184*e(.391,.655)+13*lost,y=199+333*run+19*lost;
      child(p,x,y,.52+.76*run,run*37+.46,1-e(.82,1));p.restore();
    }
    const x=803-259*e(.22,.657)+172*e(.774,.962)+17*sin(d*24), y=169+32*cos(d*31)+346*e(.495,.851)+50*lost;
    p.save();p.globalAlpha=.35+.65*e(a.path-.033,a.fresh);
    const flutter=.1+.84*abs(sin(15*t+34*d));
    fly(p,x+2*sin(t*5),y+5*cos(t*3),.168+.133*run,-1.04+2.42*e(.487,.747),flutter,.24,t);
    p.restore();
    // 前排比远树掠过得快。收镜后仍保留花枝之间的一点活动，不另画寻蝶记号。
    for(let j=0;j<17;j++){
      const nx=81*j-100-214*close+2*sin(t*.9+j);
      const ny=584+43*sin(j*6.7)-119*close+26*cos(j);
      p.drawImage(buds,nx,ny,124+23*close,164+43*close);
    }
    p.drawImage(field,0,110,425,95,-85-251*at,573,825,179);
    p.fillStyle=paper;p.fillRect(0,0,1000,715);
    c.drawImage(world.finish(),0,698);
  };
}
