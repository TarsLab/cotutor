/**
 * 《草原》。看近草、丘顶和远处的河带分开移动，迎面来的马队转身后在车前引路。
 * 主人的衣色和课本插图相照应。正文末页紧接生字格，日影只落在格子上方。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, leaf, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { distantBird, glitter } from './upper-river.ts';
import { horse } from './scene-horse.ts';

type Art = Extract<LandscapeDesign,{renderer:'grassland'}>['art'];
const { sin, cos, PI } = Math;

function sheep(c:Pen,x:number,y:number,s:number,t:number,pace:number){
  c.save();c.translate(x,y);c.scale(s,s);
  dot(c,0,1,17,2.8,'#54612e50');
  for(let j=0;j<4;j++){
    c.save();c.translate((j<2?-7:7)+j%2*4,-8);
    c.rotate((j%2?-1:1)*(.18+pace*.63*sin(7*t+j)));
    stroke(c,'M0 0L1 7','#533e33',2.3);c.restore();
  }
  c.translate(0,pace*sin(8*t));
  dot(c,0,-12,13,7,'#d3cdb2');
  for(let j=0;j<5;j++)dot(c,-9+4.5*j,-13-2*sin(.87*j),5,6+j%2,'#ffffee');
  c.save();c.translate(11,-14);c.rotate(.26+(1-pace)*(.59+.48*sin(t*.93)));
  dot(c,2,1,4,6,'#5d4e41',-.2);dot(c,-1,-2,5,3,'#655950',.43);
  dot(c,3,-3,4,2.3,'#fff7de');c.restore();c.restore();
}

function yurt(c:Pen,x:number,y:number,s:number){
  c.save();c.translate(x,y);c.scale(s,s);
  dot(c,3,0,84,9,'#52532e36');
  shape(c,'M-67 -38Q-74 -52 -17 -72H16Q69 -53 67 -38L67 -6Q4 7 -66 -4Z',wash(c,-68,-2,'#fffef3','#eeecdc','#d2bb97'),'#906f47',2);
  shape(c,'M-17 -72Q-4 -80 15 -72L21 -65H-23Z','#664938');
  stroke(c,'M-64 -41Q0 -33 64 -40M-66 -12Q1 -4 66 -13','#5a8ba1',5);
  for(let j=0;j<5;j++)stroke(c,'M'+(j*29-58)+' -42L'+((j-2)*10)+' -68','#a99e79',1.9);
  shape(c,'M-12 -35H14V0H-12Z','#994737','#c8a15c',2.6);
  stroke(c,'M1 -31V0','#f6c084',1.5);c.restore();
}

const colors=['#1a6191','#c94027','#2d835d','#2f9eab','#dc8e2e','#8d3857'];
function riders(c:Pen,t:number,ride:number,turn:number,lead:number){
  const charge=ease(0,.96,ride);
  const angle=turn*PI;
  for(let j=7;j>=0;j--){
    const step=1-j*.077,k=j%3;
    const z=.142+(.973*charge-.63*lead)*step;
    const x=805-535*charge+85*turn+lead*270+j*14+108*k*charge+102*(1-step)*charge;
    const y=185+z*119+27*charge*Math.floor(j/4)-28*lead;
    const phase=t+j*1.27;
    c.save();c.translate(x,y);
    const breadth=-cos(angle), facing=sin(angle);
    // 马头朝向从左转到右。正对车时把前胸和两条前腿接到侧影之间。
    if(Math.abs(breadth)>.05){
      c.save();c.scale(breadth,1);
      horse(c,0,0,z,+(j%3===2),k,phase,1,false);c.restore();
    }
    if(facing>0){
      c.save();c.globalAlpha*=facing;c.scale(z,z);
      const coat=k===0?'#eee0be':k===1?'#9e5931':'#b58e61';
      dot(c,0,-79,32,45,coat);
      for(const l of [-1,1]){
        stroke(c,'M'+l*17+' -60l'+(l*5)+' '+(49+sin(phase*14)*9*l),coat,9);
        dot(c,13*l,-131,5,11,coat,l*.3);
      }
      dot(c,0,-105,17,27,coat);dot(c,0,-84,14,8,'#624333');c.restore();
    }
    c.save();c.scale(z,z);
    c.translate(0,-102+3*sin(phase*14.8*2+.45));
    const color=colors[j%6],side=breadth<0?-1:1;
    c.scale(side,1);
    shape(c,'M-18 5L-11 -45Q2 -51 12 -43L14 -24L20 2L7 24L-10 23Z',color,'#304349',1.5);
    stroke(c,'M-10 -13L13 -13','#f2c277',4);
    stroke(c,'M3 4L18 20L12 48L25 48','#584237',8);
    stroke(c,'M5 -37L19 -14L31 -17',color,8);dot(c,32,-17,5,4,'#e3a571');
    dot(c,3,-56,10,12,'#e4ac7a');dot(c,1,-63,12,6,'#303d47');
    stroke(c,'M-10 -62L12 -59',j%2?'#f8ad50':'#b43e30',4);
    stroke(c,'M-7 -61Q-27 -58 -34 '+(-61+7*cos(5*phase)),color,6);
    c.restore();c.restore();
  }
}

export function createGrasslandPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c);
  const field=cut(ink,0,332,746,562);
  const meadow=softEdge(746,472,[[0,0],[.18,1],[1,1]]);
  meadow.pen.drawImage(field,0,-90);const lawn=meadow.finish();
  const plate=softEdge(480,243,[[0,0],[.2,1],[.82,1],[1,0]],[[0,0],[.16,1],[.94,1],[1,.2]]);
  plate.pen.drawImage(ink,1012,454,480,243,0,0,480,243);
  const greeting=plate.finish();
  const bottom=softEdge(1000,512,[[0,0],[.15,1],[1,1]]);
  if(!i)bottom.reserve(303,411,428,86,.37,.59);
  const sky=softEdge(1000,402,[[0,.95],[.53,.74],[1,0]]);
  sky.reserve(500,128,337,142,.27);
  sky.pen.drawImage(ink,0,0,746,330,0,0,1000,402);
  const cloud=sky.finish();
  const high=softEdge(423,196,[[0,.56],[.21,1],[.79,1],[1,0]],[[0,0],[.16,1],[1,.46]]);
  const last=softEdge(308,149,[[0,.66],[.13,1],[.74,1],[1,0]],[[0,0],[.1,1],[1,.62]]);
  const p=bottom.pen;
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    const height=i===2?567:1366;
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    c.fillStyle=wash(c,0,height,'#effbff','#fff','#fff','#eff8ed');c.fillRect(0,0,1000,height);
    const spread=ease(0,a.plain,d),walk=ease(a.flock-.023,a.crest,d),down=ease(a.crest,a.dip,d);
    const past=ease(a.dip,a.past,d),still=ease(a.past,a.hush,d),wing=ease(a.hush,a.bird,d);
    const river=ease(a.bird,a.ribbon-.009,d),group=ease(a.ribbon,a.herd,d),arrive=ease(a.welcome,a.approach,d);
    const turn=ease(a.approach+.019,a.turn,d),lead=ease(a.turn,a.lead,d),stop=ease(a.lead,a.camp,d);
    const close=ease(a.camp,a.tea,d),leave=ease(a.tea,a.dance,d),dusk=ease(a.dance+.02,a.sunset,d);
    const goodbye=ease(a.sunset,a.part,d);
    const travel=38*spread+47*walk+111*past+115*still+121*river+48*lead+86*stop-36*goodbye;
    p.clearRect(0,0,1000,512);
    p.drawImage(ink,1,0,745,324,-travel*.092,0,1090,239);
    p.drawImage(lawn,-travel*.24,62,1170,465);
    const y=149-13*spread+12*lead;
    if(dusk>0){
      p.save();p.globalAlpha=dusk;
      p.fillStyle=wash(p,0,507,'#d98958','#ffd88e','#f4b9513b','#d1864430');p.fillRect(0,0,1000,512);
      dot(p,855-48*goodbye,87+44*goodbye,45,45,'#fff495');p.restore();
    }
    // 原画的地平线上再起两道缓坡，坡前的羊会遮住坡后的羊。
    for(let m=0;m<2;m++){
      const move=travel*(.29+m*.36),h=y+m*31;
      const line=(x:number)=>h+22*sin(.008*(x+move)+m*2.3)+12*cos(.012*(x+move))+
        (m?54*cos((x+move-89)*.0104):0);
      p.save();
      const bank=new Path2D('M-10 307');
      for(let k=-10;k<=1020;k+=10)bank.lineTo(k,line(k));
      bank.lineTo(1020,309);bank.closePath();
      shape(p,bank,wash(p,h-30,h+109,m?'#8db662bd':'#9ec178bd',m?'#dae27e6c':'#d8e7acd9','#9fc47800'));
      const visible=ease(a.plain,a.flock,d)*(1-still)+group*(1-ease(a.herd,a.welcome,d));
      if(visible>0){
        p.globalAlpha=visible;
        for(let j=0;j<13;j++){
          const x=54+22*m+113*j%173+walk*229+down*221-move*.68;
          const s=.51+seed(j+12)*.34+m*.28;
          sheep(p,x,line(x)+16+20*seed(j+16)+36*(1-walk+down),s,t+j*.25,Math.max(0,sin(PI*walk)+sin(PI*down)));
        }
      }
      p.restore();
    }
    if(wing>0&&river<1)for(let j=0;j<4;j++){
      distantBird(p,102+127*j+208*wing+654*river,143-54*wing+12*sin(t+j*2),.41+j*.029,t+j);
    }
    if(river>0){
      p.save();p.globalAlpha=river*(1-stop*.62);
      const strip=new Path2D('M1009 191C872 199 282 169 311 203C339 232 947 210 798 234C629 257 171 214 -30 266L-30 303C195 226 869 288 851 227C847 201 376 224 345 202C315 175 702 204 1009 196Z');
      p.translate(0,17*arrive+72*lead);p.clip(strip);p.fillStyle='#9bced5';p.fillRect(0,177,1000,143);
      for(let j=0;j<5;j++)glitter(p,t,102+180*j,181,96,106,dusk>.48?'#fff5be':'#ffffed');
      p.restore();
    }
    if(stop>0){
      p.save();p.globalAlpha=stop;
      const size=1+.42*close-.52*leave-.17*goodbye;
      for(let j=0;j<4;j++)yurt(p,433+115*j-140*close,191+37*seed(j+6),.61+.25*seed(j));
      yurt(p,361-137*close+69*leave,309+41*close,1.63*size);
      if(close>0&&leave<1){
        p.save();p.globalAlpha=close*(1-leave);
        p.translate(706,373);p.scale(1.07,1.07);
        dot(p,0,3,139,32,'#9f6133');dot(p,0,-8,139,32,'#d6934d');
        for(let j=0;j<3;j++){
          p.save();p.translate(57*j-52,-27+13*(j%2));
          shape(p,'M-26 0Q-15 42 17 22L27 1Z','#fff4d6','#67584a',2);
          dot(p,0,0,27,9,'#fff7dc');dot(p,0,0,22,6.7,'#d79565');
          stroke(p,'M-21 7Q0 22 22 7','#407e96',3);
          stroke(p,'M-5 -9Q-17 -24 0 -33T'+(7*sin(t+j))+' -76','#fffef2ac',3);
          p.restore();
        }p.restore();
      }
      p.restore();
    }
    if(d>a.welcome-.008&&stop<1){
      p.save();p.globalAlpha=1-stop;
      if(d<a.welcome+.025){
        const slide=ease(a.welcome+.005,a.welcome+.025,d);
        p.globalAlpha*=ease(a.welcome-.008,a.welcome-.001,d)*(1-slide);
        p.drawImage(greeting,455-31*slide,80,543,275);
      }
      if(d>a.welcome+.014){
        p.globalAlpha=(1-stop)*ease(a.welcome+.014,a.welcome+.033,d);
        riders(p,t,arrive,turn,lead);
      }
      p.restore();
    }
    for(let j=0;j<113;j++){
      const x=(j*113+1099-travel*1.64)%1064-31,y=439+118*seed(j+9);
      const b=.08*sin(2*t+j)+.17;
      leaf(p,x,y,35+41*seed(j+37),4,-1.46+b,j%3?'#638f3c8b':'#a7ba40ac');
      if(j%8===0)dot(p,x+12+b*53,y-51,4.4,3.4,j%3?'#dd5d44c8':'#fffcc5');
    }
    const view=bottom.finish();
    c.save();c.globalAlpha=presence;
    if(i!==2){
      c.drawImage(cloud,-17*spread,-59,1041,343);
      c.drawImage(view,0,846,1000,520);
      if(foot>0){
        const q=high.pen;q.clearRect(0,0,423,196);
        const from=mix(102,398,lookRight(d,a));
        if(i)q.drawImage(view,from+38,111,502,212,0,0,423,196);
        else q.drawImage(view,from,47,598,301,0,0,423,196);
        c.globalAlpha*=foot;
        if(!i)c.drawImage(high.finish(),584,21,416,193);
        else c.drawImage(high.finish(),655,-8,344,105);
      }
    }else{
      c.save();c.globalAlpha*=.077;c.drawImage(view,0,-79,1000,649);c.restore();
      const x=469+161*dusk,h=182-6*dusk;
      last.pen.clearRect(0,0,308,149);
      last.pen.drawImage(view,x,(218-168*dusk),994-x,h,0,0,308,149);
      const end=last.finish();
      if(dusk<1){
        c.save();c.globalAlpha*=1-dusk;c.drawImage(end,683,-6,301,94);c.restore();
      }
      if(dusk>0){
        c.save();c.globalAlpha*=dusk;c.drawImage(end,745,476,205,90);c.restore();
      }
    }
    c.restore();
    c.fillStyle=paper;c.fillRect(0,0,1000,height);
  };
}

function lookRight(d:number,a:Art){
  return ease(a.dip,a.ribbon,d)-ease(a.welcome,a.approach,d)+ease(a.tea,a.sunset,d);
}
