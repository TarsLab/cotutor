/**
 * 园地七《夜宿山寺》。松树、云山、山寺从页首的原画分开，越过檐角时星空才展开。
 * 正文和下方写话共用一张纸，画面在“写话”上方收边，字和拼音由舞台另印。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, {renderer:'temple'}>['art'];
type Pen = CanvasRenderingContext2D;
const { PI, sin } = Math;

// 轮廓上方沿两层瓦檐逐段取点，山脚和松针用原件的淡墨边缘。
function temple(ink: HTMLImageElement) {
  const p=layer(350,460);
  p.translate(-393,-160);
  p.clip(new Path2D('M393 526 Q469 440 486 388 L540 359 L598 366 L598 330 L558 327 Q545 311 557 300 L564 310 Q593 308 611 288 L614 267 L628 263 L642 268 L642 232 L606 224 L612 205 L619 212 Q649 207 666 187 L670 172 L677 180 L698 181 L705 170 L711 185 L743 207 V610 Q555 610 393 526Z'));
  p.drawImage(ink,0,0);
  const edge=p.createLinearGradient(418,414,518,446);
  edge.addColorStop(0,'#0000'); edge.addColorStop(1,'#000');
  p.globalCompositeOperation='destination-in'; p.fillStyle=edge;
  p.fillRect(393,160,350,460);
  // 山脚与原画的天空连在一起，柔化裁线，瓦檐与窗框仍保持实边。
  const base=p.createLinearGradient(0,480,0,590);
  base.addColorStop(0,'#000'); base.addColorStop(1,'#0000');
  p.fillStyle=base; p.fillRect(393,160,350,460);
  const slope=p.createLinearGradient(0,357,0,392);
  slope.addColorStop(0,'#0000'); slope.addColorStop(1,'#000');
  p.fillStyle=slope;
  p.beginPath(); p.rect(393,339,205,120); p.clip();
  p.fillRect(393,160,350,460);
  return p.canvas;
}

function mountains(ink: HTMLImageElement) {
  const p=layer(350,177);
  p.drawImage(ink,59,354,350,177,0,0,350,177);
  p.globalCompositeOperation='destination-in';
  for (const [x,y] of [[350,0],[0,177]]) {
    const g=p.createLinearGradient(0,0,x,y);
    g.addColorStop(0,'#0000'); g.addColorStop(.26,'#000');
    g.addColorStop(.7,'#000'); g.addColorStop(1,'#0000');
    p.fillStyle=g; p.fillRect(0,0,350,177);
  }
  return p.canvas;
}

function pine(ink: HTMLImageElement) {
  const p=layer(565,269);
  p.drawImage(ink,0,530,565,269,0,0,565,269);
  p.globalCompositeOperation='destination-in';
  const g=p.createLinearGradient(0,0,0,65);
  g.addColorStop(0,'#0000'); g.addColorStop(1,'#000');
  p.fillStyle=g; p.fillRect(0,0,565,269);
  return p.canvas;
}

function star(p: Pen, x: number, y: number, size: number, glow: number) {
  p.save();
  p.translate(x,y); p.scale(size,size);
  const light=p.createRadialGradient(0,0,.5,0,0,9);
  light.addColorStop(0,'#fffee3'); light.addColorStop(.17,'#ffedb979');
  light.addColorStop(1,'#fff7d500');
  p.globalAlpha=glow;
  p.fillStyle=light; p.fillRect(-9,-9,18,18);
  p.fillStyle='#fffce1'; p.fill(new Path2D('M0 -5Q.25 -.3 3.6 0Q.25 .3 0 5Q-.25 .3 -3.6 0Q-.25 -.3 0 -5'));
  p.restore();
}

function sky(p: Pen, ink: HTMLImageElement, t: number, z: number, reach: number, count: number) {
  // 月光留在诗句一侧。升高时天顶转深，原件蓝色纸纹一直透出来。
  const g=p.createRadialGradient(394,474,58,403,410,609);
  g.addColorStop(0,'#fbfaf8'); g.addColorStop(.33,'#e9f5fa'); g.addColorStop(.58,'#bbd8e9');
  g.addColorStop(.82,'#5880ac'); g.addColorStop(1,'#203e69');
  p.fillStyle='#f7fcff'; p.fillRect(0,0,1000,705);
  p.globalAlpha=.24+.76*reach;
  p.fillStyle=g; p.fillRect(0,0,1000,705);
  p.globalCompositeOperation='multiply'; p.globalAlpha=.78;
  p.drawImage(ink,0,0,550,358,-56+26*z,-120+98*z,1164,892);
  p.globalCompositeOperation='source-over';
  for (let i=0;i<count;i++) {
    const depth=(i*79%101)/101;
    const x=500+((i*567.124%1080)-540)*(1+.095*z*depth)-32*z;
    const y=((i*119.438+z*(150+113*depth))%742)-20;
    const light=(.69+.31*sin(t*(.37+depth)+i*43))*(.44+.56*reach);
    p.globalAlpha=light;
    p.fillStyle='#ffffed';
    p.beginPath(); p.arc(x,y,.55+depth*1.66,0,PI*2); p.fill();
    if (i%13===2) star(p,x,y,.73+depth*1.02,light);
  }
  p.globalAlpha=1;
  // 伸手可及的一颗星靠近翘起的檐角，静下来时缓缓明灭。
  star(p,826-91*reach,39+247*reach,1.6+4.4*reach,.87+.12*sin(t*1.8));
}

export function createTemplePainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  canvas.width=1250; canvas.height=1766;
  const p=canvas.getContext('2d')!;
  p.scale(1.25,1.25);
  const hall=temple(ink), ridges=mountains(ink), needles=pine(ink);
  const fade=p.createLinearGradient(0,597,0,702);
  fade.addColorStop(0,'#ffffff00'); fade.addColorStop(1,'#fff');
  return (_time:number,t:number,z:number) => {
    const approach=ease(0,art.rise,z), reach=ease(art.rise*.6,1,z);
    sky(p,ink,t,z,reach,art.stars);
    p.save();
    p.globalCompositeOperation='multiply';
    // 远岭移得最慢。雾中的山脚取原画，不在正文后叠白色衬纸。
    p.globalAlpha=.83;
    p.drawImage(ridges,56-83*z+7*sin(t*.1),345+242*z,680+169*z,297);
    p.restore();
    // 视点先靠近，再从树梢升至檐上。檐角、上层窗棂和楼下松树有不同的进深。
    const scale=1.17+1.01*approach+1.65*reach;
    p.save();
    p.translate(852-88*approach+55*reach,186-84*approach+416*reach);
    p.scale(scale,scale);
    p.translate(-621,-176);
    p.drawImage(hall,393,160);
    p.save();
    p.globalCompositeOperation='screen';
    p.globalAlpha=.48+.037*sin(t*2);
    const warm=p.createRadialGradient(672,252,2,672,252,48);
    warm.addColorStop(0,'#ffc76c'); warm.addColorStop(1,'#eb8e4600');
    p.fillStyle=warm; p.fillRect(623,210,107,93);
    p.fillStyle='#ffc470';
    for (let i=0;i<4;i++) for (let j=0;j<5;j++) p.fillRect(650+i*21,240+5.2*j,8,2.3);
    p.restore(); p.restore();
    p.save();
    p.globalCompositeOperation='multiply';
    p.drawImage(needles,-154-538*z,426+427*z,474+467*z,272+230*z);
    p.restore();
    p.fillStyle=fade; p.fillRect(0,597,1000,108);
  };
}
