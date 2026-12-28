/**
 * 《咕咚》用同一次下落、入水和水纹，分别从树下和跟大家回到湖边的角度看。
 * 兔子先跑，猴子、狐狸、山羊、小鹿、大象依次跟上。野牛站定后脚步和尘土一起停住。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { bloom, pearl, ripple } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'papaya'}>['art'];
const { sin, PI }=Math;

export function twoSplashes(a:Art,d:number){
  const one=ease(a.ripe,a.fall+.004,d),two=ease(a.lake+.01,a.again+.003,d);
  const halt=ease(a.elephant,a.stop,d);
  return {one,two,first:one===1?1-ease(a.plop,a.run,d):0,second:two===1?1-ease(a.splash,a.smile,d):0,
    run:ease(a.startle-.017,a.run,d),enter:[a.startle,a.monkey-.032,a.others-.049,a.others-.016,a.others+.013,a.herd+.014]
      .map(at=>ease(at,at+.031,d)),halt,ask:ease(a.stop,a.ask,d),listen:ease(a.ask,a.listen,d),home:ease(a.listen,a.lake,d)};
}

function fruit(p:Pen,x:number,y:number,f:number,k:number,hit:number,t:number){
  p.save();p.translate(x,y);p.scale(k,k);
  if(f<1||hit>0){
    if(f===1)p.globalAlpha*=hit;
    p.save();p.rotate(.14+.62*f);
    shape(p,'M-4 -53Q-37 -33 -39 5Q-37 53 -4 51Q45 52 25 -10Q10 -33 -4 -53Z',
      wash(p,-52,54,'#779940','#f7b843','#f39036'),'#89652f',2);
    stroke(p,'M-3 -45Q-20 -16 -16 16T0 44','#af752e',2);dot(p,-12,-16,4,11,'#fff4ac99',.4);
    p.restore();
  }
  if(hit>0){
    p.save();p.globalAlpha=hit;
    for(let j=0;j<10;j++){
      const u=sin(j*7+t*.7);
      p.save();p.rotate(.35*j);
      dot(p,58*hit,2,(42+12*u)*hit,13,'#fffdf4e9');p.restore();
      pearl(p,(j-4.5)*17*(2-hit),-48-78*Math.abs(u),4+4*seed(j));
    }
    for(let j=0;j<3;j++)ripple(p,0,14,164,40,(.6*t+j/3)%1);p.restore();
  }
  p.restore();
}

function race(p:Pen,no:number,x:number,y:number,k:number,t:number,speed:number){
  const rabbit=no===0,elephant=no===5;
  const fur=['#fffdfa','#bd7333','#e34d32','#f4cea1','#af3851','#a6abaa'][no];
  const shade=['#dde8e0','#8d5224','#bc4a22','#bd9474','#842343','#76858b'][no];
  const outline=rabbit?'#49745c':'#69503a',hop=sin(9*t+no*.71);
  p.save();p.translate(x,y);p.scale(k,k);
  dot(p,6,38,48,7,'#52674135');
  p.translate(0,-12*Math.abs(hop)*speed);
  for(const s of [-1,1])for(const h of [-1,1]){
    const stride=hop*h*speed;
    const x=s*22;
    const path='M'+x+' 6l'+(s*7+stride*16)+' 17l'+(19*stride-3)+' '+(12-9*Math.abs(stride))+'h-7';
    stroke(p,path,outline,10);stroke(p,path,h<0?shade:fur,7);
  }
  if(no===1)stroke(p,'M32 0q54 -4 38 -30q-11 -12 -18 3',shade,6);
  else if(no===2){
    shape(p,'M28 -2Q55 -10 88 -33Q77 -4 51 7Q35 13 28 8Z',fur,outline);
    shape(p,'M69 -20L89 -34L75 -11L66 -13Z','#ffedce');
  }else dot(p,36,-4,rabbit?10:7,9,fur);
  dot(p,0,0,39,elephant?28:20,wash(p,-27,23,fur,fur,shade));
  if(no===4)for(let j=0;j<6;j++)dot(p,j*6-6,9*sin(j*3.1),2,3,'#ffd8a6');
  p.save();p.translate(-31,-19);p.rotate(-.06+.11*hop*speed);
  if(rabbit){
    for(const s of [0,1]){
      dot(p,s*17-2,-27,7,25,fur,.26+s*.18);dot(p,s*17-3,-27,2.7,20,'#edb8ad',.28+s*.18);
    }
  }else if(no===1)dot(p,17,-6,11,13,'#e4a968');
  else if(elephant){
    dot(p,16,-9,22,29,'#899ca3');
    dot(p,15,-8,17,22,'#cba59d');
    stroke(p,'M-18 4q-18 43 -37 5','#9aabaa',11);
  }else{
    if(no===3)stroke(p,'M-3 -17Q-3 -37 15 -40','#956c36',5);
    shape(p,'M-12 -10L-5 -41L9 -15L25 -30L18 -6Z',fur,outline,1.35);
  }
  dot(p,0,0,24,21,fur);dot(p,-13,5,16,10,no===1?'#ffe0b5':fur);
  dot(p,-24,4,4,3,outline);dot(p,-10,-6,3,3,'#171d2e');dot(p,-9,-7,1,1,'#fff');
  dot(p,-15,12,5,4.4,'#a53936');p.restore();p.restore();
}

export function createPapayaPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefd','#fffefa','#fffefe'),dust=grain(p);
  const tree=liftPaper(cut(ink,0,0,393,540,'M0 0H390V222L242 266L208 364L182 402L181 486L113 515H0Z'));
  const chase=liftPaper(cut(ink,408,293,563,282));
  const group=cut(ink,403,0,369,281);
  const bull=liftPaper(cut(ink,403,0,369,281,'M0 0H169L162 42L144 62L168 101L135 104L117 138L111 196L131 217L127 240L87 263H0Z'));
  const atLake=liftPaper(cut(ink,0,612,376,311));
  const sky=atLake.getContext('2d')!;
  sky.save();sky.globalCompositeOperation='destination-out';
  dot(sky,285,241,26,26,'#000');sky.restore();
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    const q=twoSplashes(a,d);
    p.drawImage(paper,0,0,1000,1414);
    if(!i){
      const sprint=ease(a.run,a.herd,d);
      // 横过来时先让树梢和水面同框。果子仍按下落的平方走，水花和涟漪共用入水点。
      const wide=fold*(1-q.run),treeScale=1-.273*wide,lake=678-165*wide;
      bloom(p,217,lake-110,272,227,'#aadc99');bloom(p,275,lake+18,214,94,'#8ad7d8');
      p.drawImage(tree,206-233*treeScale-61*sprint,24*wide,487*treeScale,693*treeScale);
      const fall=q.one;
      const x=206+25*fall-61*sprint,y=87+(lake-87)*fall*fall;
      const k=.76+.34*fall;
      fruit(p,x,y+49*(1-q.first)*Number(fall===1),fall,k,q.first,t);
      if(fall===1)ripple(p,x,lake+13,137,31,(t*.34)%1);
      if(q.run>0){
        p.save();p.globalAlpha=q.run;
        bloom(p,221,695+47*sprint,274,96,'#b8cd7d');
        bloom(p,251,687+57*sprint,211,48,'#e7d69c');p.restore();
      }
      p.save();p.translate(0,(126*(1-fold)*q.run-114*wide)*(1-sprint)+34*sprint);
      for(let j=4;j>=0;j--){
        const u=j===0?1:q.enter[j];
        if(!u)continue;
        const ground=472+191*sprint-52*(j%2);
        const tx=j===0?367-283*q.run:88+80*j+55*(1-u);
        const s=(j===0?1.21-.65*sprint:.64)*u;
        race(p,j,tx,ground+(j===0?-41*sin(PI*q.run):0),s,t,q.run*(1-q.halt));
      }
      p.restore();
    }else if(i===1){
      // 野牛迎面挡住队伍，上方的脚步停住，下面才看清大家面向谁。
      const s=1.27-.27*q.halt;
      bloom(p,461,452,483,93,'#bde199');
      p.save();p.translate(469+85*q.halt+34*(1-q.halt)*sin(t*2.1),309+48*fold-10*(1-q.halt)*Math.abs(sin(t*9)));
      p.scale(s,s);p.drawImage(chase,-281,-141);p.restore();
      if(q.halt>0){
        p.save();p.globalAlpha=q.halt;p.drawImage(bull,-148+227*q.halt,219+36*fold,378,278);p.restore();
      }
      p.save();p.globalAlpha=ease(a.elephant,a.stop,d);
      p.drawImage(group,391-10*q.listen,876-38*q.ask,521+29*q.listen,391+28*q.listen);
      p.restore();
    }else{
      const scale=1.32+.117*q.home;
      p.save();p.translate(966,27);p.scale(scale,scale);
      p.translate(-376,0);
      p.drawImage(atLake,0,0);
      bloom(p,285,240,38,33,'#9fd9d4');
      fruit(p,294-9*q.two,58+182*q.two*q.two,q.two,.32,q.second,t);
      if(q.two===1)ripple(p,283,242,54,14,(t*.66)%1);
      if(d>a.splash){
        const smile=ease(a.splash,a.smile,d);
        p.save();p.globalAlpha=smile;
        for(let j=0;j<5;j++){
          const x=57+37*j,y=118+18*sin(j)-4*sin(t*5+j);
          stroke(p,'M'+x+' '+y+'l-4 -12M'+(x+5)+' '+y+'l4 -13','#deab3d',2.1);
        }
        p.restore();
      }
      p.restore();
    }
    p.fillStyle=dust;p.globalAlpha=.37;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
