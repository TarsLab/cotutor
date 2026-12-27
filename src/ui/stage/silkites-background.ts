/**
 * 《红楼春趣》。保留原画的院墙、屋顶与竹林，单独放出纸鸢。竹梢的蝴蝶、美人和断线的纸鸢各走一段。
 * 房高是美人风筝的上限。风紧后线轮先转、再松，剪线后只剩越去越远的小影子。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, leaf, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'silkites'}>['art'];
const { sin, cos } = Math;

function butterfly(c:Pen){
  for(const k of [-1,1]){
    c.save();c.scale(k,1);
    shape(c,'M0 -4Q28 -44 54 -43Q61 -17 28 -1Q51 7 37 33L26 49L21 29Q5 36 0 8Z','#236058','#452d29',2);
    shape(c,'M5 -2Q26 -34 48 -34Q44 -15 5 -2M6 7Q38 -5 32 20Q21 31 6 7','#77beb5','#fff2b9',1.6);
    dot(c,24,12,9,9,'#dd733f');dot(c,24,12,4,4,'#582826');
    for(let j=0;j<4;j++)dot(c,17+8*j,-9-7*j,2.5,2.5,'#f5d967');
    stroke(c,'M0 -11Q12 -34 17 -22','#5b3421',1.75);c.restore();
  }
  dot(c,0,-1,4,19,'#c2862a');stroke(c,'M-44 -28Q0 20 44 -28M0 -13V16','#f3cc7d',1.26);
}

function lady(c:Pen){
  shape(c,'M-4 -24Q-27 -26 -48 -41L-43 -8L-12 -11L-30 38Q-2 54 31 38L12 -11L46 -4L50 -40Q17 -28 6 -24Z',
    wash(c,-38,36,'#873744','#d35852','#edc27d','#539084'),'#613138',1.6);
  stroke(c,'M-20 31Q0 40 23 31M-39 -32Q-5 -9 45 -33M0 -22V36','#fff0b1',2);
  dot(c,1,-37,14,15,'#423537');dot(c,0,-33,9,11,'#ffd8ad');dot(c,-7,-52,8,6,'#34383f');
  dot(c,8,-46,5,4,'#ea614f');stroke(c,'M-4 -32h1m6 0h1','#553939',1.2);
}

function birds(c:Pen,count:number,t:number){
  if(count>1)stroke(c,'M-92 0L111 31','#835e38',1.7);
  for(let k=0;k<count;k++){
    c.save();c.translate(count>1?-87+k*30:0,count>1?k*5:0);
    c.rotate(-.09+.08*sin(t*.9+k));c.scale(count>1?.45:1,count>1?.45:1);
    shape(c,'M0 6Q-5 -25 -35 -22L-29 -15L-33 -10L-22 -12L-30 -4Q-13 -4 0 16Q18 -5 34 -6L28 -11L35 -15L30 -17L34 -23Q11 -25 0 6Z',count>1?'#3a4f53':'#743e40');
    shape(c,'M0 -11L5 19L11 22L-8 24L-4 16Z','#cd793f');c.restore();
  }
}

function fly(c:Pen,x:number,y:number,z:number,t:number,kind:number,free:number,root:number){
  if(z<.004)return;
  if(free<1){
    c.save();c.globalAlpha*=1-free;
    stroke(c,'M'+root+' 336Q'+((root+x)/2+26*sin(t*.62))+' '+(246+y*.36)+' '+x+' '+y,'#5748449b',.94);
    c.restore();
  }
  c.save();c.translate(x,y);c.rotate(-.13+.14*sin(t*2)+.39*free);c.scale(z,z);
  for(const k of [-1,1]){
    const bend=20+11*sin(t*4+k);
    stroke(c,'M'+3*k+' 15q'+bend+' 27 -5 48t-18 39',k<0?'#dc6451':'#289781',2.6);
  }
  if(kind===0)butterfly(c);
  else if(kind===1)lady(c);
  else birds(c,kind===2?1:7,t);
  c.restore();
}

function bamboo(c:Pen,m:number,t:number){
  c.save();c.translate(-122*m,0);
  for(let k=0;k<2;k++){
    c.save();c.translate(51*k,324);c.rotate(.28+.061*sin(t*.76+k));
    for(let j=1;j<5;j++){
      const y=-56*j;
      stroke(c,'M0 '+y+'v52','#61876b',6-j*.54);
      for(let n=0;n<5;n++)leaf(c,0,y,62-3*n,12,-2.66+n*.72,'#376e53be');
    }
    c.restore();
  }
  c.restore();
}

export function createSilkitesPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c);
  const yard=cut(ink,0,0,553,402,'M0 108L77 98L149 110L193 80L248 104L302 92L337 70L376 49L354 23L553 23V402H0Z');
  const edge=softEdge(553,489,[[0,0],[.086,1],[.903,1],[1,0]],[[0,0],[.069,1],[.944,1],[1,0]]);
  const p=edge.pen;
  const sky=softEdge(1000,107,[[0,.67],[.62,1],[1,0]]);
  sky.reserve(498,16,233,186,.04);
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const height=i===2?606:1366;
    c.fillStyle=wash(c,0,height,'#f9f2e5','#fff','#f5f6e9');c.fillRect(0,0,1000,height);
    const catchUp=ease(a.bamboo,a.snag,d),empty=ease(a.snag+.014,a.yard,d);
    const out=ease(a.yard,a.figures,d);
    const wind=ease(a.down,a.wind,d), spin=ease(a.wind,a.spool,d);
    const gone=ease(a.snip+.007,a.speck,d),loose=ease(a.snip-.028,a.snip,d);
    p.clearRect(0,0,553,489);
    p.fillStyle=wash(p,0,312,'#b5d5d9','#e8eee8','#faf1e1');p.fillRect(0,0,553,489);
    for(let j=0;j<38;j++)dot(p,seed(j)*604-60*d+18*sin(j+t*.31),30+145*seed(j+3),46,13,'#ffffee58');
    p.drawImage(yard,0,78,553,402);
    bamboo(p,empty,t);
    if(empty<1){
      p.save();p.globalAlpha=1-empty;
      fly(p,223-103*catchUp+4*sin(t),69+50*catchUp+7*cos(t),1.01,t,0,1,116);p.restore();
    }
    const lift=.72*ease(a.kite,a.lift,d)+.28*ease(a.lift,a.roof,d),ground=ease(a.roof,a.down,d);
    if(out>0&&ground<1){
      const y=326-(lift-ground)*184;
      p.save();p.globalAlpha=out*(1-ease(.88,1,ground));
      fly(p,189+lift*83-54*ground+11*sin(t),y,1-.32*lift,t,1,0,315);
      p.restore();
    }
    if(d>a.figures){
      const raised=ease(a.figures,a.kite,d);
      for(let j=0;j<3;j++){
        const quit=j?gone:ease(a.spool-.019,a.snip+.036,d);
        const release=j?loose:ease(a.spool-.023,a.spool,d);
        const z=(1-.49*wind-.442*quit)*(1-ease(a.speck,a.gone,d));
        const x=82+129*j+14*sin(t*1.6+j)+wind*51+quit*77;
        const y=330-(196+12*j)*raised+9*cos(2*j+t*1.62)-wind*37-quit*20;
        p.save();p.globalAlpha=raised*(1-ease(a.gone,a.quiet,d));
        fly(p,x,y,z*(j===2?.6:.75),t+j,j===0?0:j===1?2:3,release,198+j*56);
        if(quit>.85)dot(p,x,y,2.6,2.2,'#3e433b');p.restore();
      }
    }
    const pic=edge.finish();
    if(i===1) {
      c.drawImage(pic,66,12,878,680);
      if(foot>0){
        c.save();c.globalAlpha=foot;
        c.drawImage(pic,28,17,500,310,258,1252,244,116);c.restore();
      }
    }else{
      c.save();c.globalAlpha=presence;
      if(i===0){
        c.drawImage(pic,4,32,210,230,7,-11,224,239);
        if(foot>0)c.drawImage(pic,16,50,153,177,838,1175,147,141);
      }else{
        sky.pen.clearRect(0,0,1000,107);
        sky.pen.drawImage(pic,0,24,540,130,0,0,1000,107);
        c.drawImage(sky.finish(),0,0);
        c.save();c.globalAlpha*=.137;c.drawImage(pic,0,0,553,328,0,65,1000,500);c.restore();
        if(spin>0&&loose<1){
          c.save();c.translate(951,346);c.rotate(spin*17);
          dot(c,0,0,30,30,'#ba7545');dot(c,0,0,22,22,'#ecdab4');
          stroke(c,'M-25 0H25M0 -25V25','#974b32',5);dot(c,0,0,5,5,'#4d3427');c.restore();
        }
      }
      c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,height);
  };
}
