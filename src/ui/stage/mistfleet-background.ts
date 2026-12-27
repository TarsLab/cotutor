/**
 * 《草船借箭》。江面上方固定为北岸。红缨跟着船头，不随镜头翻转。
 * 两舷的草把和落在上面的箭都在船身坐标里画，调头以后第一批箭跟着原来的船舷转到下方。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { ripples } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'mistfleet'}>['art'];
const { sin, cos, PI } = Math;

function barge(c:Pen,x:number,y:number,s:number,angle:number,cover:number,left:number,right:number,t:number,detail:boolean) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
  const hull='M-165 0L-115 -43Q-22 -65 123 -38L148 -29L155 0L148 29L123 38Q-22 65 -115 43Z';
  shape(c,hull,'#c18c53','#64422e',4);
  for(let k=-5;k<=5;k++)stroke(c,'M'+k*21+' -42v84','#985e33',4);
  if(cover>0){
    c.save();c.globalAlpha*=cover;
    shape(c,'M-91 -34H99L110 -25V25L99 34H-91L-103 20V-20Z',
      wash(c,-34,34,'#3b5d6e','#80b0b4','#365b75'),'#2a4750',2);
    for(let j=-2;j<=2;j++)stroke(c,'M'+(j*39)+' -33v66','#ceddc5',4);
    c.restore();
  }
  shape(c,'M-162 0L-125 -17L-106 1L-128 17Z','#ae2d23','#d78637',3);
  stroke(c,'M-158 0Q-185 16 -197 '+(7+5*sin(t*3)),'#cb3828',6);
  if(detail)for(const side of [-1,1]){
    const amount=side<0?left:right;
    c.save();c.scale(1,side);
    for(let k=0;k<14;k++){
      c.save();c.translate(-114+18*k,46+6*cos(k*.41));
      if(cover>0){
        c.save();c.globalAlpha*=cover;
        shape(c,'M-5 -14L-9 23L7 26L6 -6Z','#cbab61','#aa7539',1.5);
        stroke(c,'M-5 17L-4 -7M1 18V-8','#ffe3a2',1.7);stroke(c,'M-6 -2L6 -1','#77513b',4);c.restore();
      }
      for(let m=0;m<3;m++) {
        const key=k*3+m, at=.05+.7*seed(key*11+12),u=ease(at,at+.23,amount);
        if(!u)continue;
        c.save();c.rotate(.37*(seed(key)-.5));
        c.translate(-6+5*m,9+180*(1-u));c.globalAlpha*=Math.min(1,5*u);
        const end=25+22*seed(key+93);
        stroke(c,'M0 0V'+end,'#35414c',2.5);
        shape(c,'M0 '+end+'l-4 -8v12l4 5 4 -5v-12Z','#35414c');
        stroke(c,'M0 '+end+'v6','#eee6cc',1);c.restore();
      }
      c.restore();
    }
    c.restore();
  }
  c.restore();
}

function map(c:Pen,d:number,a:Art,t:number){
  const cover=ease(a.cover-.044,a.straw,d), go=ease(a.night,a.tied,d);
  const fog=ease(a.tied-.021,a.mist,d)*(1-ease(a.both,a.clear,d));
  const line=ease(a.west-.042,a.line,d), home=ease(a.clear,a.return,d);
  const turn=.5*PI*ease(a.tied-.056,a.mist,d)*(1-ease(a.mist,a.west,d))+
    PI*(.5*ease(a.first+.009,a.turn,d)+.5*ease(a.turn,a.east,d))+.31*home;
  const west=ease(a.first-.03,a.first+.009,d),east=ease(a.east+.003,a.both,d);
  c.clearRect(0,0,600,396);
  c.fillStyle=wash(c,0,396,'#99afba','#589298','#40767f','#447987');c.fillRect(0,0,600,396);
  ripples(c,t,600,67,335,91,'#cde1d451','#1a49593b',1.7);
  shape(c,'M0 0H600V88Q428 53 290 82T0 75Z','#777b69');
  for(let j=0;j<38;j++){
    const x=j*17-26*go;
    stroke(c,'M'+x+' 43v38',j%3?'#825938':'#967348',11);
    stroke(c,'M'+x+' 41l-6 16h12Z','#67482f',2);
    if(j%10===4){
      stroke(c,'M'+x+' 5V70','#55392b',4);
      shape(c,'M'+x+' 9q23 -7 64 12l-11 7 8 6q-30 -13 -61 -4Z','#92503e');
    }
  }
  stroke(c,'M0 55L600 49M0 63L600 67','#c69364',4);
  if(go>0){
    c.save();c.globalAlpha=go*(1-.68*home);
    // 远处一列十九只，近处一只，合成书里的二十条船。
    for(let j=0;j<19;j++){
      const u=j-9;
      const x=300+u*31+home*87;
      const y=133+(1-line)*89*seed(j*3)+home*88+2*cos(t+j);
      if(j)stroke(c,'M'+(x-32)+' '+y+'h32','#efe1a6a1',1.8);
      barge(c,x,y,.079,turn,1,0,0,t,false);
    }
    c.restore();
  }
  if(fog>0){
    c.save();c.globalAlpha=fog;
    c.fillStyle=wash(c,0,213,'#e5eceeea','#d6e2e7e3','#dde6e744');c.fillRect(0,0,600,214);
    for(let j=0;j<25;j++)dot(c,seed(j+18)*734-50+29*sin(t*.35+j),22+163*seed(j),108,29,'#f7f9fa37');
    c.restore();
  }
  const approach=ease(a.quay,a.straw,d);
  const x=285+9*sin(.93*t)-48*line+111*home;
  const y=246+3*sin(t*.79)+13*home-46*Math.abs(sin(turn));
  const scale=(.78+.41*approach-.36*go+.18*line-.31*home)*(1-.23*Math.abs(sin(turn)));
  dot(c,x+8,y+5,157*scale,59*scale,'#143a4b36',turn);
  barge(c,x,y,scale,turn,cover,west,east,t,true);
}

export function createMistfleetPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c);
  const edge=softEdge(600,396,[[0,0],[.058,.73],[.17,1],[.879,1],[1,0]],[[0,0],[.09,1],[.88,1],[1,0]]);
  const side=softEdge(537,707,[[0,0],[.081,1],[.92,1],[1,0]],[[0,0],[.074,1],[.94,1],[1,0]]);
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const h=i===2?978:1365;
    const fog=ease(a.tied,a.mist,d)*(1-ease(a.both,a.clear,d));
    c.fillStyle=wash(c,0,h,'#e8f0f2','#f8fbf9','#ecf3f1','#d5e8e9');c.fillRect(0,0,1000,h);
    map(edge.pen,d,a,t);const river=edge.finish();
    c.save();c.globalAlpha=presence;
    if(i===1){
      const g=side.pen;
      g.clearRect(0,0,537,707);
      const chart=ease(a.cover-.023,a.straw,d);
      const z=1+.12*d;
      g.save();g.globalAlpha=1-chart;
      g.drawImage(ink,-66*d+3*sin(t),-21*d,511*z,723*z);g.restore();
      g.save();g.globalAlpha=chart;
      g.drawImage(river,1,142+57*foot,536,387);g.restore();
      c.drawImage(side.finish(),429,64);
      if(foot>0){
        c.globalAlpha*=foot;
        c.drawImage(river,549,1164,392,204);
      }
    }else{
      const alpha=c.globalAlpha;
      if(i===0){
        c.globalAlpha*=1-foot;c.drawImage(river,655,21,349,236);
        c.globalAlpha=alpha*(.43+.57*foot);c.drawImage(river,671,1163,321,205);
      }else{
        c.globalAlpha=alpha*(.1+.9*foot);c.drawImage(river,689,-3,255,111);
        c.globalAlpha=alpha*(1-foot);c.drawImage(river,483,865,368,119);
        // 正文占满纸面时，把北岸压到页边，保留船头的实际转角。
        c.globalAlpha=.121+.047*fog;c.drawImage(river,40,156,925,590);
      }
    }
    c.restore();
    c.fillStyle=paper;c.fillRect(0,0,1000,h);
  };
}
