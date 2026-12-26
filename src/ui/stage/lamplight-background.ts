/**
 * 《八角楼上》的两张原页。原画的印刷位置不变，窗外的山林、灯捻和纸上的光各自变化。
 * 原录音在“更亮”一句中间翻页，续页用同一盏灯的特写衔接，写字格从下方露出原纸。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';

type Art = Extract<LandscapeDesign,{ renderer:'lamplight' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

function glow(c:Pen,x:number,y:number,r:number,color:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(1,'rgba(255,207,114,0)');
  c.fillStyle=g;
  c.fillRect(x-r,y-r,2*r,2*r);
}

// 火苗从灯芯根部向上收尖。两层不同相位的火舌和纸面反光共用亮度。
function flame(c:Pen,x:number,y:number,t:number,power:number,scale:number) {
  c.save();
  c.translate(x,y);
  c.scale(scale,scale);
  c.globalAlpha=ease(.01,.17,power);
  glow(c,0,-11,64+54*power,'rgba(255,173,32,.86)');
  const bend = 7+sin(t*2.7)+2.3*sin(7*t), h=(14+17*power)*(1+.042*sin(8*t));
  c.fillStyle='#ef6419';
  c.beginPath();c.moveTo(0,0);
  c.bezierCurveTo(-11,-7,-3,-.59*h,bend,-h);
  c.bezierCurveTo(bend-2,-.62*h,13,-7,0,0);c.fill();
  c.fillStyle='#ffe380';
  c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(-7,-6,bend*.63,-h*.82);
  c.quadraticCurveTo(8,-2,-1,0);c.fill();
  c.fillStyle='#fffce6';c.beginPath();c.ellipse(0,-5,2.8,6,.25,0,PI*2);c.fill();
  c.restore();
}

function ridge(c:Pen,y:number,parallax:number,shade:CanvasGradient) {
  c.fillStyle=shade;
  c.beginPath();c.moveTo(0,752);
  for(let x=0;x<=1000;x+=4) {
    const u=x+parallax;
    c.lineTo(x,y+54*sin(.013*u)+23*cos(.033*u)+6*cos(.13*u)+2*cos(u));
  }
  c.lineTo(1000,750); c.fill();
}

// 只把暗色放在原画两侧。随视点向灯下移，窗框遮过远岭，近松枝在框前掠过。
function dusk(c:Pen,t:number,z:number) {
  c.save();
  const mask=c.createLinearGradient(0,80,0,741);
  mask.addColorStop(0,'#f1eedf00');mask.addColorStop(.27,'#555e8044');
  mask.addColorStop(.75,'#54637d66');mask.addColorStop(1,'#f7efe200');
  c.fillStyle=mask; c.fillRect(0,80,1000,661);
  for (const side of [0,1]){
    c.save();
    if (side){c.translate(1000,0);c.scale(-1,1);}
    const w=side?196:243;
    const g=c.createRadialGradient(-30,443,40,-30,443,353);
    g.addColorStop(0,'rgba(24,43,72,'+(.49+.49*z)+')');
    g.addColorStop(.68,'rgba(46,69,98,'+(.37+.4*z)+')');g.addColorStop(1,'#31406500');
    c.save();c.scale(w/243,1);c.fillStyle=g;c.fillRect(0,87,340,671);c.restore();
    c.beginPath();c.rect(0,138,w,565);c.clip();
    c.globalAlpha=.63+.3*z;
    for(let i=0;i<35;i++){
      const x=(91*i+37*side)%227-12*z, y=220+(i*97)%206;
      c.fillStyle='rgba(255,248,204,'+(.63+.26*sin(t+i))+')';
      c.beginPath();c.arc(x,y,.75+(i%4)*.28,0,PI*2);c.fill();
    }
    const fall=c.createLinearGradient(0,400,0,700);
    fall.addColorStop(0,'#546882');fall.addColorStop(.57,'#243f59');fall.addColorStop(1,'#26446100');
    ridge(c,425,16*z+183*side,fall);
    ridge(c,506,50*z+288*side,fall);
    const beam=194-z*46;
    c.fillStyle='rgba(48,39,39,.75)';
    c.fillRect(beam,257,7,281);c.fillRect(beam+11,259,2,280);
    c.fillRect(0,493,beam+13,7);c.fillRect(0,503,beam+13,2);
    c.translate(-60-56*z,582);
    c.rotate(.014*sin(t*.73));
    c.strokeStyle='#223947';c.lineCap='round';
    for(let i=0;i<5;i++) {
      const ex=104+i*24,ey=-21-i*35+11*side;
      c.lineWidth=2+i*.35;
      c.beginPath();c.moveTo(0,17);c.quadraticCurveTo(48,ey*.48,ex,ey);c.stroke();
      for(let j=0;j<41;j++){
        const v=.3+.7*(j%12)/11;
        const a=-.85+(j%7)*.38+.09*sin(t+j+side);
        const x=ex*v,y=ey*v+4*sin(j);
        c.lineWidth=1.55;c.beginPath();c.moveTo(x,y);
        c.lineTo(x+18*cos(a),y-16*sin(a));c.stroke();
      }
    }
    c.restore();
  }
  c.restore();
}

function detail(c:Pen,t:number,light:number,z:number) {
  c.save();
  c.translate(42-4*z,252);
  c.scale(.54+.24*z,.54+.24*z);
  c.fillStyle='#504941';c.strokeStyle='#302f35';c.lineWidth=4;
  c.beginPath();c.moveTo(-40,25);c.lineTo(-24,41);c.lineTo(-24,104);
  c.quadraticCurveTo(-55,133,0,133);c.quadraticCurveTo(55,133,24,104);
  c.lineTo(24,41);c.lineTo(41,25);c.closePath();c.fill();c.stroke();
  c.beginPath();c.moveTo(-36,24);c.bezierCurveTo(-28,-128,1,-128,15,24);c.stroke();
  c.beginPath();c.ellipse(0,24,41,6,0,0,PI*2);c.fillStyle='#b69460';c.fill();c.stroke();
  c.strokeStyle='#debd8b';c.beginPath();c.moveTo(17,52);c.lineTo(17,99);c.stroke();
  flame(c,35,19,t,light,1.65);
  c.restore();
}

export function createLamplightPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art,sheet:number) {
  canvas.width=1250; canvas.height=1766;
  const c=canvas.getContext('2d')!;c.scale(1.25,1.25);
  return (time:number,t:number,z:number,manual:boolean)=>{
    const lit=manual ? ease(.075,.6,z) : ease(art.light-.65,art.light+.45,time);
    const raised=manual ? ease(.62,.97,z) : ease(art.wick+.37,art.bright+.12,time);
    const power=lit*(.49+.46*raised+.023*sin(t*5)+.014*sin(11*t));
    const paper=c.createLinearGradient(0,0,0,sheet?410:1360);
    paper.addColorStop(0,'#f7f4eb');paper.addColorStop(.32,'#e0e4ed');
    paper.addColorStop(.96,'#fffdf4');
    c.fillStyle=paper;c.fillRect(0,0,1000,1414);
    if(sheet) {
      glow(c,95,221,102+z*480,'rgba(255,208,112,'+(.42+power*.31)+')');
      detail(c,t,power,z);
      return;
    }
    dusk(c,t,z);
    c.save();
    c.translate(185.6,214.1);c.scale(1.368,1.369);
    c.drawImage(ink,0,0);
    // 给窗口加深蓝色的夜色。灯芯、灯盏和桌面都用印刷稿坐标定位。
    const n=c.createLinearGradient(0,0,221,0);
    n.addColorStop(0,'#23386400');
    n.addColorStop(.15,'rgba(11,30,62,'+(.31+.44*z)+')');
    n.addColorStop(1,'#23386400');
    c.fillStyle=n;c.fillRect(1,12,220,181);
    // 未点燃时用灯芯旁原画的纸色盖住印刷火苗。
    c.save();
    c.beginPath();c.ellipse(102,118,7.1,10.5,.47,0,PI*2);c.clip();
    c.drawImage(ink,110,79,23,28,92,103,23,28);
    c.fillRect(90,100,25,30);c.restore();
    c.fillStyle='#443637';c.fillRect(97.7,125,2.5,6);
    glow(c,102,121,67+131*power,'rgba(255,185,59,'+power*.48+')');
    glow(c,151,213,131,'rgba(255,221,128,'+power*.36+')');
    flame(c,99,127,t,power,.89);
    c.restore();
    glow(c,291,703,164+power*255,'rgba(255,212,134,'+power*.3+')');
  };
}
