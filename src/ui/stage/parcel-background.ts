/**
 * 《企鹅寄冰》沿用书里的企鹅与狮子，页首是打开的箱子，页脚是航线。
 * 路上始终是同一袋水。冰块慢慢变小、液面升高，退回南极时可以反过来看。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';

type Art = Extract<LandscapeDesign, {renderer:'parcel'}>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

function fill(c:Pen, contour:string, color:string|CanvasGradient, edge?:string) {
  const p = new Path2D(contour);
  c.fillStyle = color;
  c.fill(p);
  if (edge) { c.strokeStyle = edge; c.stroke(p); }
}

function ice(c:Pen, x:number, y:number, size:number, a:number) {
  c.save();
  c.translate(x,y); c.rotate(a); c.scale(size,size);
  c.lineJoin='round'; c.lineWidth=1.9;
  fill(c,'M-49 -25L-23 -45L46 -41L22 -19Z','#f4fdff','#63a7c2');
  fill(c,'M-49 -25L22 -19L21 42L-46 36Z','#b4e5f5ef','#529fb9');
  fill(c,'M22 -19L46 -41L46 18L21 42Z','#75c6dd','#4483a7');
  fill(c,'M-41 -20L10 -15L-22 -12L-40 5Z M-41 25L-5 -11L2 -10L-40 31Z M29 -17L41 -32L29 6Z','#fff9');
  for (const [u,v,r] of [[-15,14,4],[3,20,2],[-31,-9,2],[9,4,5]]) {
    c.fillStyle='#f7ffffc9'; c.beginPath(); c.arc(u,v,r,0,PI*2); c.fill();
  }
  c.restore();
}

function parcel(c:Pen, t:number, z:number, x:number, y:number, scale:number) {
  c.save();
  c.translate(x,y); c.scale(scale,scale);
  c.lineWidth=1.65; c.lineJoin='round';
  c.fillStyle='#4c4a5028'; c.beginPath(); c.ellipse(2,86,119,16,-.03,0,PI*2); c.fill();
  fill(c,'M-88 14L-58 -24L77 -24L96 14L85 78L-84 81Z','#b08451','#946439');
  fill(c,'M-88 14L-122 -10L-93 -47L-58 -24Z M77 -24L99 -55L123 -25L96 14Z','#f3dcab','#b3844e');
  const shape = new Path2D('M-11 -79Q-80 -46 -72 16Q-72 51 -56 53L56 53Q73 51 70 21Q75 -46 11 -79Z');
  c.fillStyle='#f4fcffdf'; c.fill(shape);
  c.save(); c.clip(shape);
  const warm = ease(.15,.88,z);
  const surface = 42-warm*67;
  const wave = (i:number) => surface + (3*sin(t*2.7+i*.06)+2*sin(t*3.1-i*.03))*warm;
  const path = new Path2D('M-82 68');
  for (let i=-82;i<=82;i+=2) path.lineTo(i,wave(i));
  path.lineTo(82,68); path.closePath();
  const blue=c.createLinearGradient(0,surface,0,64);
  blue.addColorStop(0,'#57c0db'); blue.addColorStop(.12,'#a3dfec'); blue.addColorStop(1,'#338db1');
  c.fillStyle=blue; c.fill(path); c.strokeStyle='#318199'; c.stroke(path);
  const s=1.04*Math.sqrt(1-warm);
  if (s>.01) ice(c,0,Math.min(46-49*s,surface+32*s+2*sin(2*t)),s,-.08+.1*warm*sin(t));
  if (warm>.02) {
    c.globalAlpha=warm*.65; c.strokeStyle='white'; c.lineWidth=2;
    for(let i=0;i<9;i++) {
      const h=(i*.38+t*.18)%1;
      c.beginPath(); c.arc(-48+i*12+3*cos(i+t),42-h*(40-surface),1+i%3,0,PI*2); c.stroke();
    }
  }
  c.restore();
  c.strokeStyle='#719299'; c.stroke(shape);
  fill(c,'M-9 -77L-31 -99L-5 -95L7 -105L23 -95L9 -76Z','#e1f0f2','#819ca0');
  fill(c,'M-16 -78L12 -81L14 -74L-15 -72Z','#cd5841','#9a412d');
  fill(c,'M-53 -37Q-74 -11 -59 35Q-63 -15 -46 -32Z M46 -45Q63 -32 63 1L56 -16Z','#fff');
  fill(c,'M-88 34L96 34L89 89L-84 86Z','#d5aa6d','#8e5e34');
  fill(c,'M-88 34L96 34L80 54L-104 52Z','#f3d8a1','#ac7e48');
  fill(c,'M-24 57L28 57L25 80L-24 78Z','#fff7da','#ae8f66');
  fill(c,'M-23 58L2 72L27 58L2 69Z','#986c55');
  c.restore();
}

function transport(c:Pen,d:number,boat:boolean,t:number) {
  c.save(); c.translate(512+d*367,boat ? 1274+2*sin(2*t) : 1203+6*sin(t));
  c.lineWidth=1.4;
  if (boat) {
    c.rotate(.036*sin(t*2));
    fill(c,'M-26 0V-33H9V-4Z','#fff9e8','#7296a0');
    fill(c,'M-32 -35H16V-29H-32Z M-20 -34V-48H-11V-34Z','#bd583a');
    fill(c,'M-19 -24H-11V-17H-19Z M-6 -24H2V-17H-6Z','#365069');
    fill(c,'M-48 -10L52 -10L33 12L-33 12Z','#466d82','#34596b');
    fill(c,'M-39 3H40L33 12L-33 12Z','#d77753');
    for(let j=0;j<11;j++) {
      c.fillStyle='#ffffffbd'; c.beginPath(); c.ellipse(j*9-49,13+2*sin(t*3+j),8,2,0,0,2*PI); c.fill();
    }
  } else {
    c.rotate(-.12);
    fill(c,'M-42 -3L-58 -23L-45 -23L-27 -9H-10L-21 -37L-8 -37L14 -10Q49 -12 55 1Q50 7 16 7L-12 38H-27L-11 7L-44 3Z','#fff9ea','#638295');
    fill(c,'M-57 -22H-45L-35 -15L-52 -14Z M-27 38L-23 32H-7L-12 38Z','#e98255');
    for(let j=0;j<6;j++) {c.fillStyle='#4989a7';c.fillRect(-19+j*9,-5,5,4);}
  }
  c.restore();
}

export function createParcelPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art) {
  canvas.width=1250; canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  return (time:number,t:number,z:number,manual:boolean) => {
    const sun=ease(.32,.83,z);
    const sky=c.createLinearGradient(0,0,0,1413);
    sky.addColorStop(0,'#deeff7'); sky.addColorStop(.28,'#fff'); sky.addColorStop(.79,'#fff'); sky.addColorStop(1,'#c9e5ed');
    c.fillStyle=sky; c.fillRect(0,0,1000,1413);
    c.globalAlpha=sun;
    const glow=c.createLinearGradient(0,0,0,1200);
    glow.addColorStop(0,'#fff1c4'); glow.addColorStop(.33,'#fffdf7'); glow.addColorStop(1,'#fffdf7');
    c.fillStyle=glow; c.fillRect(0,0,1000,1413);
    c.globalAlpha=1;
    // 原件的两幅小画留白很多，正片叠底让纸色连续。镜头始终跟着打开的袋子。
    c.save();
    c.beginPath(); c.rect(563,0,437,320); c.clip();
    c.globalCompositeOperation='multiply';
    c.globalAlpha=1-ease(.17,.48,z);
    c.drawImage(ink,0,0,235,241,573-370*z,6,290,297);
    c.globalAlpha=sun;
    c.drawImage(ink,235,0,263,229,990-273*z,53,277,241);
    c.restore();
    c.save(); c.globalAlpha=1-ease(.08,.42,z);
    c.fillStyle='#fff';
    for(let i=0;i<71;i++) {
      const x=578+i*139%437+11*sin(t*.7+i), y=(i*57+t*(22+i%17))%293;
      c.beginPath();c.arc(x,y,1.3+i%3,0,PI*2);c.fill();
    }
    c.restore();
    // 随读到装箱时才看到冰，手动观察可在两端任意比较。
    const packed=manual ? 1 : ease(art.mail-.6,art.mail+.45,time);
    if(packed) parcel(c,t,z,887-z*185,219-59*sin(PI*z),packed*(.81+.22*sin(PI*z)));
    c.save();
    c.beginPath(); c.rect(0,1154,1000,260); c.clip();
    const sea=c.createLinearGradient(0,1181,0,1382);
    sea.addColorStop(0,'#87cfde00'); sea.addColorStop(1,'#7cbccc');
    c.fillStyle=sea; c.fillRect(0,1181,1000,240);
    for(let i=0;i<52;i++) {
      const y=1246+(i*37%157), X=(i*89.91+3*t*(2+i%3))%1130-65;
      c.fillStyle='#ffffff9e'; c.beginPath(); c.ellipse(X,y,8+(i%7)*5,1.7,0,0,PI*2); c.fill();
    }
    // 页脚另画低矮的浮冰和海岸，保留左侧注脚，船和飞机在两地之间移动。
    c.save();
    c.translate(-z*146,0);
    fill(c,'M320 1236L412 1207L436 1212L492 1177L538 1183L596 1229Z','#c2dce6');
    fill(c,'M320 1236L412 1207L436 1212L492 1177L538 1183L498 1189L469 1217L404 1215Z','#fff');
    c.restore();
    c.save();
    c.translate(95*(1-z),0);
    fill(c,'M770 1246Q846 1224 878 1207Q906 1183 943 1197Q991 1174 1100 1205V1246Z','#97b994');
    fill(c,'M726 1254Q822 1230 906 1227L1030 1228V1254Z','#eedaa5');
    c.restore();
    fill(c,'M0 1322L91 1306L216 1323L338 1290L421 1316L519 1299L641 1349V1420H0Z','#e6f4fa','#b5d3e2');
    fill(c,'M0 1322L91 1306L216 1323L338 1290L421 1316L351 1309L287 1335L96 1319Z','#fff');
    if (manual || time>=art.ship) {
      const returning=!manual && time>=art.back;
      const onShip=manual ? z<.41 : time<art.plane || (returning && z<.42);
      if(returning){c.translate(2*(512+z*367),0); c.scale(-1,1);}
      transport(c,z,onShip,t);
    }
    c.restore();
  };
}
