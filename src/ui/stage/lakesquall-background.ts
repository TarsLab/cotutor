/**
 * 《六月二十七日望湖楼醉书》。远山固定，三层云脚的行速和船头的雨珠各不相同。
 * 黑云只掠过山腰。风先挟雨横走，再从同一方向散云，湖心照见天空。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, liftPaper, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { glitter, ripples } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'lakesquall'}>['art'];
const { sin, cos, PI } = Math;

function inkCloud(n:number){
  const cloud=softEdge(724,189,[[0,0],[.22,1],[.75,1],[1,0]],[[0,0],[.18,1],[.87,1],[1,0]]),c=cloud.pen;
  for(let k=0;k<72;k++){
    const x=43+seed(29.9*k+n)*603,u=seed(45.1*k+3*n);
    const y=92+25*sin(.013*x)+46*(u-.5);
    c.save();c.translate(x,y);c.scale(119*(.4+u),65*(1.2-u*.42));
    const g=c.createRadialGradient(0,0,.21,0,0,1);
    g.addColorStop(0,k%3?'#2e40545c':'#38475285');g.addColorStop(.65,'#43557221');g.addColorStop(1,'#495b6e00');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  return cloud.finish();
}

function mountain(c:Pen,y:number,phase:number,h:number,tint:string){
  const b=new Path2D('M-15 377');
  for(let j=-15;j<=1020;j+=5){
    const x=j*.021+phase;
    b.lineTo(j,y-h*(.35*sin(x)+.34*cos(x*.73)+.09*cos(3*x)+.19*seed(j+8)));
  }
  b.lineTo(1020,377);b.closePath();
  shape(c,b,wash(c,y-h,y+88,tint,tint+'be',tint+'12'));
}

function pearls(c:Pen,t:number,rain:number,blow:number){
  if(!rain)return;
  c.save();
  for(let j=0;j<154;j++){
    const u=seed(j),f=(seed(j+17)+t*(1.28+.55*u))%1;
    const v=(.66+.34*u), y=61+f*v*546,x=seed(j*7+28)*1296-120+blow*.54*(y-182);
    c.globalAlpha=rain*(.43+.52*u);c.lineWidth=v*1.9;
    c.strokeStyle=j%5?'#faffff':'#8a9aa4';c.beginPath();c.moveTo(x,y);
    c.lineTo(x+14*blow*v,y+v*26);c.stroke();
    if(y>436&&u>.76)dot(c,x,y,2.7*u,5.4*u,'#ffffff',-.44*blow);
  }
  // 珠子先落在舷边，碰撞后弹起的高度逐步降低。
  for(let j=0;j<38;j++){
    const phase=(t*1.84+seed(j+5))%1, x=361+seed(j+84)*612;
    const y=606+.00036*(x-903)**2,u=seed(3*j+17);
    const h=(28+u*64)*(1-phase)*Math.abs(sin(phase*PI*2));
    c.globalAlpha=rain*(1-phase*.59);
    dot(c,x+(blow*67+58*cos(j))*phase,y-h,2.7+u*3,3+2*u,'#fcffff');
    ring(c,x,y,26+18*u,8,phase,'#f4fdff');
  }
  c.restore();
}

export function createLakesquallPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const c=brush(canvas),paper=grain(c);
  const hills=layer(1000,371);
  mountain(hills,291,.32,91,'#7399a6');
  mountain(hills,339,6.83,71,'#486d79');
  const boat=liftPaper(cut(ink,379,144,145,43,'M1 42L25 24L28 16L33 16L35 22L46 26L51 20L83 9L103 17V1H107L108 20L143 10L127 26L85 33L26 36L16 33Z'));
  const roof=liftPaper(cut(ink,0,82,315,262,'M0 27L65 10L92 34L116 52L160 61L159 82L132 104L120 162L269 139L315 226L229 262H0Z'),169,229);
  const clouds=[inkCloud(1),inkCloud(22),inkCloud(59)];
  const edge=softEdge(1000,704,[[0,0],[.128,.89],[.69,1],[1,.9]]);
  // 让云墨和水色向诗句一侧收淡，不在单行文字后铺底。
  const skyMask=softEdge(1000,700,[[0,.86],[.38,.91],[.47,.56],[.63,.51],[.78,.96],[1,1]],[[0,.97],[.22,.273],[.5,.31],[.67,1],[1,1]]);
  const p=edge.pen;
  return (_time:number,t:number,d:number,_manual:boolean)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const come=ease(0,a.cloud,d), pitch=ease(a.cloud,a.ink,d);
    const heavy=ease(a.shore,a.pearl,d), peak=ease(a.pearl,a.rain,d);
    const blow=ease(a.rain,a.wind,d), flee=ease(a.wind-.047,a.split,d);
    const breakUp=ease(a.split-.095,a.clear,d),sky=ease(a.clear,a.glass,d);
    const storm=(.43*come+.57*pitch)*(1-breakUp);
    const rain=(.74*heavy+.26*peak)*(1-flee);
    const gust=blow*(1-breakUp);
    const deep=17*come+38*heavy+66*peak-100*breakUp;
    p.fillStyle=wash(p,0,371,'#98d1e5','#cbe9ee','#fffbf1');p.fillRect(0,0,1000,371);
    p.save();p.globalAlpha=.29+storm*.6;
    p.drawImage(hills.canvas,-deep*.22-4,4,1033,350);p.restore();
    for(let j=0;j<3;j++){
      p.save();
      p.globalAlpha=(.08+.64*come+.23*pitch)*(1-breakUp);
      const x=432+164*j-228*pitch-281*come+986*flee+241*j*breakUp+13*sin(t*.32+j);
      const y=6+j*34+43*pitch+18*sin(.49*t+j);
      p.drawImage(clouds[j],x,y);p.restore();
    }
    p.fillStyle=wash(p,351,691,'#fffbf1','#cce4e6','#98c2d7');p.fillRect(0,351,1000,353);
    p.save();p.globalAlpha=storm*.48;
    p.fillStyle=wash(p,353,683,'#9cafb20b','#738d99','#335767');p.fillRect(0,352,1000,364);
    p.restore();
    p.save();p.globalAlpha=.54-.49*sky;
    ripples(p,t,1000,362,336,158,'#eafafb8a','#607d8766',.83+gust*2.4);p.restore();
    p.save();p.globalAlpha=.64-.5*storm;glitter(p,t,618+100*sky,375,135,219,'#fffefd');p.restore();
    const z=1.22+1.1*heavy-1.34*breakUp;
    p.save();p.translate(781-71*heavy+53*breakUp+6*sin(t*.84),558+7*heavy+5*breakUp+3*sin(1.5*t));
    p.rotate(.022*sin(1.6*t)+.042*rain*sin(t*2.4));
    p.scale(z,z);p.translate(-78,-25);
    p.save();p.globalAlpha=.37;p.translate(0,71);p.scale(1,-1);
    p.drawImage(boat,0,0);p.restore();p.drawImage(boat,0,0);
    p.restore();
    p.drawImage(roof,-19-deep*.48,421-35*heavy+63*sky,364+deep,301+deep*.73);
    if(heavy>0){
      p.save();p.globalAlpha=heavy*(1-breakUp)*.84;
      shape(p,'M302 720Q483 603 1013 593L1014 620Q513 620 359 719Z','#795044','#504d41',2);
      stroke(p,'M340 701Q534 594 1013 598','#f4d6a3',3);p.restore();
    }
    pearls(p,t,rain,gust);
    for(let j=0;j<7&&gust>0;j++){
      const x=18+912*((j*.42+t*.49)%1),y=133+59*j;
      p.save();p.globalAlpha=gust;
      stroke(p,'M'+x+' '+y+'q59 -18 134 -23t110 -21','#fffdf89e',2.8);
      p.restore();
    }
    skyMask.pen.clearRect(0,0,1000,700);
    skyMask.pen.drawImage(edge.finish(),0,0);c.drawImage(skyMask.finish(),0,669);
    c.fillStyle=paper;c.fillRect(0,670,1000,697);
  };
}
