/**
 * 《牧场之国》。用同一座风车量前后的距离，牛群、远牧场和船各走一层。
 * 两页都能从白天看到只剩灯塔的晚上，课后练习所在的中间一带留给书页。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { glitter, ripples } from './upper-river.ts';
import { horse } from './scene-horse.ts';

type Art = Extract<LandscapeDesign,{renderer:'polder'}>['art'];
const { sin, cos, PI } = Math;

function mill(c:Pen,x:number,y:number,s:number,t:number){
  c.save();c.translate(x,y);c.scale(s,s);
  shape(c,'M-21 74L-13 4Q9 -29 25 2L40 73Z','#d4b674','#685a47',2);
  shape(c,'M14 5L25 1L41 73L23 74Z','#b99560');
  shape(c,'M-17 3Q3 -29 29 0L25 4L-18 8Z','#9b5c3f','#4d4939',1.7);
  shape(c,'M-23 37L35 34L39 40L-22 44Z','#766f54','#444',1.7);
  stroke(c,'M6 20v6M18 19v5M11 56v7M23 54v6M-10 55v13','#525357',4);
  c.rotate(-.72+.226*t);
  for(let j=0;j<4;j++){
    c.rotate(PI/2);
    shape(c,'M2 -4L63 -11V2L2 3Z','#fffdf1','#656963',1.6);
    for(let k=12;k<=60;k+=8)stroke(c,'M'+k+' 2V'+(-4-.105*k),'#666351',1.15);
    stroke(c,'M0 0L64 2','#6f5944',2.2);
  }
  dot(c,0,0,6,6,'#5d4f3e');dot(c,0,0,3,3,'#efdd9a');
  c.restore();
}

function launch(c:Pen,x:number,y:number,s:number,t:number){
  c.save();c.translate(x,y+1.5*sin(2.1*t));c.scale(s,s);c.rotate(.019*sin(1.54*t));
  stroke(c,'M-86 -2Q-132 4 -201 5M-71 2Q-118 6 -206 13','#edf5daae',2);
  dot(c,-3,0,95,6,'#28404680');
  shape(c,'M-93 -29Q6 -21 101 -33Q87 -5 62 -1H-77Z','#564637','#303e3e',2.2);
  stroke(c,'M-93 -27Q25 -20 99 -32','#f1bb7a',5.2);
  stroke(c,'M-82 -12Q-5 -5 79 -16','#a4674f',4.7);
  shape(c,'M-90 -74H-39V-27H-90Z','#ede5bd','#534e38',1.8);
  shape(c,'M-95 -82H-33V-72H-95Z','#bf5033','#514335',2);
  shape(c,'M-79 -66H-46V-44H-79Z','#4d8394','#936444',2);
  for(let j=0;j<6;j++){
    c.save();c.translate(-24+j*19,-27-j*.5);
    shape(c,'M-7 0V-21L-4 -25V-31H6V-25L9 -20V-1Z','#e5e7cd','#685d4a',1.8);
    stroke(c,'M-6 -31H7M-7 -19H9M4 -17V-3','#889398',2.8);c.restore();
  }
  c.restore();
}

function beacon(c:Pen,t:number,light:number){
  c.save();c.translate(154,108);
  shape(c,'M-10 54L-5 2H5L11 54Z','#efe3cb','#864634',1.7);
  shape(c,'M-7 18H7L8 32H-9Z','#ad6249');
  shape(c,'M-8 7V-9L0 -16L8 -9V7Z','#524234');
  if(light>0){
    c.save();c.globalAlpha*=light;
    const s=cos(.68*t);
    c.scale(s,.88);
    const g=c.createLinearGradient(0,0,474,0);
    g.addColorStop(0,'#ffe794bc');g.addColorStop(1,'#ffe79400');
    shape(c,'M0 -5L478 -36L478 11L0 0Z',g);
    c.restore();
    dot(c,0,-2,18+3*sin(t),16,'#fff09926');dot(c,0,-2,10,10,'#fff09965');
    dot(c,0,-2,5,5,'#fff79d');dot(c,0,-3,3,3,'white');
  }
  c.restore();
}

export function createPolderPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c);
  const cattle=cut(ink,0,526,716,300,'M0 117L261 99L360 70L401 83L439 86L457 101L483 108L540 107L553 95L572 89L604 70L670 47L716 39V300H0Z');
  const pasture=cut(ink,716,526,716,294,'M0 81L98 93L154 89L247 121L269 176L367 172L498 166L716 164V294H0Z');
  const main=softEdge(1000,405,[[0,0],[.10,1],[1,1]]);
  if(i)main.reserve(100,367,498,186,.53,.16);
  const upper=softEdge(406,208,[[0,.63],[.15,1],[.79,1],[1,0]],[[0,0],[.155,1],[1,1]]);
  const p=main.pen;
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const close=ease(a.canal,a.cattle,d), back=ease(a.calf,a.far,d);
    const open=ease(a.far,a.herd,d)*(1-ease(a.run,a.field,d));
    const gallop=ease(a.herd-.032,a.run+.04,d);
    const milking=ease(a.field,a.milk,d);
    const gold=ease(a.milk,a.evening,d), sail=ease(a.evening,a.boat,d), leave=ease(a.boat,a.gone,d);
    const night=ease(a.gone-.04,a.twilight+.047,d),beam=ease(a.twilight,a.beacon,d);
    const z=1+.17*(close-back)+.055*milking;
    const dx=-23*open-43*close+24*back;
    c.fillStyle=wash(c,0,1366,'#effafe','#fff','#fff','#f1f8f6','#d9f7ff');c.fillRect(0,0,1000,1366);
    p.clearRect(0,0,1000,405);
    p.fillStyle=wash(p,0,171,'#95d9f3','#e6f9fc');p.fillRect(0,0,1000,405);
    for(let j=0;j<42;j++)dot(p,seed(99+j)*1000+9*cos(.51*t+j),36+seed(j)*97,17+72*seed(j),9,'#ffffff3b');
    p.save();
    p.translate(524+dx*.53,180);p.scale(z,z);p.translate(-524,-180);
    p.drawImage(cattle,0,1,1027,429);
    p.save();p.translate(710,86);p.scale(1,i?1.29:1.04);mill(p,0,0,1.34,t);p.restore();
    p.restore();
    if(open>0){
      p.save();p.globalAlpha=open;
      p.drawImage(pasture,-62+dx*.51,-46,1182,458);
      p.restore();
    }
    if(gallop>0&&gallop<1){
      p.save();p.globalAlpha=open;
      for(let j=0;j<3;j++){
        const x=-96+gallop*1360-j*127;
        horse(p,x,341+23*j,.53+j*.048,+(j===2),j,t+j*.21,.88,false);
      }
      p.restore();
    }
    shape(p,'M-7 202Q106 142 191 158T349 193Q193 182 -7 213Z','#73ad83');
    for(let j=0;j<63;j++){
      const x=seed(16+j)*238;
      dot(p,x,156+.00131*(x-141)**2,6+seed(j)*4,4+seed(j+13)*6,j%2?'#83b584':'#628e72');
    }
    beacon(p,t,0);
    const canal=85*ease(0,a.canal,d)*(1-ease(a.canal,a.cattle,d))+122*ease(a.milk-.04,a.evening,d);
    const edge=394-canal;
    p.save();p.translate(0,edge);
    p.clip(new Path2D('M0 -10Q138 -26 302 -5T726 -1T1000 -15V155H0Z'));
    p.fillStyle=wash(p,-19,138,'#80c4b5','#7bc8c7','#509d98');p.fillRect(0,-29,1000,195);
    ripples(p,t,1000,-13,154,108);
    if(gold>0)glitter(p,t,497,4,74,122,'#fbe899',gold);
    p.restore();
    if(sail>0&&leave<1)launch(p,-151+653*sail+683*leave,edge+87-7*leave,.96-.16*leave,t);
    p.save();
    p.globalAlpha=.37*gold;p.fillStyle=wash(p,0,360,'#fa9954','#ffc068','#d07551');p.fillRect(0,0,1000,410);
    p.globalAlpha=gold*(1-night);dot(p,478,51+89*leave,32,32,'#fff2ae');p.restore();
    if(night>0){
      p.save();p.globalAlpha=night*.88;
      p.fillStyle=wash(p,0,380,'#030f26','#192e48','#081b31','#07162b');p.fillRect(0,0,1000,410);p.restore();
    }
    if(beam>0){
      p.save();p.globalAlpha=beam;
      beacon(p,t,beam);
      glitter(p,t,152,4+edge,13,132,'#ffdf9b',.4);p.restore();
    }
    if(!i){
      // 译者注在两岸之间。借水平方向的反光留出浅色河道，避开塔灯和近处的船。
      const horizon=p.createLinearGradient(0,159,0,311);
      const pale='#e1f1ec';
      horizon.addColorStop(0,pale+'00');horizon.addColorStop(.41,pale+'93');
      horizon.addColorStop(.59,pale+'c5');horizon.addColorStop(.67,pale+'b7');horizon.addColorStop(1,pale+'00');
      p.fillStyle=horizon;p.fillRect(0,159,1000,153);
      ripples(p,t,1000,215,64,42,'#fffffa4b','#72888324');
    }
    const pic=main.finish();
    c.save();c.globalAlpha=presence;
    if(i)c.drawImage(pic,0,10,1000,387,0,1123,1000,243);
    else c.drawImage(pic,0,1030,1000,336);
    if(foot>0){
      const q=upper.pen;q.clearRect(0,0,406,208);
      const x=mix(mix(406,318,open),39,night);
      if(i)q.drawImage(pic,x,31+night*5,534,181,0,0,406,207);
      else q.drawImage(pic,x,0,501,400,0,0,406,207);
      c.globalAlpha*=foot;
      c.drawImage(upper.finish(),i?648:710,1,i?352:290,i?89:242);
    }
    c.restore();c.fillStyle=paper;c.fillRect(0,0,1000,1366);
  };
}
