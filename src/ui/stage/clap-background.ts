/**
 * 《拍手歌》跨页共用一张原画图集。天空、树冠、近处竹叶的速度不同。
 * 雁群排队，鹰翼绕肩膀拍动。虎从第一页草丛跃到续页的树林，熊猫随着两拍举爪。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign,{renderer:'clap'}>['art'];
type Pen = CanvasRenderingContext2D;
const { sin,cos,PI }=Math;

function oval(c:Pen,x:number,y:number,w:number,h:number,col:string,a=0) {
  c.beginPath(); c.ellipse(x,y,w,h,a,0,2*PI); c.fillStyle=col; c.fill();
}

function wash(c:Pen,y:number,h:number,...colors:string[]) {
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}

// 竹节间距向上渐窄，每片叶子从枝杈生出。先印在透明纸上，整枝围绕根部轻摆。
function bamboo() {
  const c=layer(472,1190);
  c.translate(230,1190);
  c.lineCap='round';
  for(let i=0;i<9;i++){
    c.translate(0,-158+8*i);
    c.rotate(.022*cos(i*5));
    c.fillStyle='#72a14a'; c.fillRect(-13+i,-2,26-2*i,153-8*i);
    c.fillStyle='#bdd862'; c.fillRect(-11+i,1,7-i*.44,150-8*i);
    oval(c,0,-3,16-i,4,'#416c43');
    c.save();
    c.scale(i%2 ? 1 : -1,1);
    c.strokeStyle='#417247'; c.lineWidth=3;
    c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(79,-112,205,-95); c.stroke();
    for(let j=0;j<9;j++) {
      const u=.19+.094*j;
      c.save();
      c.translate(158*u+47*u*u,-224*u+129*u*u);
      c.rotate((j%2 ? .72 : -.55)+sin(7*j+i)*.5);
      const w=73+17*sin(j*i);
      c.fillStyle=['#29745a','#6fac57','#90bd47','#438549'][(i+j)%4];
      c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(w*.64,-24,w,7);
      c.quadraticCurveTo(w*.58,6,0,0); c.fill();
      c.restore();
    }
    c.restore();
  }
  return c.canvas;
}

// 同一只虎的尾巴单独绕尾根转。落地后只剩呼吸和尾尖的动作。
function tiger(c:Pen,img:HTMLImageElement,x:number,y:number,size:number,t:number,tilt:number) {
  c.save(); c.translate(x,y); c.scale(size,size); c.rotate(tilt);
  c.save(); c.translate(-111,-30); c.rotate(.15*sin(t*2.63));
  // 原图里锦鸡的嘴尖挡着一小截尾纹。分开后按两侧颜色补齐。
  oval(c,-66,-119,8,13,'#bf6229',-.13);
  c.drawImage(img,591,712,99,188,-85,-168,99,188);
  oval(c,-66,-116,7,4,'#813b20',-.24);
  c.restore();
  c.drawImage(img,750,980,485,309,-235,-162,485,309);
  c.restore();
}

function fly(c:Pen,img:HTMLImageElement,t:number,z:number,beat:number,formation:number) {
  const geese=[[192,66,97,56],[293,50,78,45],[373,22,62,48],[436,12,64,40]];
  for(let i=0;i<4;i++){
    const [l,top,w,h]=geese[i];
    const scale=1.05-.28*z+.08*sin(t*.36+.52);
    c.save();
    // 雁阵停在题名和第一行拼音之间。顶端会被目录与动画滑杆挡住。
    const y=257-10*i-4*z;
    c.translate(356+i*104+57*(1+sin(t*.27))+36*z,y+(241-y)*formation+4*sin(t*3.1-i));
    c.rotate(.08*sin(t*3.1-i)-.055);
    c.drawImage(img,l,top,w,h,-w*scale/2,-h*scale/2,w*scale,h*scale);
    c.restore();
  }
  c.save();
  c.translate(196-75*z+41*sin(.49*t),375-57*z+14*cos(.76*t));
  c.rotate(.083*cos(t*.6)-.09*z);
  const scale=1.29-.26*z;
  c.scale(scale,scale);
  const wave=sin(4.6*t)*(.5+.5*cos(.98*t))+.41*beat;
  c.save(); c.translate(-22,-9);
  c.rotate(.18*wave); c.scale(1,.93+.15*wave);
  c.drawImage(img,402,92,73,160,-44,-142,73,160);
  c.restore();
  c.drawImage(img,88,210,140,82,-80,-34,140,82);
  c.save(); c.translate(13,23);
  c.rotate(.27*wave-.04); c.scale(1+.077*wave,1);
  c.drawImage(img,467,254,114,60,-19,-13,114,60);
  c.restore(); c.restore();
}

function ground(c:Pen,x:number,y:number,size:number) {
  c.save(); c.translate(x,y); c.scale(size,size*.29);
  const g=c.createRadialGradient(0,0,0,0,0,120);
  g.addColorStop(0,'#27684270'); g.addColorStop(1,'#80bf4511');
  c.fillStyle=g; c.beginPath(); c.arc(0,0,120,0,2*PI); c.fill(); c.restore();
}

function friends(c:Pen,img:HTMLImageElement,t:number,z:number,wave:number) {
  const size=.86+.37*z, x=120+13*z, y=1105+116*z;
  ground(c,x,y,size);
  c.save(); c.translate(x,y); c.scale(size,size);
  c.rotate(.031*sin(t*2.3)-.028*wave);
  oval(c,-64,-117,11,28,'#25304c',-.24);
  c.drawImage(img,756,180,239,238,-108,-219,239,238);
  c.translate(-54,-75); c.rotate(-.27*wave+.09*sin(t*2));
  c.drawImage(img,396,462,55,93,-42,-87,55,93);
  c.restore();
  const k=.91+.26*z, bx=832+18*z;
  ground(c,bx,y+8,k);
  c.drawImage(img,1218,53,248,356,bx-123*k,y-345*k,248*k,356*k);
}

export function createClapPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art,sheet:number) {
  canvas.width=1250; canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  const cane=bamboo();
  const paper=layer(260,260);
  const p=paper.createImageData(260,260);
  for(let i=0;i<p.data.length;i+=4) {
    const v=(.5+sin(i*23.28+cos(i*.489)*130)*.5)*255;
    p.data[i]=p.data[i+1]=p.data[i+2]=v;
    p.data[i+3]=15;
  }
  paper.putImageData(p,0,0);
  const grain=c.createPattern(paper.canvas,'repeat')!;
  return (time:number,t:number,z:number,manual:boolean)=>{
    // 两截短句各一次响应，第三截把动作留给动物。
    const part=(time-1)%3;
    const beat=part>=0 && part<2 ? Math.pow(sin(PI*(part%1)),4) : 0;
    const forest=ease(.03,.98,z);
    const pass=manual&&time<1 ? 0 :
      ease(art.tiger-.7,art.tiger+.65,time)*(1-ease(art.tiger+3,art.tiger+4.2,time));
    const top=sheet ? 372-465*forest : 714-560*forest;
    c.fillStyle=wash(c,-210,1580,'#8ed3f1','#dff4f8','#ffffea','#ecf6c0','#bbdf8f'); c.fillRect(0,0,1000,1414);
    for(let i=0;i<7;i++) {
      const x=-220+(i*272+10*t+70*z)%1470, y=67+(i*217)%693-157*z;
      for(let j=0;j<8;j++) oval(c,x+j*30,y+12*sin(j*2),64,24+6*cos(i+j),'#fffffe54');
    }
    c.globalAlpha=.74;
    c.drawImage(ink,0,1296,1536,184,-108-158*z,top,1510,425);
    c.fillStyle=wash(c,top+225,655,'#a3cabb00','#7db7be','#e9efb7'); c.fillRect(0,top+225,1000,1300);
    c.globalAlpha=.78;
    const base=top+202+156*z;
    c.drawImage(ink,0,1480,1536,184,-550+454*z,base,1580,394);
    c.fillStyle=wash(c,base+143,534,'#83c66100','#77ac67','#dff295'); c.fillRect(0,base+143,1000,1000);
    c.globalAlpha=1;
    const light=c.createRadialGradient(446,665,112,445,690,757);
    light.addColorStop(0,'#fffef1d8'); light.addColorStop(.65,'#ffffee68'); light.addColorStop(1,'#fffff200');
    c.fillStyle=light;c.fillRect(0,0,1000,1414);
    function stem(x:number,y:number,k:number,a:number) {
      c.save(); c.translate(x,y); c.rotate(a+.025*sin(t+.01*x));
      c.drawImage(cane,-230*k,-1190*k,472*k,1190*k); c.restore();
    }
    c.globalAlpha=.31+.55*z;
    stem(1104+69*z,1455,1+.21*z,-.033); stem(1008,1420,.76,.095);
    if(sheet) {
      stem(-21-94*z,1290,.91+.34*z,.09); stem(68-110*z,1382,.78,.014);
      c.globalAlpha=.34;
      stem(-50+60*z,1350,.97,.036); stem(974+60*z,1350,.94,-.04);
    }
    c.globalAlpha=1;
    if(sheet===0){
      // 读到「天空雁群会写字」时，斜飞的雁群排成一个「一」字。
      const line=manual ? ease(.26,.03,z) : ease(art.tiger-3,art.tiger-1,time);
      fly(c,ink,t,z,beat,line);
      const k=1+.36*z, y=1110+94*z;
      c.drawImage(ink,0,356,337,593,-6-48*z,y-577*k,337*k,593*k);
      if(pass<1) {
        const x=657+69*z+762*pass;
        const h=1175+33*z-34*sin(PI*pass)+7*sin(1.8*t);
        ground(c,x,h+146,1.54);
        tiger(c,ink,x,h,.76+.21*z,t,-.103+sin(PI*pass)*.098);
      }
    } else {
      const w=233+98*z;
      const y=-4-16*z+4*sin(t);
      c.drawImage(ink,1085,560,283,373,1007-w,y,w,w*373/283);
      if(time>=art.tiger+3 && time<art.panda) {
        // 两只鸟隔着枝桠对唱。小弧线从各自嘴尖上方散开。
        c.save(); c.translate(1007-w,y); c.scale(w/283,w/283);
        c.lineWidth=2.6;
        for(let i=0;i<2;i++) {
          const phase=(1.72*t+i*.5)%1;
          c.globalAlpha=sin(PI*phase);
          c.strokeStyle='#416343';
          c.beginPath(); c.arc(124+16*i,107-5*i,12+phase*22,-2.1,-.96); c.stroke();
        }
        c.restore();
      }
      if(pass>0) {
        const k=.43+.16*z;
        tiger(c,ink,-194+338*pass,288-68*sin(PI*pass)+4*sin(2*t)-beat*19,k,t,-.11);
      }
      friends(c,ink,t,z,beat*ease(art.panda-1,art.panda,time));
    }
    c.drawImage(ink,752,424,746,129,-42-151*z,1284-52*z,1194+139*z,201+29*z);
    c.save(); c.translate(-7,1440); c.rotate(.025*sin(1.1*t)-.07*z);
    c.drawImage(ink,0,926,310,134,-52-83*z,-138-84*z,433+233*z,186+91*z);
    c.restore();
    c.fillStyle=grain;c.fillRect(0,0,1000,1414);
  };
}
