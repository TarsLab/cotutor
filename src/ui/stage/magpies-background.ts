/**
 * 《树和喜鹊》让第一棵树一直留在中央。新树从根上长出来，每棵只安一个窝、一只鸟。
 * 飞出去和飞回来走相反方向。结尾留着前页的树冠，天色越过纸边，写字区仍是原书。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { bloom } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'magpies'}>['art'];
const { sin }=Math;

const grove=[
  [753,1188,1.04], [541,1118,.64], [909,1163,.81], [642,1093,.71], [851,1055,.5],
] as const;
export function neighbor(a:Art,d:number,j:number){
  const tree=j===0?1:ease(a.lone+.01*j,a.grow+.008*j,d);
  const nest=j===0?ease(a.tree,a.nest,d):ease(a.grow+.01*j,a.branch+.004*j,d);
  const bird=j===0?ease(a.nest,a.solo,d):ease(a.branch+.006*j,a.answer,d);
  const out=ease(a.day+.012*j,a.fly+.006*j,d),home=ease(a.dusk-.016+.009*j,a.home+.005*j,d);
  return {tree,nest,bird,out,home,air:out-home,eye:1-ease(a.home+.005*j,a.sleep,d)};
}

function twig(p:Pen,j:number,nest:number,spring:number){
  p.save();p.scale(j%2?-1:1,1);
  const bark=wash(p,-232,0,'#75422c','#975835','#5c3a28');
  for(const [path,width] of [
    ['M0 0Q-3 -50 7 -124',23],['M7 -124Q-42 -142 -71 -211',14],['M-37 -158L-82 -161',9],
    ['M6 -121Q40 -149 53 -211',14],['M38 -169Q55 -174 76 -195',10],['M42 -176L29 -210',7],
    ['M-58 -186L-43 -206',8],['M9 -122L-8 -183',9],
  ] as const){
    stroke(p,path,'#603920',width+3);stroke(p,path,bark,width);stroke(p,path,'#d3915949',width*.33);
  }
  for(const [n,x,y,angle] of [[0,51,-209,-1.3],[1,52,-207,-.65],[2,73,-193,-.45],[3,27,-204,-2.1],[4,-73,-207,-2.4],[5,-76,-162,-2.8]]){
    const z=(n<2?.56:.24)+spring*.73;
    leaf(p,x,y,21*z,16*z,angle,'#71a546');leaf(p,x,y,15*z,9*z,angle-.55,'#a7be42');
  }
  if(nest>0){
    p.save();p.translate(3,-137);p.scale(nest,nest);
    dot(p,0,-10,44,15,'#513524');
    shape(p,'M-49 -15Q-10 3 47 -14Q37 22 5 21Q-33 23 -49 -15Z',
      wash(p,-11,19,'#e3a64e','#84542d','#5f3a28'),'#724a23',1.4);
    for(let k=0;k<17;k++){
      const x=(k%2?1:-1)*seed(k)*29,y=21*seed(k+13)-11;
      stroke(p,'M'+(x-17)+' '+y+'q28 '+(k%3?14:-4)+' 39 '+(10*sin(k)),k%3?'#c88852':'#673619',2.5);
    }
    p.restore();
  }
  p.restore();
}

function birdlet(p:Pen,t:number,eye:number,air:number,talk:number){
  const flutter=sin(t*12),speak=(.5+.5*sin(t*17))*talk;
  p.save();p.rotate(.11*air);
  shape(p,'M8 1L61 18L75 28L4 13Z','#203044');
  stroke(p,'M13 8L57 19','#31717b',3);
  dot(p,1,1,29,17,'#282737',.25);
  dot(p,-4,6,21,12,'#fffdf1',.21);
  p.save();p.translate(-16,-13);p.rotate(.18*sin(t*3.2)*eye);
  dot(p,0,0,14,14,'#252333');
  if(eye>.37){dot(p,-6,-3,3,3,'#fff6cc');dot(p,-6.6,-3,1.6,1.6,'#151320');}
  else stroke(p,'M-10 0Q-7 3 -3 0','#d0ccc4',1.7);
  for(const sign of [-1,1]){
    p.save();p.translate(-11,-1);p.rotate(sign*.38*speak);
    shape(p,'M0 -2L-14 2L0 3Z','#a8632b');p.restore();
  }
  p.restore();
  p.save();p.translate(-7,-4);p.rotate(.3-air*(1.24+.96*flutter));
  shape(p,'M0 0Q0 -16 25 -14L51 -4Q42 7 27 5Q8 13 0 0Z','#273e51');
  shape(p,'M1 -2Q11 -17 29 -12L18 -2Z','#fffdf7');
  for(let j=1;j<4;j++)stroke(p,'M20 '+j+'L45 '+(2*j-10),'#599293',1.37);
  p.restore();p.restore();
}

export function createMagpiesPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefc','#fffefd','#fffefc'),dust=grain(p);
  const sun=liftPaper(cut(ink,231,26,47,48,'M7 20C9 -2 37 3 43 21Q43 41 23 44Q4 41 7 20Z'),204,252);
  const leaves=liftPaper(cut(ink,245,149,21,22,'M0 21L2 3H19L17 19Z'),139,235);
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    const morning=ease(a.answer,a.day,d),night=ease(a.fly,a.dusk+.066,d);
    const rise=1-ease(a.lone,a.branch,d),sky=fold*rise;
    p.drawImage(paper,0,0,1000,1414);
    if(i){
      p.save();p.globalAlpha=.71*night;
      bloom(p,872,208,199,122,'#bccde9');
      dot(p,908,202,37,38,'#ffe699');dot(p,893,191,35,38,'#fcfbef');
      for(let j=0;j<13;j++)dot(p,676+284*seed(j),162+142*seed(j+9),2.6,2.6,'#fff');
      p.restore();return;
    }
    const dy=115*sky;
    p.save();p.translate(0,-dy);
    bloom(p,726,986,291,271,'#fff3c4');
    bloom(p,737,1113,305,123,'#8abb64');
    if(1-night>0){
      p.save();p.globalAlpha=.38+.62*morning;
      p.drawImage(sun,817-147*morning+121*night,836-76*morning+134*night,79,79);p.restore();
    }
    if(night>0){
      p.save();p.globalAlpha=night;
      bloom(p,726,977,311,279,'#435986');
      for(let j=0;j<34;j++){
        const u=1.8+sin(t+j);
        dot(p,533+407*seed(j),766+157*seed(j+77),u,u,'#fffada');
      }
      p.restore();
    }
    for(let j=grove.length-1;j>=0;j--){
      const [x,y,k]=grove[j],q=neighbor(a,d,j);
      if(q.tree===0)continue;
      const s=k*(j===0?1+.16*rise:1);
      const base=y-(j===0?55*rise:0);
      p.save();p.translate(x,base);
      dot(p,-4,4,61*s*q.tree,11*s,'#2c674832');
      p.scale(s*q.tree,s*q.tree);twig(p,j,q.nest,morning);
      p.drawImage(leaves,-92,-220,24,26);p.restore();
    }
    for(const [j,[x,y,k]] of grove.entries()){
      const q=neighbor(a,d,j);if(!q.bird)continue;
      const leaving=q.out>0&&q.home===0,air=q.air;
      const s=k*(j===0?1+.16*rise:1),base=y-(j===0?55*rise:0);
      const perch=base-174*s;
      const drift=air*(517-x+92*j+13*sin(t*.91+j));
      const bx=x+drift,by=perch+air*(793+45*(j%2)+21*sin(1.1*t+j*1.8)-perch);
      const scale=q.bird*(s+(.85-s)*air);
      p.save();p.translate(bx,by);p.scale((leaving||(!air&&j%2)?1:-1)*scale,scale);
      birdlet(p,t+j,q.eye,air,q.eye*(.47+.42*sin(3*t+j)));
      p.restore();
    }
    p.restore();p.fillStyle=dust;p.globalAlpha=.5;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
