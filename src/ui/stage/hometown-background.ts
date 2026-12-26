/**
 * 园地《画家乡》的五张水彩。涛涛在题名下的沙滩，续页保留山山的原画，横幅随段落换景。
 * 图集前五行分别是远景和人物，最后一行是原画、渔船、羊和近景。印刷字和拼音由原页另画。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art=Extract<LandscapeDesign,{renderer:'hometown'}>['art'];
type Pen=CanvasRenderingContext2D;
const { sin,cos,PI }=Math;

function dot(c: Pen,x: number,y: number,w: number,h: number,color: string,a=0) {
  c.fillStyle=color;
  c.beginPath();
  c.ellipse(x,y,w,h,a,0,2*PI);
  c.fill();
}

function wash(c: Pen,from: number,to: number,...colors: string[]) {
  const g=c.createLinearGradient(0,from,0,to);
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
  return g;
}

function gulls(c: Pen,t: number,y: number,z: number) {
  for(let i=0;i<5;i++){
    const x=(49*t+83*i+154*z)%1140-70;
    const visible=y>800?1-ease(307,361,x)+ease(574,620,x):1;
    if(visible<=0)continue;
    c.save();c.globalAlpha*=visible;
    const h=y+12*sin(i*5+.7*t), k=5+i;
    const lift=5+6*cos(t*4+i);
    c.strokeStyle='#446776af'; c.lineWidth=1.9;
    c.beginPath();
    c.moveTo(x-2*k,h-lift);
    c.quadraticCurveTo(x-k,h-8,x,h);
    c.quadraticCurveTo(x+k,h-8,x+2*k,h-lift);
    c.stroke();c.restore();
  }
}

function shell(c: Pen,x: number,y: number,s: number,a: number) {
  c.save();
  c.translate(x,y); c.rotate(a); c.scale(s,s);
  dot(c,2,0,18,6,'#b0653c49');
  for(let j=-3;j<=3;j++) {
    c.rotate(j*.31);
    dot(c,0,-10,5,12,j%2?'#df8c6c':'#ffefce');
    dot(c,0,-13,2,8,'#fffcdebe');
    c.rotate(-j*.31);
  }
  c.restore();
}

function shore(c: Pen,ink: HTMLImageElement,t: number,z: number) {
  c.drawImage(ink,0,0,1100,252,-25-153*z,895-18*z,1100+247*z,298);
  const sun=329-49*z;
  dot(c,sun,975-9*z,36,36,'#fff6bf');
  dot(c,sun,975-9*z,48,48,'#fff3bb45');
  for(const [i,u,d,size] of [[1,96,-73,.48],[2,228,-31,.27],[3,641,36,.35],[4,829,66,.55]]) {
    const x=u+d*z+23*sin(t*.22+i);
    const y=1013+9*sin(i*2)-7*z+sin(t*1.44+i)*3;
    const k=size*(1+.35*z);
    c.save();c.translate(x,y);c.scale(k,k);c.rotate(.026*cos(t+i));
    c.drawImage(ink,280,1260,270,142,-135,-120,270,142);
    c.restore();
  }
  gulls(c,t,942,z);
  c.fillStyle=wash(c,1008,1166,'#f9fffd00','#e8f9fad9','#dff4f6f8');
  c.fillRect(0,1008,1000,159);
  c.fillStyle=wash(c,1166,1408,'#dff4f6','#fff3d9','#ffdba0','#fffafa');
  c.fillRect(0,1166,1000,248);
  for(let row=0;row<3;row++){
    c.beginPath();c.moveTo(-5,1166);
    for(let x=-5;x<=1010;x+=7){
      const y=1232-5*z+8*sin(.006*x+z)+6*cos(x*.019+.71*t)+3*sin(x*.09+t+row);
      c.lineTo(x,y-row*9+6*cos(row+t));
    }
    c.lineTo(1008,1166);
    c.fillStyle=wash(c,1166,1232,'#dff4f6',['#91d9d7','#69c8d6','#43accd'][row]);
    c.fill();c.strokeStyle='#fffdf7ae';c.lineWidth=4;c.stroke();
  }
  for(let i=0;i<90;i++){
    const x=(137*i+43*z)%1000,y=1209+12*sin(i+t*.65);
    dot(c,x,y,2+i%9,1.7,'#ffffffab');
  }
  const x=589+202*z, y=1296+36*z, scale=.32+.28*z;
  for(const [i,a,b,v] of [[0,479,516,1276],[1,504,584,1312],[2,761,895,1244],[3,833,973,1288],[4,656,940,1322],[5,907,1058,1261]]){
    c.save(); c.translate(a+(b-a)*z,v+12*z);
    if(i%3) shell(c,0,0,.28+.49*z+sin(i)*.12,i*1.7);
    else for(let j=0;j<5;j++) {
      c.rotate(PI*.4);
      dot(c,0,6+3*z,3+z,8+6*z,'#de7658');
      dot(c,0,7,1.6,4,'#ffc787');
    }
    c.restore();
  }
  dot(c,x,y-1,71+25*z,9,'#c9855c45');
  c.save(); c.translate(x,y);c.scale(scale,scale);
  c.rotate(.032*sin(t*2));
  c.drawImage(ink,1103,1,334,250,-167,-243,334,250);
  shell(c,-62,-22,1.44,.14);
  c.restore();
  c.fillStyle=wash(c,898,942,'#fff','#fff0');
  c.fillRect(0,898,1000,44);
}

// 图集同时保留了整幅原画和独立的山山。只在初始化时沿人物轮廓取左右的纸色补回山路。
function hillPath(ink: HTMLImageElement) {
  const hill=layer(278,330);
  hill.drawImage(ink,1102,253,336,250,98,182,151,112);
  const mask=hill.getImageData(0,0,278,330).data;
  hill.drawImage(ink,0,1260,278,330,0,0,278,330);
  const image=hill.getImageData(0,0,278,330), values=image.data;
  for(let y=181;y<295;y++) {
    let l=230,r=106;
    for(let x=115;x<228;x++) {
      const k=4*(278*y+x);
      if(mask[k+3]+mask[k+3+278*4]+mask[k+3-278*4]<24)continue;
      l=Math.min(l,x-3);r=Math.max(r,x+3);
    }
    const a=(278*y+l)*4,b=(278*y+r)*4;
    for(let j=a+4;j<b;j+=4) {
      const t=ease(a,b,j);
      for(let i=0;i<3;i++) values[j+i]=values[a+i]+(values[b+i]-values[a+i])*t;
    }
  }
  // 原画石阶是白灰相间的短笔触，补色沿路面略作晕染。
  const raw=values.slice();
  for(let y=181;y<284;y++)for(let x=140;x<202;x++){
    const a=ease(139,153,x)*ease(202,188,x)*ease(180,188,y)*ease(284,273,y);
    const pos=(278*y+x)*4;
    for(let k=0;k<3;k++){
      let shade=0;
      for(let j=-9;j<=9;j++)shade+=raw[pos+4*(j*278+(j*37%8))+k];
      values[pos+k]+=a*(shade/19+sin(pos*113)*2.5-values[pos+k]);
    }
  }
  hill.putImageData(image,0,0);
  return hill.canvas;
}

// 原画山谷的消失点在石桥上，近处的蘑菇与树冠从两侧进入。
function valley(c: Pen,ink: HTMLImageElement,hill: HTMLCanvasElement,t: number,z: number) {
  c.save();
  c.beginPath(); c.rect(652,0,348,438); c.clip();
  const s=1.36+.37*z;
  c.drawImage(hill,837-160*s,409-293*s,278*s,330*s);
  for(let i=0;i<9;i++) {
    const x=837-76*s+16*sin(i), y=409-69*s+8*sin(t*2.3+i);
    dot(c,x,y,3+i%5,.84,'#f9ffffc2');
  }
  c.save();
  const k=.58+.30*z;
  c.translate(845+21*z+3*cos(2*t),409-4*Math.abs(sin(2*t)));
  c.scale(k,k);c.rotate(.023*cos(t*2));
  c.drawImage(ink,1102,253,336,250,-168,-243,336,250);
  c.restore();
  c.drawImage(ink,560,1260,345,269,946+87*z+4*sin(t),-38+36*z,150+39*z,126);
  for(let i=0;i<3;i++){
    const x=912+24*i+16*z,y=412-9*cos(i*7);
    const k=6+9*z+3*sin(i);
    dot(c,x,y-k*.7,k*.39,k*.73,'#efdeba');
    dot(c,x,y-k*1.4,k,k*.62,'#b97b46');
    dot(c,x-2,y-k*1.7,k*.33,k*.19,'#ffdfbc');
  }
  const side=c.createLinearGradient(652,0,713,0);
  side.addColorStop(0,'white');side.addColorStop(1,'#fff0');
  c.fillStyle=side; c.fillRect(652,0,61,438);
  c.fillStyle=wash(c,408,438,'#fff0','white');c.fillRect(652,408,355,30);
  c.restore();
}

function fowl(c: Pen,t: number,x: number,y: number,k: number,duck: boolean) {
  c.save();c.translate(x,y);c.scale(k,k);
  dot(c,0,2,19,4,'#57824766');
  c.strokeStyle='#c17a30';c.lineWidth=2.2;
  c.beginPath();
  for(let i of [-1,1]){
    c.moveTo(4*i,-9);
    c.lineTo(4*i+3*i*sin(4*t),0);
  }
  c.stroke();
  dot(c,-14,-19,7,12,duck?'#f9f9df':'#274e5f',-.67);
  dot(c,0,-14,15,9,duck?'#fffcea':'#c66734');
  dot(c,-2,-15,10,5,duck?'#e1d6bb':'#b44a32',-.1);
  c.translate(12,-23+3*sin(t*3));
  if(!duck)dot(c,-2,-6,5,4,'#bf4531');
  dot(c,0,0,6,7,duck?'#fffadb':'#ebac5c');
  dot(c,6,1,5,2,'#ee8e31');dot(c,2,-1,1.4,1.4,'#302d38');
  c.restore();
}

// 平平和京京由膝盖领跑。膝、脚踝和鞋尖依次经过支撑、蹬地、收腿三个位置。
function runner(c: Pen,ink: HTMLImageElement,i: number,phase: number) {
  const girl=i===2;
  for(let leg of [-1,1]){
    const stride=leg*cos(phase),lift=leg*sin(phase);
    const hip=-39+14*leg, y=girl?170:166;
    const knee=hip+11+stride*27, h=y+36-17*Math.max(0,stride);
    const ankle=knee-18+stride*18-18*lift, foot=h+30-19*Math.max(0,lift);
    c.strokeStyle=leg>0?'#f0ac83':'#d58160'; c.lineWidth=16;c.lineCap='round';c.lineJoin='round';
    c.beginPath();c.moveTo(hip,y-20);c.lineTo(knee,h);c.lineTo(ankle,foot);c.stroke();
    c.save();c.translate(ankle,foot);c.rotate(-.22-.29*lift);
    dot(c,0,-5,9,12,'#fffcde');dot(c,6,6,17,8,girl?'#c44f46':'#314968');
    dot(c,7,10,17,3,'#ffe8c2');c.restore();
  }
  c.drawImage(ink,1102,i*252+1,336,250,-168,1,336,250);
}

function village(c: Pen,ink: HTMLImageElement,t: number,i: number,z: number,mountainDetail: boolean) {
  c.save();
  c.translate(0,778);
  const wide=1100+249*z;
  c.drawImage(ink,0,i*252,1100,252,498-wide*.5-30*z,-29*z,wide,278+38*z);
  if(i<4)gulls(c,t,48,z);
  if(i===2){
    for(let j=0;j<5;j++)fowl(c,t+j,276+38*j-68*z+12*cos(.42*t),188+6*cos(j),.6+.39*z,j<2);
  }
  if(i===3){
    for(let j=0;j<9;j++){
      const k=.63+.36*z+.25*cos(j*4);
      const x=[193,346,520,613,95,248,420,190,545][j]+8*sin(.71*t+j)-72*z;
      const y=171+8*j+6*sin(j*16);
      dot(c,x,y,44*k,8,'#68865152');
      c.save(); c.translate(x,y); c.rotate(.046*sin(t*1.78+j));c.scale(k,k);
      c.drawImage(ink,282,1406,266,186,-112,-101,224,157);
      c.restore();
    }
  }
  if(i===4){
    const s=.77+z*.28;
    c.drawImage(ink,1172,1260,268,330,822-97*z,226-246*s,199*s,246*s);
  }
  const phase=t*(i===3?6.2:7.3);
  const x=i===3 ? 852-128*z+23*sin(t*.62) : i===4 ? 357+224*z+37*sin(t*.58) :
    i===2 ? 674-148*z+54*sin(t*.57) : 512+147*z+14*sin(t*.65);
  const base=189+67*z;
  const scale=.33+.645*z;
  if(i===1) {
    for(let j=0;j<22;j++) {
      const u=276+78*cos(j*.62)+6*z;
      const v=203+17*sin(j*.62)+3*sin(t+j);
      dot(c,u,v,3+j%8,.83,'#cffefe9e');
    }
    for(let j=0;j<11;j++){
      const u=424+26*j+19*cos(j),v=251-12*cos(j);
      const k=5+z*(13+8*sin(j*4));
      dot(c,u,v-k*.7,k*.32,k*.73,'#f6deb9');
      dot(c,u,v-k*1.54,k,k*.62,j%2?'#b4603d':'#c88245');
      dot(c,u-2,v-k*1.8,k*.33,k*.19,'#ffdfbccc');
      dot(c,u+k*.53,v-k*1.46,k*.16,k*.14,'#ffdfbc');
    }
    const u=321+143*sin(t*.41), v=147+23*cos(1.3*t), flap=8+6*sin(12*t);
    for(const side of [-1,1]) {
      dot(c,u+side*flap,v,flap,12,'#d2613d',side*.73);
      dot(c,u+side*flap,v+5,flap*.63,8,'#facc48',side*.53);
    }
  }
  if(!mountainDetail){
    dot(c,x,base,93*scale,10*scale,'#45545245');
    c.save();
    c.translate(x,base-(i===1?3:9)*scale*Math.abs(sin(phase)));
    c.scale(scale,scale);c.rotate(.026*sin(phase));
    c.translate(0,-244);
    if(i===2||i===4)runner(c,ink,i,phase);
    else c.drawImage(ink,1102,i*252+1,336,250,-168,1,336,250);
    c.restore();
  }
  if(i===4||i===1) {
    for(const sign of [-1,1]){
      const s=.48+.52*z;
      c.drawImage(ink,560,1260,345,340,500+sign*(461+88*z)-170*s+2*sin(t*2),266-334*s,345*s,340*s);
    }
  }else if(i===2){
    for(const sign of [-1,1]){
      const s=.41+.36*z;
      c.drawImage(ink,910,1260,256,340,500+sign*(318+123*z)-121*s+4*sin(t*2),271-279*s,256*s,340*s);
    }
  }
  for(let j=0;j<130;j++){
    const x=(j*133+z*241)%1000,y=260+9*sin(j*5.3);
    if(Math.abs(x-500)<245)continue;
    dot(c,x,y,2.8,9+j%9,j%2?'#60934baf':'#abc64eba',.43*sin(t+j));
    if(j%4===0)dot(c,x,y-10,4,4,j%8?'#fcd966':'#fffdeb');
  }
  c.restore();
}

export function createHometownPainter(canvas: HTMLCanvasElement,ink: HTMLImageElement,art: Art,page: number) {
  canvas.width=1250;
  canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  const hill=page ? hillPath(ink) : null;
  const top=wash(c,778,817,'#fff','#fff0');
  const bottom=wash(c,1020,1050,'#fff0','#fff');
  const turns=[art.plain,art.steppe,art.city];
  return (time: number,t: number,z: number,manual: boolean)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1413);
    if(!hill) {
      c.save();c.beginPath();c.rect(0,898,1000,515);c.clip();
      shore(c,ink,t,z);
      c.restore();
      return;
    }
    // 未开读先试滑杆时，每一程都先拉近，再把下一张画带入视野。朗读后固定当前段落。
    const preview=manual && time<art.mountain;
    const cursor=preview?4*z:time;
    let scene=1,blend=0;
    for(const [i,at] of turns.entries()){
      const p=preview?ease(i+.78,i+1,cursor):ease(at-.18,at+.62,time);
      if(p===1) scene++;
      else { blend=p;break; }
    }
    const distance=preview?ease(0,.78,cursor-scene+1):z;
    const mountain=scene===1&&!manual;
    valley(c,ink,hill,t,scene===1?distance:.13);
    c.save();
    c.beginPath();c.rect(0,778,1000,272);c.clip();
    const panels=blend>0?2:1;
    for(let j=0;j<panels;j++){
      c.save();
      c.translate((j-blend)*1000,0);
      c.beginPath();c.rect(0,778,1000,272);c.clip();
      village(c,ink,t,scene+j,j&&preview?0:distance,!j&&mountain);
      c.restore();
    }
    if(blend>0){
      const x=1000*(1-blend);
      const rim=c.createLinearGradient(x-48,0,x+48,0);
      rim.addColorStop(0,'#fff0');rim.addColorStop(.5,'#fff');rim.addColorStop(1,'#fff0');
      c.fillStyle=rim;c.fillRect(x-48,778,96,272);
    }
    c.fillStyle=top;c.fillRect(0,778,1000,39);
    c.fillStyle=bottom;c.fillRect(0,1020,1000,30);
    c.restore();
  };
}
