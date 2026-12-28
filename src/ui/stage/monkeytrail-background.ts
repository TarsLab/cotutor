/**
 * 《小猴子下山》在原来的五幅插图间走。山路、桃树和瓜藤留在原页，手里和地上的东西各有去处。
 * 扛、捧、抱用不同姿势。先松手再拾起，手动退回也不会同时拿着两样。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, paperWash, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { bloom, softEdges } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'monkeytrail'}>['art'];
const { sin, cos, PI }=Math;

export function hands(a:Art,d:number){
  const corn=ease(a.corn+.034,a.break+.01,d),toss=ease(a.toss-.039,a.toss,d);
  const pick=ease(a.toss+.013,a.pick,d),drop=ease(a.melon+.022,a.drop,d);
  const hold=ease(a.drop+.018,a.hold-.011,d),smash=ease(a.hop+.011,a.smash,d);
  return {corn,toss,pick,drop,hold,smash,peach:ease(a.shoulder,a.peach,d),patch:ease(a.pick,a.melon,d),
    load:[corn-toss,pick-drop,hold-smash],hop:ease(a.hold+.019,a.hop,d),chase:ease(a.smash,a.gone,d),home:ease(a.gone-.012,a.empty,d)};
}

function maize(p:Pen){
  p.save();p.rotate(-.13);
  dot(p,0,0,65,22,'#8a6023');
  dot(p,0,0,64,21,wash(p,-19,19,'#ffda73','#ffbd4d','#c88624'));
  for(let j=-4;j<=4;j++)for(let k=-1;k<=1;k++)
    dot(p,j*11,k*10,5,4.1,k===-1?'#ffeda0':'#ec9a36');
  for(const s of [1,-1])leaf(p,-72,0,94,23,s*.216,'#769947');
  stroke(p,'M59 0q30 2 33 17M49 5q37 6 36 19','#9d5d38',2);
  p.restore();
}

function peach(p:Pen,x:number,y:number,k:number){
  p.save();p.translate(x,y);p.scale(k,k);
  shape(p,'M0 -40C9 -21 32 -24 33 1C36 40 -36 42 -34 1Q-33 -22 0 -40Z',
    wash(p,-34,31,'#e96452','#f59976','#eed377'),'#be6246',1.7);
  stroke(p,'M0 -36Q18 -5 8 14','#e7705c',2.2);
  leaf(p,0,27,36,21,.48,'#7daf61');p.restore();
}

function melon(p:Pen){
  p.save();p.scale(1.1,.97);
  dot(p,0,0,56,56,'#336443');
  dot(p,0,0,54,54,wash(p,-54,55,'#c1d886','#6db76c','#387851'));
  for(let j=-2;j<=2;j++){
    const x=j*18;
    stroke(p,'M'+(x*.65)+' -39Q'+x*1.6+' 1 '+x*.57+' 44','#267b51',5);
  }
  stroke(p,'M0 -52q-9 -14 11 -10t-4 -17','#547b45',3.1);
  dot(p,17,-31,16,7,'#fffacf85',.2);p.restore();
}

// 从肩、肘到两只手，手掌随物件走。头部和卷尾保留原插图的笔触。
function carry(p:Pen,head:HTMLCanvasElement,t:number,moving:number,object:number,reach:number){
  const stride=sin(t*7)*moving;
  p.save();p.translate(0,-5*Math.abs(stride));
  stroke(p,'M-15 27C-107 117 -143 31 -111 27C-87 23 -88 52 -108 46','#824d2e',14);
  stroke(p,'M-15 27C-107 117 -143 31 -111 27C-87 23 -88 52 -108 46','#b07b4c',9);
  for(const s of [-1,1]){
    const dx=s*(29+17*stride);
    stroke(p,'M0 33Q'+(dx+16)+' 57 '+dx+' 93','#965f3f',19);
    dot(p,dx+9,94,22,8,'#efbb8e',s*.08);
  }
  shape(p,'M-36 0L37 -4L43 39L14 49L-4 40L-26 52Z','#f0a646','#915126',2);
  shape(p,'M-46 -51Q-8 -70 27 -48L41 9Q-9 27 -47 13Z',wash(p,-41,16,'#fff1a4','#ffd75d','#ef8f2f'),'#995823',2);
  p.save();p.translate(-12,-92);p.rotate(.037*sin(t*3.1)-.16*reach);
  p.drawImage(head,-61,-55,144,115);p.restore();
  const [x,y]=object===0?[59,-69]:object===1?[61,-13]:[73,-19];
  for(const side of [1,-1]){
    const handX=side*46+(x+side*22-side*46)*reach;
    const handY=23+(y+19-23)*reach;
    const path='M'+side*25+' -34Q'+(side*47+handX*.38)+' '+(handY+4)+' '+handX+' '+handY;
    stroke(p,path,'#744528',19);stroke(p,path,'#b68352',14);
    dot(p,handX,handY,11,9,'#efb989');
  }
  p.restore();
}

export function createMonkeytrailPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefb','#fffefa','#fffefb'),dust=grain(p);
  const head=cut(ink,324+117,96,114,96,
    'M6 54L11 43L5 27L17 19L15 14L33 14L29 8L48 12Q97 -1 100 40L95 45L101 49L103 59L96 66L93 83Q85 90 66 89L54 86L33 88L17 72L19 64Z');
  const corn=softEdges(liftPaper(cut(ink,324,0,128,258,
    'M0 0H128V197L108 207L83 215L76 258H0Z')),13);
  const shoots=softEdges(liftPaper(cut(ink,324,0,318,105)),29);
  const tree=softEdges(liftPaper(cut(ink,0,0,320,302,
    'M0 0H320V302H173L179 244L152 209L147 174L142 123L125 107L97 122L71 115L60 123L40 126L0 150Z')),22);
  const patch=softEdges(liftPaper(cut(ink,425,359+166,300,143)),13);
  const path=softEdges(liftPaper(cut(ink,0,369+103,234,120)),16);
  const home=liftPaper(cut(ink,0,369,413,223,'M232 0H413V175L250 164L242 132Z'));
  const rabbit=liftPaper(cut(ink,646,0,79,75));
  const leap=liftPaper(cut(ink,646,0,279,157,'M81 0H279V151L228 140L166 132L158 128L111 141L99 125L111 96L82 81Z'));
  const pieces=softEdges(liftPaper(cut(ink,646,157,279,108)),14);
  return (_time:number,t:number,d:number)=>{
    const q=hands(a,d),walk=ease(a.path,a.shoulder,d),behind=1-q.peach;
    p.drawImage(paper,0,0,1000,1414);
    if(!i){
      bloom(p,258,563,244,151,'#e0ecbc');
      p.drawImage(shoots,62,294,417,168);
      p.drawImage(corn,41-16*walk,298,186,383);
      p.save();p.translate(477,294);p.scale(-1,1);p.drawImage(corn,0,0,188,391);p.restore();
      p.save();p.globalAlpha=behind;p.translate(187+65*walk,556);
      carry(p,head,t,.74,0,q.corn);
      p.save();p.translate(159-109*q.corn,-35-16*q.corn);p.rotate(-1.36+.98*q.corn);maize(p);p.restore();
      p.restore();
      bloom(p,726,1134,243,74,'#e1eeb7');bloom(p,705,875,148,102,'#acd88a');
      p.drawImage(tree,561-52*q.peach,743,452,426);
      for(let j=0;j<8;j++)leaf(p,702-39*q.peach+30*cos(4*j),871+16*sin(j),48,28,1.45+cos(j),'#6baa5ba1');
      p.save();p.globalAlpha=q.peach;p.translate(626+34*q.pick,1044-25*sin(q.pick*PI));p.scale(.87,.87);
      carry(p,head,t,1-q.peach,q.toss>.5?1:0,1-q.toss+q.pick);
      if(q.toss<1){
        p.save();p.translate(53-94*q.toss,-57+181*q.toss*q.toss);p.rotate(-.45+2.88*q.toss);maize(p);p.restore();
      }else{
        p.save();p.translate(-42,126);maize(p);p.restore();
      }
      if(q.pick>0)for(let j=0;j<2;j++)peach(p,142-95*q.pick+43*j,-186+167*q.pick+11*j,.88);
      p.restore();
    }else{
      p.drawImage(patch,504-23*q.patch,295,464,224);
      p.save();p.globalAlpha=1-ease(a.drop+.01,a.hold,d);p.translate(649+34*q.patch,289);p.scale(.87,.87);
      carry(p,head,t,1-q.patch,1,1-q.drop);
      for(let j=0;j<2;j++)peach(p,50+48*j-(113+44*j)*q.drop,-29+15*j+169*q.drop*q.drop,.93);
      p.restore();
      for(let j=0;j<3;j++){
        p.save();p.translate(834+49*sin(2*j),381+59*cos(j*3));p.scale(.85,.85);melon(p);p.restore();
      }
      const change=ease(a.drop,a.hold-.015,d);
      p.save();p.translate(244,752);p.scale(-.91,.91);
      p.save();p.globalAlpha=change*(1-ease(a.hop,a.smash,d));
      carry(p,head,t,.78,2,q.hold);p.restore();
      if(q.hold>0&&q.smash<1){
        p.save();p.globalAlpha=q.hold;p.translate(71-92*q.smash,-8+127*q.smash*q.smash);melon(p);p.restore();
      }
      p.restore();
      p.save();p.globalAlpha=q.hop*(1-q.chase);
      p.drawImage(rabbit,89-125*q.chase,562+28*Math.abs(sin(t*5)),104,93);p.restore();
      p.save();p.globalAlpha=q.smash;
      p.drawImage(pieces,106,776,311,131);
      p.globalAlpha=q.smash*(1-q.home);
      p.drawImage(leap,45-130*q.chase,595-36*Math.abs(sin(t*4)),348,198);p.restore();
      p.drawImage(path,264,1157,433,154);
      p.save();p.globalAlpha=q.home;
      const x=155+119*q.home+9*sin(t*3);
      p.drawImage(home,x,1024-9*Math.abs(sin(t*3)),599,324);p.restore();
    }
    p.fillStyle=dust;p.globalAlpha=.45;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
