/**
 * 给《骑鹅旅行记（节选）》的六张原页。镜框和锁孔先作尺子，院里的鸡、猫、牛逐步占满视野，
 * 登墙后改用同一座院落的投影。页边近景只在横屏随读时接应移出下沿的图。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, leaf, liftPaper, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { distantBird } from './upper-river.ts';
import { homestead } from './gander-yard.ts';
import { takeOff } from './gander-wings.ts';

type Art = Extract<LandscapeDesign,{renderer:'gander'}>['art'];
const { sin, PI } = Math;

function kitten(p:Pen,t:number,tense:number,leap:number,turn:number){
  const dark='#273439',fur=wash(p,-107,93,'#15242b','#475157','#243036');
  p.save();p.lineJoin=p.lineCap='round';
  dot(p,-51,106,253,19,'#655b4326');
  const arch=94+51*tense;
  p.save();p.translate(-153,-19);
  const curl=1-tense;
  stroke(p,'M2 1Q-133 -99 -144 '+(-109+139*curl)+'Q-131 '+(-208+283*curl)+' '+(-158+313*curl)+' '+(-201+312*curl),dark,21+12*tense);
  p.restore();
  shape(p,'M-139 83Q-231 4 -188 -54Q-161 -'+(arch+21)+' -88 -'+arch+
    'Q51 -'+arch+' 75 -15L72 91L86 100L-29 98Q-101 67 -139 83Z',fur,dark,2.8);
  if(tense>0){
    p.save();p.globalAlpha=tense;
    for(let j=0;j<23;j++){
      const x=-153+5.8*j;
      leaf(p,x,-arch+10,23+8*seed(j),12,-2.03-.4*seed(j),dark);
    }
    p.restore();
  }
  shape(p,'M-128 -5Q-172 44 -164 91Q-180 103 -155 109L-95 105Q-95 88 -122 87Q-69 27 -89 -17Z',fur);
  shape(p,'M21 5Q2 63 16 103Q53 114 63 102Q67 93 44 90L62 23Z',fur);
  shape(p,'M12 -31Q44 -17 85 -37L75 6L53 34L42 22L21 27Z','#f5f2e9');
  p.save();p.translate(69,0);p.rotate(-1.01*leap);
  shape(p,'M-21 4Q-34 44 -18 93L-3 104L34 101Q47 88 12 83Q23 24 12 8Z',fur,dark,2.1);
  stroke(p,'M14 89l6 10M22 89l6 10','#8b9493',1.6);p.restore();
  p.translate(74-15*turn,-60+24*leap);p.rotate(.1+.03*sin(t)-.18*tense);
  for(const j of [-1,1]){
    p.save();p.scale(j,1);p.translate(39,-31);p.rotate(tense*.83);
    shape(p,'M-19 4Q-14 -18 14 -48Q26 -5 19 18Z',dark);
    shape(p,'M-3 -5L12 -38L14 4Z','#be8882');p.restore();
  }
  dot(p,0,0,67,58,wash(p,-43,55,'#24333d','#3b494c','#182529'));
  for(const j of [-1,1]){
    const x=j*29+4;
    p.save();p.translate(x,0);p.rotate(-j*.16);
    const open=(.33+.63*tense+.28*turn)*(1-.73*Math.pow(Math.max(0,sin(t*1.83)),71));
    dot(p,0,0,15,13*open,'#c3c49d');
    dot(p,3,1,4+3*tense,12*open,'#20241e');
    dot(p,5,-1,2.1,2*open,'#fff');p.restore();
    dot(p,j*14+4,22,17,13,'#82929755');
    for(let u=0;u<3;u++){
      stroke(p,'M'+(j*17)+' '+(18+4*u)+'q'+(36*j)+' '+(-11+u*7)+' '+(69*j)+' '+(-8+14*u),'#eaf0e2c5',1.27);
    }
  }
  shape(p,'M-4 14Q6 12 13 15L4 22Z','#c7887b');
  stroke(p,'M4 21q0 13 -11 12M4 23q3 11 13 9','#182127',1.6);
  if(tense<.85){
    p.save();p.globalAlpha=1-ease(.35,.85,tense);
    stroke(p,'M-190 98Q-120 151 18 137Q103 127 55 107Q22 96 -28 108',dark,19);
    p.restore();
  }
  p.restore();
}

export function createGanderPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c),v=layer(1000,376);
  const trim=liftPaper(cut(ink,1267,727,49,84,'M1 70L13 61L17 35L7 34L21 14L18 6L49 6L37 26L35 54L41 81L28 81L21 57L17 79L0 79Z'),148,242);
  const farm=liftPaper(cut(ink,716,460,264,366),182,254);
  const pens=cut(ink,0,1016,668,362);
  const wall=liftPaper(cut(ink,0,1380,717,270),200,253);
  const feather=cut(ink,588,57,91,81,'M7 6Q33 46 78 67Q39 68 18 40L24 39Z');
  const high=softEdge(1000,403,i===0?[[0,1],[.52,1],[.72,.81],[.89,.06],[1,0]]:i===3?
    [[0,1],[.81,1],[.97,0]]:[[0,1],[.22,.38],[.71,.12],[1,0]],
    !i?[[0,1],[.197,.99],[.36,.54],[.65,.51],[.84,.91],[1,1]]:[]);
  const bottom=softEdge(1000,419,i===2?
    [[0,0],[.23,.12],[.41,.96],[.89,.98],[1,0]]:
    [[0,0],[.31,.14],[.49,i===4 ? .96 : .53],[.68,1],[.925,1],[1,0]]);
  const softPorch=softEdge(391,683,[[0,0],[.21,.04],[.32,1],[.91,1],[1,0]],[[0,1],[.81,1],[.973,0]]);
  const side=softEdge(184,317,[[0,0],[.17,0],[.31,1],[.68,.99],[.868,0],[1,0]],[[0,1],[.4,.98],[.71,.24],[1,0]]);
  if(!i){
    bottom.reserve(316,255,469,188,.14);
  }
  if(i===3){
    high.reserve(491,25,219,69,.19);
    high.reserve(108,206,332,343,.12,.81);high.reserve(337,398,486,127,.09,.72);
  }
  if(i===2)bottom.reserve(645,126,673,276,.105,.756);
  if(i===3||i===1)bottom.reserve(510,238,554,131,.22,.79);
  if(i===5)bottom.reserve(392,141,684,177,.20,.74);
  const boy=(p:Pen,x:number,y:number,h:number,right=false)=>{
    p.save();p.translate(x,y);p.scale(right?-1:1,1);
    dot(p,4,0,h*.47,h*.054,'#53422f2a');
    p.drawImage(trim,-.301*h,-h,.596*h,h);p.restore();
  };
  function indoors(t:number,d:number){
    const size=ease(a.mirror,a.small,d),door=ease(a.small,a.latch,d),out=ease(a.latch,a.yard,d);
    v.fillStyle=wash(v,0,328,'#f3ebd9','#e1cbab','#b39568');v.fillRect(0,0,1000,376);
    v.save();v.translate(0,241-25*door);
    shape(v,'M0 0H1000V159H0Z',wash(v,0,129,'#c5a981','#e8cea8'));
    for(let j=0;j<13;j++){
      const x=j*95-42;
      stroke(v,'M'+x+' 0l'+((x-517)*.28)+' 143','#93684569',1.8);
    }
    v.restore();
    v.save();v.translate(197-322*door-370*out,239);
    const z=1+.14*size;v.scale(z,z);
    shape(v,'M-93 2V-162A93 72 0 1 1 93 -162V2Z','#875733','#67412a',3.6);
    shape(v,'M-82 -9V-159A82 62 0 1 1 82 -159V-9Z',wash(v,-207,-11,'#91a3a1','#e9f3ee','#b6c6b8'),'#ecc486',2.6);
    stroke(v,'M-68 -71L42 -205M21 -81L70 -147','#f4ffffa7',5.1);
    shape(v,'M-108 -6H108V5H-108Z','#92653b');
    boy(v,-9,-17,mix(146,26,size),true);v.restore();
    const x=871-320*door-177*out+3*sin(.45*t);
    v.save();v.translate(x,248+41*door);v.scale(1+1.8*door,1+1.8*door);
    v.fillStyle='#8c5b3e';v.fillRect(-129,-328,299,344);
    v.fillStyle=wash(v,-120,5,'#aeccda','#e7edb3','#9fbb74');v.fillRect(-115,-310,272,308);
    v.save();v.transform(1,.18,0,1,-54-34*out,-8);
    shape(v,'M0 0H239V-326H0Z','#a06a46','#7a4727',4);
    for(let j=0;j<6;j++)stroke(v,'M'+40*j+' -313v313','#7c462f8c',1.5);
    shape(v,'M9 -158H43V-82H9Z','#66513c','#442f1e',1);
    dot(v,25,-134,13,11,'#c6ae67');dot(v,22,-136,6,6,'#e8c27c');
    dot(v,25,-101,3,3,'#2b2420');stroke(v,'M25 -101v9','#2b2420',3.2);v.restore();v.restore();
    if(size>.09)boy(v,326+28*door+112*out,273,38+3*door,true);
  }
  function animals(t:number,d:number){
    const enter=ease(a.latch,a.yard,d),ring=ease(a.chicken,a.surround,d),cat=ease(a.surround,a.feline,d);
    const stance=ease(a.crouch,a.bristle,d),jump=ease(a.bristle,a.leap,d),relax=ease(a.leap,a.calm,d);
    const shed=ease(a.calm,a.cattle,d),noses=ease(a.cattle,a.close,d),exit=ease(a.close,a.leave,d);
    v.save();v.globalAlpha=enter;
    v.fillStyle=wash(v,0,356,'#cbe6ee','#f9f7db','#ccdaa8');v.fillRect(0,0,1000,376);
    for(let j=0;j<112;j++){
      const x=seed(j)*1070-42-27*ring,y=248+67*seed(j+150);
      dot(v,x,y,17+21*seed(j+18),1.3+4*seed(j+311),j%2?'#8d9b4d36':'#f0f1c4b5');
      if(j%4===0)leaf(v,x,y,13+12*seed(j),5,-1.6+.36*sin(j+t),'#8bad62');
    }
    if(cat<1){
      v.save();v.globalAlpha*=1-cat;
      const scale=.81+.19*ring;
      v.drawImage(farm,-47*ring-99*cat,274-325*scale+2.7*sin(t),264*scale,366*scale);
      if(ring>0){
        v.save();v.translate(1082-228*ring,0);v.scale(-1,1);v.drawImage(farm,0,67,211,263);v.restore();
      }
      v.restore();
    }
    if(cat>0&&shed<1){
      v.save();v.globalAlpha*=cat*(1-shed);
      const left=i===2?5+29*jump-163*relax:!i?112+35*jump-157*relax:322+119*cat+121*jump-379*relax;
      v.translate(left,203-37*jump+29*relax);
      const z=.91+.12*stance+.17*jump-.24*relax;v.scale(z,z);
      kitten(v,t,stance-relax,jump*(1-relax),ease(a.feline,a.crouch,d));v.restore();
    }
    if(shed<1){
      const x=636-121*ring+164*cat+77*jump-31*relax;
      boy(v,i===2?x-318:x,i===2?313:296,i===2?58:56+26*cat);
    }
    if(shed>0){
      v.save();v.globalAlpha*=shed;
      const z=.93+.254*noses-.108*exit;
      v.drawImage(pens,1005-684*shed-162*noses,1-51*noses+3*sin(t*.89),668*z,362*z);
      v.restore();
    }
    v.restore();
  }
  function flight(t:number,d:number){
    const sit=ease(a.leave,i===4?a.wall-.019:a.wall,d),look=ease(a.wall,a.garden,d);
    const arrive=ease(a.garden,a.flock,d),move=ease(a.flock,a.call,d);
    const first=ease(a.call,a.attempt,d)-ease(a.attempt,a.fall,d);
    const again=ease(a.fall,a.return,d),run=ease(a.boy,a.jump,d),grip=ease(a.jump,a.hold,d);
    const up=ease(a.hold,a.up,d),high=ease(a.up,a.high,d),seat=ease(a.high,a.ride,d);
    const rise=.38*up+.46*high+.16*seat;
    v.save();v.globalAlpha=sit;
    homestead(v,rise,look,t);
    if(arrive>0){
      for(let j=0;j<14;j++){
        const x=1080-452*arrive-848*move+472*again-133*rise;
        const q=j%7;
        distantBird(v,x+q*51+266*Math.floor(j/7)-58*sin(t*.34),(i===4?139:50)+5*q+(j%2?-5*q:1.24*q)+(i===4?24:43)*Math.floor(j/7)+16*rise,
          (i===4 ? .54:.32)+.24*move,t+.14*j,i===4?'#334945':'#3d4548');
      }
    }
    if(run<1){
      v.save();
      v.globalAlpha*=1-run;
      const w=1129-67*look;
      v.drawImage(wall,-4-33*look-134*move+(i===5?167*move:0),-22+14*look-(i===5?-4:24)*move+82*run,w,w*.3766);v.restore();
    }
    if(move>0){
      v.save();v.globalAlpha*=move;
      const x=!i?348-71*move-29*up:906-141*move-27*first-31*again+(i===5?65-14*rise:-56*up-88*high);
      const y=(i===5?266-50*first-20*up-11*high:258-76*first-31*up-29*high)+4*sin(t*1.28)*up;
      const z=!i ? .92 : i===5 ? .89+.053*first-.017*rise : 1.06+.063*first+.14*rise;
      v.save();v.globalAlpha*=1-up;
      dot(v,x+11,319,113-29*first,13-6*first,'#66583957');v.restore();
      v.save();v.translate(x,y);v.scale(z,z);v.rotate(.11*first+.09*up);
      const flap=Math.max(first,ease(a.return,a.boy,d)*.53,grip);
      takeOff(v,t,Math.max(.51*first,up),flap,grip,seat);
      v.restore();
      if(run>0&&grip<1){
        v.save();v.globalAlpha*=1-grip;
        boy(v,mix(623,i===5?725:662,run)-39*grip,302-71*sin(PI*run)-35*grip,51,true);v.restore();
      }
      v.restore();
    }
    v.restore();
  }
  return (_read:number,t:number,d:number,manual:boolean,presence=1,foot=0,local=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    v.clearRect(0,0,1000,376);
    if(d<a.yard)indoors(t,d);
    if(d>a.latch&&d<a.wall)animals(t,d);
    if(d>a.leave)flight(t,d);
    const h=high.pen,p=bottom.pen;h.clearRect(0,0,1000,403);p.clearRect(0,0,1000,419);
    const above=!i||i===3;
    const action=above?1-foot:foot;
    const birds=ease(a.boy,a.high,d);
    if(!i||i===5){
      h.drawImage(ink,0,0,715,351,-38*d,-6,1054,488);
      if(i===5&&action<1){
        h.save();h.globalAlpha=(1-action)*.88;h.drawImage(ink,717,1016,715,332,-43*birds,0,1082,483);h.restore();
      }
    }
    if(action>0){
      h.save();h.globalAlpha=action*(above?1:.51);
      h.drawImage(v.canvas,0,above&&i===3?0:-46);h.restore();
    }
    if(!i)for(let j=0;j<3;j++){
      h.save();h.globalAlpha=.31+.29*birds;
      h.translate(97+213*j+77*sin(t*.39+j),22+(19*t+j*214)%312);h.rotate(.41*sin(t+j));h.drawImage(feather,-32,-21,56,41);h.restore();
    }
    c.drawImage(high.finish(),0,0);
    // 门廊一页留有完整的左下角，随读让鸡群移开，猫的脸正好进入那一处。
    const porch=i===1&&d>=a.yard&&d<a.cattle;
    if(porch){
      const cat=ease(a.surround,a.feline,d),front=ease(a.feline,a.crouch,d);
      c.save();c.globalAlpha=presence*(1-foot);
      const left=softPorch.pen;left.clearRect(0,0,391,683);
      left.fillStyle=wash(left,126,581,'#ffffff','#fffdf4','#c9d6a1');left.fillRect(0,0,391,683);
      const scale=1.32+.052*front;
      left.drawImage(v.canvas,-cat*(417+85*front),136+22*front,1000*scale,376*scale);
      c.drawImage(softPorch.finish(),0,665);
      boy(c,824-20*cat,1233,74);c.restore();
    }
    if(action<1&&!porch){
      p.save();p.globalAlpha=(1-action)*(.72+.28*presence);
      const dy=i===5?91+7*birds:i===2?92:i===4?76:67+29*birds;
      p.drawImage(v.canvas,0,dy,1000,352);p.restore();
      c.drawImage(bottom.finish(),0,944);
    }
    if(!manual&&foot>.015){
      // 右页外边距比左页窄，单独把主角送到没有正文的页边。
      const edge=i%2===1;
      const mirror=ease(a.small,a.latch,d);
      const focus=d<a.latch?190-310*mirror:d<a.yard?443:d<a.feline?128:d<a.cattle?(i===2?71:532)
        :d<a.leave?742:d<a.call?723-77*ease(a.wall,a.garden,d):i===5?755:725-162*birds;
      const q=side.pen;q.clearRect(0,0,184,317);
      q.save();if(edge){q.translate(184,0);q.scale(-1,1);}
      q.drawImage(v.canvas,77-.59*focus,53,590,222);q.restore();
      c.save();c.globalAlpha=foot*.92;
      if(edge){c.translate(1000,0);c.scale(-1,1);}
      c.drawImage(side.finish(),0,Math.max(167,Math.min(873,local+199)));c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,1377);
  };
}
