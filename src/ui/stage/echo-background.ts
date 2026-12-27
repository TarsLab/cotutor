/**
 * 《夜间飞行的秘密》绳子和铃铛的位置不变，只有后两次会被碰响。
 * 发出与返回用两种颜色沿途走过，分别回到耳朵和雷达天线。听不见的波只画给孩子看。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, mix, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light } from './scene-margin.ts';

type Art = Extract<LandscapeDesign,{renderer:'echo'}>['art'];
type Images = ReturnType<typeof parts>;
const { sin, cos, PI } = Math;

function parts(ink:HTMLImageElement) {
  // 薄膜从两肩向两端伸展，头和耳朵保持不动。原图在图集左上夜空和下方机身之间。
  const left = cut(ink,7,347,150,103,'M17 13 Q35 10 59 37L74 63 66 84Q52 62 34 62Q35 42 21 34Z');
  const right = cut(ink,7,347,150,103,'M84 65L126 12 130 13 120 32Q105 44 103 56L91 56 91 65Z');
  const body = cut(ink,7,347,150,103,'M72 60L81 62 82 53 88 57 99 49 96 65 Q84 84 77 83L73 94 67 86 64 88Z');
  const plane=cut(ink,109,646,535,179,
    'M8 32Q16 12 38 16L55 12 94 23 156 37 189 32 202 26 226 29 377 16 395 22 304 55 351 72 390 68 428 59 514 65 527 72 439 90 421 108 383 120 425 155Q398 167 271 141L180 128 142 174 118 162 115 137 81 115 87 90 113 82 42 61 36 70 28 66 30 56Z');
  const sky=layer(748,336); sky.drawImage(ink,0,0);
  sky.globalCompositeOperation='destination-in'; sky.fillStyle=wash(sky,145,332,'#fff','#ffffffcf','#fff0');
  sky.fillRect(0,0,748,336);
  return {left,right,body,plane,sky:sky.canvas};
}

function bat(c:Pen,img:Images,t:number,test=-1) {
  const beat=10.7*t, up=sin(beat)*.57;
  c.save(); c.translate(-81,-67+4*cos(beat));
  for(const [x,y,s,wing] of [[71,66,1,img.left],[88,59,-1,img.right]] as const) {
    c.save(); c.translate(x,y); c.rotate(s*up); c.scale(1,.9+.19*cos(beat));
    c.drawImage(wing,-x,-y); c.restore();
  }
  c.drawImage(img.body,0,0);
  if(test===0) {
    shape(c,'M80 61L97 60 96 67 82 66Z','#eff7e7','#736747',.85);
  } else if(test===1) {
    for(const x of [83,94]) dot(c,x,55,3.6,4.9,'#ffe4a4');
  } else if(test===2) stroke(c,'M86 68l7 1','#f0ddbc',4);
  c.restore();
}

function night(c:Pen,img:Images,a:Art,t:number,d:number) {
  if (d<a.wire-.039) {
    const near=ease(.016,a.wire*.86,d);
    c.save(); c.globalAlpha*=1-ease(.126,.16,d);
    c.save(); c.translate(122+659*near,161-6*near);
    const s=.17+.83*near; c.scale(s,s);
    c.globalAlpha*=ease(.049,.126,d);
    shape(c,'M-151 0L-26 -23 -8 -26 0 -70 8 -26 26 -23 151 0 148 6 23 -3 0 11 -23 -3 -149 6Z',
      wash(c,-28,12,'#27324a','#151d35','#64859e'),'#6a839faa',1.2);
    dot(c,0,-7,22,23,wash(c,-25,25,'#818c9f','#31435e','#101933'));
    stroke(c,'M-11 -14h22','#131f37',5);
    for(const x of [-61,61]) {
      dot(c,x,4,11,12,'#93a6b3'); dot(c,x,5,9,10,'#13213d');
    }
    c.restore();
    for (const sign of [-1,1]) {
      const x=122+659*near+sign*149*s, y=161-6*near;
      const color=sign>0?'#ff5941':'#55ffb6';
      light(c,x,y,14+7*sin(t*3),color,color+'00'); dot(c,x,y,3.7,3.7,'#fff9cb');
    }
    c.restore();
  }
  const arrive=ease(a.wire-.056,a.wire+.045,d);
  if (arrive>0) {
    c.save(); c.translate(70+681*arrive,158+27*sin(6.28*arrive));
    c.scale(1.39,1.39); c.globalAlpha*=ease(0,.19,arrive);
    bat(c,img,t); c.restore();
  }
}

function bell(c:Pen,x:number,y:number,ring:number) {
  c.save(); c.translate(x,y); c.rotate(ring*.43);
  stroke(c,'M0 -19V-12','#e8c075',2);
  dot(c,-3*ring,11,4,5,'#ad6225');
  shape(c,'M-17 9Q-11 4 -11 -5C-8 -20 8 -20 11 -5Q12 4 17 9Z',
    wash(c,-19,14,'#ffe799','#ffc453','#bc6328'),'#8f5326',1.4);
  stroke(c,'M-10 2q1 -11 6 -12M-17 8h34','#ffdf89',2.8);
  if (Math.abs(ring)>.19) stroke(c,'M-26 -10q-9 10 -3 20M24 -12q11 11 3 22','#d79b32',3.9);
  c.restore();
}

// 三条观察线共用同一组绳铃坐标。只改蝙蝠的路线，第一次从中间的空隙掠过。
function trial(c:Pen,img:Images,t:number,d:number,a:Art,i:number) {
  const at=[a.eyes,a.ears-.012,a.mouth-.006][i];
  const start=[a.eyes-.036,a.ears-.062,a.mouth-.061][i];
  const end=[a.eyes+.056,a.ears+.044,a.mouth+.044][i];
  const approach=ease(start,at,d), pass=ease(at,end,d);
  const hit=i===0?0:approach*(1-pass);
  const wave=hit*(.61+.46*sin(12*t));
  const move=i===0?ease(start,end,d):approach;
  const x=i===0?89+283*move:89+132*move-66*pass;
  const y=i===0?177+6*cos(PI*2*move):165+(i===1?-98:98)*hit;
  const show=ease(start-.021,start,d);
  if (show>0) {
    // 飞动时原图的头部只有几像素。在每一排旁，单独放大这次遮住的部位。
    c.save(); c.globalAlpha*=show; c.translate(380,254);
    dot(c,0,0,54,54,'#fff8e9cd');
    for (const s of [-1,1]) {
      c.save(); c.scale(s,1);
      shape(c,'M10 -14Q17 -40 37 -45Q40 -12 24 1Z','#514d52');
      shape(c,'M17 -12L31 -33Q33 -19 21 -6Z','#c48f7b');
      c.restore();
    }
    dot(c,0,0,31,25,wash(c,-25,25,'#3e464c','#79605a','#b59277'));
    dot(c,0,8,18,11,'#c1a48a');
    for (const s of [-1,1]) {
      dot(c,14*s,-3,6.5,6,'#242632'); dot(c,14*s-1,-5,2,2,'#fff');
      if(i===1) dot(c,24*s,-21,9,11,'#fbc460');
    }
    shape(c,'M-7 4Q0 1 7 4L0 10Z','#493130');
    stroke(c,'M-7 14Q0 11 6 15','#422628',2.3);
    if(i===0) shape(c,'M-32 -11Q-1 -16 32 -11L31 4Q0 1 -31 5Z','#ffda94','#ad7948',1.5);
    if(i===2) stroke(c,'M-14 14L14 14','#ffcd72',9);
    c.restore();
  }
  c.save(); c.translate(2,1);
  for (const [j,[u,v]] of [[93,48],[243,56],[352,52],[171,265],[286,255]].entries()) {
    const bind=i===1&&j===1 || i===2&&j===3;
    const swing=bind?wave:0;
    const xx=u+swing*29, yy=v-Math.abs(swing)*7;
    const top=j<3?-10:334;
    stroke(c,`M${u-28} ${top}L${xx} ${yy-16} ${u+46} ${top}`,'#908476',2.1);
    bell(c,xx,yy,swing);
  }
  if(show>0) {
    c.globalAlpha*=show;
    c.translate(x,y); c.rotate(i?hit*(i===2?.5:-.42):.18*cos(move*6.28));
    const s=i===0?1.16:1.39; c.scale(s,s); bat(c,img,t,i);
  }
  c.restore();
}

function front(c:Pen,startX:number,startY:number,endX:number,endY:number,progress:number,tone:string) {
  if(progress<=0 || progress>=1.23) return;
  const x=mix(startX,endX,Math.min(1,progress)), y=mix(startY,endY,Math.min(1,progress));
  c.save(); c.translate(x,y); c.rotate(Math.atan2(endY-startY,endX-startX));
  c.globalAlpha*=ease(0,.09,progress)*(1-ease(1,1.23,progress));
  for (let k=0;k<3;k++) {
    c.save(); c.translate(-k*20,0);
    const f=16+16*progress;
    stroke(c,`M-21 ${-f}Q3 0 -21 ${f}`,tone,4.2); c.restore();
  }
  shape(c,'M-9 -6L5 0 -9 6Z',tone);
  c.restore();
}

// 源头在左。反射发生后，回波沿另一条示意线回到接收端。雷达收到回波后荧光屏才亮点。
function waves(c:Pen,img:Images,t:number,d:number,a:Art,radar:boolean) {
  const depart=radar?a.radar:a.pulse, contact=radar?mix(a.radar,a.screen,.595):a.bounce;
  const receive=radar?a.screen:mix(a.bounce,a.radar,.44);
  const go=ease(depart,contact,d), back=ease(contact,receive,d);
  const turn=ease(receive,radar?1:a.radar,d);
  const sensor=radar?179:129;
  c.save();
  if(radar) {
    c.save(); c.translate(186,108-19*turn); c.scale(-.36,.36); c.drawImage(img.plane,0,-37);
    c.restore();
    dot(c,93,233,58,58,'#264858'); dot(c,93,233,51,51,'#193c38');
    for (const r of [19,34,50]) {
      c.beginPath(); c.arc(93,233,r,0,2*PI); c.strokeStyle='#82bf8b'; c.lineWidth=1.8; c.stroke();
    }
    stroke(c,'M43 233h100M93 183v100','#699572',1.35);
    c.save(); c.translate(93,233); c.rotate(1.76*t);
    shape(c,'M0 0L49 0Q48 -14 41 -27Z','#71e39946'); stroke(c,'M0 0L49 0','#7deb99',2.45); c.restore();
    if (back>.94) {
      light(c,125,209,16,'#a1ff6e','#8fff6100'); dot(c,125,209,5,5,'#cdf885');
    }
  } else {
    c.save(); c.translate(105-44*turn,122-47*turn); c.rotate(-.61*turn);
    c.scale(1.65,1.65); bat(c,img,t); c.restore();
  }
  shape(c,'M328 282L369 78 388 114 412 49 476 236 475 282Z',wash(c,61,276,'#819bac','#4b677c','#aac2cd'));
  shape(c,'M361 274L387 113 411 50 406 144 425 233 459 283Z','#455b729e');
  front(c,sensor,126,365,162,go+.24*back,'#de8836');
  front(c,365,162,sensor,radar?111:97,back+.24*turn,'#139097');
  if (go>.75 && back<.61) light(c,367,162,26,'#ffe98e','#ffdb9800');
  c.restore();
}

export function createEchoPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), img=parts(ink);
  const paper=paperWash(1414,'#edf4fa','#fff','#fffcf6','#eef3f6');
  const strip=layer(a.width,a.height-540);
  strip.drawImage(ink,0,-540);
  strip.globalCompositeOperation='destination-in';
  strip.fillStyle=wash(strip,39,104,'#fff0','#fff'); strip.fillRect(0,0,a.width,a.height-540);
  const place=(x:number,y:number,s:number,index:number,t:number,d:number,alpha=1)=>{
    c.save(); c.translate(x,y); c.scale(s,s); c.globalAlpha*=alpha;
    if(index<3) trial(c,img,t,d,a,index);
    else waves(c,img,t,d,a,index===4);
    c.restore();
  };
  return (_time:number,t:number,d:number,manual:boolean,_presence=1,foot=0) => {
    c.drawImage(paper,0,0,1000,1414);
    const lab=ease(a.wire+.032,a.eyes-.035,d);
    const acoustic=ease(a.mouth+.05,a.pulse,d), radar=ease(a.radar-.029,a.radar,d);
    const index=d<a.eyes+.062?0:d<.49?1:d<a.mouth+.068?2:d<a.radar?3:4;
    if (page===0) {
      c.save(); c.globalAlpha=1-.73*lab;
      c.drawImage(img.sky,-22-88*d,-15,1134,382); c.restore();
      if(lab<1) {
        c.save(); c.globalAlpha=1-lab;
        night(c,img,a,t,d); c.restore();
      }
      if (lab>0 && !acoustic) {
        for(let j=0;j<3;j++) place(47+314*j,84,.528,j,t,d,lab*(index===j?1:.54));
      } else if (lab>0) place(342,56,.68,index,t,d,lab);
      if (foot>0) {
        c.save(); c.globalAlpha=foot;
        if (d<a.eyes-.052) {
          c.translate(859,767+22*cos(1.4*t)); c.scale(1.28,1.28); bat(c,img,t);
        } else place(748,611,.5,index,t,d);
        c.restore();
      }
    } else if (page===1) {
      // 原书左侧两条提问从 700 到 1072，前后都留着白纸。三排实验可逐一对照。
      if (acoustic<1) for(let j=0;j<3;j++) {
        const y=92+j*201, active=index===j;
        light(c,117,y+80,128,active?'#bbddeaab':'#d1e0e688','#e1e8f100');
        place(12,y,.516,j,t,d,lab*(1-acoustic)*(active?1:.81));
      }
      if(acoustic>0) {
        light(c,124,305,182,'#cce4ef94','#dcf2fc00');
        place(1,162,.535,radar?4:3,t,d,acoustic);
        if(foot>0) place(21,1089,.465,radar?4:3,t,d,foot*acoustic);
      }
    } else {
      // 上方对照雷达，生字栏下方是课本原有的大飞机，保留图片署名。
      const fly=ease(a.screen,1,d);
      c.drawImage(strip.canvas,-4-74*fly,987-9*fly,1089,389);
      light(c,858,212,157,'#cce5f6a1','#edf4fc00');
      if (manual || d>=a.radar-.021) place(754,143,.492,d>=a.radar-.008?4:index,t,d);
    }
    // 随画面到来的小光点始终在插图里，避开课文与旁批。
    if(page===0 && d<a.wire) for(let i=0;i<23;i++) {
      c.globalAlpha=.48+.41*sin(t+seed(i+7)*9);
      dot(c,1000*seed(i),149*seed(i+42),1.3,1.3,'#fcffed');
    }
    c.globalAlpha=1;
  };
}
