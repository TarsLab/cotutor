/**
 * 《池上》顺着小艇留下的路回看。每丛浮萍有固定的河道位置，艇首推到才往两边让。
 * 水路、船和竹篙都用同一组河道坐标。手动退回到上句时，未走过的水面仍旧合拢。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { bloom, ripple, softEdges } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'duckweed'}>['art'];
const { sin, cos }=Math;

export function boatPath(a:Art,d:number){
  const push=.19*ease(a.bank*.4,a.pole,d)+.18*ease(a.pole,a.white,d)+.16*ease(a.white,a.turn,d)
    +.27*ease(a.turn,a.reveal,d)+.18*ease(a.reveal,a.parted,d)+.02*ease(a.parted,a.wake,d);
  return {push,pick:ease(a.pole,a.white,d),look:ease(a.white,a.reveal,d),open:ease(a.reveal,a.wake,d)};
}

export function lilyGap(place:number,push:number){
  // 船尖在孩子身前约六分之一段航程。船过后只合上一点点。
  return ease(place-.155,place-.05,push)*(1-.24*ease(place+.2,place+.7,push));
}

function trail(f:number,fold:number){
  return {x:843-637*f+27*sin(f*7.1),y:895+187*ease(.025,.45,f)+111*f-fold*(53+76*(1-ease(.13,.219,f)))};
}

function child(p:Pen,t:number,pick:number,look:number){
  const rock=.09*sin(2.6*t);
  p.save();p.translate(0,-39);p.rotate(rock+.23*(1-pick));
  shape(p,'M-22 -3Q-27 -35 -15 -46L10 -51Q28 -45 29 -1L32 12H-19Z',
    wash(p,-42,6,'#da6d4c','#aa443b'),'#85443a',1.5);
  stroke(p,'M-17 -42Q-8 -30 12 -46M-4 -36L-6 3','#ffdeb7',2.6);
  for(const h of [-1,1])dot(p,h*20,-59,5.5,7,'#dca577');
  dot(p,-2,-63,22,22,'#332620');
  dot(p,-4,-60,19.6,18.8,'#ffd2a1');
  for(const h of [-1,1]){
    dot(p,h*8-10+look*12,-60,1.9,2.4,'#4b3728');
    dot(p,h*11-6+look*7,-54,4.5,2.6,'#ef9578ad');
  }
  stroke(p,'M'+(-11+look*10)+' -51q4 4 8 0','#853933',1.44);
  p.save();p.translate(-2,-72);p.rotate(-.15+.36*look);
  dot(p,0,0,41,7,'#9c581e');
  shape(p,'M-40 0Q-17 -10 -3 -26Q21 -13 40 0Q-2 9 -40 0Z',
    wash(p,-25,4,'#a76b40','#f6d583','#ebae55'),'#895d31',1.42);
  for(let j=-4;j<=4;j++)stroke(p,'M-3 -22Q'+j*3+' -9 '+j*8+' 2','#84531f72',1);
  p.restore();
  const pole=sin(t*2.63);
  p.translate(12,-27);p.rotate(-.46-.39*pole);
  stroke(p,'M0 -80V146','#705539',5);stroke(p,'M-1 -79V143','#d6ae6b',2);
  for(const h of [-1,1]){
    stroke(p,'M'+(h*19-12)+' -5L1 '+(h*17),'#a8472b',12);
    dot(p,0,h*17,6,5.5,'#ffc990');
  }
  p.restore();
}

function lotus(p:Pen,t:number,pick:number){
  p.save();p.translate(-84,-54-49*(1-pick)+3*sin(1.72*t));p.rotate(.25*pick);
  stroke(p,'M0 0Q-9 16 -2 32','#286e5e',3);
  for(let j=-2;j<=2;j++){
    p.save();p.rotate(.46*j);
    shape(p,'M0 0Q-17 -19 0 -34Q14 -17 0 0Z',wash(p,-31,0,'#fffcfa','#fffef4','#e6d7c2'),'#926d61',1.36);
    p.restore();
  }
  dot(p,-2,-6,6.4,3.2,'#e6ac42');p.restore();
}

export function createDuckweedPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefd','#fffefa','#fafdf6'),grainy=grain(p);
  const left=liftPaper(cut(ink,0,201,417,287,'M0 0H417V181Q350 254 0 284Z'),180,250);
  const right=liftPaper(cut(ink,490,137,236,280,'M0 0H236V256L75 242L78 216L19 213L0 170Z'),184,249);
  const front=softEdges(liftPaper(cut(ink,483,377,243,237,'M0 0H243V226L61 237L73 157L0 135Z'),190,244),18);
  const bud=softEdges(liftPaper(cut(ink,200,451,251,191,'M0 0H251V68L167 191H0Z'),188,250),9);
  const wall=liftPaper(cut(ink,417,351,135,39),185,247);
  const wings=liftPaper(cut(ink,546,74,36,39),211,240);
  const floats=Array.from({length:610},(_,j)=>{
    const lane=.026+seed(j)*1.27,side=j%2?1:-1;
    return {lane,side,z:189*seed(j+333),w:8+10*seed(j+17),color:['#5f9c7d99','#72abaaad','#88bd91cc','#629f92aa'][j%4]};
  });
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    const {push,pick,look,open}=boatPath(a,d),k=.84+.34*push,xshift=32*look;
    const {x,y}=trail(push,fold);
    p.drawImage(paper,0,0,1000,1414);
    bloom(p,513,1164-63*fold,840,358,'#b5dfd9');
    p.drawImage(left,-159-56*look,773-48*fold,525,350);
    p.drawImage(right,702+46*look,582-47*fold,314,397);
    for(let j=0;j<2;j++){
      p.drawImage(wings,836-75*j-96*push+12*sin(1.1*t+4*j),461+113*j+26*sin(t+j),40+11*j,42+12*j);
    }
    for(const [j,b] of floats.entries()){
      const g=lilyGap(b.lane,push),c=trail(b.lane,fold);
      const off=b.z+Math.max(0,84-b.z)*g+b.z*.11*g;
      const xx=c.x+11*sin(.57*t+j)+b.side*off*.29, yy=c.y+3*cos(.82*t+j)+b.side*off*.73;
      if(yy<865&&xx>323&&xx<690)continue;
      dot(p,xx,yy,b.w,b.w*.41,b.color,.16*sin(j));
      dot(p,xx-2,yy-1.6,b.w*.63,b.w*.18,'#e8f7c85e');
    }
    for(let j=1;j<=7;j++){
      const f=push-.057*j;
      if(f<0)break;
      const c=trail(f,fold);
      ripple(p,c.x,c.y,98,37,(t*.54+j*.26)%1);
    }
    p.save();p.translate(x,y+2.4*sin(t*2.6));p.scale(k,k);p.rotate(.019*sin(2*t)-.063*look);
    dot(p,6,5,102,17,'#3b837963');
    shape(p,'M-113 -39Q-50 -55 115 -43L94 -9L-80 1Z','#885841','#413637',2.4);
    child(p,t,pick,look);
    if(pick>.02){p.save();p.globalAlpha=pick;lotus(p,t,pick);p.restore();}
    shape(p,'M-117 -42Q0 -27 118 -44Q102 -8 74 -2Q6 6 -76 0Q-105 -7 -117 -42Z',
      wash(p,-45,2,'#cf9465','#9c6443','#864736'),'#5c3f37',2.5);
    p.drawImage(wall,-116,-46,177,46);
    stroke(p,'M-116 -41Q-22 -26 118 -42M-104 -26Q-7 -14 110 -28','#55352e',2.4);
    stroke(p,'M-115 -44Q-8 -30 117 -45','#ffdaa2',3.6);
    ripple(p,-66,-1,119,24,(t*.7)%1);p.restore();
    p.drawImage(front,665+192*ease(a.bank*.69,a.pole,d)+45*look-xshift,758+65*open-101*fold,398,374);
    p.drawImage(bud,203-368*look-90*open,1168-34*fold,355,285);
    p.globalAlpha=.53;p.fillStyle=grainy;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
