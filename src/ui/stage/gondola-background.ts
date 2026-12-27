/**
 * 《威尼斯的小艇》。原画先交代艇与码头，视点降到艇内后用透视投影排两岸的屋面。
 * 桥洞沿航道逐座接近，近窗比远窗退出得快。散场过后收起船头，只留月影和泊船。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'gondola'}>['art'];
const { cos, sin, PI } = Math;

function palazzo(j:number) {
  const p=layer(200,263);
  const walls=['#d28c5c','#f0dfb9','#b66448','#e9bd79','#e3be98','#e8d4b0'];
  const w=walls[j%walls.length], n=12+18*seed(j), floor=(258-n)/3;
  p.fillStyle=w; p.fillRect(0,n,200,263-n);
  p.fillStyle='#a25942';p.fillRect(0,n-8,200,10);
  p.fillStyle='#603729';p.fillRect(0,n+2,200,5);
  for(let i=0;i<39;i++){p.fillStyle='#67452547';p.fillRect(6*i,n-7+seed(i)*4,2,5)}
  p.fillStyle='#caa181';p.fillRect(17,n-14,16,12);
  for(let i=0;i<3;i++){
    const y=n+i*floor+15;
    p.fillStyle='#fff1cd';p.fillRect(0,y-9,200,4);
    for(let k=0;k<4;k++){
      const x=24+49*k;
      p.save();p.translate(x,y);
      p.scale(1,floor/76);
      const arch='M-11 51V13A11 12 0 0 1 11 13V51Z';
      shape(p,arch,(i===1&&k===j%4)?'#d29c58':'#30454b','#fff3d5',4);
      stroke(p,'M0 1V50M-10 17H10','#f0d8b4',1.6);
      if(i!==2&&seed(54*j+k+i)>.24) {
        p.fillStyle=j%2?'#376970':'#496c54';p.fillRect(-20,6,8,46);p.fillRect(12,6,8,46);
      }
      if(i===1) {
        p.fillStyle='#fbedd4';p.fillRect(-18,49,36,4);
        stroke(p,'M-18 49V36H18V49M-9 49V37M9 49V37M0 49V36','#20282d',1.8);
        if(seed(j+k*13)<.6)for(let f=0;f<8;f++)dot(p,seed(f+7)*29-13,36+seed(f)*7,3.8,3.7,f%3?'#7b7b46':'#b44532');
      }
      p.restore();
    }
  }
  p.fillStyle='#655344';p.fillRect(0,253,200,10);
  for(let i=0;i<350;i++){p.fillStyle='#82471d10';p.fillRect(200*seed(i+33),n+231*seed(i*3),3,12*seed(i+106))}
  return p.canvas;
}

function archway(){
  const p=layer(872,326);
  const span='M0 326V183Q432 -6 872 183V326H711C669 89 203 89 161 326Z';
  shape(p,span,wash(p,93,313,'#f1ddba','#bc9578','#735645'),'#896751',4);
  stroke(p,'M150 326C188 68 684 68 722 326','#f4e5c9',15);
  stroke(p,'M145 326C177 51 695 51 727 326','#9f7f6a',1.8);
  for(let u=0;u<=1;u+=.025){
    const x=u*872,y=173-366*u*(1-u);
    stroke(p,'M'+x+' '+y+'v-47','#a7795b',9);
    stroke(p,'M'+(x+2)+' '+y+'v-47','#f4deb3',5.5);
  }
  stroke(p,'M0 128Q436 -56 872 128M0 177Q436 -7 872 177','#fff1d4',12);
  stroke(p,'M0 135Q436 -50 872 135M0 185Q436 -1 872 185','#87644e',4);
  return p.canvas;
}

function boat(c:Pen,x:number,y:number,s:number,t:number){
  c.save();c.translate(x,y+2.3*sin(t));c.scale(s,s);
  dot(c,0,0,100,5,'#152f4277');
  shape(c,'M-101 -23Q-75 -12 -12 -12Q65 -11 105 -31Q81 -6 60 -3Q-40 4 -79 -6Z','#152f38','#121d2c',2);
  stroke(c,'M-91 -20Q0 -2 94 -26M102 -29l-2 -14','#d3a65c',2.5);
  shape(c,'M-12 -13V-30Q14 -51 42 -33L52 -14Z','#9a3e2c');
  c.translate(-61,-12);
  stroke(c,'M-3 0L-3 -21L5 -36M0 -18L13 1','#2d2727',6);
  dot(c,6,-43,5,5.6,'#ae7555');dot(c,6,-48,10,2.4,'#f4d070');
  stroke(c,'M6 -33L15 -24L23 -27','#fcf5db',5);
  c.rotate(.12*sin(t*1.85));stroke(c,'M-3 -39L62 12','#795038',3);
  c.restore();
}

export function createGondolaPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number) {
  const c=brush(canvas),paper=grain(c), houses=Array.from({length:6},(_,j)=>palazzo(j)), bridge=archway();
  const edge=softEdge(1000,555,[[0,0],[.114,.29],[.222,1],[.932,1],[1,.19]]);
  const p=edge.pen;
  // 借左岸逐渐退到纸边的水色给脚注留位置，窄艇靠右岸。
  if(!i)edge.reserve(238,686,972,401,.138,.719);
  const upper=softEdge(1000,251,[[0,.4],[.28,.99],[.385,.61],[.48,.16],[1,0]]);
  upper.reserve(488,10,347,191,.02,.31);
  const softEnd=softEdge(1000,138,[[0,0],[.27,.16],[.62,.93],[.72,1],[1,0]]);
  softEnd.reserve(166,27,418,143,.07,.78);
  const shore=layer(1000,355);
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const seated=ease(a.skiff,a.seat,d), fromTown=ease(a.turn,a.port,d);
    const dusk=ease(a.port-.018,a.show,d), dark=ease(a.show,a.disperse,d), quiet=ease(a.disperse,a.sleep,d);
    const gone=ease(a.disperse-.045,a.reflection,d);
    const swaying=sin(t*.72);
    const bend=sin(PI*ease(a.traffic,a.port,d));
    const horizon=323-27*seated-38*fromTown,mid=463+141*bend+8*swaying-103*fromTown;
    const reach=seated*.59+ease(a.seat,a.traffic,d)*1.18+ease(a.traffic,a.port,d)*3.65;
    p.clearRect(0,0,1000,555);
    p.save();p.translate(0,1.4*cos(.86*t));
    // 投影到同一个灭点，门槛与倒影共用岸线。越过街角以后，窗和桥先后退出两侧。
    const b=shore;
    b.clearRect(0,0,1000,355);
    b.fillStyle=wash(b,0,300,'#68a6c8','#afceda','#f6e5ce');b.fillRect(0,0,1000,355);
    b.globalAlpha=dusk;
    b.fillStyle=wash(b,0,300,'#1f335d','#666992','#dd9a72');b.fillRect(0,0,1000,355);
    b.globalAlpha=1;
    dot(b,mid+125,142,31,31,'#fff5dd');
    for(let j=0;j<35;j++){
      const x=j*32,h=28+74*seed(j+41);
      b.fillStyle=j%2?'#c69878':'#c38055';b.fillRect(x,horizon-h,33,h);
      shape(b,'M'+x+' '+(horizon-h)+'l17 -10 17 10Z','#8c5746');
    }
    const bell=mid-78;
    b.fillStyle='#b36b48';b.fillRect(bell,113,30,horizon-103);
    b.fillStyle='#ebddc2';b.fillRect(bell-4,100,37,31);
    for(let k=0;k<3;k++){b.fillStyle='#584f46';b.fillRect(bell+10*k,106,5,16)}
    shape(b,'M'+(bell-6)+' 100l20 -57 22 57Z','#577973');
    for(const side of [-1,1]){
      for(let j=15;j>=0;j--){
        const z=j+1.1-reach;
        if(z<.06||z>9)continue;
        const x1=mid+side*373/z,x2=mid+side*373/(z+1);
        if(Math.min(x1,x2)>1002||Math.max(x1,x2)<-2)continue;
        const image=houses[(j+side+7)%6],h=328+seed(j+94*side)*104;
        // 每一窄条取它自己的深度，屋檐向远处收拢，门窗随之变窄。
        const cuts=Math.min(52,Math.max(3,Math.ceil(Math.abs(x1-x2)/6)));
        for(let k=0;k<cuts;k++){
          const u=k/cuts,v=(k+1)/cuts,l=1/(z+u),r=1/(z+v);
          const x=mid+side*373*l,y=horizon+51*l;
          b.drawImage(image,200*u,0,200/cuts,263,x-Math.max(0,side)*373*(l-r)-.6,y-h*l,373*(l-r)+1.2,h*l);
        }
      }
    }
    b.fillStyle='rgba(18,36,66,'+(.12*dusk+.63*dark)+')';b.fillRect(0,0,1000,355);
    if(dark>.01)for(let j=0;j<42;j++){
      const x=j%2?110+269*seed(j+47):696+251*seed(j*7);
      b.fillStyle='rgba(253,203,126,'+(.74*dark*(1-quiet*seed(j)))+')';
      b.fillRect(x,148+88*seed(j+34),5.8,9.2);
    }
    if(dark>0) {
      b.globalAlpha=dark;
      dot(b,mid+125,142,27,27,'#fff6c9');
      b.globalAlpha=1;
    }
    p.drawImage(b.canvas,0,0);
    p.fillStyle=wash(p,horizon,556,'#71acac','#356f78','#1a505a');p.fillRect(0,horizon,1000,556-horizon);
    p.fillStyle='rgba(13,29,60,'+(.77*dark)+')';p.fillRect(0,horizon,1000,556-horizon);
    p.globalAlpha=.32;
    for(let y=0;y<552-horizon;y+=5){
      const wobble=4*sin(y*.26+t*1.4)+6*sin(y*.1+t*.8);
      p.drawImage(b.canvas,0,Math.max(0,horizon-y*.77),1000,4,wobble,horizon+y,1000,5);
    }
    p.globalAlpha=1;
    for(let j=0;j<176;j++){
      const x=1000*seed(j+44),y=seed(j*2.35)*255,u=sin(t*1.6+j*.82);
      p.fillStyle=sin(j*32)>.1?'#ffeecc5c':'#13405f40';
      p.fillRect(x+10*u,y+horizon,3+seed(j+24)*y*.19,1+y/188);
    }
    const calm=ease(a.disperse-.014,a.reflection,d);
    if(calm>0)for(let j=0;j<34;j++){
      const u=sin(.71*j+t*1.52);
      p.fillStyle='rgba(255,228,172,'+(.7*calm*seed(j+10))+')';
      p.fillRect(mid+116+u*(16+j),horizon+14+j*7,15+38*seed(j+12),1.5+seed(j+35)*3);
    }
    for(let j=0;j<2;j++){
      const pass=j?ease(a.traffic-.024,a.turn,d):ease(a.seat-.08,a.clear,d);
      const z=1/(2.92-2.79*pass);
      const x=mid+(j?101:-22)*z;
      if(pass<.97) {
        p.save();p.globalAlpha=(1-ease(.86,.973,pass))*(j?ease(a.arch,a.clear,d):1);
        p.drawImage(bridge,x-436*z,horizon-224*z,872*z,326*z);p.restore();
      }
    }
    p.save();p.globalAlpha=dusk;p.drawImage(bridge,mid-214,horizon-126,428,162);p.restore();
    const busy=ease(a.seat,a.traffic,d)*(1-fromTown);
    for(let j=0;j<6;j++){
      const q=seed(j+71),z=busy*q+ease(a.show,a.disperse,d)*(1-gone);
      const spread=ease(a.show+.03,a.reflection,d);
      const x=mix(mid+((j%2?1:-1)*(245*q+88+129*z)+46*swaying),mid+(j-2.5)*93,fromTown)+(j-2.5)*348*spread;
      boat(p,x,horizon+24+(q*59+55*z)*(1-gone),.22+.46*q+.27*z,t+j*5.3);
    }
    for(let j=0;j<3;j++){
      const u=seed(81+j);
      boat(p,951-37*j,horizon+107+42*j,.72+u*.41,t+u);
    }
    p.globalAlpha=seated*(1-fromTown);
    p.save();p.translate(696-89*bend+swaying*6,442+2*cos(t));
    p.rotate(.037*swaying-.18*bend);
    shape(p,'M-177 106Q-22 -7 0 -129Q21 -9 201 106Z','#2e2926','#191c21',6);
    stroke(p,'M-168 102Q-24 -18 0 -118Q27 -4 188 102','#d7a55d',6);
    shape(p,'M-5 -88V-154L21 -170L11 -151V-100L4 -85Z','#cfcbc2');
    for(let j=0;j<6;j++)p.fillRect(6,-143+7*j,15,3);
    p.restore();
    p.globalAlpha=1-seated;
    if(seated<1){
      const z=1+.25*ease(0,a.seat,d);
      p.drawImage(ink,-43*z+22*swaying-364*(z-1),-540*z+56-40*(z-1),1090*z,1136*z);
    }
    p.restore();
    // 横屏阅读首行时，把远景压到页眉两侧。正文末页的泊船出现在水巷尽头。
    if(i||foot>0){
      const g=upper.pen;g.clearRect(0,0,1000,251);
      g.drawImage(p.canvas,0,80,1000,475,0,-107,1000,440);
      c.save();c.globalAlpha=(i?.85:foot*.82)*presence;c.drawImage(upper.finish(),0,0);c.restore();
    }
    if(!i)c.drawImage(edge.finish(),0,811);
    else {
      c.save();c.globalAlpha=.87*presence;
      const q=softEnd;
      q.pen.clearRect(0,0,1000,138);
      q.pen.drawImage(p.canvas,0,155,1000,351,0,0,1000,148);
      if(calm>0){
        q.pen.save();q.pen.globalAlpha=calm;
        dot(q.pen,670,56,17,17,'#fff1c8');
        for(let k=0;k<12;k++){
          const u=sin(k+t*1.45);
          q.pen.fillStyle='#fff5babd';q.pen.fillRect(660+11*u,78+3*k,15+12*cos(k),1.6);
        }
        q.pen.restore();
      }
      c.drawImage(q.finish(),0,427);c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,i?565:1368);
  };
}
