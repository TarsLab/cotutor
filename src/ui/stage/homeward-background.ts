/**
 * 《采薇（节选）》原页动景。路、柳树、石头都按同一条路的位置取景，归来时从另一头看。
 * 读到迟迟，前后两步的间隔在地面上缩短。画面停在风雪里，路还没走完。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, liftPaper, mix, seed, shape, stroke, wash, willow, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'homeward'}>['art'];
const { sin, cos, PI } = Math;

function snow(p:Pen,t:number,amount:number,near:number) {
  if(amount<=0)return;
  p.save();
  for(let i=0;i<(near?58:237);i++){
    const u=seed(i+near*773),v=.38+.63*u;
    const y=(seed(i+227+near*104)*1518+t*v*(near?134:79))%1518-50;
    const x=(seed(i+997)*1270-y*(.51-.12*v)+17*sin(2*v+t*.9+y*.005)+2540)%1270-140;
    const r=(near?6.2:2.85)*v;
    p.globalAlpha=amount*(.43+.49*u);
    dot(p,x,y,r+.8,r+1.3,i%7?'#fcfeff':'#41829795',.72);
    if(near)dot(p,x,y,1.86*r,1.62*r,'#fff4');
  }
  p.restore();
}

function willowTree(p:Pen,t:number,cold:number) {
  shape(p,'M-26 4Q-4 -41 -11 -99L-24 -145 -13 -165 -2 -130 25 -178 37 -175 14 -118 9 -74Q5 -21 22 4L-8 0Z',
    wash(p,-158,17,'#788676','#666857','#404e53'));
  stroke(p,'M-11 -13Q-4 -48 -4 -96L-15 -134','#bcac827b',3);
  for(let i=0;i<12;i++){
    const x=267*seed(i*11)-132,y=-177-81*seed(42+i);
    stroke(p,'M3 -112Q'+x*.4+' '+(y-33)+' '+x+' '+y,'#526566',2+5*seed(i+48));
    p.save();p.globalAlpha=1-.86*cold;
    willow(p,x,y,56+seed(i+71)*102,6+29*sin(t*1.5+.41*i),.76,t*2+i);
    p.restore();
    if(cold>0){
      p.save();p.globalAlpha=cold*.86;
      stroke(p,'M3 -110Q'+x*.4+' '+(y-40)+' '+x+' '+(y-4),'#fcffff',3);
      stroke(p,'M'+x+' '+y+'q-6 30 '+(-18+6*sin(t+i))+' 88','#2647599c',1);p.restore();
    }
  }
}

export function createHomewardPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const c=brush(canvas),paper=grain(c);
  const art=softEdge(1000,1394,[[0,0],[.083,.99],[.43,.95],[.74,1],[.923,1],[.969,.3],[1,0]],
    [[0,0],[.078,.36],[.13,1],[.881,1],[.949,.15],[1,0]]);
  art.reserve(425,639,226,485,.13,.67);art.reserve(785,592,243,447,.145,.69);
  art.reserve(800,117,164,98,.14);
  const p=art.pen;
  const sky=liftPaper(cut(ink,0,0,610,420),167,239);
  const traveller=cut(ink,355,638,61,85,'M27 3L33 1 37 8 36 14 43 22 57 42 51 47 52 55 46 62 49 80 12 82 12 63 6 51 3 43 15 26 27 21 24 12Z');
  const wild=softEdge(338,353,[[0,0],[.3,.91],[.87,.94],[1,0]],[[0,0],[.25,1],[.8,1],[1,0]]);
  wild.pen.drawImage(ink,4,448,338,353,0,0,338,353);
  const hill=wild.finish();
  const springHill=softEdge(910,320,[[0,0],[.4,.92],[.86,.41],[1,0]]);
  const hillPen=springHill.pen;
  for(let j=0;j<440;j++) {
    const x=seed(j)*904,y=177+38*cos(x*.014)+83*(seed(j+81)-.5);
    dot(hillPen,x,y,22+seed(j+12)*34,3+seed(j+14)*28,j%2?'#58867319':'#9eac631c',.26*sin(j+1));
    dot(hillPen,x-4,y+7,3+seed(j+16)*9,4,'#76905524');
  }
  const far=springHill.finish();
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    p.clearRect(0,0,1000,1394);
    const cold=ease(a.bend,a.falling,d),back=ease(a.bend,a.home,d),flurry=ease(a.turn,a.snow,d);
    const spring=.27*ease(a.path,a.march,d)+.73*ease(a.march,a.willow,d),slow=.69*ease(a.snow,a.pace,d)+.31*ease(a.wear,a.empty,d);
    // 横屏前两行，行人走在左边留纸处。转入冬天后等诗句下方有空位，才把路挪回中间。
    const edge=ease(.046,.186,foot);
    const base=935-538*foot,depth=413-141*foot,mid=538-edge*348;
    const squeeze=1-.743*edge,angle=1-2*back;
    p.fillStyle=wash(p,0,base+depth,'#e4ecda','#fff','#f4f4ed','#b0c793','#eff3d6');p.fillRect(0,0,1000,1400);
    p.drawImage(far,96*spring-121,base-254,1092,442);
    p.globalAlpha=cold;p.fillStyle=wash(p,0,base+depth,'#9cbed4','#fff','#f1f8f8','#6091a3','#c4d9df');p.fillRect(0,0,1000,1400);
    p.drawImage(sky,-19-44*back,42,1104,692);
    for(let i=0;i<3;i++)p.drawImage(hill,i*437-242-73*back,base-384+i*74,757,584);
    p.globalAlpha=1;
    for(let i=0;i<7;i++){
      const x=59+i*45-84*spring,y=26+24*seed(i),len=286+215*seed(i+9);
      p.save();p.globalAlpha=(1-cold)*.84;
      willow(p,x,y,len,44+28*sin(t*.8-.15*i),1.04,t*.78+i);p.restore();
    }
    // u 是地面上距观察者的相对距离。逆向回来时先经过同一块石头，再到树旁。
    const project=(u:number,side=0)=>{
      const v=1-u,scale=.13+.87*v*v;
      const z=mix(Math.max(0,u),1-Math.max(0,u),back);
      const curve=sin(2*PI*z-.32)*99+43*sin(PI*z);
      return {x:mid+squeeze*(angle*(curve*(.69+.31*v)+side*scale)+21*(spring-back)),
        y:base+depth*(v*.31+.69*v*v),scale};
    };
    const trail=new Path2D();
    for(const dir of [1,-1])for(let j=0;j<=80;j++){
      const u=(dir===1?j/80:1-j/80)*(1+.9*foot)-.9*foot,b=project(u);
      const x=b.x+dir*(199-122*edge)*Math.min(1.62,b.scale)+1.5*sin(u*73+dir);
      if(j===0&&dir===1)trail.moveTo(x,b.y);else trail.lineTo(x,b.y);
    }
    trail.closePath();
    p.globalAlpha=.78-.45*sin(back*PI);
    shape(p,trail,wash(p,base,base+depth,'#f5f4dc42','#f8f0d5','#cdb592'));
    p.globalAlpha=cold;
    shape(p,trail,wash(p,base,base+depth,'#e6f4f600','#d0e4e9','#f6fbff'));
    p.globalAlpha=1;
    for(let j=0;j<221;j++){
      const u=seed(13+j),b=project(u);
      const x=b.x+(j%2?1:-1)*(195-87*foot+220*seed(j+52))*b.scale;
      p.save();p.globalAlpha=1-cold;
      dot(p,x,b.y,(6+19*seed(28+j))*b.scale,4*b.scale,'#7b824d6b',-.12);
      stroke(p,'M'+x+' '+b.y+'q-6 -13 -1 '+(-16*b.scale),'#797b3755',1.4);
      p.globalAlpha=cold;dot(p,x,b.y,21*b.scale,4*b.scale,'#6290a56b',-.12);p.restore();
    }
    snow(p,t,flurry,0);
    const tree=project(mix(.38,.62,back),-782-218*back),stone=project(mix(.7,.3,back),543);
    p.save();p.translate(tree.x,tree.y);
    const size=(.36+tree.scale*1.45)*(1-.44*edge);
    p.scale(size,size);willowTree(p,t,cold);p.restore();
    p.save();p.translate(stone.x,stone.y);
    const rock=stone.scale*1.27;
    p.scale(rock,rock);shape(p,'M-65 3L-45 -27 -28 -32 -6 -57 21 -53 54 -16 58 9Z','#667d7c');
    shape(p,'M-64 3L-11 -22 -6 -57 20 -51 9 -18Z','#98aaa6');
    p.globalAlpha=cold;stroke(p,'M-43 -27L-28 -31 -7 -57 20 -53 32 -39','#f5f9fb',9);p.restore();
    // 步幅取地面上的距离，投影后远处自然紧密。拐弯时不叠两道人影。
    const travel=ease(a.home,1,d),at=mix(.19+.29*spring,.12+.37*travel-.17*travel*travel,back);
    const person=project(at),sz=(.47+person.scale*1.76)*(1-.26*edge);
    const phase=PI*(10*spring+15*travel-7*travel*travel);
    p.save();p.globalAlpha=1-.91*sin(back*PI);
    for(let j=1;j<=11;j++){
      const q=at-j*(.041-.022*slow)-.0013*j*j;
      if(q<0)break;
      const b=project(q);
      dot(p,b.x+(j%2?9:-9)*b.scale,b.y,5*b.scale,10*b.scale,back>.52?'#5187997b':'#9f825161',angle*.15);
    }
    p.translate(person.x,person.y);p.scale(sz,sz);
    dot(p,1,0,25,5,'#324e576a');
    for(const k of [-1,1]){
      const x=k*8,heel=-1-(6-3*slow)*Math.max(0,k*sin(phase));
      stroke(p,'M'+(x*.72)+' -54L'+(x+k*3*cos(phase))+' -25L'+x+' '+(heel-4),'#132d43',11);
      stroke(p,'M'+x+' -38L'+(x+3)+' '+(heel-6),'#45596c',4);
      dot(p,x,heel,6,4,'#102938');
    }
    p.translate(0,-1.9*cos(2*phase)+.42*sin(2*t));p.rotate(.029*sin(phase)-.025*slow);
    p.drawImage(traveller,-30,-126);p.restore();
    snow(p,t,flurry*.79,1);
    c.drawImage(art.finish(),0,0);c.fillStyle=paper;c.fillRect(0,0,1000,1371);
  };
}
