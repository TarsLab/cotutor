/**
 * 《曹冲称象》。水面始终在同一高度，刻痕随船走。装满同样重量时，刻痕再次齐到水面。
 * 原文只说称物，用一组无数字的货包表示换载。侧视图避让注释和课后练习。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { ripples } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'draftmark'}>['art'];
const { sin, cos, PI } = Math;

const water=196,empty=126,sink=46,notch=water-empty-sink;

function elephant(c:Pen,x:number,y:number,t:number,walk:number,pace:number){
  c.save();c.translate(x,y);c.scale(.806,.806);
  const u=walk*29;
  const leg=(front:boolean,far:boolean)=>{
    const v=u+(front?2.18:0)+(far?PI:0);
    const dx=11*sin(v)*pace,dy=-11*Math.max(0,cos(v))*pace;
    c.save();c.translate((front?43:-43)+(far?-7:7),-58);
    const p=new Path2D('M-15 -9Q-7 -18 14 -4');
    p.quadraticCurveTo(9+dx*.38,34,15+dx,55+dy);
    p.bezierCurveTo(11+dx,60+dy,-9+dx,60+dy,-15+dx,54+dy);
    p.quadraticCurveTo(-11+dx*.54,30,-15,-9);
    shape(c,p,far?'#667180':'#a6acac','#48515d',1.65);
    for(let j=0;j<3;j++)dot(c,dx+2+j*4,54+dy,1.6,2.8,'#f4e9c8');
    c.restore();
  };
  leg(true,true);leg(false,true);
  c.save();c.translate(0,-1.6*pace*sin(2*u));
  c.save();c.translate(-59,-84);c.rotate(.22+.21*sin(t*1.84));
  stroke(c,'M0 0Q-14 24 -8 53','#676660',3.6);
  dot(c,-7,51,3.8,7,'#4a4541',-.4);c.restore();
  shape(c,'M-60 -43C-84 -93 -52 -132 6 -126Q54 -124 67 -97Q90 -42 30 -38C-2 -30 -33 -23 -60 -43Z',wash(c,-125,-17,'#cbc6b7','#a3acb3','#77808b'),'#4b5660',2.2);
  leg(true,false);leg(false,false);
  c.save();c.translate(68,-88);c.rotate(.04*cos(t*1.3)+.038*pace*sin(u));
  const trunk=new Path2D('M7 -30Q31 -38 34 -5');
  const dx=9*sin(t*1.87);
  trunk.bezierCurveTo(37,26,31+dx,57,53+dx,48);
  trunk.lineTo(55+dx,57);trunk.bezierCurveTo(25+dx,73,26+dx,25,15,21);
  trunk.bezierCurveTo(-14,28,-23,7,-15,-13);trunk.closePath();
  shape(c,trunk,'#b2b8b6','#555d66',1.9);
  shape(c,'M14 13Q17 34 48 28Q34 44 10 21Z','#fff0c6','#9e8c6f',1.4);
  shape(c,'M7 -20C-14 -44 -43 -30 -39 -12Q-25 35 -7 20Q4 21 7 -20Z','#858f97','#4b525d',1.8);
  stroke(c,'M-27 -21Q-10 -28 0 -17M-30 -12L-20 -2M19 -15L28 -13M27 7L34 8','#c7ccd0',2);
  dot(c,17,-3,3,3.5,'#2d373a');dot(c,18,-4,1,1,'#f8f6e5');
  c.restore();c.restore();c.restore();
}

function cargo(c:Pen,amount:number){
  for(let k=0;k<6;k++){
    const settled=ease(k,k+.98,amount);
    if(settled<=0)break;
    c.save();c.globalAlpha=settled;
    c.translate(442+69*(k%3)+11*Math.floor(k/3)-120*(1-settled),-1-41*Math.floor(k/3)-51*(1-settled));
    shape(c,'M-29 -1Q-41 -23 -15 -37L-21 -44H-2L-5 -36Q33 -32 34 -5Q25 4 -29 -1Z',
      wash(c,-44,0,k%2?'#edd5a2':'#ebc478','#be8150'),'#72543d',2.1);
    stroke(c,'M-15 -34L-3 -37M-31 -13Q1 -20 32 -12M-4 -34Q-13 -16 -9 -1','#89562c',2.3);
    c.restore();
  }
}

function ferry(c:Pen,rise:number,cut:number,shine:number,amount:number){
  c.save();c.translate(0,empty+sink*rise);
  shape(c,'M266 -8Q481 9 688 -3Q743 -8 798 -27Q786 68 692 98H350Q296 97 266 -8Z',
    wash(c,-17,96,'#cd8842','#9c572c','#6d3e28'),'#5c4231',3);
  for(let j=0;j<5;j++){
    const y=11+15*j;
    stroke(c,'M'+(281+8*j)+' '+y+'Q516 '+(y+6)+' '+(775-13*j)+' '+(y-8),'#653019bf',2);
  }
  for(const x of [312,417,603,717]){
    stroke(c,'M'+x+' 2l19 83','#663821',11);
    stroke(c,'M'+x+' 3l19 73','#b47344',4);
  }
  stroke(c,'M265 -8Q506 12 694 -4L799 -26','#603a2b',9);
  stroke(c,'M265 -9Q506 9 694 -6L799 -27','#f4cb89',4);
  cargo(c,amount);
  if(cut>0){
    c.save();c.translate(503,notch);
    const w=69*cut;
    stroke(c,'M-37 0h'+w,'#8b271c',14);
    stroke(c,'M-37 0h'+w,'#ffe084',8);
    stroke(c,'M-38 -12V0M33 -12V0','#392d2c',4);
    if(shine>0){
      c.globalAlpha=shine;
      dot(c,-4,-4,53,11,'#ffd24963');stroke(c,'M-37 0H32','#fffdd3',7);
    }
    c.restore();
  }
  c.restore();
}

export function createDraftmarkPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const c=brush(canvas),paper=grain(c);
  const lower=softEdge(1000,259,[[0,0],[.072,1],[1,.87]]);
  lower.reserve(901,206,79,62,.43);
  const upper=softEdge(740,255,[[0,.84],[.133,1],[.836,1],[1,0]],[[0,0],[.095,1],[.904,1],[1,0]]);
  const p=lower.pen;
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,foot=0)=>{
    c.fillStyle=wash(c,0,1366,'#f8efe3','#faf2e7','#fcf6ec','#f9f0e3');c.fillRect(0,0,1000,1414);
    const appear=ease(a.empty,a.elephant,d),onto=ease(a.elephant+.026,a.board,d),step=ease(a.board,a.deep,d);
    const cut=ease(a.deep+.011,a.mark,d),back=ease(a.mark+.04,a.back,d),off=ease(a.back,a.rise,d);
    const load=2*ease(a.rise,a.load,d)+4*ease(a.load,a.line,d);
    const check=ease(a.line,a.equal,d)*(1-.78*ease(a.equal,a.repeat,d));
    const freight=Array.from({length:6},(_,j)=>ease(j,j+.98,load)).reduce((a,b)=>a+b,0);
    const immersion=step*(1-back)+freight/6;
    p.fillStyle=wash(p,0,259,'#f7ebdc','#ffe8cf','#88bccc');p.fillRect(0,0,1000,260);
    p.save();p.globalAlpha=.83;p.drawImage(ink,-21-28*step,0,1070,193);p.restore();
    // 以岸边两根桩和水面为准，空船先升起来，再放货。刻痕只画在船上。
    for(const x of [29,201]){
      stroke(p,'M'+x+' 63V231','#564532',15);
      stroke(p,'M'+x+' 72V207','#a9723a',6);
    }
    shape(p,'M0 117L221 118V136H0Z','#bd8958','#533927',2);
    const deck=empty+sink*immersion;
    stroke(p,'M168 118L393 '+deck,'#634737',10);
    stroke(p,'M168 116L393 '+(deck-2),'#d8a465',5);
    ferry(p,immersion,cut,check,load);
    // 走上斜板后重量才转到甲板，下船按原路还回岸边。
    if(appear>0&&off<1){
      const x=-59+180*appear+191*onto+192*step-182*back-440*off;
      const y=mix(117,deck,ease(165,387,x));
      const pace=Math.min(1,sin(appear*PI)+sin(onto*PI)+sin(step*PI)+sin(back*PI)+sin(off*PI));
      p.save();p.globalAlpha=appear*(1-ease(.71,1,off));
      elephant(p,x,y,t,(x+58)/534,pace);
      p.restore();
    }
    p.fillStyle=wash(p,water,259,'#75b7bb','#7dbac1','#c5ded7');p.fillRect(0,water+1,1000,81);
    for(let j=0;j<37;j++)dot(p,319+426*seed(91+j),water+5+47*seed(j),14,1.9,'#6948384e');
    ripples(p,t,1000,water+6,68,85,'#ffffe89e','#406a7a8a');
    stroke(p,'M2 '+water+'H455M547 '+water+'H999','#dcffff',2);
    const pic=lower.finish();c.drawImage(pic,0,1114);
    if(foot>0){
      upper.pen.clearRect(0,0,740,255);
      upper.pen.drawImage(pic,0,0,874,252,0,0,740,252);
      c.save();c.globalAlpha=foot;c.drawImage(upper.finish(),32,0,854,228);c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,1366);
  };
}
