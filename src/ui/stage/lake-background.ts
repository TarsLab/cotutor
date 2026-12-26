/**
 * 《日月潭》把原画的小岛当作绕行中心。镜头从水面抬起时，沿视线把岸线、水纹和
 * 建筑投影在同一张纸上。高处的日潭和月潭按文中比喻示意，天气只看朗读分句。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, {renderer:'lake'}>['art'];
type Pen = CanvasRenderingContext2D;
const {sin,cos,PI,min,max} = Math;
const tau = PI*2;

function oval(p: Pen, x: number, y: number, w: number, h: number, color: string, a = 0) {
  p.fillStyle=color;
  p.beginPath(); p.ellipse(x,y,w,h,a,0,tau); p.fill();
}

function wash(p: Pen, y0: number, y1: number, ...colors: string[]) {
  const g=p.createLinearGradient(0,y0,0,y1);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}

function halo(p: Pen, x: number, y: number, w: number, h: number, color: string) {
  p.save(); p.translate(x,y); p.scale(w,h);
  const g=p.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
  p.fillStyle=g; p.fillRect(-1,-1,2,2); p.restore();
}

// 视点抬到正上方时，纸上方向即为北。两道水湾在岛旁相连。
// 山间的浅色小径和树丛画进同一张地形图，随镜头一起退远。
const lake = new Path2D('M-65 -12 C-257 -65 -273 -347 -90 -420 C85 -499 263 -341 207 -158 Q176 -48 68 -12 Q195 31 346 -142 C319 58 212 213 5 214 C-206 215 -323 63 -347 -140 Q-224 16 -65 -12Z');

function terrain() {
  const p=layer(1600,1800);
  p.translate(800,1280);
  p.fillStyle=wash(p,-1280,500,'#e0efea','#cbe0cf','#b2d7bb','#81bda3');
  p.fillRect(-800,-1280,1600,1800);
  let seed=89;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<580;i++){
    const x=rand()*1600-800,y=rand()*1800-1280,w=24+118*rand(),a=sin(i*53)*.89;
    p.save(); p.translate(x,y); p.rotate(a);
    halo(p,0,8,w,64,'#457f865e');
    halo(p,0,-8,w,52,i%2?'#e6f3ba91':'#9dc68ccc');
    p.restore();
  }
  p.lineJoin='round';
  for (const [w,color] of [[118,'#478f7545'],[92,'#3975662e'],[64,'#588b532e'],[26,'#98b85845'],[17,'#f7efb83a']] as const){
    p.strokeStyle=color; p.lineWidth=w; p.stroke(lake);
  }
  const path=new Path2D('M-218 550 C-86 410 183 400 309 167 Q378 36 400 -107 C436 -241 230 -352 160 -437 Q98 -488 29 -486 C-187 -516 -316 -315 -404 -165 Q-440 2 -309 151 Q-131 306 -71 462');
  p.strokeStyle='#f6efd6a6'; p.lineWidth=3; p.stroke(path);
  for(let i=0;i<13000;i++){
    const x=rand()*1540-770,y=rand()*1620-1104;
    const w=1+rand()*7;
    oval(p,x,y,w,w*(.5+rand()*.5),['#6a998a37','#f6f7c946','#54857733','#91b7754a','#d1ed9876'][i%5],sin(i));
  }
  for (const [w,color] of [[13,'#578a7a'],[9,'#cbcf87'],[5,'#faf0c8']] as const) {
    p.strokeStyle=color; p.lineWidth=w; p.stroke(lake);
  }
  p.save(); p.clip(lake);
  p.fillStyle=wash(p,-449,211,'#76bfc4','#49b5ba','#61c5c3','#5cbabd');
  p.fillRect(-385,-465,770,701);
  for(const [w,color] of [[78,'#bee7b942'],[39,'#cdefb050'],[17,'#d3f4b088'],[6,'#e9f7d3']] as const){
    p.lineWidth=w; p.strokeStyle=color; p.stroke(lake);
  }
  for(let i=0;i<680;i++) oval(p,rand()*740-370,rand()*692-455,1+rand()*15,.3+rand(),i%3?'#e6ffff19':'#3693b525');
  p.restore();
  for(let i=0;i<1120;i++){
    const x=rand()*820-410, y=rand()*791-505;
    if (p.isPointInPath(lake,800+x,1280+y)) continue;
    for(let j=0;j<15;j++) {
      const v=rand()*10;
      oval(p,x+rand()*19-9,y+v,2+rand()*4,1+rand()*4,v>5?'#397f6836':'#d2e9976b');
    }
  }
  // 远坡逐渐消失在山脊中。高处的树冠是远景，颜色比岸旁的草木淡。
  p.globalCompositeOperation='destination-in';
  const slope=wash(p,-1280,-412,'#0000','#0000001f','#0009','#000');
  p.fillStyle=slope; p.fillRect(-800,-1280,1600,1800);
  p.fillStyle=wash(p,-670,510,'#000a','#000c','#000b','#000e');
  p.fillRect(-800,-1280,1600,1800);
  return p.canvas;
}

// 岭线与远云在水面视角和首排树冠之间缓慢移动。
function ranges(p: Pen,t: number,z: number,edge: number){
  p.save();
  for(let band=0;band<3;band++){
    const y=edge-336+115*band-89*z;
    p.globalAlpha=ease(1,.56,z)*(.62-.08*band);
    p.fillStyle=wash(p,y-107,y+247,['#96c6d9','#6eacc7','#7baea6'][band],'#d6edea77','#e1f1eb00');
    p.beginPath(); p.moveTo(0,y+260);
    for(let x=0;x<=1000;x+=4) {
      const u=x-100*z*(1+band)+641*band;
      const h=71*sin(u*.009)+28*cos(u*.018)+14*sin(u*.043)+7*sin(u*.069)+3*cos(u*.193);
      p.lineTo(x,y+h);
    }
    p.lineTo(1000,y+260); p.fill();
    for(let i=0;i<5;i++) {
      const x=(i*385+t*(4+band)+band*107)%1600-290;
      halo(p,x,y-8+74*sin(i*3.29),224+i*26,39+band*7,'#ffffffd4');
    }
  }
  p.restore();
}

function stars(p: Pen,t: number,z: number,edge: number){
  for(let i=0;i<25;i++){
    const x=22+i*137%960, y=44+(i*223%481)-262*z;
    const r=.8+.65*sin(i*1.5+t)+.5*(i%3);
    oval(p,x,y,r,r,'#fffbd4');
  }
  const x=727-78*z, y=214-179*z;
  halo(p,x,y,57,56,'#fff8ba');
  oval(p,x,y,3.6,19,'#fffef4'); oval(p,x,y,18,2.2,'#fffbf5');
  for(let j=0;j<16;j++) oval(p,x+10*cos(j+t),edge+50+6*j,6+5*sin(j*5+t),1.7,'#fffcda');
}

function temple(p: Pen, x: number,y: number,k: number,tilt: number,lit: number){
  p.save(); p.translate(x,y); p.scale(k,k);
  for(let i=0;i<4;i++){
    const w=22-i*3, top=-i*16*tilt;
    p.fillStyle='#fff7df'; p.fillRect(-w*.7,top-14*tilt,w*1.4,14*tilt);
    for(let j=-1;j<=1;j++) {
      p.fillStyle=lit>.55?'#ffe68c':'#bb6452';
      p.fillRect(j*w*.42-1.9,top-11*tilt,3.8,11*tilt);
    }
    p.fillStyle='#436e78';
    p.beginPath(); p.moveTo(-w,top-15*tilt); p.quadraticCurveTo(-w*.67,top-9*tilt,0,top-24*tilt);
    p.quadraticCurveTo(w*.67,top-9*tilt,w,top-15*tilt); p.lineTo(.66*w,top-9*tilt+4); p.lineTo(-.66*w,top-9*tilt+4); p.fill();
  }
  p.strokeStyle='#b47649'; p.lineWidth=2;
  p.beginPath(); p.moveTo(0,-71*tilt);p.lineTo(0,-82*tilt);p.stroke();p.restore();
}

export function createLakePainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  canvas.width=1250; canvas.height=1766;
  const p=canvas.getContext('2d')!;
  p.scale(1.25,1.25);
  const map=terrain();
  const top=layer(745,229);
  top.drawImage(ink,0,0);
  top.globalCompositeOperation='destination-in';
  top.fillStyle=wash(top,0,229,'#0000','#000','#000','#000','#000','#000','#000','#0009','#0000');
  top.fillRect(0,0,745,229);
  const island=layer(174,31);
  island.drawImage(ink,-388,-221);
  const img=island.getImageData(0,0,174,31);
  for(let i=0;i<img.data.length;i+=4){
    const k=i/4, x=k%174, y=Math.floor(k/174);
    // 原书左半是浅色码头，不能与深绿树影一起按亮度抠。
    img.data[i+3]*=max(ease(191,105,img.data[i+2]),ease(220,245,img.data[i]))*
      min(ease(0,5,x),ease(174,163,x),ease(31,27,y));
  }
  island.putImageData(img,0,0);
  return (time: number,t: number,z: number,_manual: boolean)=>{
    const dawn=ease(art.dawn-.33,art.dawn+1.03,time)-ease(art.noon-.25,art.noon+.93,time);
    const rain=ease(art.rain-.1,art.rain+1.47,time)-ease(art.clear-.22,art.clear+1.53,time);
    const mist=rain*.65+dawn*.48;
    const pitch=.064+1.506*z, up=sin(pitch), forward=cos(pitch);
    // 低空时小岛停在最后一行与页注之间，高空停在清晨段与中午段之间。
    // 横屏的书窗只有半页高。到高空时再退一点，让两个湖湾都留在工具条下方。
    const wide=globalThis.innerWidth>globalThis.innerHeight ? ease(.55,1,z) : 0;
    const radius=231+529*z*z+227*wide, cx=574-65*z, cy=1231-279*ease(.23,.98,z)+105*wide;
    const scale=(d: number,h=0)=>779/(radius-forward*d-up*h);
    const Y=(d: number,h=0)=>cy+(up*d-forward*h)*scale(d,h);
    const tx=760-137*z;
    p.fillStyle=wash(p,0,1280,'#a8def1','#edf9f7','#fff4cf');
    p.fillRect(0,0,1000,1414);
    p.fillStyle='rgba(78,115,155,'+(dawn*.54+rain*.37)+')'; p.fillRect(0,0,1000,1414);
    p.save(); p.globalAlpha=(1-rain)*(1-dawn);
    const noon=ease(art.noon-.28,art.noon+1.1,time);
    halo(p,tx,179-340*z,205+80*noon,205+80*noon,'#fff4c1ec');
    oval(p,tx,179-340*z,44+9*noon,44+9*noon,'#fff9d9');p.restore();
    const edge=Y(-101), h=464-120*z;
    ranges(p,t,z,edge);
    // 高处地形图按扫描线透视投影，远岸压紧，近水纹理逐渐拉开。
    const limit=Y(-1270), overhead=ease(.18,.49,z), distant=1-overhead;
    p.save(); p.globalAlpha=distant;
    const sky=wash(p,edge-8,edge+74,'#b8e5e100','#73c7ca','#76bfd3');
    p.fillStyle=sky; p.fillRect(0,edge-8,1000,1500);
    p.globalAlpha=overhead;
    // 每条恰好占两行设备像素，避免相邻的半透明条带叠深。
    for(let i=max(0,Math.ceil(limit*1.25));i<1766&&overhead>0;i+=2){
      const y=i*.8;
      const d=(y-cy)*radius/(up*779+(y-cy)*forward);
      const next=(y+1.6-cy)*radius/(up*779+(y+1.6-cy)*forward);
      const s=scale(d), w=1600*s;
      p.drawImage(map,0,1280+d,1600,max(.34,next-d),cx-w/2,y,w,1.6);
    }
    p.restore();
    p.save();
    p.globalAlpha=distant*(.56-mist*.26);
    p.drawImage(top.canvas,-59-226*z,edge-h,1195+308*z,h);
    p.save(); p.translate(0,2*edge); p.scale(1,-1);
    p.globalAlpha*=.44;
    p.drawImage(top.canvas,-59-226*z,edge-h,1195+308*z,h);
    p.restore();
    // 水色来自原画底部的静水。倒影的亮线分条漂移。
    for(let i=0;i<60;i++){
      p.globalAlpha=distant*.37*ease(0,15,i)*ease(59,31,i);
      p.drawImage(ink,21+sin(i*2+t*1.7)*8,251+i*1.51,699,2,-2,edge+i*6,1005,6);
    }
    p.restore();
    p.save();
    p.globalAlpha=distant*(1-rain*.55);
    temple(p,113-141*z,edge-32,1.12,forward,dawn);
    if(dawn>.01){
      p.globalAlpha*=dawn;
      stars(p,t,z,edge);
      for(const [x,y] of [[106,51],[168,73],[234,58],[319,52],[320,63],[369,87],[890,53],[923,44],[968,50]]){
        const u=x-180*z;
        halo(p,u,edge-y,17,17,'#ffff91');oval(p,u,edge-y,3.3,3.4,'#fffdec');
        for(let j=0;j<10;j++){
          oval(p,u+4*cos(j*13+t),edge+y+(j-5)*6,3+2*sin(j+t),1.18,'#fff5b2cb');
        }
      }
    }
    p.restore();
    const k=scale(0), x=cx, y=cy;
    p.save();
    const crossing=ease(.23,.39,z)*ease(.93,.78,z);
    p.globalAlpha=.48-.26*crossing;
    oval(p,x,y+2*k,53*k,(12*up+2)*k,'#396975ae');
    p.globalAlpha=1-.65*crossing;
    oval(p,x,y,49*k,(14*up+1)*k,'#d7d5a5');
    for(let i=0;i<59;i++){
      const dx=cos(i*7.41)*36, dy=sin(i*7.41)*sin(i*19)*7;
      oval(p,x+dx*k,y+(dy*up-1.1)*k,(3+2*sin(i)+1)*k,4*k,['#649868','#9dba68','#457f66'][i%3]);
    }
    p.globalAlpha*=forward*(1-.68*ease(.025,.32,z));
    p.drawImage(island.canvas,x-55*k,y-17*k*forward,105*k,19*k*forward);
    p.restore();
    for(let i=0;i<82;i++){
      const d=27+(i*59.33+t*2)%142, a=scale(d);
      const u=sin(i*19.13)*153+3*cos(t+i*4.3), v=cx+u*a;
      if(v<0||v>1000) continue;
      oval(p,v,Y(d),(.87+.43*sin(t+i))*2.9*a,.73,'#efffff96');
    }
    // 晨雾和蒙蒙细雨只随词句推进；拖动滑杆时保留当前天气。
    if(mist>0){
      p.save(); p.globalAlpha=mist;
      p.fillStyle='#dee9f48a'; p.fillRect(0,0,1000,1414);
      for(let i=0;i<13;i++){
        halo(p,(188*i+t*11)%1550-287,edge-227+(i*83%340),460,70,'#f2f8ffd4');
      }
      p.restore();
    }
    if(rain>0){
      p.save(); p.globalAlpha=rain; p.strokeStyle='#f9feffde';p.lineWidth=1.32;
      for(let i=0;i<258;i++){
        const u=(i*.73+t*(.34+i%5*.029))%1;
        const v=(i*149.79)%1150-113*u, y=1450*u;
        p.beginPath();p.moveTo(v,y);p.lineTo(v-1.9,y+15);p.stroke();
      }
      for(let i=0;i<43;i++){
        const f=(t*1.27+i*.63)%1,d=36+i*33%150,a=scale(d);
        const x=cx+a*sin(i*8.33)*107;
        if (x<0||x>1000) continue;
        p.globalAlpha=rain*sin(f*PI)*.85;
        p.beginPath(); p.ellipse(x,Y(d),3*a*f,3*a*f*max(up,.22),0,0,tau); p.stroke();
      }
      p.restore();
    }
  };
}
