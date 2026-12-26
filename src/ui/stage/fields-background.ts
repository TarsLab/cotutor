/**
 * 《田家四季歌》的两张纸望向同一处农舍。四幅小画按原件像素横排，取出花叶、农人、
 * 稻穗和村庄。背景按时令换色，近处的麦地和远处的水田分开耕作。第二页只画到生字表前。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer:'fields' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI, round } = Math;

function dot(c: Pen, x:number, y:number, a:number, b:number, fill:string, tilt=0) {
  c.fillStyle=fill; c.beginPath(); c.ellipse(x,y,a,b,tilt,0,2*PI); c.fill();
}

function wash(c:Pen, from:number, to:number, ...colors:string[]) {
  const g=c.createLinearGradient(0,from,0,to);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}

function print(ink:HTMLImageElement, x:number, y:number, w:number, h:number, edge:string) {
  const c=layer(w,h);
  c.clip(new Path2D(edge));
  c.drawImage(ink,x,y,w,h,0,0,w,h);
  return c.canvas;
}

// 固定纸纹，避免每次重画时像素在拼音背后闪动。
function paper(h:number) {
  const p=layer(500,Math.ceil(h/2));
  for(let i=0;i<13000*h/1413;i++) {
    const x=(i*61.318+119*cos(i*.13))%500;
    const y=(i*37.624+71*sin(i*1.7))%(h/2);
    dot(p,x,y,1+(i%6),.4+(i%3),i%2 ? '#fff6cf11' : '#49748408',sin(i)*.42);
  }
  return p.canvas;
}

// 水田里的一簇秧苗。风吹动叶尖，根一直扎在原处。
function sprouts(c:Pen, t:number, x:number, y:number, scale:number) {
  const sway=sin(t*1.9+x*.04)*4;
  c.save(); c.translate(x,y); c.scale(scale,scale);
  dot(c,0,1,12,2,'#58765c39');
  for (let i=-2;i<=2;i++) {
    const h=32-3.5*Math.abs(i)+4*sin(i*17+x);
    const dx=i*9+sway;
    c.fillStyle=i%2 ? '#7aa347' : '#589054';
    c.beginPath(); c.moveTo(i*1.3,1);
    c.quadraticCurveTo(i*2,-h*.8,dx,-h);
    c.quadraticCurveTo(i*3+3,-h*.53,i*1.3+3,1); c.fill();
  }
  c.restore();
}

function planting(c:Pen, t:number) {
  c.save(); c.translate(825,730);
  dot(c,3,2,56,8,'#7a9ab349'); dot(c,2,2,49,6,'#caebdc');
  c.lineWidth=8; c.strokeStyle='#625947';
  c.stroke(new Path2D('M-13 0L3 -29L-8 -57M25 0L19 -29L-1 -55'));
  const reach=sin(t*1.75);
  c.translate(0,-52); c.rotate(-.13+.24*reach);
  c.fillStyle='#49648d'; c.fill(new Path2D('M-52 1Q-17 -41 11 -7L20 14Q-13 9 -43 23Z'));
  dot(c,-49,12,11,13,'#cb895d');
  dot(c,-47,-1,29,7,'#bd7e38',-.06);
  c.fillStyle='#f4c66c'; c.fill(new Path2D('M-76 0L-47 -21L-19 -3Q-41 4 -76 0'));
  c.strokeStyle='#c97c4d'; c.lineWidth=6;
  c.stroke(new Path2D('M-32 6L-35 25L-49 43'));
  c.strokeStyle='#739bbc'; c.lineWidth=10;
  c.stroke(new Path2D('M-33 4L-35 23'));
  sprouts(c,t,-49,54,.72);
  c.restore();
}

function harvest(c:Pen, t:number, seed:number) {
  const x=(seed*479.9)%1000, y=608+seed*73.7%203;
  const h=18+16*(1+cos(seed));
  const bend=9*sin(2*t+x*.018+y*.02)+4;
  c.lineWidth=1.5;
  c.strokeStyle='#cc8a35'; c.beginPath(); c.moveTo(x,y);
  c.quadraticCurveTo(x-6,y-h*.71,x+bend,y-h); c.stroke();
  dot(c,x+bend-3,y-h-4,3,11,'#e6a322',-.7);
  dot(c,x+bend+1,y-h-9,2,10,'#fff2a3',-.82);
}

// 远处的屋舍和岸边的树以不同速度掠过，枝干、积雪和叶冠共用一套位置。
function tree(c:Pen, t:number, x:number, y:number, size:number, foliage:string, snow:number, bloom:number) {
  c.save(); c.translate(x,y); c.scale(size,size);
  c.strokeStyle='#82715e'; c.lineCap='round'; c.lineWidth=6;
  c.stroke(new Path2D('M0 0Q3 -40 -6 -92'));
  const opacity=c.globalAlpha;
  for(let i=0;i<13;i++) {
    const dx=sin(21*i)*(44-i*1.45), dy=-56-i*4+8*cos(i);
    c.globalAlpha=opacity;
    c.lineWidth=2; c.beginPath(); c.moveTo(0,dy*.52);
    c.quadraticCurveTo(dx*.8,dy*.66,dx,dy); c.stroke();
    c.globalAlpha=opacity*(1-.85*snow);
    const a=dx+2.2*sin(1.3*t+i);
    dot(c,a,dy,21,29,foliage,.5*sin(i));
    dot(c,a+5,dy-11,17,16,'#fff6c057');
    c.globalAlpha=opacity*bloom;
    dot(c,a-4,dy-10,5,5,'#fdb1ac'); dot(c,a+11,dy-8,3.8,4,'#ffeff3');
    c.globalAlpha=opacity*snow;
    dot(c,dx,dy-2,14,5,'#fffdff',.1*sin(i));
  }
  c.restore();
}

export function createFieldsPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art,page:number) {
  canvas.width=1250; canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  const bottom=page ? 390 : 1413;
  const grain=paper(bottom);
  c.beginPath(); c.rect(0,0,1000,bottom); c.clip();
  const houses=print(ink,640,43,61,30,'M1 10L6 2L13 1L12 6L21 4L29 1L37 6L40 2L51 1L58 9L58 18Q29 10 2 28Z');
  const leaves=print(ink,20,69,197,130,'M10 40L24 42Q27 29 38 32Q37 13 53 15Q62 -4 74 5Q102 -3 110 24Q130 24 127 60L147 72L178 65L168 82L193 79Q160 113 149 115L120 108Q88 135 59 118Q20 127 0 97L24 99L1 62L10 62L2 48L18 52Z');
  const butterfly=print(ink,174,97,35,32,'M2 12L12 14L16 19Q15 1 23 2Q36 5 29 17Q35 27 21 28L21 31L15 28Q3 24 2 12');
  const walk=print(ink,239,83,41,25,'M1 16L5 11L4 6Q7 -3 16 5L15 12L23 13L19 2L31 1L34 7L39 9L36 12L32 10L33 18L36 22L32 24L24 19L18 23L10 19L5 22Z');
  const sheaves=print(ink,477,54,73,47,'M1 38L12 13L7 0L24 2L21 7L33 5L40 0L41 6L56 1L61 9L72 11L72 31L60 26L60 46L43 43L39 38L22 38L19 42Z');
  const rice=print(ink,387,94,164,74,'M3 57Q10 30 33 31L21 22L50 23L36 10L78 20L56 3Q99 1 127 20L113 7L137 16L130 7L150 16L163 40L163 74L79 74L62 71L29 74L34 48Q4 80 3 57');
  return (time:number,t:number,z:number,manual:boolean) => {
    const season=3*z;
    const spring=1-ease(0,.91,season), winter=ease(2.12,2.98,season);
    const summer=ease(.22,.91,season)*ease(1.84,1.12,season);
    const fall=ease(1.12,1.91,season)*(1-winter);
    const night=summer*(manual ? ease(.76,.99,season) : ease(art.dusk-.27,art.dusk+.37,time));
    const day=1-night, drift=sin(z*2*PI);
    const tint=(a:number,b:number,d:number,e:number,f=b)=>{
      const k=ease(0,1,season), m=ease(1,2,season), w=ease(2,3,season);
      function channel(shift:number) {
        const get=(v:number)=>(v>>shift)&255;
        return round(get(a)*(1-k)+(get(b)*day+get(f)*night)*(k-m)+get(d)*(m-w)+get(e)*w);
      }
      return 'rgb('+channel(16)+','+channel(8)+','+channel(0)+')';
    };
    const floor=page ? 226 : 481, road=page ? .45 : 1;
    const sky=tint(0xa5dce9,0x94d9f5,0xffd798,0xb5d2e4,0x4f6e9c);
    const far=tint(0xa4c5cb,0x79babc,0xe0ab78,0x9daebf,0x7494ba);
    const grove=tint(0x92c87e,0x539968,0xe49d43,0x9aa9b0,0x4c739e);
    const field=tint(0xe2efa7,0xa7dcdb,0xffdf8d,0xf5f8fe,0xc6e0f4);
    const path=tint(0xf7dfa5,0xb3d391,0xe8b471,0xc3d4e4,0x99b7d7);
    c.fillStyle=wash(c,0,floor,sky,tint(0xe4f3fa,0xd9f5ff,0xffeeda,0xf7fbff,0xa9c8e7),'#fff8e5');
    c.fillRect(0,0,1000,bottom);
    const sunX=827-36*drift, sunY=page ? 71 : 172+42*z;
    const glow=c.createRadialGradient(sunX,sunY,22,sunX,sunY,165);
    glow.addColorStop(0,'rgba(255,252,201,'+(1-night*.86)+')'); glow.addColorStop(1,'#fff8ba00');
    c.fillStyle=glow; c.fillRect(sunX-166,sunY-166,332,332);
    c.save(); c.translate(sunX,sunY);
    c.scale(page ? .55 : 1,page ? .55 : 1);
    c.globalAlpha=day; dot(c,0,0,46,46,'#fffddb');
    c.globalAlpha=night; c.fillStyle='#ffffc5';
    c.fill(new Path2D('M15 -40 A42 42 0 1 1 -37 22 A38 38 0 0 0 15 -40'));
    c.restore();
    c.globalAlpha=night;
    for(let i=0;i<30;i++) {
      const size=1.6+.9*cos(t*2+i), x=i*137%1000;
      dot(c,x,i*79%(floor*(x<275||x>740 ? .5 : .18)),size,size,'#fffce8');
    }
    c.globalAlpha=1-.86*night;
    for(let i=0;i<8;i++) {
      const x=(i*237+t*4+1660)%1480-265;
      const y=(.13+.068*(i%5))*floor;
      for(let j=-3;j<=3;j++) dot(c,x+j*26,y+j*j*1.6,45,15+6*cos(j+i),'#ffffff41');
    }
    for(let i=0;i<3;i++) {
      c.globalAlpha=.48+i*.16;
      c.fillStyle=wash(c,floor-220*road,floor,i ? grove : far,'#eff2de');
      c.beginPath(); c.moveTo(0,floor);
      for(let x=0;x<=1000;x+=6) {
        const s=x+113*i+drift*(14+16*i);
        const y=(2.52+.75*sin(s*.017)+.63*cos(s*.027)+.10*sin(s*.105)+.03*sin(s*.296))*(63-18*i);
        c.lineTo(x,floor-y*road);
      }
      c.lineTo(1000,floor); c.fill();
    }
    c.globalAlpha=1;
    c.fillStyle=wash(c,floor,bottom,field,tint(0xf8f6d9,0xd6f0e2,0xffedb4,0xffffff,0xc4e0f5),field);
    c.fillRect(0,floor-1,1000,bottom-floor+1);

    // 屋后的树和坡子提供参照，四季共用同一组屋顶和田埂。
    c.save(); c.translate(page ? 43 : 0,floor);
    const scale=page ? .70 : 1;
    c.scale(scale,scale);
    for(const [x,y,s] of [[62,-4,1.21],[111,4,.9],[296,-35,.86],[244,-54,.43]]) {
      tree(c,t,x+drift*6,y,s,grove,winter,spring);
    }
    c.drawImage(houses,95,-102,193,96);
    c.globalAlpha=1-winter;
    c.fillStyle=tint(0xa55a45,0xa55a45,0xa55a45,0x9f7364,0x56678c);
    c.fill(new Path2D('M109 -73L119 -95H136L127 -75Z M134 -65L158 -90L186 -94L166 -72Z M211 -78L224 -94L256 -94L241 -78Z'));
    c.globalAlpha=night;
    for(const x of [124,156,192,235]) {
      dot(c,x,-58,11,11,'#fff79b46');
      c.fillStyle='#ffef88'; c.fillRect(x-4,-62,8,11);
    }
    c.globalAlpha=1;
    c.fillStyle=wash(c,-42,12,grove,field);
    c.fill(new Path2D('M0 8Q55 10 122 -27Q208 -60 385 -12L539 13H0Z'));
    c.globalAlpha=winter;
    c.fillStyle='#fbfdff';
    c.fill(new Path2D('M0 6Q127 -30 154 -41T385 -12Q170 -47 116 -4Z'));
    for(let i=0;i<6;i++) {
      const p=(t*.118+i/6)%1;
      c.globalAlpha=(1-p)*(.13+.46*winter+.26*night);
      dot(c,177-p*42+sin(5*p+2*t)*5,-87-98*p,4+p*19,7+p*11,'#fffffa');
    }
    c.restore();

    c.save(); c.translate(0,floor); c.scale(1,road);
    for(let i=0;i<8;i++) {
      const y=17+14*i*i;
      c.beginPath(); c.moveTo(0,y);
      c.bezierCurveTo(365,y-26,610,y+65,1000,y-16);
      c.lineTo(1000,y+3+i*2); c.bezierCurveTo(680,y+81,360,y-28,0,y+4+i*2);
      c.fillStyle=path; c.globalAlpha=.52; c.fill();
    }
    c.fillStyle=path; c.globalAlpha=.64;
    c.fill(new Path2D('M171 -25C246 36 946 52 900 161C838 309 193 276 90 504Q31 636 940 1000H587Q-123 611 39 433C242 241 857 268 868 146Q870 57 171 -15Z'));
    c.restore();

    // 春麦在近处。夏季灌水的田块在屋旁，秧行到秋季变成金色的稻田。
    c.save(); c.translate(0,floor); c.scale(1,road);
    c.globalAlpha=.75*summer;
    if (summer) {
      for(let i=0;i<69;i++) {
        const y=38+i*37%368;
        dot(c,i*813%1024+14*sin(t+i),y,8+i%32,1.9,'#ffffffb3');
      }
      for(let i=0;i<6;i++) for(let j=0;j<16;j++) {
        const x=34+j*(56+i*3)-i*17;
        c.globalAlpha=summer*(.22+.61*ease(628,826,x));
        sprouts(c,t,x,103+8*i*i+13*sin(x*.01),.30+i*.124);
      }
    }
    c.restore();
    if (!page) {
      if (summer) {
        c.save(); c.globalAlpha=summer*day;
        planting(c,t);
        c.globalAlpha=night;
        c.translate(746-28*sin(t*.5),666+3*sin(5*t)); c.scale(2.7,2.7);
        c.drawImage(walk,0,0);
        c.strokeStyle='#495d74'; c.lineWidth=1.6; c.lineCap='round';
        c.stroke(new Path2D('M3 20L11 16L16 22 M20 22L27 16L33 22 M6 6L17 3L19 8 M21 9L36 7L38 11'));
        c.fillStyle='#edc279';
        c.fill(new Path2D('M4 6L10 1L16 4Z M19 3L27 0L32 5Z'));
        c.restore();
      }
      if (fall) {
        c.save();
        for(let i=0;i<145;i++){
          c.globalAlpha=fall*(.13+.59*ease(641,775,(i*479.9)%1000));
          harvest(c,t,i);
        }
        c.globalAlpha=fall; c.globalCompositeOperation='multiply';
        dot(c,186+25*drift,976,116,19,'#a8733e23');
        c.drawImage(sheaves,87+drift*25,842,232,149);
        c.restore();
      }
      for(let n=0;n<90 && spring;n++) {
        const i=n%15, j=Math.floor(n/15);
        c.globalAlpha=(j>=4||i<5 ? .63 : .17)*spring;
        sprouts(c,t,i*65-j*16+76,993+j*45+11*sin(i*23),.84+j*.32);
      }
      c.globalAlpha=1;
      c.save();
      c.translate(108+35*drift,557);
      c.rotate(.032*sin(2*t)); c.globalAlpha=spring;
      c.drawImage(leaves,-117,-178,319,210);
      c.restore();
      c.save(); c.globalAlpha=fall; c.globalCompositeOperation='multiply';
      for(let i=0;i<5;i++) {
        const size=i===0 ? 1.5 : .78+.11*cos(5*i);
        c.save(); c.translate(88+i*220+20*drift,1223+8*cos(i*4));
        c.rotate(.077*sin(2*t+i*2));
        c.scale(size,size);
        c.drawImage(rice,-169,-128,338,144);
        c.restore();
      }
      c.restore();
      // 近处一垄在田埂外，留出页注。雪后背阴一面仍有淡淡蓝色。
      c.save();
      c.globalAlpha=.82*winter+.55*night;
      tree(c,t,132+24*drift,1093,1.41,grove,winter,0);
      tree(c,t,221+28*drift,1111,1.92,grove,winter,0);
      tree(c,t,293+20*drift,1108,.81,grove,winter,0);
      c.fillStyle=wash(c,996,1340,'#f8fbff','#a9c4da');
      c.fill(new Path2D('M0 1077Q161 1012 402 1142T1000 1172V1413H0Z'));
      c.fillStyle=wash(c,1150,1413,'#fff','#d3e8fa');
      c.fill(new Path2D('M0 1298Q359 1108 593 1187T1000 1168V1413H0Z'));
      c.restore();
    }
    if (spring) {
      c.save(); c.globalAlpha=spring;
      c.translate(201+85*sin(.87*t)+50*drift,(page ? 116 : 329)+27*cos(t*1.61));
      c.rotate(.35*sin(2*t)); c.scale(.36+.64*Math.abs(sin(8*t)),1);
      c.drawImage(butterfly,-30,-26,60,54);
      c.restore();
    }
    // 同一股风越过村口，春天吹落花瓣，秋天吹落黄叶。
    c.save();
    c.globalAlpha=.78*(spring+fall);
    for(let i=0;i<16;i++) {
      const p=(t*(.067+i%4*.013)+i*.74)%1;
      c.globalAlpha=.78*(spring+fall)*sin(p*PI);
      const x=32+274*p+44*sin(t*1.3+i), y=floor-108+road*p*(page?376:485);
      dot(c,x,y,4.8,2.7,fall>spring ? '#ce7c32' : '#eb85aa',i+t*1.86);
    }
    c.restore();
    if (winter) {
      c.save(); c.globalAlpha=winter;
      for(let i=0;i<116;i++) {
        const y=(i*47.7+t*(28+i%21))%(bottom+36)-18;
        const d=1+i%3;
        dot(c,(i*613+51*sin(t*.67+i))%1050,y,d,d,'#fffeff');
      }
      c.restore();
    }
    c.drawImage(grain,0,0,1000,bottom);
    if (page) {
      c.fillStyle=wash(c,338,390,'#ffffff00','#fff');
      c.fillRect(0,338,1000,52);
    }
  };
}
