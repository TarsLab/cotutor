/**
 * 《找春天》原页。孩子仍沿着原画里的小路向前找。四处线索依次露出来，
 * 最后春风把柳梢和纸鸢送进页顶。近处的花、远坡和溪流各走各的距离。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, ring, seed, shape, stroke, wash, willow, type Pen } from './scene-watercolor.ts';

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
  c.translate(1003,4+13*d);
  c.rotate(sin(t*1.06)*.013);
  shape(c,'M4 4Q-26 51 -70 79L-142 105Q-198 149 -291 121Q-231 132 -186 118L-158 98L-74 68L-34 36L-49 -4L-22 -6L-20 21L4 -28Z',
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
  c.restore();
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
    for(let i=0;i<11;i++) {
      const width=108*(1-ease(i*.03,.68+i*.03,thaw));
      if(width<1) continue;
      c.save(); c.translate(131+i*93+11*sin(i),1407+22*sin(i*.6)-i*17);
      c.scale(width/100,1);
      shape(c,'M-90 5L-47 -68L16 -87L73 -74L91 -7L64 66L-53 96Z','#e4f2e8ee','#f9fff8',3);
      stroke(c,'M15 -87L23 -41L-12 -3L4 31M23 -41L70 -21','#b7d6cd',1.7);
      c.restore();
    }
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
