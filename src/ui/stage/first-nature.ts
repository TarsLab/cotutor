/**
 * 一年级动景共用的水彩笔触。先在纸面坐标铺干湿渐变，再画叶脉、鱼鳍和水纹。
 * 身体与尾巴绕各自的关节摆动，游向和出入水的位置由每篇的画笔决定。
 */
import { dot, leaf, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

const { sin, cos } = Math;

export function bloom(p:Pen,x:number,y:number,rx:number,ry:number,tone:string,tilt=0) {
  p.save(); p.translate(x,y); p.rotate(tilt); p.scale(rx,ry);
  const g=p.createRadialGradient(.02,-.04,.1,0,0,1);
  g.addColorStop(0,tone);g.addColorStop(.48,tone+'af');g.addColorStop(1,tone+'00');
  p.fillStyle=g;p.fillRect(-1,-1,2,2);p.restore();
}

/** 只晕开原插图的四边。画布建立时调用一次，保留画中白衣、雪地和眼白。 */
export function softEdges(pic:HTMLCanvasElement,margin:number) {
  const p=pic.getContext('2d')!;
  p.save();p.globalCompositeOperation='destination-in';
  for(const vertical of [false,true]){
    const n=vertical?pic.height:pic.width;
    const stop=Math.min(.5,margin/n);
    const wash=p.createLinearGradient(0,0,vertical?0:n,vertical?n:0);
    wash.addColorStop(0,'#0000');wash.addColorStop(stop,'#000');
    wash.addColorStop(1-stop,'#000');wash.addColorStop(1,'#0000');
    p.fillStyle=wash;p.fillRect(0,0,pic.width,pic.height);
  }
  p.restore();return pic;
}

export function carplet(p:Pen,t:number,red=true,side=false) {
  const swish=sin(6.2*t),sweep=sin(6.2*t-1.4);
  const dark=red?'#7b2533':'#143f4a',ember=red?'#d84d3a':'#395b63',tan=red?'#ed8554':'#80a59d';
  p.save();p.scale(1,side?1.18:1);
  p.save();p.translate(-20,0);p.rotate(.18*swish);
  shape(p,'M7 -9Q-7 -5 -23 -3L-23 3Q-9 4 7 9Z',ember);
  p.translate(-20,0);p.rotate(.4*sweep);p.globalAlpha*=.84;
  shape(p,'M3 -2Q-6 -2 -22 -14Q-23 -5 -16 0Q-24 6 -24 14Q-9 4 3 2Z',tan,ember,1);
  for(let i=-2;i<=2;i++)stroke(p,'M0 0L-19 '+i*4.6,ember,.85);
  p.restore();
  for(const flip of [-1,1]){
    p.save();p.scale(1,flip);p.translate(4,6);p.rotate(.12*swish*flip);
    p.globalAlpha*=.64;
    shape(p,'M7 0Q-7 -1 -18 14Q-8 17 7 0Z',tan,ember,1);p.restore();
  }
  shape(p,'M30 0C26 -14 6 -19 -21 -9Q-30 -4 -36 0Q-30 5 -21 9C3 17 25 14 30 0Z',
    wash(p,-13,13,ember,dark,ember,tan),dark,.8);
  shape(p,'M-24 0Q-14 -11 7 -9Q-5 -5 -24 0Z','#fff2a661');
  for(let j=0;j<8;j++)dot(p,8-3*j,3+2*sin(j),1.4,1,'#ffe18d77');
  for(const flip of side?[-1]:[-1,1]){
    p.save();p.scale(1,flip);dot(p,17,7,3.65,3.45,'#faeac5');dot(p,18,7,2.3,2.35,'#232629');p.restore();
  }
  p.restore();
}

// 缺口两侧接向同一处叶柄。上表面和水下看到的叶脉共用几何位置。
export function lily(p:Pen,x:number,y:number,rx:number,ry:number,tilt:number,under=false,key=0) {
  p.save();p.translate(x,y);p.rotate(tilt);p.scale(rx/100,ry/100);
  const path=new Path2D();
  path.moveTo(2,5);
  const edge=(a:number)=>1+.028*sin(7*a+key)+.036*cos(4*a-key)+.02*cos(13*a+3*key);
  for(let j=0;j<=94;j++){
    const a=mix(.69,6.69,j/94),r=100*edge(a);
    path.lineTo(r*cos(a),r*sin(a));
  }
  path.closePath();
  p.fillStyle=under?wash(p,-91,96,'#8baf5d','#4c875a','#235c4c'):wash(p,-85,82,'#9dbc68','#489570','#196961');
  p.fill(path);p.save();p.clip(path);
  for(let j=0;j<32;j++){
    const a=seed(3*j+2)*6.28,r=89*Math.sqrt(seed(j+23));
    dot(p,r*cos(a),r*sin(a),18*seed(55+j)+8,13,j%2?'#24523817':'#fbffa518',a);
  }
  for(let j=0;j<=15;j++){
    const a=.68+6.02*j/15,r=99*edge(a);
    p.save();p.translate(2,5);p.rotate(a);
    stroke(p,'M0 0Q51 -6 '+r+' 0',under?'#eff69c83':'#ddec9d63',1.45);
    stroke(p,'M52 -2Q74 1 89 14M42 -2Q61 -4 76 -16','#edfcc15c',.89);p.restore();
  }
  p.restore();p.lineWidth=1.74;p.strokeStyle='#154c4585';p.stroke(path);dot(p,2,5,4,4,'#f7efa58f');p.restore();
}

export function pearl(p:Pen,x:number,y:number,r:number,wet=1) {
  p.save();p.translate(x,y);p.scale(r/10,wet*r/10);
  dot(p,1,6,11,6,'#104e583f');dot(p,0,0,10,9.6,wash(p,-8,9,'#f9fffd','#80c9d2a1','#267696c2','#beffff'));
  dot(p,-3.2,-4,3.5,2.2,'#fff',-.49);dot(p,4,4,2,1.4,'#efffff');p.restore();
}

export function ripple(p:Pen,x:number,y:number,rx:number,ry:number,progress:number) {
  if(progress<=0||progress>=1)return;
  p.save();p.translate(x,y);p.globalAlpha*=(1-progress)*.91;
  p.lineWidth=2.2;
  for(const sign of [-1,1]){
    p.scale(1,sign);
    p.beginPath();p.ellipse(0,0,rx*Math.sqrt(progress),ry*Math.sqrt(progress),0,.23,2.98);
    p.strokeStyle=sign===1?'#fffee7':'#4a908c';p.stroke();
    if(sign===-1)p.scale(1,-1);
  }
  p.restore();
}

/** 侧看的蜻蜓，四片膜翅绕胸部转动，足尖以停在叶尖的地方为原点。 */
export function dragonfly(p:Pen,t:number,open:number,flying:number,red=true){
  const shell=red?'#c04032':'#247484',joint=red?'#ed7d55':'#71b3ae';
  const beat=sin(t*31),spread=.11+.89*open;
  p.save();p.translate(0,-16-6*flying);
  const feather=(side:number,fore:boolean)=>{
    const k=fore?1:.84;
    p.save();p.translate(fore?-4:3,-4);p.scale(side*k,k);
    p.rotate(-1.24+spread*(fore?.67:.93)+flying*(.46*beat-.23)+(side===-1?.13:-.11));
    p.scale(.47+.53*spread,1);
    shape(p,'M0 0C14 -9 61 -12 69 -3C71 8 19 8 0 0Z',
      wash(p,-9,7,'#fffffff2','#bce3ec95','#cee8e5ac'),'#447883ad',.89);
    stroke(p,'M4 -1Q45 -5 64 -3M12 -1L21 4M25 -3L34 4M40 -3L48 3M54 -3L60 1','#578fa791',.81);
    dot(p,62,-5,4.2,.94,'#9c6349');p.restore();
  };
  feather(-1,true);feather(-1,false);
  p.save();p.translate(6,0);p.rotate(-.129+.058*sin(t*2.2));
  for(let j=0;j<8;j++)dot(p,4.5+j*6.2,-j*j*.11,4.9,3.5-.21*j,j%2?joint:shell,-.037*j);
  p.restore();
  for(let j=0;j<3;j++){
    const x=6*j-7;
    stroke(p,'M'+x+' 3l'+(j*4-7)+' 6l'+(2*j+1)+' '+(7-4*flying),'#4a4638',1.28);
  }
  dot(p,-2,-1,11,6.5,shell);feather(1,false);feather(1,true);
  dot(p,-12,-1,8,7.9,joint);dot(p,-15,-3,5.2,5.5,'#542d25');dot(p,-16,-4.4,1.65,1.8,'#fff');
  p.restore();
}

export function reeds(p:Pen,x:number,y:number,s:number,t:number){
  p.save();p.translate(x,y);p.scale(s,s);
  for(let j=0;j<11;j++)leaf(p,(j-5)*4,2,54+104*seed(j+34),7+9*seed(j+1),-2.75+j*.229+.065*sin(t+j*.38),j%2?'#799458':'#aabb63');
  p.restore();
}
