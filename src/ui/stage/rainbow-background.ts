/**
 * 《彩虹》两张原页共用的入口。第一页沿桥面靠近，第二页交给秋千画笔。
 * 书中水壶和手画在一起，分开后以手为转轴，水滴起点跟着壶嘴走。镜子沿用同一握点。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { createRainbowSwing } from './rainbow-swing.ts';

type Pen = CanvasRenderingContext2D;
type Art = Extract<LandscapeDesign,{renderer:'rainbow'}>['art'];
const {sin, cos, PI}=Math;

// 原书把第一张插画水平翻转。按原图三倍描出孩子和壶，保留手和裙子的细小空隙。
function pieces(ink: HTMLImageElement) {
  function cut(path:string) {
    const c=layer(900,630);
    c.clip(new Path2D(path));
    c.drawImage(ink,45,455,300,210,0,0,900,630);
    return c.canvas;
  }
  const child=cut(`M395 138 Q429 56 501 54 C594 57 638 118 601 195 L593 209
    Q591 242 631 261 Q653 268 666 231 C699 238 697 300 625 275 L589 262
    L696 349 L720 377 L697 374 Q700 402 680 399 Q655 398 671 356
    Q609 325 578 299 L546 284 Q537 289 503 286 L502 310 Q518 318 562 303
    Q579 303 564 337 Q532 365 496 321 L486 319 Q480 349 450 356
    L427 495 L432 517 L445 531 L422 523 L406 548 L409 524 L381 547 L399 520
    L369 534 L388 515 L359 520 L404 502 Q399 440 411 355
    Q388 354 341 400 Q314 414 270 399 Q211 417 152 412 L149 397 L137 393
    L141 370 L151 370 L175 327 L112 308 L119 349 Q74 366 80 329 L86 279
    Q91 260 116 282 L164 289 Q171 229 209 268 L218 259
    Q210 149 306 144 Q370 125 395 138Z`);
  const can=cut(`M623 431 L622 400 Q624 386 669 381 L667 388 Q623 393 631 427
    L733 403 Q734 382 698 381 L698 374 Q741 374 742 402 L763 400 L790 429
    L805 425 L809 437 L797 442 L795 491 L705 526 L803 544 Q837 523 841 550
    Q838 588 797 580 L797 562 L627 557 Q551 448 623 431Z`);
  // 山坡只取树梢以下。把纸上的绿洗进山脊，蓝色雨点交给洒水画笔。
  const hill=layer(266,61);
  hill.drawImage(ink,449,724,266,61,0,0,266,61);
  const pixels=hill.getImageData(0,0,266,61),p=pixels.data;
  for(let i=0;i<p.length;i+=4) {
    const x=i/4%266;
    p[i+3]*=ease(21,55,p[i+1]-p[i+2])*ease(218,183,p[i+1])*ease(0,23,x)*ease(266,237,x);
    if(Math.floor(i/1064)>19+x*.21) p[i+3]=255*ease(0,23,x)*ease(266,237,x);
  }
  hill.putImageData(pixels,0,0);
  const cloud=layer(427,199);
  cloud.drawImage(ink,317,506,427,199,0,0,427,199);
  const wash=cloud.getImageData(0,0,427,199),a=wash.data;
  for(let i=0;i<a.length;i+=4) {
    const x=(i/4)%427,y=Math.floor(i/1708);
    a[i+3]*=ease(0,62,x)*ease(427,310,x)*ease(199,136,y)*ease(238,254,a[i]);
  }
  cloud.putImageData(wash,0,0);
  return {child,can,hill:hill.canvas,cloud:cloud.canvas};
}

function glow(c:Pen,x:number,y:number,r:number,color:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g; c.fillRect(x-r,y-r,2*r,2*r);
}

function sparkle(c:Pen,x:number,y:number,r:number) {
  c.beginPath();
  c.moveTo(x,y-1.5*r);
  c.quadraticCurveTo(x,y,x+r,y); c.quadraticCurveTo(x,y,x,y+1.5*r);
  c.quadraticCurveTo(x,y,x-r,y); c.quadraticCurveTo(x,y,x,y-1.5*r);
  c.fillStyle='#fffef0'; c.fill();
}

function mirror(c:Pen,moon:number,t:number) {
  const x=-63+6*moon, y=27-39*moon, r=36+17*moon;
  c.save();
  c.globalAlpha*=1-moon;
  c.beginPath(); c.moveTo(7,-2); c.lineTo(x,y);
  c.strokeStyle='#b87a42';c.lineWidth=11;c.lineCap='round';c.stroke();
  c.strokeStyle='#ffdd92';c.lineWidth=7;c.stroke();
  c.restore();
  c.translate(x,y);
  glow(c,0,0,r*(1.4+moon),'#fff8ad');
  const glass=c.createLinearGradient(-r,-r,r,r);
  ['#f2faff','#77bbd5','#f8feff','#90d6ea','#cfeff5'].forEach((v,i)=>glass.addColorStop(.25*i,v));
  c.beginPath(); c.arc(0,0,r,0,2*PI);
  c.fillStyle=glass;c.fill();c.lineWidth=7;c.strokeStyle='#da9555';c.stroke();
  c.lineWidth=4;c.strokeStyle='#ffe6a8';c.stroke();
  c.save();
  c.globalAlpha*=moon;
  const light=c.createRadialGradient(-10,-14,1,0,0,r+5);
  light.addColorStop(0,'#fffdf1');light.addColorStop(.86,'#ffef9c');light.addColorStop(1,'#ffe384');
  c.beginPath();c.arc(0,0,r+4,0,2*PI);c.fillStyle=light;c.fill();
  c.restore();
  sparkle(c,-.62*r,-.64*r,9+4*sin(t*3));
}

function spray(c:Pen,x:number,y:number,t:number,s:number,flow:number) {
  for(let i=0;i<72;i++){
    const u=(t*1.14+i*.618)%1;
    const dx=(22+41*(1+cos(i*1.9)))*s, dy=25*s;
    const px=x-dx*u, py=y+dy*u+342*u*u;
    const size=(2.2+1.1*sin(i))*s;
    c.globalAlpha=flow*ease(1,.68,u)*.94;
    c.beginPath();
    c.ellipse(px,py,size,size*2.05,Math.atan2(dx,dy+684*u),0,2*PI);
    c.fillStyle=i%3?'#50bdd5':'#83dae9';c.fill();
    c.beginPath();c.arc(px-.8,py-.9,size*.31,0,2*PI);c.fillStyle='#e6ffff';c.fill();
  }
  c.globalAlpha=1;
}

export function createRainbowPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art,page:number) {
  canvas.width=1250;canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  if(page) {
    c.beginPath();c.rect(0,0,1000,524);c.clip();
    return createRainbowSwing(c,ink,art);
  }
  const {child,can,hill,cloud}=pieces(ink);
  const blue=c.createLinearGradient(0,878,0,1413);
  blue.addColorStop(0,'#69c3f600');blue.addColorStop(.63,'#69c3f67d');blue.addColorStop(1,'#ddeda8bc');
  const sky=c.createLinearGradient(0,515,0,1413);
  sky.addColorStop(0,'#91aef000');sky.addColorStop(.55,'#738cce78');sky.addColorStop(1,'#6287cebd');
  const colors=['#f58486','#ffaa67','#ffe075','#9bd868','#62d7c7','#74b5ed','#ab90db'];
  return (time:number,t:number,z:number,manual:boolean)=>{
    // 未开始朗读就横滑也能试两个想象。朗读中只由句子换道具，拖远仍能看洒水。
    const preview=manual && time<1;
    const glass=preview?ease(.73,.82,z):ease(art.mirror-1,art.mirror+.2,time);
    const moon=preview?ease(.85,.99,z):ease(art.moon-.24,art.moon+.89,time);
    const water=preview?ease(.23,.47,z)*(1-glass):ease(art.water-.25,art.water+.26,time)*ease(art.mirror-1.56,art.mirror-2.43,time);
    c.fillStyle='#fff';c.fillRect(0,0,1000,1413);
    c.drawImage(ink,0,785,746,500,-253+84*sin(t*.072)+50*z,-116+89*z,1550,1530);
    // 云底从晴蓝过渡到月色，远处的云比桥下的云移动得慢。
    c.fillStyle=blue;c.fillRect(0,878,1000,535);
    c.globalAlpha=moon;c.fillStyle=sky;c.fillRect(0,0,1000,1413);
    if(moon) for(let i=0;i<44;i++) sparkle(c,(i*343+41*z)%1000,693+i*277%678,3+3*sin(t+i));
    c.globalAlpha=.84-.53*moon;
    c.drawImage(cloud,75-175*z+64*sin(.132*t),1004+84*z,980,429);
    c.drawImage(cloud,-240+130*z+56*sin(.185*t),1104+24*z,890,405);
    c.globalAlpha=1;
    // 地平线慢慢下移，脚下的坡地较快退出。页脚出处始终落在两道山脊上方。
    const horizon=1256+38*z;
    c.drawImage(hill,-178+59*z,horizon,1062,240);
    c.fillStyle='#d6ea9c';
    c.beginPath();c.moveTo(-20,horizon+73);
    c.quadraticCurveTo(258,horizon+99,516,horizon+197);
    c.lineTo(-20,1510);c.fill();
    c.save();
    c.translate(1150-78*z,1260+122*z); c.scale(-1,1);
    c.drawImage(hill,0,0,1004,238);
    c.restore();

    // 离桥越近，拱顶越靠左。右侧朝读者展开，每一条色带和手掌使用同一组桥面坐标。
    const top=(x:number)=>968+28*z+(.00088-.00058*z)*(x-460+88*z)**2;
    const width=(x:number)=>56+z*(50+227*(x/1000)**2);
    const edge=(x:number,i:number)=>top(x)+width(x)*i/7;
    c.save();
    c.globalAlpha=.64+.36*ease(1.45,2.6,time);
    if(preview)c.globalAlpha=1;
    c.beginPath();c.moveTo(-25,top(-25));
    for(let x=0;x<=1025;x+=25)c.lineTo(x,top(x));
    for(let x=1025;x>=-25;x-=25)c.lineTo(x,edge(x,7));
    c.clip();
    for(let i=0;i<7;i++) {
      c.beginPath();c.moveTo(-25,edge(-25,i));
      for(let x=0;x<=1025;x+=25)c.lineTo(x,edge(x,i));
      for(let x=1025;x>=-25;x-=25)c.lineTo(x,edge(x,i+1)+1.4);
      c.fillStyle=colors[i];c.fill();
    }
    // 笔触在色带交界处互相渗开。
    c.globalAlpha=.23;
    for(let i=1;i<7;i++) for(let j=-2;j<3;j++) {
      c.beginPath();
      for(let x=-25;x<=1025;x+=15)c.lineTo(x,edge(x,i)+j*1.26+.9*sin(.15*x+i+j));
      c.lineWidth=2.3; c.strokeStyle=colors[j>0?i-1:i];c.stroke();
    }
    c.globalAlpha=.25;
    c.drawImage(ink,0,785,746,185,0,892,1000,521);
    c.restore();

    const s=.54+1.04*z,x=646-33*z,y=edge(x,4.73)+2*sin(t*1.9);
    const tilt=-.82+.94*water+.035*sin(t*2.3);
    c.save();c.translate(x,y);c.scale(s,s);
    if(glass<1){
      c.save();c.globalAlpha=1-glass;c.rotate(tilt);
      c.scale(-1,1);c.drawImage(can,-228,-128,300,210);
      c.restore();
    }
    if(glass>0) {c.save();c.globalAlpha=glass;mirror(c,moon,t);c.restore();}
    c.scale(-1,1);
    c.drawImage(child,-228,-128,300,210);
    c.restore();
    if(water) spray(c,x-s*(46*cos(tilt)+58*sin(tilt)),y+s*(58*cos(tilt)-46*sin(tilt)),t,s,water);
  };
}
