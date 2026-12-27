/**
 * 《鲁滨逊漂流记（节选）》七页共用一片海。读完梗概才回到第一次登岸的地方。
 * 节选里的刻痕、纸墨和打桩各有对应的朗读位置。对照表仍取原纸上的两栏。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { cut, dot, leaf, seed, shape, wash, type Pen } from './scene-watercolor.ts';
import { calendarPost, fence, journal, shelter } from './shipwreck-camp.ts';
import { oceanView } from './shipwreck-sea.ts';
import { narrativePaper } from './narrative-paper.ts';

type Art = Extract<LandscapeDesign,{renderer:'shipwreck'}>['art'];
const { sin } = Math;

function track(p:Pen,d:number){
  p.save();p.globalAlpha*=d;
  p.fillStyle=wash(p,110,684,'#e7cdaa00','#eac786','#dbb679');p.fillRect(0,83,1000,655);
  p.translate(524,448);p.rotate(-.52);
  shape(p,'M-32 -101C-74 -80 -24 -29 -31 11Q-30 59 7 49C43 48 9 -26 38 -77Q46 -114 -32 -101Z','#957245aa');
  for(let j=0;j<5;j++)dot(p,32-j*17,-125+j*5,10-j,14-j,'#85633e9e',.42);
  p.restore();
}

export function createShipwreckPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const page=narrativePaper(canvas,i%2===1,685),p=page.p,sheet=page.sheet;
  const sea=oceanView(ink);
  const frond=cut(ink,0,175,215,316,'M0 220L3 44 56 39 118 91 109 12 166 13 184 41 174 141 214 173 196 236 215 316H0Z');
  const dog=cut(ink,378,369,105,122,'M0 83L21 64 32 23 51 4 75 2 80 21 96 21 102 47 86 55 77 43 69 64 79 120 47 122Z');
  const top=i===1||i===3?page.panel(0,726,[[0,.85],[.1,1],[.83,1],[.963,.55],[.99,0]],[[522,16,233,70,.18]]):
    i===0?page.panel(0,315,[[0,0],[.23,.57],[.57,.96],[.97,0]],[[482,142,393,136,.065]],
      [[0,.21],[.24,0],[.588,0],[.839,.95],[.98,.64],[1,0]]):
    i===6?page.panel(0,455,[[0,0],[.193,.15],[.63,.17],[.898,.87],[1,0]],[[421,183,681,213,.19]],
      [[0,0],[.433,0],[.688,.98],[.971,.37],[1,0]]):null;
  const low=i!==6?page.panel(952,451,
    i===5?[[0,0],[.37,.04],[.46,.19],[.55,.97],[.811,1],[.994,0]]:
      [[0,0],[.32,.07],[.557,.19],[.691,.92],[.833,.97],[.98,0]],
    i===0?[[244,268,393,105,.05]]:[],[[0,0],[.23,0],[.351,.95],[.688,.98],[.811,0],[1,0]]):null;
  return (_time:number,t:number,d:number,manual:boolean,presence=1,foot=0,local=0)=>{
    page.start();
    // 梗概的纸与后面的第一人称节选颜色有别。表头、表线和每格的字仍取自原书。
    if(i<3||i===5){
      const y=[355,646,67,0,0,-2][i],h=[841,637,615,0,0,1415][i];
      sheet.save();sheet.globalAlpha=i===5?.9:.76;
      sheet.drawImage(ink,719,0,582,831,i===5?0:i===1?94:55,y,i===5?1000:852,h);sheet.restore();
    }
    const storm=ease(a.sail,a.storm,d)*(1-ease(a.storm,a.tide,d));
    const tide=ease(a.storm,a.tide,d),raft=ease(a.tide,a.raft+.017,d)*(1-ease(a.raft+.017,a.tent,d));
    const start=ease(a.raft,a.tent,d),back=ease(a.grow,a.leave,d),land=ease(a.leave,a.island,d);
    const days=ease(a.island,a.calendar,d),week=ease(a.calendar+.014,a.weeks,d),month=ease(a.weeks+.002,a.weeks+.0059,d);
    const things=ease(a.weeks+.014,a.saved,d),friend=ease(a.saved,a.dog,d)*(1-ease(a.dog,a.ink,d));
    const stake=ease(a.ink,a.post,d),make=ease(a.ink,a.fence,d);
    const accounting=ease(a.post,a.ledger,d),compare=ease(a.ledger,a.both,d),putAway=ease(a.balance,a.live,d);
    const rescue=ease(a.grow,a.leave,d)*(1-land),stay=start*(1-back);
    const focus=days*(1-things),shore=(land*(1-make))*(1-compare);
    const size=Math.max((.301+.65*ease(a.sail,a.raft,d))*(1-start),shore*(1-.72*focus),.11*compare);
    sea(p,t,storm,tide,Math.max(1-start,shore,compare*(1-putAway)),size,raft,rescue);
    const hike=ease(a.tent,a.hills,d)*(1-ease(a.hills,a.sprout,d));
    const grow=ease(a.hills,a.sprout,d),wheat=ease(a.sprout,a.ear,d),area=ease(a.stockade,a.grow,d);
    const settle=Math.max(stay,make);
    if(settle>0){
      p.save();p.translate(301*compare*(1-putAway),64*compare*(1-putAway));
      const r=1-.27*compare*(1-putAway);
      p.scale(r,r);shelter(p,t,settle,grow*(1-land),wheat,area);
      p.restore();
    }
    if(hike>0){
      p.save();p.globalAlpha=hike;
      p.drawImage(ink,0,0,716,491,-144*hike,-60*hike,1121,768);
      for(let j=0;j<17;j++){
        const x=766+179*seed(j);
        leaf(p,x,714,229+132*seed(j+17),74,-2+.13*sin(t+j),'#173824c4');
      }
      p.translate(-175+75*hike,219);p.rotate(.028*sin(.8*t));
      p.drawImage(frond,0,0,337,498);p.restore();
    }
    if(d>a.ear&&d<a.stockade)track(p,ease(a.ear,a.print,d)*(1-ease(a.print,a.stockade,d)));
    const barrier=ease(a.print,a.stockade,d)*(1-back);
    if(barrier>0)fence(p,t,15,barrier);
    if(days>0&&things<1) {
      p.save();p.globalAlpha=days*(1-things);
      const draw=6*ease(a.calendar,a.calendar+.014,d)+week+25*month;
      calendarPost(p,.61+.41*days,draw,week,month);p.restore();
    }
    if(things>0&&make<1){
      const open=things*(1-make);
      p.save();p.globalAlpha=open;
      journal(p,t,1-ease(a.dog,a.ink,d));
      p.save();p.globalAlpha*=friend;p.translate(706,371+3*sin(1.93*t));
      p.drawImage(dog,0,0,171,207);p.restore();p.restore();
    }
    if(stake>0&&compare<1){
      p.save();p.globalAlpha=1-compare;
      fence(p,t,16,stake);p.restore();
    }
    if(accounting>0&&compare<1){
      p.save();p.globalAlpha=accounting*(1-compare);journal(p,t,.23);p.restore();
    }
    if(compare>0){
      p.save();p.globalAlpha=.84*compare;
      for(let j=0;j<8;j++){
        const x=905+j*25;
        leaf(p,x,668,148+seed(j)*226,41,-2+.27*sin(t*.97+j),'#2f663a');
      }
      p.restore();
    }
    if(i===1||i===3)top?.(1);
    if(!i)top?.(.95,567,-7,.478);
    if(i===6)top?.(.99,446,164,.568);
    if(low){
      const high=i===1||i===3;
      const sidePost=i===0&&manual?ease(0,.72,focus):0;
      const alpha=high?foot*(1-focus):(1-.91*foot)*(1-sidePost);
      const y=focus>.1?325:raft>.23?405:friend>.29?398:stake>.6?389:314;
      low(presence*alpha,228,293-y*.589,.591);
      // 手拨到日历时，梗概页下方只有一行空隙，整根木杆改放在右侧留白处。
      if(sidePost>0)page.margin(sidePost,local,713,323,.503);
      if(!manual&&i!==5){
        const active=foot*(high?Math.max(focus,1-ease(496,789,local)):1);
        const x=focus>.08?713:friend>.24?785:hike>.23?331:stake>.21?367:raft>.2?665:536;
        const log=i===3&&focus>.1;
        if(log){sheet.save();sheet.translate(-29,0);}
        page.margin(active,local,x,focus>.1?319:y,log?.354:focus>.1?.541:.403);
        if(log)sheet.restore();
      }
    }
    if(i===5){
      // 表格中间不插图，也不把“坏处”“好处”做成第三列。只在两边露出同一帧的浪与营地。
      page.margin(.85,local,149,297,.39);
      sheet.save();
      sheet.translate(1000,0);sheet.scale(-1,1);
      page.margin(.75,local,679,301,.38);sheet.restore();
    }
    page.finish(i===6?455:1365);
  };
}
