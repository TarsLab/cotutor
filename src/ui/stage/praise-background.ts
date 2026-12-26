/**
 * 《称赞》三张原页共用一处林间空地。课本图集把两幅原画的动物、木工用具和果篮分开，
 * 留住刺猬手中的第三张小板凳。滑动时从早晨走到傍晚，朗读时按两次称赞切换观察对象。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'praise' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

function tint(p: Pen, a: number, b: number, ...colors: string[]) {
  const wash = p.createLinearGradient(0,a,0,b);
  colors.forEach((v,i) => wash.addColorStop(i/(colors.length-1), v));
  return wash;
}
function oval(p: Pen,x: number,y: number,w: number,h: number,color: string,angle = 0) {
  p.fillStyle = color;
  p.beginPath();
  p.ellipse(x,y,w,h,angle,0,2*PI);
  p.fill();
}

const pieces = {
  hold:[0,0,240,320], tools:[480,0,300,200], work:[240,0,240,320],
  first:[780,0,150,130], second:[930,0,150,130],
  reach:[0,320,288,280], share:[288,320,232,280], chair:[520,320,120,280],
  basket:[640,320,140,280], arm:[780,320,200,175],
  apples:[980,320,100,130], paw:[980,450,100,145],
  green:[780,130,300,84], blue:[780,214,300,94],
} as const;

function morning(p: Pen,ink: HTMLImageElement,t: number,z: number) {
  // 三张凳子分属前后两排。视点先经过散木和地上的两张，最后来到小刺猬手里那一张。
  const front = 84*z;
  const look = ease(.31,.93,z);
  const hedgehog = 213 + 99*look;
  const badger = 525 + 42*look;
  const size = .67 + .079*z;
  shadow(p,badger,0,75);
  piece(p,ink,'work',badger,-143*size,size,.012*sin(2*t)-.025*look);
  shadow(p,hedgehog,0,68);
  piece(p,ink,'hold',hedgehog,-116*size,size,.026*sin(t*1.95)-.085*look);
  for (let i=0;i<2;i++) {
    const focus = Math.exp(-(((z-(i ? .15 : .45))/.23)**2));
    const x = 356+i*242 + front;
    const k = .75+.20*z+.16*focus;
    const y = 38 + i*2;
    oval(p,x,y-25,84*k,37*k,'rgba(255,248,172,'+(.53*focus)+')');
    shadow(p,x,y,64*k);
    piece(p,ink,i ? 'second' : 'first',x,y-46*k,k);
  }
}

function piece(p: Pen,ink: HTMLImageElement,id: keyof typeof pieces,x: number,y: number,k: number,a = 0) {
  const [l,top,w,h] = pieces[id];
  p.save();
  p.translate(x,y);
  p.rotate(a);
  p.drawImage(ink,l,top,w,h,-w*k*.5,-h*k*.5,w*k,h*k);
  p.restore();
}

function shadow(p: Pen,x: number,y: number,w: number) {
  oval(p,x,y,w,9,'#3d623333');
  oval(p,x+4,y-2,w*.72,6,'#40542d25');
}

function evening(p: Pen,ink: HTMLImageElement,t: number,z: number,chair: number,share: number,smell: number) {
  // 椅背朝上。小刺猬伸出手，苹果随两只前爪之间的距离转交，最后停在小獾鼻尖下。
  const focus = chair*(1-share);
  const stand = 462+22*focus-12*z;
  const meet = 687-53*share+26*focus-12*z-23*sin(PI*ease(.45,1,share));
  const step = .79+.065*z;
  shadow(p,851+20*z,-7,63);
  piece(p,ink,'basket',851+20*z,-55,.97);
  shadow(p,stand,0,84);
  piece(p,ink,'reach',stand,-126*step,step);
  shadow(p,meet,0,67);
  piece(p,ink,'share',meet,-94*step,step,.025*sin(t*1.65)+.056*share);
  // 以原画的肩关节为圆心抬手，苹果接过来后始终贴着掌心。
  const a = -.43*smell+.016*sin(1.92*t);
  const send = meet-66*step, give = ease(.59,1,share);
  p.save();
  p.translate(stand+10*step,-152*step);
  p.rotate(a);
  piece(p,ink,'arm',0,0,step);
  p.restore();
  const palmX = stand+(10+102*cos(a)-15*sin(a))*step;
  const palmY = (-152+102*sin(a)+15*cos(a))*step;
  p.save();
  p.translate(send+(palmX-send)*give,-111*step*(1-give)+palmY*give);
  p.rotate(a*.3);p.scale(step,step);
  piece(p,ink,'apples',0,0,.69);
  for (const [x,y] of [[-9,-20],[11,-14]]) {
    oval(p,x,y,1.55,5.2,'#915733',.26);
    oval(p,x+6,y-5,6.8,2.8,'#6d8c44',-.26);
    oval(p,x-6,y+10,3,1.7,'#fff3c9bd',-.73);
  }
  p.restore();
  piece(p,ink,'paw',meet-40*step,-99*step,.63*step,-.12*share);
  const seat = 269 + 44*focus-9*z;
  const k = .94+.37*focus+.13*z;
  shadow(p,seat,43,52*k);
  piece(p,ink,'chair',seat,43-61*k,k);
}

function grasses(p: Pen,x: number,y: number,k: number,wind: number) {
  p.save();
  p.translate(x,y);p.scale(k,k);
  for (let j=0;j<17;j++) {
    const u=j*4.7;
    const tilt=sin(j*14)*16+wind;
    const h=9+14*cos(j*.8)**2;
    p.fillStyle=['#7e9f57bb','#bfd764bb','#87b15f9c','#58834a70'][j%4];
    p.beginPath();p.moveTo(u,0);
    p.quadraticCurveTo(u+2,h*-.75,u+tilt,-h);
    p.quadraticCurveTo(u+6,h*-.5,u+4,0);p.fill();
    if (j%5===1) {
      for (let i=0;i<5;i++) oval(p,u+tilt+3*cos(i*1.256),-h+3*sin(i*1.256),2.6,2.2,'#fff9da');
      oval(p,u+tilt,-h,2.25,2.25,'#eda940');
    }
  }
  p.restore();
}

// 远树只移动一小段。正读时的早晚由原文决定，停下横滑则能在同一空地回看两张图。
function grove(p: Pen,ink: HTMLImageElement,t: number,z: number,dusk: number,y: number) {
  const x=210+511*z;
  p.fillStyle=tint(p,y-391,y+159,'#b6e2ef00','#c4e9f1','#fff8cc','#afcf88','#f8f7d000');
  p.fillRect(0,y-391,1000,550);
  p.globalAlpha=dusk;
  p.fillStyle=tint(p,y-391,y+159,'#a4c1e500','#9ec7dc','#ffce93','#92b28b','#f5deb700');
  p.fillRect(0,y-391,1000,550);
  p.globalAlpha=1;
  const cy=y-184+83*dusk;
  const halo=p.createRadialGradient(x,cy,17,x,cy,130);
  halo.addColorStop(0,'#fff8ccdf');halo.addColorStop(1,'#fffed900');
  p.fillStyle=halo;p.fillRect(x-130,cy-130,260,260);
  oval(p,x,cy,29,29,'#fffbdc');
  for (let i=0;i<2;i++) {
    const dx = i ? -43-116*z : -74-37*z;
    const dy = y-(i ? 224 : 289);
    for (let j=0;j<2;j++) {
      const a = (i ? .87 : .36)*(j ? dusk : 1-dusk);
      if (a <= 0) continue;
      p.globalAlpha = a;
      p.drawImage(ink,0,600+194*j,1080,192,dx+2.2*sin(t*.66+i),dy,1216,191);
    }
  }
  p.globalAlpha=1;
  p.fillStyle=tint(p,y-93,y+107,'#cee4a000','#c6e18a','#d2e594','#eae5af','#fbf5d100');
  p.fillRect(0,y-93,1000,200);
  p.globalAlpha=dusk;
  p.fillStyle=tint(p,y-86,y+98,'#8997af00','#a4b79acc','#ffdeb2ad','#f4deae00');
  p.fillRect(0,y-86,1000,184);
  p.globalAlpha=1;
  p.fillStyle=tint(p,y-54,y+72,'#ffefb046','#fff1b4c5','#fff0b600');
  p.beginPath();
  p.moveTo(260+130*z,y-54);p.bezierCurveTo(660,y-40,344,y+39,923,y+71);
  p.lineTo(303,y+72);p.bezierCurveTo(313,y+37,584,y-25,260+130*z,y-54);p.fill();
  for (let i=0;i<108;i++) {
    const bx=1056*(.5+.5*cos(31*i))-30;
    const by=y+64*sin(i*7.42);
    oval(p,bx,by,2+(i%7),1.3,i%3?'#819e5440':'#fffdc387',.23*sin(i));
  }
}

function branch(p: Pen,ink: HTMLImageElement,night: boolean,t: number,z: number,y: number,side: number) {
  p.save();
  p.translate(side===1?0:1000,y);
  p.scale(side,1);
  for (let j=0;j<3;j++) {
    const k=.98+z*.54-j*.19;
    const u=5-77*z-j*17;
    const v=j*91;
    piece(p,ink,night?'blue':'green',u,v,k,.3+j*.39+.05*sin(t*1.3+side+j));
  }
  p.restore();
}

export function createPraisePainter(canvas: HTMLCanvasElement,ink: HTMLImageElement,art: Art,sheet: number) {
  canvas.width=1250;
  canvas.height=1766;
  const p=canvas.getContext('2d')!;
  p.scale(1.25,1.25);
  const y=sheet===0?393:sheet===1?1152:252;
  const paper=tint(p,0,1413,'#fcf6e4','#fff9e8','#f5f8ea','#fffbee');
  return (time: number,t: number,z: number,manual: boolean)=>{
    const hand=manual||time===0;
    const dusk=hand ? ease(.48,.68,z) : ease(art.dusk-.4,art.dusk+1.8,time);
    const chair=hand ? ease(.65,.75,z) : ease(art.chair-1.4,art.chair+.35,time);
    const share=hand ? ease(.79,.935,z) : ease(art.apples-.22,art.apples+3.83,time);
    const smell=hand ? ease(.936,1,z) : ease(art.apples+3.83,art.apples+4.54,time);
    const dayZ=ease(.01,.5,z);
    const nightZ=ease(.62,1,z);
    p.fillStyle=paper;p.fillRect(0,0,1000,1413);
    p.save();
    if (sheet===1) {
      p.beginPath();p.rect(438,757,562,620);p.clip();
      p.translate(438,100);
      p.scale(.63,.91);
    } else if (sheet===2) {
      p.translate(0,103);
      p.scale(1,.48);
    }
    grove(p,ink,t,z,dusk,y);
    if (sheet<2) {
      const k=sheet===0 ? .9+.08*dayZ : .82+nightZ*.09;
      p.save();
      p.translate(500,y);p.scale(k,sheet===1?k*.71:k);p.translate(-500,0);
      // 同一堆木料是两幅画共用的参照，转场时从小獾右侧一直滑到椅子后面。
      const wood=(770+12*dayZ)*(1-dusk)+(142+30*nightZ)*dusk;
      const ratio=.91+.06*dayZ-.43*dusk;
      shadow(p,wood,-4-12*dusk,ratio*151);
      piece(p,ink,'tools',wood,-68+10*dusk,ratio);
      // 跨过这堆木料时，先离开上午的两只动物，再遇到傍晚的它们。
      if (dusk<.55) {
        p.save();p.translate(-1480*dusk,0);
        morning(p,ink,t,dayZ);p.restore();
      }
      if (dusk>.44) {
        p.save();p.translate(1560*(1-dusk),0);
        evening(p,ink,t,nightZ,chair,share,smell);p.restore();
      }
      p.restore();
    }
    p.restore();
    if (sheet===1) {
      p.fillStyle=tint(p,780,912,'#faf8e9','#faf8e900');p.fillRect(438,760,562,152);
      const g=p.createLinearGradient(438,0,531,0);
      g.addColorStop(0,'#f8f8ea');g.addColorStop(1,'#f8f8ea00');
      p.fillStyle=g;p.fillRect(438,757,93,620);
    }
    if (sheet===2) {
      p.fillStyle=tint(p,0,294,'#fff9e6f5','#fff2d9ce','#fff8e556');
      p.fillRect(0,0,1000,296);
      const x=810-115*z;
      // 末页只占生字表上方一小段空地。纸边再次并排看凳子、椅背和回赠的苹果。
      if (dusk<1) {
        p.globalAlpha=1-dusk;
        for (let i=0;i<3;i++) {
          const seat=692+i*107-32*z;
          const size=.48+i*.045;
          shadow(p,seat,267,46);
          piece(p,ink,i?'second':'first',seat,267-46*size,size,i===0?-.11:i===1?.046:0);
        }
      }
      if (dusk>0) {
        p.globalAlpha=dusk;
        shadow(p,x,273,58);
        piece(p,ink,'chair',x,232,.68);
        piece(p,ink,'basket',915-73*z,225,.91);
        piece(p,ink,'apples',x-5,228,.4);
      }
      p.globalAlpha=1;
    } else {
      branch(p,ink,dusk>.5,t,z,y-323,-1);
      if (!sheet) branch(p,ink,dusk>.5,t+.43,z,y-350,1);
    }
    const grassY=sheet===1?1225:sheet===2?278:y+61;
    const wind=3.5*sin(t*1.71);
    for (let i=0;i<3;i++) {
      const k=.88+.5*z;
      grasses(p,923+57*i-84*z,grassY-11*i,k,wind);
      if (!sheet) grasses(p,75-89*z-i*52,grassY-8*i,k,-wind);
    }
    for (let i=0;i<16;i++) {
      const u=sin(t*.46+i*.46);
      const x=(sheet===1?520:50)+(sheet===1?420:907)*(.5+.49*cos(i*3.68))+14*u;
      oval(p,x,y-67+66*cos(t*.52+i*7.1),1.45,1.67,'rgba(255,252,188,'+(.55+.4*u)+')');
    }
  };
}
