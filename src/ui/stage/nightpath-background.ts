/**
 * 《西江月·夜行黄沙道中》的原页花枝与茅店，给跟读和拖动共用。
 * 茅店一直画在溪边。转弯时桥和近树的视差才让它露出来，逆向观察仍能遮回去。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, crown, cut, dot, grain, leaf, liftPaper, mix, ring, seed, shape, songbird, stroke, wash, type Pen } from './scene-watercolor.ts';
import { glitter, ripples } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'nightpath'}>['art'];
const { sin, cos } = Math;

function riceBank(){
  const p=layer(887,165);
  shape(p,'M-2 0Q331 34 879 49Q716 61 778 76Q791 89 425 162H-2Z',
    wash(p,0,164,'#628583','#96ae85','#415f5c'));
  for(let j=0;j<1050;j++){
    const x=seed(5*j)*816,y=seed(8*j+11)*137+12;
    if(x>780-2.5*Math.max(0,y-78)||y<.049*x+6)continue;
    const s=9+seed(j+14)*14;
    leaf(p,x,y,s,4,4.17+seed(2*j+5),j%3?'#567b65':'#99a97c');
    if(j%3)dot(p,x-6,y-s*.86,5.3,1.5,j%4?'#dbd6a6':'#f5edd0',.76);
  }
  return p.canvas;
}
function grove(){
  const p=layer(497,374);
  const leaves=crown(231,['#1c3c49','#284856','#446673']);
  for(const [x,y,f] of [[88,301,.57],[344,280,.82],[219,356,1.23]]){
    p.save();p.translate(x,y);p.scale(f,f);
    shape(p,'M-75 4Q-9 -12 -23 -113L-116 -201L-100 -215Q-58 -159 -27 -156L-54 -245L-38 -252L1 -168L66 -246L79 -235L12 -136Q-3 -26 49 1Q8 -4 -75 4Z','#233746');
    stroke(p,'M-23 -185Q-5 -42 -34 -17M-16 -98Q-9 -10 24 -8','#54707a',4);
    for(let j=0;j<5;j++){
      const xx=71*cos(j*1.4),yy=-198+35*sin(j*1.4);
      p.drawImage(leaves,xx-111,yy-96,218,184);
    }
    p.restore();
  }
  shape(p,'M14 348Q56 275 164 241L242 219Q353 198 427 253L472 288L492 313Q417 385 269 345Q80 367 14 348Z','#2c4953');
  p.drawImage(leaves,9,205,218,141);p.drawImage(leaves,254,215,224,143);
  p.drawImage(leaves,82,147,277,161);p.drawImage(leaves,204,164,235,149);
  for(let j=0;j<54;j++)leaf(p,28+431*seed(j+3),327+39*seed(j+16),58,18,3.7+seed(j+2)*1.83,'#5a7b74');
  return p.canvas;
}
function bridge(p:Pen,x:number,y:number){
  p.save();p.translate(x,y);
  p.save();p.globalAlpha=.39;p.translate(0,10);p.scale(1,-.55);
  stroke(p,'M-147 6Q-32 -103 129 -27','#263e4e',12);p.restore();
  shape(p,'M-171 4Q-51 -116 141 -35L134 -1Q-16 -93 -122 12Z','#849c9f','#223e55',4);
  for(let j=0;j<9;j++){
    const sx=-139+31*j,sy=-56+.0016*(sx-6)**2;
    stroke(p,'M'+sx+' '+sy+'l-2 -29','#394e5c',5);
    dot(p,sx-2,sy-30,4.5,4.4,'#e1e0d3');
  }
  stroke(p,'M-141 -44Q-25 -119 112 -70','#344c59',4);
  stroke(p,'M-157 1Q-44 -107 133 -34','#d0d5c7',5);
  p.restore();
}

// 房舍靠溪的一面藏在树后，屋脊和灯笼在同一地点。
function wayside(p:Pen,t:number){
  p.fillStyle='#cabd9a';p.fillRect(-87,-39,157,51);
  shape(p,'M-93 10L-99 -39L-20 -67L72 -28V12Z','#afb7a8','#303d47',3);
  p.fillStyle='#37444a';p.fillRect(-86,-31,36,42);p.fillRect(-22,-31,30,45);
  p.fillStyle='#fad78d';p.fillRect(15,-25,43,28);p.fillRect(-84,-22,30,24);
  for(let k=0;k<4;k++){
    stroke(p,'M'+(-84+9*k)+' -23v26M'+(18+13*k)+' -26v31','#644d38',2);
  }
  stroke(p,'M-89 -10h39M15 -11h45M-39 -32v46M64 -34v48','#534538',4);
  shape(p,'M-124 -35L-74 -77L67 -70L108 -26L67 -30L42 -56L24 -31Z','#5b604f','#313b40',4);
  for(let j=0;j<42;j++){
    const x=-74+j*3.24;
    stroke(p,'M'+x+' '+(-74+.047*x)+'l'+(j<36?-44:35)+' '+(39+seed(j)*6),j%3?'#918467':'#c7b082',2.8);
  }
  stroke(p,'M-77 -75L68 -69M-115 -29L23 -22L37 -38M110 -23L68 -26','#353944',3);
  p.save();p.translate(87,-21);p.rotate(.085*sin(t*1.8));
  stroke(p,'M0 0V24','#453c37',2);dot(p,0,20,9,11,'#f5a567');dot(p,1,20,4,8,'#ffeab0');p.restore();
}

export function createNightpathPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const c=brush(canvas),paper=grain(c);
  const firmament=cut(ink,0,0,745,204),woods=grove(),bank=riceBank();
  const village=liftPaper(cut(ink,293,517,452,190),184,249);
  const ridge=liftPaper(cut(ink,450,372,295,190,'M0 0H295V168Q168 94 0 189Z'),201,251);
  const faded=softEdge(452,190,[[0,0],[.2,1],[.83,1],[1,0]],[[0,0],[.12,1],[.8,1],[1,0]]);
  faded.pen.drawImage(village,0,0);const houses=faded.finish();
  const sky=softEdge(1000,372,[[0,1],[.48,1],[.72,.15],[1,0]]);
  const world=softEdge(1000,479,[[0,0],[.356,.16],[.554,.21],[.673,.93],[.917,1],[1,0]]);
  world.reserve(337,171,431,121,.49);
  world.reserve(826,178,215,139,.25);
  return (_read:number,t:number,d:number,_manual:boolean,_presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const rise=ease(0,a.moon,d),lift=ease(a.moon,a.wake,d),fly=ease(a.wake-.037,a.flight+.073,d);
    const wind=ease(a.flight,a.breeze,d),rice=ease(a.breeze,a.rice,d),frogs=ease(a.rice,a.pond,d);
    const stars=ease(a.pond,a.stars,d),shower=ease(a.stars,a.drops,d)*(1-ease(a.drops,a.grove+.05,d));
    const ahead=ease(a.drops,a.grove,d),turn=ease(a.grove,a.bend,d),swing=ease(a.bend,a.inn,d),stay=ease(a.inn,a.calm,d);
    const move=.16*rise+.13*wind+.28*rice+.16*stars+.27*ahead;
    const arc=.24*turn+.72*swing+.04*stay;
    const q=sky.pen,dx=15+142*move+44*arc,moon=175-dx*.37;
    q.fillStyle=wash(q,0,345,'#2e4e6c','#a6bece','#d9e7e8');q.fillRect(0,0,1000,372);
    q.save();q.globalAlpha=.69;q.drawImage(firmament,-dx*.37,-4-21*rise,1005+dx*.43,287);q.restore();
    const pos=moon+.076*dx;
    const glow=q.createRadialGradient(pos,73,13,pos,73,92);
    glow.addColorStop(0,'#fffee8eb');glow.addColorStop(1,'#fffae500');
    dot(q,pos,73,93,93,glow);
    for(let j=0;j<8;j++){
      q.save();q.globalAlpha=(.15+.77*stars)*(.8+.18*sin(t*2+j));
      dot(q,267+690*seed(j+5)-dx*.12,26+130*seed(j+13),1.4+(j%3)*.59,2.5,'#fff9e4');q.restore();
    }
    const perch=592+466*move+171*arc;
    q.save();q.translate(perch,139+9*sin(.7*t));
    stroke(q,'M-101 8Q41 3 155 -40L409 -75L571 -59','#2a4450',13);
    stroke(q,'M62 -9L167 -83Q209 -94 225 -149M87 -16Q189 2 315 -32','#253e48',7);
    for(let k=0;k<28;k++){
      const x=k*12+69,y=9-48*seed(k)-.12*x;
      leaf(q,x,y,37+35*seed(k+3),19+17*seed(k+8),.6+2.4*seed(k+12)+.18*sin(1.4*t+k),'#345555');
    }
    q.translate(-17-990*fly-448*rice,-4-21*lift-35*sin(fly*2.64));
    q.scale(-1.58+.57*fly,1.58-.57*fly);songbird(q,'magpie',t,Math.min(1,lift+fly));q.restore();
    c.drawImage(sky.finish(),0,0);
    const p=world.pen;
    p.fillStyle=wash(p,0,479,'#c5dae6','#aec7cf','#789caa','#4c7b83');p.fillRect(0,0,1000,479);
    p.drawImage(ridge,221-114*move-50*arc,31,1060,298);
    p.drawImage(ridge,-391-35*move,100,815,268);
    p.fillStyle=wash(p,303,479,'#bbd9cd00','#b2d2cd','#7f9ca8','#355f6b');p.fillRect(0,303,1000,176);
    const dxHouse=250-65*move-166*arc;
    p.drawImage(houses,dxHouse-82,152,791,281);
    const x=dxHouse+461;
    p.save();p.translate(x,362);wayside(p,t);p.restore();
    p.save();p.globalAlpha=swing;glitter(p,t,x,375,44,87,'#ffdb90');p.restore();
    ripples(p,t,1000,354,116,75,'#fff9d294','#1d3e5490');
    for(let j=0;j<6;j++){
      p.save();p.globalAlpha=.61*shower+.33*frogs;
      ring(p,522+312*seed(j+21),374+64*seed(j+4),41,7,j*.39+t*.91,'#d7eee6');p.restore();
    }
    const cross=ease(a.drops,a.bend,d);
    bridge(p,1245-361*cross-277*arc,437-9*cross);
    const bx=-64-166*move-343*arc;
    p.drawImage(bank,bx,315-34*rice+33*cross,918+127*rice,171+31*rice);
    for(let j=0;j<41;j++){
      const x=bx+304+293*seed(j+8),y=441-36*seed(j+1);
      const s=sin(t*1.4+j*5.1)*5;
      p.save();p.translate(x,y);p.scale(.44+.89*rice,.44+.89*rice);
      leaf(p,0,10,74,6,4.5+.23*sin(t+j),'#364e42');
      stroke(p,'M0 10Q-14 -62 '+(s+18)+' -62','#7a894c',2);
      for(let n=0;n<5;n++)dot(p,s+6+n*3,-61+2*cos(n),4.1,1.8,'#f5e9b2',.93);
      p.restore();
    }
    p.save();
    const tx=x-141*move-749*arc;
    p.drawImage(woods,tx-212,74,571,371);
    p.drawImage(woods,tx+109,34,544,425);p.restore();
    if(shower>0){
      p.save();p.globalAlpha=shower*.69;
      for(let n=0;n<15;n++){
        const x=(seed(n*6)*1051+t*133)%1051-40,y=(n*141+t*470)%456;
        stroke(p,'M'+x+' '+y+'l4 21','#e4f4ffb3',1.9);
      }
      p.restore();
    }
    c.drawImage(world.finish(),0,416);
    c.save();c.globalAlpha=mix(0,.83,foot);
    c.drawImage(ridge,777,447,303,191);c.restore();
    c.fillStyle=paper;c.fillRect(0,0,1000,894);
  };
}
