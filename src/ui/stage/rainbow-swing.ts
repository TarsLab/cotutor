/**
 * 《彩虹》续页，供原页画笔调用。原画的木板和孩子一起绕吊点摆动，手以上的绳子重新接到树枝或桥上。
 * 导读文字在左边，摆幅与视角一起变化，让伸出的脚始终留在右侧插画里。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Pen = CanvasRenderingContext2D;
type Art = Extract<LandscapeDesign,{renderer:'rainbow'}>['art'];
const { sin,cos,PI }=Math;

function oval(c: Pen,x: number,y: number,w: number,h: number,color: string,a=0) {
  c.beginPath();
  c.ellipse(x,y,w,h,a,0,2*PI);
  c.fillStyle=color;
  c.fill();
}

// 保留衣裙上白色的小花和手掌里握着的绳子。图外白云的蓝边按冷暖差单独分离。
function rider(ink: HTMLImageElement) {
  const c=layer(222,193);
  c.drawImage(ink,183,1402,222,193,0,0,222,193);
  const image=c.getImageData(0,0,222,193), p=image.data;
  for (let y=0; y<193; y++) for(let x=0;x<222;x++) {
    const j=4*(222*y+x);
    if ((y<63 && (x<130 || p[j+1]-p[j+2]>40 && p[j]>195)) || (x>79 && x<107 && y<70)) p[j+3]=0;
    else {
      const white=Math.min(p[j],p[j+1],p[j+2]);
      if(((x-145)/14)**2 + ((y-84)/19)**2 > 1) p[j+3]*=Math.max(ease(222,170,white),ease(1,20,p[j]-p[j+1]));
    }
  }
  c.putImageData(image,0,0);
  return c.canvas;
}

function garden() {
  const c=layer(1100,585);
  const green=['#a9c951','#6aaf67','#78ba83','#d2db79','#4a946d'];
  for(let i=0;i<3;i++) {
    c.beginPath();
    c.moveTo(0,585);
    for(let x=0;x<1105;x+=4) c.lineTo(x,479+16*i+13*sin(x*.004+4*i)+6*cos(x*.011));
    c.lineTo(1100,585);
    c.fillStyle=['#bedcd4','#bada93','#88c570'][i];
    c.fill();
  }
  for(let i=0;i<1800;i++){
    const x=i*431%1100, y=480+(i*19%151);
    oval(c,x,y,2+3*(1+cos(i)),2+2*(1+sin(i)),green[i%5]+'4e',i);
  }
  for(let i=0;i<4;i++){
    const x=680+54*i,y=431-i*5;
    c.fillStyle='#fff1c0';c.fillRect(x,y,57,56);
    c.beginPath(); c.moveTo(x-8,y+1); c.lineTo(x+20,y-23);
    c.lineTo(x+59,y-18);c.lineTo(x+67,y+4);c.fillStyle='#d58460';c.fill();
    c.fillStyle='#765844'; c.fillRect(x+9,y+13,9,13);
  }
  const wood=c.createLinearGradient(966,0,1071,0);
  wood.addColorStop(0,'#895544');wood.addColorStop(.48,'#af7854');wood.addColorStop(1,'#724838');
  c.fillStyle=wood;
  c.fill(new Path2D('M947 577 Q1016 428 985 195 Q979 107 958 104 Q853 67 683 72 L676 62 Q900 44 965 73 Q930 36 894 10 L936 -2 Q992 57 1013 57 L1047 -5 L1100 0 L1097 578Z'));
  for(let i=0;i<98;i++){
    const x=1000+i%60,y=105+i*37%388;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+14,y+12,x+8,y+55);
    c.lineWidth=1+i%3;c.strokeStyle=i%3?'#652f2d37':'#f7ce8249';c.stroke();
  }
  for(let i=0;i<1200;i++){
    const x=i*241%1120,y=(i*113%137)-88+26*cos(x*.017);
    if(x>772 && x<966 && y>43) continue;
    oval(c,x,y,11+7*sin(i),6+3*cos(i),green[i%5]+'cd',i);
  }
  for(let i=0;i<680;i++){
    const x=1100*(1+sin(137*i))*.5;
    const y=486+19*sin(x*.0045)+sin(i)*23;
    if(x>160 && x<690 && y<481) continue;
    oval(c,x,y,8+6*cos(i),6+4*sin(i),green[(i*3)%5]+'be',i);
    if(i%5===0)oval(c,x+7,y-3,4,4,i%2?'#ffd98a':'#ffa9a9');
  }
  return c.canvas;
}

function bridge(ink: HTMLImageElement) {
  const c=layer(1200,156);
  // 同一条弧沿桥面法线叠七色，再用原画天空压出纸面笔触。
  for(const [i,color] of ['#f29399','#feba84','#ffe889','#a6dc7d','#81dcca','#89bde6','#b59bd4'].entries()) {
    const y=80+i*8;
    c.beginPath();
    c.moveTo(-30,y-30);
    c.bezierCurveTo(386,y-98,891,y-84,1235,y+21);
    c.lineWidth=13;
    c.strokeStyle=color+'d6';
    c.stroke();
  }
  c.globalCompositeOperation='source-atop';
  c.globalAlpha=.32;
  c.drawImage(ink,0,785,746,115,0,0,1200,156);
  return c.canvas;
}

// 彩云叠几层湿笔，边缘颗粒固定在每朵云上，停读时仍随秋千的尾流飘动。
function clouds() {
  const colors=['#f997ba','#ffa568','#ffe888','#90e7bd','#8ccaff','#af9be5','#ffaad3','#dbecfd'];
  const c=layer(152*colors.length,152);
  colors.forEach((hue,i)=>{
    c.save();
    c.translate(152*i+76,76);
    for(let j=0;j<6;j++){
      const x=j?32*cos(j*1.4+i):0, y=j?26*sin(j*1.4+i):0, r=j?33+8*cos(i+j):56;
      const g=c.createRadialGradient(x,y-12,2,x,y,r);
      g.addColorStop(0,'#fffdfa7a');
      g.addColorStop(.52,hue+'ac');g.addColorStop(.88,hue+'69');g.addColorStop(1,hue+'00');
      c.fillStyle=g; c.fillRect(x-r,y-r,2*r,2*r);
    }
    c.restore();
  });
  const pixels=c.getImageData(0,0,c.canvas.width,152), p=pixels.data;
  for(let i=0;i<p.length;i+=4){
    const k=sin(i*13.82)*7+cos(i*2.27)*5;
    for(let j=0;j<3;j++)p[i+j]+=k;
  }
  c.putImageData(pixels,0,0);
  return c.canvas;
}

export function createRainbowSwing(c: Pen,ink: HTMLImageElement,art: Art) {
  const child=rider(ink),tree=garden(),rainbow=bridge(ink),puffs=clouds();
  const fade=c.createLinearGradient(0,456,0,524);
  fade.addColorStop(0,'#ffffff00'); fade.addColorStop(1,'#fff');
  function mist(x: number,y: number,size: number,hue: number) {
    c.drawImage(puffs,152*hue,0,152,152,x-76*size,y-60*size,152*size,120*size);
  }
  return (time: number,t: number,z: number,manual: boolean)=>{
    const flight=ease(.12,.86,z);
    const swing=manual||time<18 ? 1 : ease(art.swing-1,art.swing+.56,time);
    const cloud=(manual||time<18 ? 1 : ease(art.cloud-.99,art.cloud+.32,time))*ease(.54,.94,z);
    const phase=t*2.48, theta=(.069+.122*swing)*sin(phase);
    const px=838-6*z, py=65+9*z;
    const length=288-14*z;
    const x=px-length*sin(theta),y=py+length*cos(theta);
    const scale=.88-.07*swing+.054*z+.026*sin(phase);
    const angle=.11-.52*theta;
    c.save();
    c.fillStyle='#fff'; c.fillRect(0,0,1000,524);
    c.drawImage(ink,0,785,746,500,-166+66*sin(t*.098),-36+27*z,1310,850);
    c.save();
    c.globalAlpha=.54-.26*z;
    c.drawImage(ink,425,1285,356,337,-174+85*z+41*sin(t*.12),-32+25*z,1252,663);
    c.restore();

    c.save();
    c.globalAlpha=1-ease(.17,.61,z);
    c.drawImage(tree,0,0,1100,208,-8+13*z,0,1100,208);
    c.drawImage(tree,0,208,1100,377,-8+13*z,208,1100,377+650*z*z);
    c.restore();
    c.save();
    c.globalAlpha=ease(.15,.53,z);
    c.drawImage(rainbow,-75-71*z,-8*(1-flight),1200,156);
    c.restore();
    if (flight) {
      c.save();
      c.globalAlpha=flight*.82;
      for(let i=0;i<13;i++) mist(82*i-20+26*sin(t*.28+i),485+28*sin(i*5+t*.3),1.58,7);
      c.restore();
    }

    // 悬点固定在枝头或桥面。板面、两只手和绳端共用一次旋转，转到最高点也不脱手。
    for(const [u,v,dx] of [[-39,-102,-32],[-26,-80,30]]) {
      const a=px+dx,b=py+dx*.21;
      const hx=x+scale*(u*cos(angle)-v*sin(angle)),hy=y+scale*(u*sin(angle)+v*cos(angle));
      c.beginPath(); c.moveTo(a,b);
      c.quadraticCurveTo((hx+a)*.5-3*cos(phase),(hy+b)*.5,hx,hy);
      c.lineWidth=2.4;c.strokeStyle='#be6c38';c.stroke();
      c.lineWidth=1.25;c.strokeStyle='#ffcf67';c.stroke();
      oval(c,a,b,4.3,4.5,'#b3703d');
      oval(c,a-1,b-1,2,2,'#ffca6b');
    }
    if(cloud>0) {
      c.save();
      c.globalAlpha=.77*cloud;
      for(let i=13;i>=0;i--){
        const past=.191*sin(phase-.175*i);
        const tx=px-length*sin(past)+43*cos(i*2);
        const ty=py+length*cos(past)+36+22*sin(i*4+t);
        mist(tx,ty,.93-.018*i,i%7);
      }
      c.restore();
    }
    c.save();
    c.translate(x,y); c.rotate(angle); c.scale(scale,scale);
    c.drawImage(child,-109,-170);
    c.restore();
    if (cloud>0) {
      c.save();
      c.globalAlpha=.76*cloud;
      for(let i=0;i<7;i++) mist(x-65+22*i,y+31+11*sin(phase+i),.48+.17*cos(phase-i),i);
      c.restore();
    }
    c.fillStyle=fade; c.fillRect(0,456,1000,68);
    c.restore();
  };
}
