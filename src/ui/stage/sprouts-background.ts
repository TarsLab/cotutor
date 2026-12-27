/**
 * 《找春天》原页。孩子仍沿着原画里的小路向前找。四处线索依次露出来，
 * 最后春风把柳梢和纸鸢送进页顶。近处的花、远坡和溪流各走各的距离。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, ring, seed, shape, songbird, stroke, wash, willow, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer:'sprouts' }>['art'];
const { sin, cos, PI } = Math;

function petals(c: Pen, x: number, y: number, r: number, a: number, hue: string) {
  if (r<.01) return;
  c.save();
  c.translate(x,y); c.rotate(a);
  for (let i=0;i<5;i++) {
    c.rotate(2*PI/5);
    dot(c,0,-r*.56,r*(.33+.09*seed(i)),r*.58,hue);
    dot(c,0,-r*.36,r*.22,r*.31,'#fff3cf88');
    dot(c,0,-r*.24,r*.046,r*.069,'#d57034');
  }
  dot(c,0,0,r*.19,r*.2,'#f4be41');
  c.restore();
}

function twig(c: Pen,t: number,d: number,bud: number) {
  c.save();
  c.translate(1003,31+13*d);
  c.rotate(sin(t*1.06)*.013);
  shape(c,'M16 -40Q4 48 -70 79L-142 105Q-198 149 -291 121Q-231 132 -186 118L-158 98L-74 68L-34 36L-73 -13L-119 -34L-135 -60L-69 -28L-23 16L-5 -65Z',
    wash(c,0,125,'#624d3e','#7d4c35','#9c774a'));
  stroke(c,'M-76 71Q-161 83 -180 34M-100 85L-130 170L-174 204M-149 99Q-221 55 -270 67M-120 142L-82 162',
    '#77523ccb',4);
  for(const [i,[x,y]] of [[-286,122],[-232,128],[-205,123],[-266,66],[-178,39],[-139,73],[-149,102],
    [-94,78],[-169,199],[-125,156],[-85,160],[-52,55]].entries()) {
    const k=ease(.04*seed(i),.74+.26*seed(i+1),bud);
    const open=ease(.954+.019*seed(i),.991+.009*seed(i+3),d);
    const angle=3.35+.49*sin(i*7.4+t);
    if(k>0) {
      leaf(c,x,y,36*k,12*k,angle,'#91ac41ef');
      leaf(c,x,y,29*k,9*k,angle-1.07,'#b7ca50ec');
    }
    dot(c,x,y,4+3*k,2+3*k,k>.3?'#b8be44':'#835842',angle);
    petals(c,x,y,open*(14+seed(i)*9),.22*i+.06*sin(t),i%3?'#ef8e8eda':'#ffeddb');
  }
  // 从看见嫩芽到听见鸟叫之间先留出一段，鸟脚最后落在同一根枝条上。
  for(const i of [0,1]) {
    const land=ease(.902+i*.026,.949+i*.022,d);
    if(!land) continue;
    c.save();
    c.translate((1-land)*372-(i?85:224),(i?82:126)+66*sin(PI*land));
    c.scale(-.88,.88);
    songbird(c,i?'cuckoo':'magpie',t+.36*i,1-ease(.67,1,land));
    c.restore();
  }
  c.restore();
}

// 水由右上流入。冰先沿裂缝分开，再绕石头退去，水纹始终向下游走。
function brook(c: Pen,t: number,thaw: number) {
  for(let i=0;i<7;i++) {
    const x=489+i*93+21*sin(i*7),y=1390-26*i+17*sin(i*7.7);
    dot(c,x,y+7,35,8,'#48757462',-.09);
    dot(c,x,y,20+13*seed(i),9+7*seed(i+4),wash(c,y-14,y+12,'#e0dcb9','#8b9b8e','#57736b'),-.12);
    ring(c,x-18,y+6,57,10,t*.55+seed(i), '#f6fff5');
  }
  if(thaw<1) for(let i=0;i<12;i++) {
    const q=i/11;
    const melt=ease(.37*(1-q),.63+.37*(1-q),thaw);
    if(melt===1) continue;
    const x=169+i*81-41*melt, y=1428-183*q*q+27*sin(i*6.9);
    c.save(); c.translate(x,y); c.rotate(-.2+sin(i*3.6)*(.16+.46*melt));
    c.scale(1-melt,1-melt);
    const ice=new Path2D();
    for(let j=0;j<8;j++) {
      const a=j*PI/4, r=.78+.4*seed(i*8+j);
      ice.lineTo(83*r*cos(a),139*r*sin(a));
    }
    ice.closePath();
    shape(c,ice,wash(c,-135,105,'#cde4e0','#e9f3ed','#bbdbd9'),'#fbfff9',3.2);
    c.clip(ice);
    stroke(c,'M-46 -121L-21 -36L7 -23L-9 27L43 73L17 132M7 -23L69 -55M-9 27L-68 12','#b3d0cf',1.9);
    stroke(c,'M-48 -121L-23 -35L4 -22L-11 29L40 76','#fffef6',1.35);
    c.restore();
  }
  if(thaw>.35) {
    c.save(); c.globalAlpha=ease(.35,.8,thaw);
    for(let i=0;i<4;i++) {
      const q=(t*.103+seed(i+9))%1;
      const x=1043-810*q,y=1242+244*q+13*sin(i+q*9);
      dot(c,x,y+1,23,3,'#f7fff3a1');
      dot(c,x,y,10,4,i%2?'#ed977f':'#fbe5b8',-.25+.41*sin(t*1.7+i));
    }
    c.restore();
  }
}

export function createSproutsPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  const c=brush(canvas), texture=grain(c);
  const hill=liftPaper(cut(ink,0,275,325,171),224,252);
  const children=liftPaper(cut(ink,0,410,539,293,'M0 8L68 8L110 15L142 11L213 8L265 18L308 56L539 55V293H0Z'),212,251);
  const p=children.getContext('2d')!,edge=p.createLinearGradient(236,0,293,0);
  edge.addColorStop(0,'#fff'); edge.addColorStop(1,'#ffffff00');
  p.globalCompositeOperation='destination-in'; p.fillStyle=edge; p.fillRect(0,0,539,293);
  p.fillStyle=wash(p,147,194,'#fff','#ffffff00'); p.fillRect(0,0,539,293);
  const field=wash(c,0,1414,'#e4f2ee','#fffdf5','#fffef9','#fdfaed','#ecf1c7');
  const grass=wash(c,1230,1404,'#eef0b5','#c4d677','#9db354');
  const water=wash(c,1220,1400,'#baddd3','#96d3d5','#d7f2df');
  return (_time: number,t: number,d: number) => {
    c.fillStyle=field; c.fillRect(0,0,1000,1414);
    const blades=ease(art.grass,art.flowers,d), flowers=ease(art.flowers,art.buds,d);
    const buds=ease(art.buds,art.brook,d), thaw=ease(art.brook,.823,d);
    const breeze=sin(t*1.35)+.32*cos(t*2.08);
    twig(c,t,d,buds);
    const end=ease(.805,.918,d);
    c.save(); c.translate(-9,-204+167*end);
    for(let i=0;i<5;i++) willow(c,18+34*i,0,123+seed(i)*118,32+breeze*20,1.02,t+i);
    c.restore();
    if(end>0) {
      c.save(); c.translate(203+9*breeze,-117+251*end+6*sin(2*t)); c.rotate(.3+breeze*.1);
      stroke(c,'M0 0Q-8 82 -123 105','#948053a6',1.2);
      shape(c,'M0 -36L32 -6L0 41L-32 -6Z','#f4754f','#b36a3d',1.4);
      shape(c,'M0 -36L-32 -6H0V41L32 -6H0Z','#ebc052');
      stroke(c,'M0 41Q'+(24+8*breeze)+' 59 11 84T15 127','#ce694e',2.4);
      c.restore();
    }
    shape(c,'M0 939Q110 884 295 948L341 1334H0Z','#e4e9c156');
    shape(c,'M0 1193Q290 1240 448 1233Q770 1252 1014 1124V1417H0Z',grass);
    // 孩子与脚边的岩石始终在同一层。
    const s=1.305+.102*d, x=-3-50*d, y=1013-12*d;
    c.drawImage(hill,-9-23*d,y-135*1.32,325*1.32,171*1.32);
    c.drawImage(children,x,y,539*s,293*s);
    const stream='M355 1355Q482 1298 527 1292C690 1292 891 1162 1010 1161V1416H121Q215 1370 355 1355Z';
    c.save(); c.clip(new Path2D(stream));
    c.fillStyle=water; c.fillRect(0,1150,1000,266);
    for(let i=0;i<29;i++) {
      const xx=1070-(1200*seed(i)+t*(24+35*seed(i+34)))%1200, yy=1297+126*seed(i+52)-.25*(xx-510);
      dot(c,xx,yy+3*sin(t*2+i),17+19*seed(i+23),1.5,'#f9fffacb',-.09);
      if(i%4===0) ring(c,xx,yy,55,8,.48*t+seed(i),'#ffffffbf');
    }
    brook(c,t,thaw);
    c.restore();
    for(let i=0;i<39;i++) {
      const bx=19+326*seed(i),by=1219+20*seed(i+49);
      const k=ease(seed(i+43)*.54,.59+.41*seed(i+18),blades);
      if(!k) continue;
      const a=-1.65+.7*sin(i)+.13*breeze;
      leaf(c,bx-38*d,by,(21+seed(i+21)*34)*k,11*k,a,i%2?'#609a41':'#8fb831');
      leaf(c,bx-38*d,by,(21+seed(i+25)*27)*k,10*k,a+.44,'#b4c837');
    }
    for(const i of [0,1]) {
      const k=ease(i*.34,.68+.32*i,flowers);
      c.save(); c.translate(89-31*d+135*i,1232+6*i); c.scale(.83*k+.001,.83*k+.001); c.rotate(.07*breeze);
      stroke(c,'M0 0Q15 -45 0 -96','#628b35',4);
      leaf(c,6,-29,56,22,-.78,'#7ba548'); leaf(c,6,-44,40,19,-2.6,'#80b247');
      petals(c,0,-96,23+5*i,.32*i+t*.04,i?'#ea754f':'#f8bf32');
      c.restore();
    }
    c.fillStyle=texture; c.fillRect(0,0,1000,1414);
  };
}
