/**
 * 《田忌赛马》。两队用不同鞍色，马的毛色和鞍边花钉在三轮里不换。
 * 同一起点看马头，先后腿着地错半拍。换场时先退场再入场，拖回去能重看同一场。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, figure } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { horse } from './scene-horse.ts';

type Art = Extract<LandscapeDesign,{renderer:'racehorse'}>['art'];
const { sin } = Math;

const teams=[[0,2],[1,0],[2,1]];

function race(c:Pen,a:Art,t:number,d:number,aspect:number){
  const r=d<a.reset?0:d<a.swap?1:2;
  const ready=[a.pair,a.reset+.021,a.swap+.015][r], finish=[a.first,a.second,a.third][r];
  const lap=ease(ready,finish,d),run=ease(.02,.14,lap)*(1-ease(.89,1,lap));
  const exit=[a.reset,a.swap,a.after+.041][r];
  // 相邻两场的换马在场外完成。最后停在终点，不拼出练习题的配对图。
  const enter=r?1-ease(r===1?a.reset:a.swap,ready,d):0;
  const fade=r<2?ease(exit-.043,exit,d):0;
  for(let k=0;k<2;k++){
    const grade=teams[r][k],loss=k===(r===0?1:0)?(r?94:170):0;
    const x=123+lap*(340-loss)+612*fade-260*enter,y=k?334:177;
    if(run>0){
      for(let n=0;n<16;n++){
        const u=(seed(n+3)+t*2.7)%1;
        dot(c,x-40-u*110,y-3-u*seed(17+n)*47,(5+9*u)*run,(2+4*u)*run,'#c19c693e');
      }
    }
    c.save();c.translate(x,y);c.scale(aspect,1);
    horse(c,0,0,.92,k,grade,t,run);c.restore();
  }
}

function stadium(c:Pen,a:Art,t:number,d:number,aspect:number,lineup:boolean){
  c.fillStyle=wash(c,0,370,'#c0d9df','#ede6c9','#ebe2bf','#ffdfa6','#f7d79a');c.fillRect(0,0,585,378);
  shape(c,'M0 86Q38 41 127 64Q181 16 215 35T364 17Q424 43 485 20L591 56V108H0Z','#b7bca8aa');
  for(let j=0;j<3;j++){
    const x=66+j*231;
    stroke(c,'M'+x+' 14v77','#764536',4);
    c.save();c.translate(x,14);c.rotate(.075*sin(2*t+j));
    shape(c,'M1 0Q36 -13 83 3L70 10L83 16Q38 5 1 28Z','#b24536');
    stroke(c,'M5 19Q35 6 72 13','#ffd878',3.6);c.restore();
  }
  for(let j=0;j<14;j++)stroke(c,'M'+(14+j*43)+' 65v47','#a07752',6);
  stroke(c,'M0 72H588M0 89H588','#fbf3d6',6);
  stroke(c,'M4 203H580M4 356L580 356','#a16d4159',2);
  if(lineup){
    for(let k=0;k<2;k++)for(let g=0;g<3;g++){
      c.save();c.translate(103+g*185,168+k*152);c.scale(aspect,1);horse(c,0,0,.77,k,g,t,0);c.restore();
    };
  }else{
    stroke(c,'M512 93v253','#fff7d3',6);
    race(c,a,t,d,aspect);
  }
}

export function createRacehorsePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c),pair=figure(ink,0,0,ink.naturalWidth);
  const course=softEdge(585,378,[[0,0],[.058,1],[.91,1],[1,0]],[[0,0],[.1,1],[.95,1],[1,.46]]);
  const p=course.pen;
  const runup=softEdge(371,494,[[0,.65],[.16,1],[.9,1],[1,0]],[[0,0],[.13,1],[1,1]]);
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const inspect=ease(a.line-.026,a.ready-.032,d);
    const gather=1-ease(a.ready-.019,a.pair-.011,d);
    c.fillStyle=wash(c,0,i?432:1320,'#f5f9f5','#fff','#fff9ed');c.fillRect(0,0,1000,i?513:1366);
    p.clearRect(0,0,585,378);
    p.save();
    const aspect=i?.493:mix(1,.57,foot);
    stadium(p,a,t,d,aspect,false);
    if(gather>0){p.globalAlpha=gather;stadium(p,a,t,d,aspect,true)}
    p.restore();
    const track=course.finish();
    if(!i){
      const pen=runup.pen;
      pen.clearRect(0,0,371,494);
      pen.save();
      pen.translate(0,27);
      pen.drawImage(track,4,77,365,270);
      pen.globalAlpha=1-inspect;
      if(inspect<1){
        pen.fillStyle='#f9faf7';pen.fillRect(0,66,371,311);
        const z=1+.122*ease(0,a.line,d);
        pen.drawImage(pair,388-344*z,4,344*z,445*z);
      }
      pen.restore();
      c.save();c.globalAlpha=1-foot;
      c.drawImage(runup.finish(),629,17);c.restore();
      if(foot>0){
        c.save();c.globalAlpha=foot*presence;
        c.drawImage(track,652,1177,334,121);c.restore();
      }
    }else{
      c.save();c.globalAlpha=presence;
      c.translate(657,2);
      c.drawImage(track,0,0,328,103);c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,i?513:1363);
  };
}
