/**
 * 《小壁虎借尾巴》用三种尾巴的不同动作带出用途。鱼尾让水波向后散开，牛尾扫动时苍蝇飞开，燕尾偏转时飞行方向也变。
 * 小壁虎脱身后一直看不到完整的尾巴。结尾转身才转到身后，看见新长出的尾巴。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, paperWash, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { bloom, softEdges, ripple } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'gecko'}>['art'];
const { sin, cos, PI }=Math;

export function tailsInUse(a:Art,d:number){
  return {bite:ease(a.wall,a.bite,d),free:ease(a.bite+.014,a.break,d),
    fish:ease(a.bank,a.fish,d),paddle:ease(a.fish,a.paddle,d),
    flick:ease(a.tree,a.ox,d),flies:ease(a.ox,a.fly,d),
    wings:ease(a.roof,a.swallow,d),turn:ease(a.swallow,a.steer,d),
    leave:ease(a.steer,a.sad,d),home:ease(a.sad,a.mother,d),look:ease(a.mother+.035,a.turn,d),tail:ease(a.turn+.013,a.tail,d)};
}

function lizard(p:Pen,t:number,look:number,tail:number,moving:number){
  const rhythm=sin(t*7)*moving;
  p.save();p.translate(0,3*rhythm);
  if(tail>0){
    p.save();p.translate(32,8);p.scale(.093+.907*tail,.57+.43*tail);
    const curve='M-9 -1C59 20 108 -15 92 -65Q83 -83 99 -99Q93 -81 101 -65C121 -14 72 31 -11 13Z';
    shape(p,curve,wash(p,-91,14,'#737852','#3c4743','#82968d','#464d42'),'#38423a',1.5);
    stroke(p,'M46 8l3 10M64 2l5 8M88 -16l11 6M96 -44l8 -1M94 -64l5 -3','#2f3e388a',4.3);
    p.restore();
  }
  for(const side of [-1,1])for(const sx of [-1,1]){
    const roll=rhythm*side*sx,dx=sx*25-7+roll*8,dy=side*24+4;
    stroke(p,'M'+sx*17+' 1L'+(dx*1.3)+' '+(dy*.47)+'L'+dx+' '+dy,'#606b5a',8);
    for(let i=-2;i<3;i++){
      const x=dx-12*sin(.66*i),y=dy+11*side*cos(.66*i);
      stroke(p,'M'+dx+' '+dy+'L'+x+' '+y,'#837f6a',3.25);dot(p,x,y,2.7,2.7,'#e0dcc5');
    }
  }
  shape(p,'M-31 -16Q7 -27 44 7Q37 28 -9 14Q-30 12 -37 1Z',wash(p,-23,14,'#89968c','#4b574e','#8e8974','#f5ecd7'),'#48504a',1.27);
  for(let j=0;j<5;j++)dot(p,10*j-14,2*j-9,4,6,'#374739bd',-.43);
  p.save();p.translate(-23,-9-22*sin(PI*look));p.rotate(.29+.31*look+.57*sin(PI*look));
  p.scale((look<.5?1:-1)*(1-.46*sin(PI*look)),1);
  shape(p,'M7 -9Q-16 -33 -55 -8Q-41 13 -6 17L4 6Z',wash(p,-22,16,'#667a6e','#b9b69e','#fffdf1'),'#44443a',1.26);
  dot(p,-27,-9,8.5,9,'#fbeaaa');dot(p,-30,-9,4,7,'#243026');dot(p,-31,-11,2,2,'white');
  stroke(p,'M-49 -1Q-32 6 -21 4','#725540',1.57);p.restore();p.restore();
}

function gnat(p:Pen,t:number,x:number,y:number,k:number){
  p.save();p.translate(x,y);p.scale(k,k);p.rotate(.41);
  for(const s of [-1,1])dot(p,s*5,-4,5,9,'#8cc0ccb3',s*(.6+.36*sin(t*29)));
  dot(p,0,0,7,4,'#465461');dot(p,-4,-2,3,3,'#303638');p.restore();
}

export function createGeckoPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefc','#fffefd','#fffefa'),dust=grain(p);
  if(!i){
    const wall=softEdges(cut(ink,702,0,326,304,'M74 0H326V304H0V103H74Z'),17);
    const pond=softEdges(cut(ink,275,0,409,344),42);
    const bricks=softEdges(cut(ink,702+87,5,99,156),15);
    const head=cut(ink,0,0,285,263,'M119 198L157 160L196 161L232 157L268 177L260 218L250 232L206 250L143 242L115 237Z');
    const fin=cut(ink,0,0,154,260,'M102 215L117 209L133 193L136 239L85 239L70 202L94 171L117 199Z');
    return (_time:number,t:number,d:number)=>{
      const q=tailsInUse(a,d);
      p.drawImage(paper,0,0,1000,1414);
      p.drawImage(wall,475,258,498,487);p.drawImage(bricks,473,250,183,237);
      const x=743-51*q.bite+131*q.free,y=375+77*q.bite-85*q.free;
      p.save();p.translate(x,y);p.scale(-.98,.98);p.rotate(.97+.62*q.bite-.91*q.free+.019*sin(t*4));
      lizard(p,t,0,1-q.free,1-q.bite+q.free);p.restore();
      if(q.free>0){
        p.save();p.globalAlpha=q.free*(1-ease(a.break,a.lost,d));
        stroke(p,'M608 581Q624 570 '+(627+5*sin(t*15))+' 528','#62716a',9);p.restore();
      }
      if(q.bite<1)gnat(p,t,784+21*sin(3*t),290+19*sin(t*5),1.2);
      const f=q.fish,s=q.paddle;
      bloom(p,337,1176,471,167,'#a3def2');
      p.drawImage(pond,408-14*f,902,611,532);
      const tail=sin(t*(5+2*s));
      const u=126+142*f+28*sin(1.9*t),v=1165-23*f+13*sin(2*t);
      p.save();p.translate(u,v);p.scale(1.33,1.29);p.rotate(.067*tail);
      p.save();p.rotate((.1+.7*f)*tail);p.drawImage(fin,-127,-221);p.restore();
      p.drawImage(head,-127,-221);p.restore();
      for(let j=0;j<4;j++){
        const w=(.54*t+.25*j)%1;
        ripple(p,u-52-113*w,v+12,97+72*s,29,w);
      }
      p.fillStyle=dust;p.globalAlpha=.45;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
    };
  }
  if(i===1){
    const tree=liftPaper(cut(ink,0,352,398,297));
    const cow=liftPaper(cut(ink,407,352,267,235,'M56 88L97 80L140 84L157 89L155 71L184 68L202 32L267 33V235H19L68 161L54 143Z'),213,244);
    const roof=liftPaper(cut(ink,0,658,295,273));
    const bird=liftPaper(cut(ink,0,658,505,171,'M302 0H505V51L431 82L416 99L359 127L302 143Z'));
    const rudder=liftPaper(cut(ink,0,658,505,171,'M404 77L428 76L501 99L440 98L490 153L422 111Z'));
    return (_time:number,t:number,d:number)=>{
      const q=tailsInUse(a,d);
      p.drawImage(paper,0,0,1000,1414);
      p.drawImage(tree,328-19*q.flick,343,552,389);
      const u=142+28*q.flick;
      p.drawImage(cow,u,386,382,329);
      const tip=sin(t*5.1),arc=(.14+.86*q.flick)*tip;
      p.save();p.translate(u+91,515);p.rotate(.79*arc);
      stroke(p,'M0 0C-36 3 -61 -12 -52 -54Q-46 -81 -17 -75','#8e4d37',6);
      leaf(p,-40,-72,53,25,-.27,'#783729');
      p.restore();
      for(let j=0;j<3;j++){
        const f=q.flies*(.76+.24*tip);
        gnat(p,t+j,u+109+35*j-135*f+5*sin(t*3),484-61*f+8*sin(j+t*5),.85);
      }
      p.drawImage(roof,105-38*q.turn,992,419,398);
      const left=1-q.turn;
      const x=704-61*q.wings+139*q.turn+47*sin(t*1.26),y=1148+34*sin(t*2)-31*q.turn;
      p.save();p.translate(x,y);p.rotate(.69*q.turn+.17*sin(t*2));p.scale(1.42-.29*q.turn,1.42);
      p.save();p.translate(17,14);p.rotate(.17*left*sin(t*2)-.61*q.turn);
      p.drawImage(rudder,-419,-81);p.restore();
      p.scale(1,.79+.19*sin(t*11));p.drawImage(bird,-402,-67);p.restore();
      p.fillStyle=dust;p.globalAlpha=.46;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
    };
  }
  const stones=liftPaper(cut(ink,5,946,472,330),205,246);
  const mother=softEdges(cut(ink,540+345,674,185,333),22);
  return (_time:number,t:number,d:number)=>{
    const q=tailsInUse(a,d);
    p.drawImage(paper,0,0,1000,1414);
    p.drawImage(stones,73+22*q.leave,74,651,452);
    if(q.home>0){
      p.save();p.globalAlpha=q.home;
      bloom(p,429,1148,453,133,'#ead4cb');
      p.drawImage(mother,600,799,307,506);
      p.translate(382+62*q.look,1085-9*sin(q.look*PI));p.scale(-1.86,1.87);
      lizard(p,t,q.look,q.tail,1-q.look);p.restore();
    }
    p.fillStyle=dust;p.globalAlpha=.48;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
