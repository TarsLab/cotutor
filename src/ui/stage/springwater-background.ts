/**
 * 《三月桃花水》有两种看水的距离。浅滩的花瓣绕石转，静水里一只燕子和柳条共用一条水线。
 * 水上的翅膀只画一次。水下那一半沿涟漪分行取样，水静时轮廓重新合上。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, dot, grain, ring, seed, shape, stroke, wash, willow, type Pen } from './scene-watercolor.ts';
import { light } from './scene-margin.ts';
import { softEdge } from './scene-edge.ts';

type Art=Extract<LandscapeDesign,{renderer:'springwater'}>['art'];
const {sin,cos,PI}=Math;

function petal(c:Pen,x:number,y:number,k:number,a:number) {
  c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);
  shape(c,'M-13 0Q-5 -13 11 -7L9 -3L14 -1Q11 8 -13 0Z','#ee9395','#c96673',.51);
  shape(c,'M-11 0Q-2 -9 10 -6L7 -3Z','#ffe1da');
  c.restore();
}

function pebble(p:Pen,x:number,y:number,k:number) {
  p.save();p.translate(x,y);p.scale(k,k);
  dot(p,4,5,58,9,'#23687460');
  shape(p,'M-49 0Q-37 -28 -9 -39Q19 -47 43 -8L46 1Q-6 8 -49 0Z',wash(p,-43,1,'#baae94','#8e8477','#526866'),'#6e786e');
  shape(p,'M-41 -9Q-28 -45 -4 -40L27 -28L12 -20L-17 -23Z','#c6b897');
  stroke(p,'M-26 -25Q-4 -48 23 -29M-41 1Q-24 6 36 4','#fffce0',2.4);
  p.restore();
}

function swallow(c:Pen,x:number,y:number,t:number) {
  c.save();c.translate(x,y);c.rotate(-.084);
  for(const f of [-1,1]){
    c.save();c.scale(f*.54,.52+.31*sin(t*7));c.rotate(-.28);
    shape(c,'M-9 1Q-31 -38 17 -72Q-5 -33 22 -4Z',f===1?'#244054':'#3a5666');c.restore();
  }
  shape(c,'M-39 -2Q-28 -11 -16 -8Q9 -12 28 0L59 -11L37 4L53 16L21 5Q-3 11 -27 2Z','#1c3341');
  shape(c,'M-24 -1Q-3 2 16 5Q-3 12 -24 2Z','#f8eade');
  dot(c,-23,-1,6,3,'#b76139');dot(c,-27,-5,1.3,1.2,'#fff');
  c.restore();
}

export function createSpringwaterPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art) {
  const c=brush(canvas),sky=layer(691,142);
  const stream=softEdge(691,318,[[0,1],[.55,.99],[.77,.79],[1,0]],[[0,0],[.21,.7],[.43,1],[1,1]]);
  stream.reserve(126,149,139,106,.14);
  const p=stream.pen,grainFill=grain(p);
  const top=softEdge(774,443,[[0,1],[.45,1],[.99,0]]);
  top.pen.drawImage(ink,0,0,715,394,0,0,774,443);
  const blossoms=top.finish();
  const shore=softEdge(1000,343,[[0,0],[.65,.36],[1,.81]]);
  shore.pen.drawImage(ink,0,394,715,309,0,0,1000,346);
  const bank=shore.finish();
  return (_time:number,t:number,d:number,_hand:boolean,_presence=1,foot=0)=>{
    const e=(u:number,v:number)=>ease(u,v,d);
    const wake=e(.035,a.petal), bend=e(a.petal,a.eddy), rock=e(a.eddy,a.stone);
    const calm=e(a.stone,a.mirror), willowIn=e(.672,a.willow),scoop=e(.773,a.scoop);
    // “燕子飞过天空”读到中间时，整只鸟和倒影都应已入画。飞到“白云”末尾再交给柳梢。
    const splash=sin(PI*e(.789,.899)), flight=e(a.mirror-.041,a.swallow+.083);
    c.fillStyle='#fffdfc';c.fillRect(0,0,1000,1414);
    c.drawImage(blossoms,-89*wake-31*calm,-17-18*calm,1000+86*wake+32*calm,501);
    c.drawImage(bank,0,1071);
    light(c,735,85,357,'#97b8cf5c','#9fc3dd00');
    sky.fillStyle=wash(sky,0,143,'#88c5de','#d0eaeb','#ffefdb');
    sky.fillRect(0,0,691,142);
    for(let i=0;i<23;i++){
      const x=49*i-120-124*calm+7*sin(t*.17+i*.33),y=72+28*sin(.6*i);
      dot(sky,x,y,63,13+12*seed(i),i%3?'#fffff197':'#fff8f898');
    }
    for(let i=0;i<17;i++){
      const x=792+17*i-321*willowIn;
      willow(sky,x,-5,67+60*seed(i),-16+7*sin(i+t),.74,i+t*.51);
    }
    if(flight>0&&flight<1)swallow(sky,739-799*flight,91+12*sin(15*flight),t);
    p.fillStyle=wash(p,134,305,'#d6ece7','#76bcca','#b0e0d7','#eff5e1');
    p.fillRect(0,0,691,318);p.drawImage(sky.canvas,0,0);
    p.save();p.translate(0,284);p.scale(1,-1);p.globalAlpha=.75;
    const stir=1.2+10*(1-calm)+8*splash+7*sin(PI*e(.631,.694));
    for(let j=0;j<142;j+=3) {
      const dx=stir*(sin(.36*j+4*t+29*d)+.42*cos(.79*j+3*t));
      p.drawImage(sky.canvas,0,j,691,3,dx,j,691,3);
    }
    p.restore();
    for(let j=0;j<39;j++){
      const x=691*seed(90+j)+13*sin(t*.91+j);
      dot(p,x,145+137*seed(j),4+32*seed(j+3),1.25,j%2?'#fefedfb9':'#327e953d');
    }
    for(const [j,x] of [354,401,475,589,663,604].entries()){
      const px=x+237*(1-wake)-98*rock-691*calm,y=186+39*sin(j*3.94)+3*j,k=.43+.76*seed(j+9);
      for(let i=0;i<2;i++)ring(p,px+26,y,87*k,21*k,t*.5+rock*.93+.5*i,'#fffde8');
      pebble(p,px,y,k);
      const hit=sin(PI*e(.405+.003*j,.503+.002*j));
      if(hit)for(let q=0;q<9;q++){
        const phase=(q*.192+t*1.03)%1;
        dot(p,px+37*k+phase*43*seed(q),y-71*hit*4*phase*(1-phase)*seed(q+10),2.6,2.1,'#f3ffff');
      }
    }
    for(let j=0;j<24;j++){
      const u=seed(j),v=seed(j+9),q=2*PI*(bend*.96+.13*t+u);
      const x=688*u+223*wake+24*sin(t*.6+j)-189*calm;
      const y=143+117*v;
      const spiral=sin(PI*e(.189,.46))*(j%3?1:.41);
      const nx=x+(459+107*cos(q)-x)*spiral,ny=y+(187+33*sin(q)-y)*spiral;
      const petals=sin(PI*e(.076,.568));
      petal(p,nx,ny,(.3+.37*v)*(.6+.63*petals),.51*cos(q));
      if(j%3===0)ring(p,nx,ny,39,9,t*.41+j*.63,'#fffbe8');
    }
    // 捧起的一小蓬水返落，掠过柳梢倒影。不是在水面画一朵实物红莲。
    if(scoop>0){
      for(let j=0;j<23;j++){
        const k=e(.791+.02*seed(j),.872+.042*seed(j+7));
        const x=436+(seed(j)-.5)*279*k,y=203-139*seed(j+16)*sin(PI*k);
        if(k>0&&k<1) {
          dot(p,x,y,3,5,'#f7ffff',.47*cos(j));
          dot(p,x-1,y,1.5,4,'#a4d6e1');
        }
        if(k===1&&j%4===0)ring(p,x,y,58,16,t*.41+j*.112,'#fffceb');
      }
    }
    p.fillStyle=grainFill;p.fillRect(0,0,691,318);
    const water=stream.finish();
    c.save();c.globalAlpha=1-foot;c.drawImage(water,447,0,558,240);
    c.globalAlpha=foot;c.drawImage(water,411,1206,590,171);c.restore();
    for(let i=0;i<22;i++){
      const u=seed(i),x=944-28*sin(i*2.38+t*.7)-8*calm;
      const y=165+923*((u+t*.049+.77*d)%1);
      const w=1-ease(155,210,y)+ease(1065,1100,y);
      petal(c,x-159*w*seed(i+19),y,(.33+.49*seed(i+1))*(.69+Math.min(.37*wake,1-calm)),sin(i*2+t*.67));
    }
    for(let j=0;j<11;j++){
      const x=38+883*seed(12+j),y=1265+62*seed(j);
      if(x>385&&foot>.3)continue;
      ring(c,x,y,91,17,t*.41+j*.38,'#608ea869');
      petal(c,x-67*cos(t*.25+j+5*d),y-4,.81+.28*sin(j),.3*sin(t+j));
    }
  };
}
