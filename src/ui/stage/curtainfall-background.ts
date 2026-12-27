/**
 * 《猴王出世》。第一页从课本的群猴和水帘交代位置，靠近以后从石猴眼前看出去。
 * 水帘从崖顶落下，洞里的水从桥下流向出口。出洞时倒换远近，水流始终向下。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, leaf, liftPaper, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { ripples } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'curtainfall'}>['art'];
const { sin, cos, PI } = Math;

// 峭壁贴着洞门。用大小不同的岩块叠出远近，外侧留几枝迎光的藤。
function grotto(){
  const p=layer(438,929);
  p.fillStyle=wash(p,0,899,'#324e52','#98b79c','#f8e9b7','#af9c74','#34666b');p.fillRect(0,0,438,929);
  const glow=p.createRadialGradient(203,444,0,203,444,233);
  glow.addColorStop(0,'#fff8d0e8');glow.addColorStop(1,'#fffae100');dot(p,203,444,245,245,glow);
  for(let n=0;n<124;n++){
    const x=479*seed(n)-21,y=963*seed(n*4+3)-32;
    if(Math.hypot((x-216)/188,(y-500)/353)<.83)continue;
    p.save();p.translate(x,y);p.rotate(.31*sin(n));p.scale(.31+seed(n+323),.59+1.2*seed(n-8));
    const dark=['#38534c','#4d665c','#365657','#58685b'][n%4];
    shape(p,'M-61 -39L-43 -73L21 -63L54 -46L55 13L13 53L-35 34Z',
      wash(p,-55,44,'#899b7b',dark,'#2b4746'));
    shape(p,'M-60 -38L-44 -72L21 -62L53 -46L-9 -49L-27 -11Z','#dac88768');
    stroke(p,'M-30 -25L-18 -8L-36 17M7 -53L14 -20L41 1','#e6d79b42',2);
    if(n%4===1)for(let j=0;j<5;j++)leaf(p,-28,35,32,14,j*.63,'#98b767ac');
    p.restore();
  }
  for(let k=1;k<17;k++){
    const x=24*k,v=seed(k+5);
    stroke(p,'M'+x+' 0l-12 '+(80+108*v)+'q18 '+(61*v)+' -18 128','#385138c9',2);
    for(let j=0;j<6;j++)leaf(p,x-12,154+100*v+j*11,26,14,.143+j%2*2.09,'#75a865bb');
  }
  return p.canvas;
}

function interior(c:Pen,cliff:HTMLCanvasElement,t:number,near:number,back:number){
  c.drawImage(cliff,0,0);
  // 洞内是平地，只有桥下有水。石碣上的文字仍由课本给出。
  shape(c,'M41 549L145 476L331 463L403 546L439 813L0 799Z',wash(c,462,777,'#eddfb2','#928362','#576861'));
  for(let j=0;j<15;j++)dot(c,73+278*seed(j+8),523+206*seed(j),22+25*seed(j+22),13,'#a49d80');
  c.save();c.translate(228,492);c.scale(.45+.62*near,.45+.62*near);
  shape(c,'M-54 8L-44 -146L-31 -161L26 -156L45 -143L48 8Z',wash(c,-173,0,'#b7b9a1','#97a480','#777963'),'#556057',4);
  stroke(c,'M-40 -140L-32 -154L22 -152M-45 -134L-48 -9','#d5d1a9',6);
  shape(c,'M-75 14L-62 -4L59 -7L72 13Z','#676f63');c.restore();
  shape(c,'M17 541Q234 616 421 530V915H13Z',wash(c,550,870,'#286767','#7daf9e','#174454'));
  ripples(c,t,438,609,262,79);
  for(let j=0;j<15;j++){
    const u=(seed(j)+.68*t)%1;
    stroke(c,'M'+(53+309*seed(j+38))+' '+(631+u*238)+'l-4 26','#dbfff475',2);
  }
  c.save();c.translate(208,515+22*near-24*back);
  const z=.76+.2*back;c.scale(z,z);
  shape(c,'M-52 0L51 0L186 446L-166 446Z',wash(c,0,405,'#c5bf9e','#7c9290','#597075'),'#233d45',10);
  for(let j=0;j<12;j++){
    const y=3.32*(j+1.6*near)**2;
    if(y<1)continue;
    stroke(c,'M'+(-51-.255*y)+' '+y+'h'+(102+.55*y),'#384c51',3);
    for(const k of [-1,1])dot(c,k*(42+y*.251),y+6,3,2,'#ded2a4');
  }
  stroke(c,'M-51 0L-165 445M52 0L187 445','#ebdcb0',4);
  c.restore();
}

function veil(c:Pen,t:number,opening:number,splash:number) {
  for(let j=0;j<74;j++){
    const v=seed(j+53),r=(.5+v)*1.65,phase=(t*.86+seed(j+43))%1;
    const x=6+429*seed(j*8)+(seed(j*8)>.5?1:-1)*opening*221;
    const y0=phase*1042-192,x0=x+31*(1-phase)**3;
    stroke(c,'M'+x0+' '+y0+'q-13 53 -4 '+(91+94*v),j%3?'#f7ffffcc':'#c2f4fbbf',r*(1+2*splash));
    if(phase>.76)dot(c,x,838-119*seed(j)-41*sin(phase*27),2+6*v,3+11*v,'#faffffb8');
  }
}

export function createCurtainfallPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c);
  const cliff=grotto(),rock=liftPaper(cut(ink,0,0,726,609)),fall=liftPaper(cut(ink,726,0,406,899),137,248);
  const pane=softEdge(438,905,[[0,.36],[.095,1],[.853,1],[1,0]],[[0,0],[.12,1],[.88,1],[1,.83]]);
  const p=pane.pen;
  // 末页倒数第二行一直排到右端，桥面收在末行余下的纸上。
  const bottom=softEdge(227,121,[[0,0],[.259,.072],[.382,1],[.926,1],[1,0]],[[0,0],[.09,1],[.9,1],[1,0]]);
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const h=i===2?1069:1360;
    c.fillStyle=wash(c,0,h,'#e7f2ed','#fff','#f6f7ec');c.fillRect(0,0,1000,h);
    const along=ease(a.spring,a.source,d), stream=ease(a.source,a.sheet,d);
    const enter=ease(a.leap-.012,a.through,d),jump=ease(a.crouch,a.through,d);
    const go=ease(a.cave+.023,a.out,d),repeat=ease(a.again-.027,a.again+.012,d);
    const inside=enter*(1-go)+repeat;
    const close=ease(a.back,a.cave,d)*(1-go)+ease(a.crowd,a.rest,d);
    const opening=ease(a.through-.012,a.bridge,d)*(1-go)+repeat;
    const turn=ease(a.bridge,a.back,d)*(1-ease(a.back,a.cave,d));
    const spray=Math.max(sin(PI*jump),sin(PI*go),sin(PI*repeat));
    p.clearRect(0,0,438,905);
    p.fillStyle=wash(p,0,905,'#c3dbd4','#cfe6e5','#ccebe8','#92c0bf','#e5f5ed');
    p.fillRect(0,0,434,897);p.drawImage(fall,0,0,435,890);
    if(inside>0){
      p.save();p.globalAlpha=inside;
      p.translate(0,-26*turn);interior(p,cliff,t,close,turn);p.restore();
    }
    p.save();p.globalAlpha=1-.85*opening+.41*turn;
    if(spray>.1){
      p.fillStyle='rgba(231,255,255,'+(.74*spray)+')';p.fillRect(0,0,438,905);
    }
    veil(p,t,opening*(1-.31*turn),spray);
    p.restore();const view=pane.finish();
    if(!i){
      c.save();c.globalAlpha=.52+.42*along;
      c.drawImage(view,690-123*along,772-72*along,354+202*along,682);c.restore();
      const herd=ease(a.peak+.024,a.spring,d);
      c.save();c.globalAlpha=herd*(1-ease(a.crouch,a.leap,d));
      c.drawImage(rock,-16-249*along,635-66*along,973+126*along,806+96*along);c.restore();
      if(herd<1){
        c.save();c.globalAlpha=1-herd;
        c.translate(397-90*herd,1060+93*herd);
        shape(c,'M-227 299Q-186 110 -117 96L-88 -34L-64 -155L19 -182L67 -152L109 -28L127 101L299 286Z',
          wash(c,-175,317,'#b1c5aa','#829d82','#495f59'),'#667d69',4);
        shape(c,'M-111 99L-64 -151L18 -176L-50 -79L-34 16Z','#e9dda79c');
        for(let j=0;j<19;j++){
          const x=seed(j*3)*172-91,y=seed(41+j)*262-81;
          if(x>40&&y<1)continue;
          stroke(c,'M'+x+' '+y+'l-13 19 9 32 -37 49',j%3?'#fff8bb42':'#233e4833',1+8*seed(j+4));
        }
        for(let j=0;j<34;j++){
          const x=332*seed(j)-143,y=228-38*cos(x*.03)+66*seed(j+44);
          dot(c,x,y,24+14*seed(j),29,j%3?'#728d69b0':'#45665faa');
          leaf(c,x,y,59,22,-2.3+j%4*.46,'#91a559b3');
        }
        if(d>a.peak)stroke(c,'M10 -164L-11 -92L22 -56L-51 42','#233d38',herd*15+.5);
        c.restore();
      }
      if(foot>0){
        c.save();c.globalAlpha=.62*foot;c.drawImage(view,746,-72,173,296);c.restore();
      }
    }else if(i===1){
      const z=1+.12*stream+.15*spray;
      c.drawImage(view,623+31*along-47*spray,-65-79*stream+54*sin(jump*PI),422*z,1374*z);
      if(spray>0){
        c.save();c.globalAlpha=.18*spray;c.translate(209,-32);c.scale(1.93,1.55);veil(c,t,0,.9);c.restore();
      }
    }else{
      c.save();c.globalAlpha=.133;c.drawImage(view,-41,-171,1124,1317);c.restore();
      c.save();c.globalAlpha=presence;
      c.globalAlpha*=1-foot;
      c.drawImage(view,0,120,438,688,692,-3,238,105);
      c.globalAlpha=foot*presence;
      if(foot>0){
        bottom.pen.clearRect(0,0,227,121);
        bottom.pen.drawImage(view,0,131,438,632,0,0,227,121);
        c.drawImage(bottom.finish(),695,946);
      }
      c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,h);
  };
}
