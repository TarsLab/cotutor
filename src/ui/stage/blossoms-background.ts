/**
 * 园地《十二月花名歌》。沿原书花环从山茶走到寒梅。原图里有的花仅十几像素，
 * 近看时按各自的瓣数、瓣纹和花蕊补画花冠。远景与近枝沿用原画，书页文字另画。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer:'blossoms' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, abs, PI } = Math;

// 花瓣从根部到边缘的三层颜色。
const tint = [
  ['#aa1240','#e22663','#ff86a4'], ['#e56909','#ffc620','#fff783'],
  ['#ae275f','#f98bb1','#fff6fb'], ['#8e1633','#e82343','#ff9991'],
  ['#a8190b','#ee3910','#ff8252'], ['#f8e5a6','#fffdf9','#ef70aa'],
  ['#8bc7be','#edfcfa','#ffffff'], ['#cc6109','#ffba15','#fff87c'],
  ['#b53c07','#ffad0a','#fff797'], ['#981336','#e75b99','#ffdfeb'],
  ['#efc275','#fffdee','#ffffff'], ['#a5132b','#d5203b','#fb6554'],
];
const ruffle='M0 1C-30 -14 -45 -40 -27 -46Q-36 -59 -16 -58Q-6 -71 4 -62Q11 -74 23 -60Q42 -65 33 -43C43 -28 22 -15 0 1';
const pointed='M0 1Q-27 -30 -12 -48Q-5 -57 0 -70C11 -51 37 -30 0 1';
const round='M0 1C-44 -42 -18 -74 0 -61C23 -73 44 -35 0 1';
const spoon='M0 1C-22 -23 -28 -64 -6 -64Q11 -71 21 -54C28 -35 13 -19 0 1';
const edges=[ruffle,round,pointed,spoon,'M0 1C-8 -16 -20 -58 -5 -65Q5 -62 9 -66C19 -58 8 -21 0 1'];

function oval(c:Pen,x:number,y:number,w:number,h:number,fill:string) {
  c.fillStyle=fill; c.beginPath(); c.ellipse(x,y,w,h,0,0,2*PI); c.fill();
}

function floret(c:Pen, id:number, open:number) {
  const [base,mid,tip]=tint[id];
  const color=c.createLinearGradient(0,0,0,-66);
  color.addColorStop(0,base); color.addColorStop(.55,mid); color.addColorStop(1,tip);
  // 外瓣先展开。内瓣更短，仍向蕊心内扣。
  function whorl(count:number,edge:number,length:number,width:number,start:number,inner=0) {
    const amount=ease(.04*inner,.86+.045*inner,open);
    for(let n=0;n<count;n++) {
      const a=n*2*PI/count+start+.061*sin(n*2.5+inner);
      c.save();
      c.rotate(a); c.translate(0,-2);
      c.scale(width*(.9+.084*cos(n*3))*(.6+.4*amount),length*(.94+.08*sin(n*7+1))*(.33+.67*amount));
      const path=new Path2D(edges[edge]);
      c.fillStyle=color; c.fill(path);
      c.strokeStyle=(id===6||id===10?'#997169':base)+'9c';
      c.lineWidth=.85; c.stroke(path);
      c.clip(path);
      c.lineCap='round'; c.lineWidth=.77;
      for(let k=-4;k<=4;k++){
        c.beginPath(); c.moveTo(0,-4);
        c.quadraticCurveTo(k*1.6,-21,k*5+sin(n+k)*3,-51+11*sin(n*.71+k));
        c.strokeStyle=k%2 ? base+'37' : '#ffffff42'; c.stroke();
      }
      c.restore();
    }
  }
  if(id===0 || id===3 || id===9) {
    whorl(8,0,1.11,.82,.2);
    whorl(7,0,.87,.74,.52,1);
    if(id!==9) whorl(6,0,.61,.6,.06,2);
    if(id===3) whorl(5,0,.4,.4,.39,3);
  } else if(id===5) {
    whorl(10,2,1.33,1.18,0);
    whorl(8,2,1,1.15,.35,1);
    whorl(6,2,.73,.96,0,2);
  } else if(id===8) {
    for(let k=0;k<5;k++) whorl(21-2*k,4,1.2-k*.19,1.13-.15*k,k*.55,k);
  } else if(id===6) {
    whorl(7,3,1,.96,.32); whorl(6,3,.73,.85,0,1); whorl(4,3,.41,.58,.12,2);
  } else if(id===10) {
    whorl(6,2,1.02,1.36,.25);
    whorl(8,3,.38,.37,0,1);
  } else if(id===4) {
    whorl(6,0,1,.85,.09);
  } else if(id===7) {
    whorl(4,1,.9,1.13,0);
  } else {
    whorl(id===1?6:5,id===1?3:1,1.08,id===1 ? .86 : 1,.1);
  }
  if(id===5) {
    oval(c,0,0,16,15,'#98a535');
    for(let i=0;i<7;i++) oval(c,10*sin(i*2.4),9*cos(i*2.4),2.8,2.4,'#e8e361');
  }
  if(id===10) oval(c,0,0,19,17,'#ee9b1f');
  if(id!==6) {
    const len=[18,10,20,12,17,23,0,10,11,19,13,24][id];
    for(let n=0;n<26;n++) {
      const a=n*2.4, r=len*(.7+.29*sin(n*7));
      const x=r*cos(a), y=r*sin(a)-3;
      c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(x*.6,y*.55+2,x,y);
      c.strokeStyle=id===2?'#c32460ab':'#ffd02699'; c.lineWidth=1; c.stroke();
      oval(c,x,y,1.65,1.28,n%3?'#ffdb4c':'#ffea9b');
    }
  }
}

function crown(c:Pen,i:number,open:number) {
  if(i===7) {
    // 桂花是许多四瓣小花聚在一起。近看也保持成簇。
    for(let j=0;j<19;j++){
      const r=15*Math.sqrt(18-j),k=.29+.046*sin(j*4.2);
      c.save(); c.translate(r*sin(j*2.4),r*cos(j*2.4)); c.rotate(j*.81); c.scale(k,k);
      floret(c,i,open); c.restore();
    }
  } else floret(c,i,open);
}

function glow(c:Pen,x:number,y:number,r:number,color:string) {
  const g = c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle = g; c.fillRect(x-r,y-r,2*r,2*r);
}

// 手指松开时仍听得到风，外侧花瓣随风离枝。落下的方向不随月份倒转。
function shower(c:Pen, t:number, color:string, dir:number, originY:number) {
  c.save();
  for (let j=0;j<7;j++) {
    const u=(t*.126+j*.414)%1, a=t*1.8+j*37;
    const x=dir*(75+78*u+38*cos(a*.63)),y=-148+u*425+sin(a)*8;
    // 让飘落的花瓣在注释之前收住。以页上的高度判断，滑到两个月之间也不会跳变。
    const opacity=ease(1225,1170,originY+y);
    if(!opacity) continue;
    c.save(); c.translate(x,y); c.rotate(.7*sin(a)+a*.5);
    c.scale(.53+.38*cos(a*1.59),.7+.4*sin(j*1.3));
    c.globalAlpha*=.44*sin(PI*u)*opacity;
    c.beginPath(); c.moveTo(0,10); c.bezierCurveTo(-7,2,-8,-11,0,-7);
    c.bezierCurveTo(10,-13,6,5,0,10);
    c.fillStyle=color; c.fill();
    c.restore();
  }
  c.restore();
}

export function createBlossomsPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art) {
  canvas.width=1250; canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  const {width,height,flowers}=art;
  const branch=layer(width,height);
  branch.drawImage(ink,0,0);
  // 纸白透出后方的水彩。白色茉莉、水仙留在花冠图层里。
  const pixels=branch.getImageData(0,0,width,height), data=pixels.data;
  for (let i=0;i<data.length;i+=4) {
    const white=Math.min(data[i],data[i+1],data[i+2]);
    data[i+3]*=ease(252,211,white);
  }
  branch.putImageData(pixels,0,0);
  const parts=flowers.map(([x,y],i)=>{
    // 近枝的边缘逐渐淡出，伸进书页时不带方形的纸边。
    const limb=layer(352,352);
    limb.drawImage(branch.canvas,176-x,176-y);
    limb.globalCompositeOperation='destination-in';
    const fade=limb.createRadialGradient(176,176,78,176,176,174);
    fade.addColorStop(0,'#fff'); fade.addColorStop(1,'#fff0');
    limb.fillStyle=fade; limb.fillRect(0,0,352,352);
    // 近枝随镜头伸向正文。只在预切枝条时收掉朝内的一侧，花冠和原字仍是独立图层。
    // 石榴位于字和注释之间，枝条向左右展开，另外两边的花则把枝条留在页边。
    if(i===4) {
      const bottom=limb.createLinearGradient(0,138,0,177);
      bottom.addColorStop(0,'#fff0'); bottom.addColorStop(1,'#fff');
      limb.fillStyle=bottom; limb.fillRect(0,0,352,352);
    } else {
      const side=i<4 ? 1 : -1;
      const inward=limb.createLinearGradient(176+side*56,0,176+side*(i<4?105:84),0);
      inward.addColorStop(0,'#fff'); inward.addColorStop(1,'#fff0');
      limb.fillStyle=inward; limb.fillRect(0,0,352,352);
    }
    // 手动滑到两个月之间停住时，花开程度也会停在半途。只在瓣形变化时重画。
    const flower=layer(288,288);
    flower.translate(144,144); flower.scale(1.5,1.5);
    let last=-1;
    const petals=(opening:number)=>{
      if(last!==opening) {
        flower.clearRect(-96,-96,192,192);
        crown(flower,i,opening);
        last=opening;
      }
      return flower.canvas;
    };
    return {limb:limb.canvas,petals,x,y};
  });
  // 原稿末两行排在花环内。石榴只在字和题注之间露出，两边的枝条留出摆动余量。
  const far=layer(width,height);
  far.drawImage(branch.canvas,0,0);
  const p=far.getImageData(0,0,width,height);
  for(let j=0;j<width*height;j++){
    const x=j%width,y=Math.floor(j/width);
    const inside=ease(207,245,x)*ease(505,464,x)*ease(819,791,y);
    p.data[j*4+3]*=1-inside;
  }
  far.putImageData(p,0,0);
  const paper=layer(1250,1766);
  paper.scale(1.25,1.25);
  paper.fillStyle='#fffef8'; paper.fillRect(0,0,1000,1413);
  glow(paper,120,500,700,'#d6eed76b');
  glow(paper,970,780,480,'#cfebd780');
  glow(paper,340,1280,440,'#faf0cf8c');
  return (_time:number,t:number,z:number,_manual:boolean) => {
    const at=z*11;
    c.drawImage(paper.canvas,0,0,1000,1413);
    const dx=30-11*z+2*cos(.56*t),dy=174;
    c.save();
    c.translate(dx,dy); c.scale(1.345,1.18);
    c.globalAlpha=.49;
    c.drawImage(far.canvas,0,0); c.restore();
    for(let i=0;i<parts.length;i++) {
      const gap=abs(i-at);
      if(gap>=1) continue;
      const {limb,petals,x,y}=parts[i], color=i===6 ? '#538a67' : i===10 ? '#f4ae45' : tint[i][1];
      const near=ease(1,.04,gap), side=i<5?1:-1;
      const X=dx+1.345*x,Y=dy+1.18*y;
      const open=ease(.06,.99,near);
      const focusX=X+near*([164,166,176,177,529,831,817,844,857,829,859,858][i]-X);
      const focusY=Y+near*([317,511,733,968,1162,1030,822,744,653,561,409,313][i]-Y);
      c.save(); c.globalAlpha=near;
      const originY=focusY+2*cos(t*1.4+i);
      c.translate(focusX+4*sin(t*.95+i),originY);
      glow(c,0,0,240,'#fffff9');
      glow(c,0,0,182,color+(i===6 ? 'ae' : '4a'));
      c.save(); c.rotate(.018*sin(t*.95+i));
      c.scale(1.35+.24*near,1.19+.28*near);
      c.drawImage(limb,-176,-176); c.restore();
      shower(c,t,color,-side,originY);
      c.rotate(.045*sin(t*1.1+i));
      const k=[1.2,.94,1.12,1.42,.79,1.42,1.15,1.09,1.14,1.2,1.06,1.23][i];
      c.scale(k,k*(.82+.12*open));
      c.drawImage(petals(open),-96,-96,192,192);
      c.restore();
    }
  };
}
