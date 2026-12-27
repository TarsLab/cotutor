/**
 * 《冀中的地道战》把田野、厚土、弯腰通行的人和纺线处放进一幅纵剖面。
 * 只示意生活空间的关系，不给距离定比例。第十五页先借原画的窗看近处，
 * 读到下一个自然段时还原原画和落款，最后一页回到地面。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, leaf, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'tunnel'}>['art'];
const {sin,cos,PI}=Math;

function village() {
  const c=layer(1480,192);
  for(let i=0;i<45;i++){
    const x=33*i,y=96+seed(i)*41;
    dot(c,x,y,87,17+seed(i+5)*45,'#7c916c9b');
    for(let n=0;n<34;n++)
      dot(c,x+72*seed(i+n),y-42*seed(31+n),4+16*seed(i*n),14,'#56765246',.2*n);
  }
  for(let j=0;j<13;j++){
    c.save();c.translate(j*118,91+31*seed(j+9));
    c.scale(.76+.36*seed(7*j),.85);
    shape(c,'M-53 53V8L-16 -21H48V54Z','#e8c783');
    shape(c,'M-60 10L-21 -23L38 -24L63 3L0 4L-22 -15L-49 10Z','#45544d');
    shape(c,'M0 3H52V54H0Z','#c6a773');
    c.fillStyle='#544639';c.fillRect(1,23,15,31);c.fillRect(-35,19,15,16);
    for(let n=0;n<9;n++)stroke(c,`M${-18+7*n} -21l20 23`,'#b7bda949',2);
    c.restore();
  }
  c.fillStyle=wash(c,142,192,'#8e904e','#c3b058','#946834');c.fillRect(0,142,1480,50);
  return c.canvas;
}

function harvest() {
  const q=layer(1010,99);
  for(let j=0;j<163;j++){
    const x=j*6.27,h=19+seed(j+51)*52;
    const b=sin(j)*19;
    stroke(q,`M${x} 99q2 -20 ${b} -${h}`,'#526338',1.5);
    leaf(q,x,97,h*.81,7,-1.1+sin(j+1),'#818944');
    leaf(q,x,93,h*.67,9,-2.18+.22*cos(j+5),'#475e36');
    dot(q,x+b,94-h,3,12,j%2?'#c7983f':'#ebe094',b*.029);
  }
  return q.canvas;
}

function room() {
  const p=layer(1060,345);
  shape(p,'M0 130Q112 117 251 128 L338 133Q372 59 418 54Q477 36 997 52Q1046 64 1054 185L1053 292H0Z',
    wash(p,57,301,'#34291f','#3e3026','#6e4831','#c19354'));
  for(const x of [43,317,429,889,991]) {
    const y=x<385?132:57;
    p.fillStyle='#483829'; p.fillRect(x,y,20,291-y);
    p.fillStyle='#8e6235'; p.fillRect(x+3,y,8,291-y);
    stroke(p,`M${x-24} ${y}h78`,'#a47146',15);
    stroke(p,`M${x+17} ${y+36}l37 -34`,'#866043',10);
    stroke(p,`M${x} ${y+30}v90`,'#b2985f',2);
  }
  // 后墙上靠着被褥和粮袋。
  for(let j=0;j<3;j++){
    dot(p,518,270-24*j,56,16,['#634336','#766745','#a38556'][j]);
    stroke(p,`M468 ${268-24*j}q44 20 96 1`,'#d2b4708c',1.8);
  }
  for(const x of [826,862]){
    shape(p,`M${x} 290q-12 -42 14 -68l-8 -14h34l-11 12q28 26 21 70Z`,'#ad8555','#563f28',2);
    stroke(p,`M${x+11} 226l21 -5`,'#583f25',4);
  }
  p.fillStyle='#5e4332';p.fillRect(0,289,1060,15);
  for(let j=0;j<34;j++)dot(p,j*32,285+seed(j)*14,16,2,'#392e2671',.1);
  return p.canvas;
}

function walk(p:Pen,k:number) {
  p.save();p.translate(112+121*k,481);
  const step=23*sin(k*PI*4);
  for(const side of [-1,1])stroke(p,`M-14 -71l${14+side*step} 34l${-8+side*step*.53} 33h16`,side===1?'#42616a':'#2b373c',16);
  shape(p,'M-36 -65Q-35 -147 20 -132L40 -111L17 -87L5 -67Z','#909581','#352f23',2);
  shape(p,'M10 -112Q22 -122 33 -104L48 -75L39 -67L16 -90Z','#6d786a');
  dot(p,46,-68,6,9,'#d19f68',.18);
  dot(p,38,-120,14,19,'#c98b55',-.49);
  shape(p,'M25 -109Q6 -143 39 -143L59 -127L32 -126Z','#37434a');
  stroke(p,'M23 -133L46 -126','#bcb08a',4);
  p.restore();
}

function spin(p:Pen,t:number) {
  p.save();p.translate(675,477);
  dot(p,10,3,145,11,'#32201663');
  shape(p,'M-106 0L-90 -45H-56L-22 -6L-14 -1L-64 -1L-80 -22L-90 0Z','#3b484a');
  shape(p,'M-104 -30Q-104 -113 -75 -129Q-47 -130 -40 -80L-32 -45L-77 -28Z','#6f8075','#252a23',2);
  dot(p,-64,-136,16,23,'#c18a5f',.37);
  shape(p,'M-86 -106Q-105 -160 -69 -161Q-51 -161 -41 -140Q-74 -159 -76 -111Z','#d8c099');
  dot(p,-83,-144,16,12,'#998976');
  const a=t*2.78;
  stroke(p,'M-69 -104L-54 -71L-20 -98','#998972',16);
  stroke(p,`M-56 -97L-23 -65L${39+13*cos(a)} ${-59+13*sin(a)}`,'#495a53',13);
  stroke(p,'M-131 -34H-72 M-118 -36V0 M-88 -33V0','#855636',7);
  stroke(p,'M-25 1L22 -63L56 1 M96 -4L74 -63H-7 M-53 -4H110','#ae7642',7);
  p.save();p.translate(56,-59);p.rotate(a);
  p.beginPath();p.arc(0,0,51,0,PI*2);p.strokeStyle='#e2b366';p.lineWidth=5;p.stroke();
  for(let j=0;j<8;j++){p.rotate(PI*.25);stroke(p,'M1 0H50','#c68b51',2.8);}
  p.restore();dot(p,56,-59,7,7,'#764229');
  stroke(p,'M-20 -98L4 -65L56 -109 M4 -65L60 -10','#ffe2b6',1.05);
  dot(p,-20,-98,11,6,'#ede0c6');
  p.restore();
}

export function createTunnelPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number) {
  const c=brush(canvas), crops=harvest(),homes=village(),hall=room();
  const soil=layer(1160,382);
  soil.fillStyle=wash(soil,0,382,'#b78b4b','#96633a','#6e482c','#4f392e');soil.fillRect(0,0,1160,382);
  for(let j=0;j<1600;j++)dot(soil,1162*seed(j),385*seed(75+j),2+11*seed(j+59),.7+seed(j)*2,j%3?'#4f302552':'#f9ce895e',.29*sin(j));
  const wide=i===1;
  const frame=softEdge(640,540,wide?[[0,1],[1,1]]:[[0,0],[.13,1],[.85,1],[1,0]],
    wide?[]:[[0,0],[.706,0],[.79,1],[.98,1],[1,.9]]);
  const p=frame.pen, weave=grain(p);
  const skyline=softEdge(1000,220,[[0,1],[.73,1],[1,0]]);
  skyline.reserve(359,106,478,154,.14,.77);
  const light=p.createRadialGradient(535,325,9,535,325,164);
  light.addColorStop(0,'#ffd97aa8');light.addColorStop(1,'#ffb75100');
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,foot=0) => {
    const plain=ease(.02,a.plain,d),dig=ease(a.plain,a.earth,d),away=ease(a.wheel+.04,a.back,d);
    const bent=ease(a.earth,a.bend,d),inRoom=ease(a.field,a.room,d),closer=ease(a.room,a.wheel,d);
    const dawn=ease(a.lamp,a.light,d),back=ease(a.back,1,d);
    const view=inRoom*(1-away), wheel=ease(a.light,a.wheel,d)*(1-away);
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    if(!i) {
      const s=skyline.pen;
      s.clearRect(0,0,1000,220);s.fillStyle=wash(s,0,172,'#a3bdbb','#ffedcb');s.fillRect(0,0,1000,190);
      s.drawImage(homes,-75*plain-330*d,12);
      s.drawImage(crops,47-48*plain-11*back,97,1123,89);
      c.drawImage(skyline.finish(),0,0);
    }
    const follow=wide ? ease(.72,.775,d) : 0;
    const origin=mix(158,536,view)+103*closer*(1-away)+38*plain;
    const k=wide?1+wheel*.49:.84-.14*bent-.125*wheel;
    const center=wide?227-34*wheel:553;
    const z=dig*(1-back);
    const offset=wide?142-132*z-119*wheel:173-174*z;
    p.clearRect(0,0,640,540);
    p.fillStyle=wash(p,0,380,'#92b4ba','#f7dfaf','#b4996d');p.fillRect(0,0,640,540);
    p.drawImage(homes,-112-.57*origin,offset-21,1300,213);
    p.save();p.translate(center-origin*k,offset+192*(1-k));p.scale(k,k);
    p.drawImage(soil.canvas,-300,190,1462,382);
    p.drawImage(hall,0,192);
    walk(p,bent);
    p.save();p.globalAlpha=ease(a.room,a.lamp,d);
    p.fillStyle=light;p.fillRect(336,151,386,364);
    stroke(p,'M535 252V310','#6f563c',3);
    dot(p,535,323,8,14,'#ffeab3');dot(p,535,324,4,7,'#fffff1');
    p.restore();
    p.save();p.globalAlpha=.42*dawn;
    shape(p,'M718 253L763 253L699 480L553 480Z',wash(p,253,480,'#fff0be','#f6dca129'));
    for(let j=0;j<47;j++)dot(p,721+seed(j+76)*33-j*2.63,255+4.4*j+sin(t+j)*7,1.7,1.7,'#fff7cb');
    p.restore();
    spin(p,t);p.restore();
    p.drawImage(crops,-167-(origin*1.38)%151+2*sin(t*1.46),offset+99,1010,99);
    p.fillStyle=weave;p.fillRect(0,0,640,540);
    if(wide) {
      // 署名正上方始终放原画。剖面退出时从画框恢复整幅，题下文字不动。
      c.drawImage(frame.finish(),480,297,436,368);
      const w=175+261*follow,h=w*368/436;
      c.fillStyle='#fff';c.fillRect(916-w-4,665-h-4,w+4,h+4);
      c.drawImage(ink,916-w,665-h,w,h);
    } else {
      // 较窄的白边里只保留镜头中间一列。左边收色，不动默读题头和下面的字表。
      const y=i?105-38*back:226+205*z+294*foot;
      c.save();c.beginPath();c.rect(860,y,140,456);c.clip();
      c.drawImage(frame.finish(),0,0,640,540,526,y,474,400);c.restore();
    }
  };
}
