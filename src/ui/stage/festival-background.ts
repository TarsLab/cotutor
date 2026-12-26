/**
 * 《难忘的泼水节》三页。第一页沿江看凤凰花和龙船，第二页把银碗对准原图，水珠落到第三页。
 * 原画人物全程固定，水花避开人脸。读到祝福才出现两边相向的水弧，末页生字表保持原纸。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign,{renderer:'festival'}>['art'];
type Pen = CanvasRenderingContext2D;
const {sin,cos,PI}=Math;
const red=['#c83521','#e84b24','#fd6523','#e23514','#fb7b24'];

function dot(c:Pen,x:number,y:number,w:number,h:number,a:number,fill:string){
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,a,0,PI*2);c.fill();
}

function floret(c:Pen,x:number,y:number,s:number,a:number) {
  c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);
  for(let j=0;j<5;j++){
    c.rotate(PI*2/5);
    c.fillStyle=j===2?'#ffad49':red[j];
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-3,-15,-22,-16,-10,-31);
    c.quadraticCurveTo(-7,-37,0,-34);c.bezierCurveTo(19,-40,17,-18,7,-14);c.closePath();c.fill();
    c.strokeStyle=j===2?'#bd3721':'#fcaa49';c.lineWidth=1.35;
    for (let k=-1;k<=1;k++){
      c.beginPath();c.moveTo(0,-2);c.quadraticCurveTo(3*k,-12,k*6,-25);c.stroke();
    }
  }
  for(let j=0;j<6;j++){
    c.strokeStyle='#941f12';c.lineWidth=.82;
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(j*4-7,5,j*5-17,14+j*2);c.stroke();
    dot(c,j*5-17,14+j*2,1.5,2,0,'#ffdf67');
  }
  c.restore();
}

// 细小的对生羽状复叶和五瓣花只绘一次，镜头经过时以不同的速度离开纸边。
function branch(){
  const p=layer(372,330);
  p.lineCap='round';p.strokeStyle='#794d2f';p.lineWidth=7;
  p.beginPath();p.moveTo(0,52);p.quadraticCurveTo(118,48,313,148);p.stroke();
  for (let i=0;i<9;i++){
    p.save();p.translate(35+i*26,57+i*8);p.rotate(i%2?1.41-i*.06:-.81+i*.06);
    p.strokeStyle='#698433';p.lineWidth=1.8;
    p.beginPath();p.moveTo(0,0);p.quadraticCurveTo(65,-5,130,24);p.stroke();
    for(let j=0;j<16;j++){
      const u=j/16,x=u*130,y=34*u*u-10*u;
      for (const sign of [-1,1]){
        const r=5+8*sin(u*PI),a=sign*.86+u*.46;
        dot(p,x+r*cos(a),y+r*sin(a),r,3.8,a,['#497844','#669535','#74aa4d','#377749'][j%4]);
      }
    }
    p.restore();
  }
  for(let i=0;i<23;i++){
    const x=50+251*(i*.618%1),y=43+x*.32+37*sin(i*23);
    floret(p,x,y,.52+.36*sin(i*4+.39)**2,i);
  }
  return p.canvas;
}

function dragon(c:Pen,x:number,y:number,scale:number,t:number){
  c.save();c.translate(x,y+1.6*sin(t*2));c.scale(scale,scale);
  for(let i=0;i<8;i++)dot(c,-12-i*10,4+i*3,108-i*5,.9,.01*sin(i+t),'#fffceb');
  c.fillStyle='#8e331b';
  c.beginPath();c.moveTo(-144,-31);c.quadraticCurveTo(-70,-9,100,-21);
  c.lineTo(121,-38);c.quadraticCurveTo(106,-9,80,0);c.lineTo(-75,0);c.quadraticCurveTo(-108,0,-144,-31);c.fill();
  c.fillStyle='#f6bd39';c.fillRect(-95,-14,188,5);
  c.fillStyle='#21746d';c.fillRect(-85,-8,172,4);
  for(let j=0;j<9;j++) {
    const x=j*20-86,d=sin(t*3.5)*5;
    c.fillStyle=j%2?'#d54324':'#006a68';
    c.beginPath();c.moveTo(x-6,-17);c.lineTo(x+d,-33);c.lineTo(x+7+d,-32);c.lineTo(x+9,-17);c.fill();
    dot(c,x+d+3,-35,4.6,5,0,'#503426');
    c.strokeStyle='#714533';c.lineWidth=2;
    c.beginPath();c.moveTo(x+5+d,-27);c.lineTo(x+9+d*3,4);c.stroke();
    dot(c,x+9+d*3,4,3.2,6,-d*.07,'#aa5628');
  }
  c.fillStyle='#de4025';c.beginPath();c.moveTo(85,-13);c.lineTo(91,-52);c.lineTo(111,-41);
  c.lineTo(141,-39);c.lineTo(141,-30);c.lineTo(109,-29);c.lineTo(111,-17);c.closePath();c.fill();
  c.strokeStyle='#da8d15';c.lineWidth=4;
  c.beginPath();c.moveTo(110,-43);c.lineTo(95,-57);c.lineTo(89,-66);c.stroke();
  dot(c,113,-39,5,5,0,'#ffed93');dot(c,115,-39,2.4,3,0,'#262539');
  c.restore();
}

function drop(c:Pen,x:number,y:number,size:number,angle:number) {
  dot(c,x,y,size,size*1.45,angle,'#2188bdb8');
  dot(c,x-.5,y-1,size*.8,size*1.2,angle,'#7bd8ee');
  dot(c,x-size*.3,y-size*.63,size*.41,size*.52,angle,'#fff');
}

// 一捧水散开后沿各自的抛物线下落。液滴落地后才画水晕，暂停朗读时水仍流动。
function spray(c:Pen,x:number,y:number,sign:number,t:number,size:number,weight:number){
  if(weight<=0)return;
  c.save();c.translate(x,y);c.scale(sign*size,size);
  const phase=t%3.55;
  for(let i=0;i<68;i++){
    const a=phase-.27*(i*.533%1),d=1.05+.55*(i*.317%1);
    if(a<0||a>d+.78)continue;
    const u=Math.min(1,a/d),run=110+203*(i*.618%1),h=39+104*(i*.37%1);
    const xx=u*run,yy=138*u-4*u*(1-u)*h;
    c.globalAlpha=weight*ease(0,.146,a)*ease(d+.77,d,a);
    if(a>d){
      if(i%7===0){
        c.strokeStyle='#469eba';c.lineWidth=1.5;c.beginPath();
        c.ellipse(xx,yy,(a-d)*43+1,(a-d)*7+1,0,0,2*PI);c.stroke();
      }
    } else drop(c,xx,yy,1.5+3.6*(i*.761%1),Math.atan2(-run,138-4*h*(1-2*u)));
  }
  c.restore();
}

export function createFestivalPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art,sheet:number) {
  canvas.width=1250;canvas.height=1766;
  const c=canvas.getContext('2d')!,bough=branch();
  c.scale(1.25,1.25);
  return (time:number,t:number,z:number,manual:boolean)=>{
    const cue=manual&&time<1?1+(art.splash+7)*z:time;
    const open=ease(art.petals-1,art.petals+1,cue);
    const boats=ease(art.boats-1.2,art.boats+.5,cue);
    const wet=ease(art.bowl-1,art.splash+.23,cue);
    const water=manual?ease(.49,.94,z):wet;
    const base=c.createLinearGradient(0,0,0,sheet===2?432:1413);
    base.addColorStop(0,'#fef8e9');base.addColorStop(.29,'#fffdf3');
    base.addColorStop(1,'#d5f3ef');c.fillStyle=base;c.fillRect(0,0,1000,1414);
    if(sheet===0){
      c.save();
      const y=1181;
      const river=c.createLinearGradient(0,y-110,0,1370);
      river.addColorStop(0,'#9bdbc800');river.addColorStop(.46,'#a1dcd9');river.addColorStop(1,'#5db2bd');
      c.fillStyle=river;c.fillRect(0,y-110,1000,325);
      for(let i=0;i<79;i++) {
        const x=((i*131-43*z+t*6)%1080+1080)%1080-40;
        dot(c,x,y+((i*31)%188),10+i%21,1+.6*cos(i+t),0,'#ffffec85');
      }
      // 第一条船在正文与注释之间，第二条船也要避开脚注和左下角的页码。
      c.globalAlpha=.31+.68*boats;
      dragon(c,133+((t*9+96*z)%733),1233,.64,t);
      c.globalAlpha=.64+.36*boats;
      dragon(c,276+((t*14+400*z+10)%610),1338,.78,t);
      c.restore();
      c.save();
      c.translate(-76-103*z,28+4*sin(.73*t));c.rotate(.21+.013*sin(t));c.drawImage(bough,0,0,310,245);
      c.restore();
      c.save();c.translate(1109+95*z,27+5*sin(.85*t));c.scale(-.86,.74);c.rotate(.19);c.drawImage(bough,0,0);c.restore();
      for(let i=0;i<28;i++){
        const u=(i*.618+1)%1;
        dot(c,u*1000,1365-10*sin(i),7+5*sin(i)**2,4,i+t*.014,red[i%5]);
      }
    } else if(sheet===1) {
      // 原画和银碗共用 PDF 图框，拉杆不会改变画中的人物。
      c.drawImage(ink,130.4,579.3,782.6,672.7);
      const silver=ease(art.bowl-.7,art.bowl+.47,cue);
      c.save();c.globalAlpha=.28+.62*silver;
      dot(c,373,906,48+5*z,6+sin(t*2),0,'#a8e3eb');
      dot(c,370+13*sin(t),904,21,2.3,0,'#ffffff');
      c.restore();
      spray(c,354,892,-1,t,.83+.16*z,water);
      spray(c,901,1005,-1,t+1.72,.73+.28*z,water*ease(art.splash+1,art.splash+3,cue));
      c.drawImage(bough,-164-38*z,1234,320,240);
      c.save();c.translate(1179+48*z,1241);c.scale(-1,1);c.drawImage(bough,0,0,360,245);c.restore();
    } else {
      // 末页的文字在左侧更靠近纸边，限制横向射程，保留水滴的高度。
      c.save();c.scale(.39,1);
      spray(c,6,285,1,t,.71+.23*z,.48+.5*z);
      c.restore();
      c.save();c.translate(1000,0);c.scale(.56,1);
      spray(c,3,278,-1,t+1.7,.7+.29*z,.46+.5*z);
      c.restore();
      c.drawImage(bough,-102-z*133,-81,329,229);
      c.save();c.translate(1114+z*151,-88);c.scale(-1,1);c.drawImage(bough,0,0,320,236);c.restore();
    }
    const bottom=sheet===2?428:1334;
    for(let i=0;i<36;i++){
      const u=(i*.7121+t*(.047+.002*(i%8)))%1;
      const x=20+25*(.5+.5*sin(i*5.8+u*6))+14*cos(i+t*.77)+9*z;
      const y=bottom*u;
      c.save();
      c.globalAlpha=(sheet===0?.41+open*.47:.59)*ease(0,.08,u)*ease(1,.92,u)*(x>79?.3:1);
      dot(c,i%2?x:1000-x,y,4+(i%5)+4*z,2+2*cos(t+i)**2,t*1.76+i,red[i%5]);c.restore();
    }
  };
}
