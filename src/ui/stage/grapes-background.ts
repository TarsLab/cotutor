/**
 * 《葡萄沟》原页动景。左栏的采收队伍和次页的待客场面取自书中两幅原图。
 * 同一段路上梯田、凉棚、藤梢离人越来越近。进晾房后，位置管看哪一排，朗读进度管果实脱水。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'grapes' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

function wash(c: Pen, x: number, y: number, u: number, v: number, ...colors: string[]) {
  const g = c.createLinearGradient(x, y, u, v);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function spot(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, 2 * PI);
  c.fillStyle = color;
  c.fill();
}

// 首页右半边是拼音和正文，谷口向右渐隐。
function valley(ink: HTMLImageElement, page: number) {
  const c = layer(1440, 594);
  c.fillStyle = wash(c,0,0,0,350,'#b8e7ed','#fff6dc','#fdf2d1');
  c.fillRect(0,0,1440,594);
  spot(c,726,128,62,62,'#ffffdd');
  for (let i=0; i<4; i++) {
    c.beginPath();
    c.moveTo(0,594);
    for (let x=0; x<=1440; x+=3) {
      const u=x+286*i;
      const y=151+38*i+67*sin(x*.003)+19*sin(u*.016)+24*cos(u*.011)+5*cos(.079*u)+2*sin(.5*u);
      c.lineTo(x,y);
    }
    c.lineTo(1440,594);
    c.fillStyle=wash(c,0,135+i*44,0,404,['#e0b197','#de9066','#ca7451','#bc8358'][i],'#fcdda2');
    c.fill();
  }
  c.drawImage(ink,0,772,1440,348,0,page?246:148,1440,page?348:446);
  c.globalCompositeOperation='destination-in';
  c.fillStyle=wash(c,0,444,0,594,'black','#0000');
  c.fillRect(0,0,1440,594);
  if (!page) {
    c.fillStyle=wash(c,365,0,503,0,'black','#0000002e');
    c.fillRect(0,0,1440,594);
  }
  return c.canvas;
}

// 晾房墙面的孔洞和斜光一起移动，在次页初始化时画一次。
function windowLight() {
  const c=layer(1120,490);
  c.transform(1,.044,-.035,1,0,-40);
  for(let i=0;i<7;i++) {
    for(let j=0;j<16;j++) {
      const x=78*j+(i%2)*34, y=68*i;
      c.fillStyle='#8e523b';
      c.fillRect(x,y,39,39);
      c.fillStyle='#fff3bc';
      c.fillRect(x+7,y,32,31);
      c.fillStyle=wash(c,x,y,x+99,y+123,'#fff8cd8c','#fff8d800');
      c.beginPath();
      c.moveTo(x+9,y);
      c.lineTo(x+39,y);
      c.lineTo(x+148,y+193);
      c.lineTo(x+107,y+189);
      c.fill();
    }
  }
  return c.canvas;
}

export function createGrapesPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art, page: number) {
  canvas.width=1250;
  canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  const hills=valley(ink,page);
  const wall=page ? windowLight() : undefined;
  const gate=layer(320,280);
  gate.drawImage(ink,1120,488,320,280,0,0,320,280);
  gate.globalCompositeOperation='destination-in';
  gate.fillStyle=wash(gate,0,162,0,280,'black','#0000');
  gate.fillRect(0,0,320,280);
  const paper=page ? wash(c,0,490,0,975,'#fffcef','#fafbee','#fff') : wash(c,0,0,0,1413,'#e2f4ec','#fffbe8','#fafbee','#fff','#fff');
  const ground=wash(c,0,388,0,484,'#fffcef00','#fffcef');
  const sky=wash(c,0,0,0,458,'#c5ebf0','#fff7d8','#f4d49a');
  const room=wash(c,0,0,0,451,'#a06b48','#d7985e','#eac78f','#a7714b');

  function leaf(x: number,y: number,s: number,a: number,i: number) {
    c.save();
    c.translate(x,y);
    c.rotate(a);
    c.scale(s,s);
    c.drawImage(ink,880+(i%3)*186,0,186,186,-93,-36,186,186);
    c.restore();
  }

  function bunch(x: number,y: number,s: number,a: number,i: number,dry=0) {
    c.save();
    c.translate(x,y);
    c.rotate(a);
    c.scale(s,s);
    if (dry<1) {
      c.save();
      c.globalAlpha*=1-dry;
      c.drawImage(ink,i*202,470,200,300,-100+14*dry,0,200-28*dry,300-47*dry);
      c.restore();
    }
    if (dry>0) {
      c.globalAlpha*=dry;
      c.drawImage(ink,816+(i%2)*150,478,150,225,-86,0,172,253);
    }
    c.restore();
  }

  function light(t: number,z: number,count: number,height: number) {
    for(let i=0;i<count;i++) {
      const k=(i+.5)/count, x=(1459*k+t*(3+k*15)+z*(i%7)*31)%1040-20;
      const y=height*(.5+.45*sin(i*27.14)) + 24*sin(t*.45+k*59);
      const r=1.1+2.1*k+sin(i-t);
      spot(c,x,y,r,r,'#fffeccbc');
    }
  }

  // 墙孔透入的光穿过几排木架，果串的摆幅随离墙的距离变化。
  function racks(t: number,z: number,dry: number) {
    c.fillStyle=room;
    c.fillRect(0,0,1000,500);
    if (wall) c.drawImage(wall,-120*z,0);
    for (let j=0;j<3;j++) {
      const s=[.31,.58,1.04][j]*(1+z*z*.51);
      c.save();
      c.translate(510-z*(40+52*j*j),[105,73,23][j]);
      c.scale(s,s);
      c.rotate(.055-j*.048);
      c.fillStyle=wash(c,0,-28,0,12,'#714127','#c2884b','#6d402a');
      c.fillRect(-2000,-28,4000,40);
      c.fillStyle='#704e31';
      for(const x of [-488,426]) c.fillRect(x,-150,32,1400);
      for (let i=-8; i<=10; i++) {
        const x=i*199-74+55*j;
        if(Math.abs(x*s-40-z*(40+52*j*j))>690) continue;
        const k=(i+9+j*11);
        bunch(x,5,.84+.11*cos(k*67),.045*sin(1.46*t+k), (k*3)%4,dry);
      }
      c.restore();
    }
    light(t*2,z,62,379);
  }

  function courtyard(time: number,t: number,z: number,manual: boolean) {
    // 尚未开读时，拖动可预览晾晒。开读后由“晾房”“葡萄干”两句推进。
    const preview=manual && time===0;
    const enter=preview ? ease(.1,.36,z) : ease(art.drying-.21,art.drying+1.08,time);
    const approach=ease(.19,.9,z);
    const dry=preview ? ease(.79,.98,z) : ease(art.raisins-1.58,art.raisins+.64,time);
    c.save();
    c.beginPath();
    c.rect(0,0,1000,488);
    c.clip();
    c.fillStyle=sky;
    c.fillRect(0,0,1000,490);
    // 从桌边横移到山坡。门框与门内的木架共用一个投影中心，穿门时只从门洞看进去。
    const zoom=.86+.84*z+1.4*approach+15*approach**3;
    const x=477+23*approach+784*(1-enter), y=254-32*approach;
    if (zoom<15 || enter<1) {
      c.drawImage(hills,-38-enter*60-z*141,-64-z*17,1160+235*z,517+88*z);
      c.save();
      c.translate(x,y);
      c.scale(zoom,zoom);
      c.drawImage(ink,884,190,556,286,-202,-175,556,286);
      c.restore();
    }
    if (enter>0 && z>.18) {
      const mag=.26+.74*ease(.22,.78,z);
      c.save();
      c.translate(x,y);
      c.beginPath();
      c.rect(-35*zoom,-64*zoom,70*zoom,131*zoom);
      c.clip();
      c.globalAlpha=ease(.18,.35,z);
      c.fillStyle='#a56c46';
      c.fillRect(-505,-271,1010,549);
      c.scale(mag,mag);
      c.translate(-500,-230);
      racks(t,z,dry);
      c.restore();
    }
    if (enter<1) {
      c.save();
      c.translate(-1065*enter,0);
      c.fillStyle=wash(c,664,0,1035,0,'#fffce1bd','#fffce100');
      c.fillRect(0,0,1035,490);
      const w=883+z*172;
      c.drawImage(ink,215,0,662,372,500-w*.5,-58-z*53,w,w*372/662);
      for (const sign of [-1,1]) {
        const x=500+sign*(391+67*z);
        bunch(x,-48+20*sign,.72+.17*z,.036*sin(t+sign),sign+1);
        for (let i=0;i<5;i++) leaf(x+55*(i-2),-24+21*cos(i),.69,i*.58-1.22+.08*cos(t+i),i);
      }
      light(t,z,27,338);
      c.restore();
    }
    c.fillStyle=ground;
    c.fillRect(0,388,1000,119);
    c.restore();
  }

  // 让四串在不同的光斑下依次显色，手动拖到近处时可以同时看清。
  function vine(time: number,t: number,z: number,manual: boolean) {
    const inShade=ease(.16,.49,z);
    const touch=ease(.64,1,z);
    const greeting=ease(art.guests-.91,art.guests+.24,time);
    const pass=ease(.21,.41,z);
    c.drawImage(hills,-80-76*z,-28-39*z,1300+234*z,577+167*z);
    c.save();
    c.globalAlpha=1-pass;
    const s=1.03+z*.74;
    c.translate(71-75*z-269*pass,116-103*z);
    c.scale(s,s);
    c.fillStyle=wash(c,0,71,0,476,'#e3b075','#f2d295','#f9efcb','#fffee500');
    c.beginPath();
    c.moveTo(21,154);
    c.bezierCurveTo(60,35,94,62,125,61);
    c.bezierCurveTo(105,93,111,188,145,278);
    c.quadraticCurveTo(228,354,179,485);
    c.lineTo(-29,474);
    c.fill();
    spot(c,84,447,48,8,'#b2844324');
    c.drawImage(ink,0,0,209,465,0,0,209,465);
    c.restore();

    // 木架的消失点在果农前方，横梁随走近升过头顶。
    const frame=2.71+1.59*z;
    const x=629-79*z, y=64-118*z-164*(1-inShade);
    c.save();
    c.globalAlpha=.94*ease(.27,.45,z);
    c.translate(x,y);
    c.scale(frame,2.06+z);
    c.drawImage(gate.canvas,-160,-28,320,280);
    c.restore();
    c.save();
    c.globalAlpha=inShade;
    for(let row=0;row<3;row++){
      const k=.47+.56*z+.19*row;
      for(let i=-1;i<18;i++){
        const j=i+row*23, u=(i-7)*(.65+.06*row)*k*87;
        const v=y-86+26*row+13*sin(j*.73);
        leaf(x+u,v,k*.77,sin(j*1.41)*.79+.09*cos(j+t),j+1);
      }
    }
    c.restore();

    // 正文两侧的叶片近于横梁，横滑时比远山移得更快。
    for (const sign of [-1,1]) {
      for(let i=0;i<14;i++){
        const a=1.29*sign+cos(i*44)*.56+.08*sin(t+i);
        const scale=.63+.19*z+.17*cos(i*17);
        const center=sign<0 ? -39 : 1075;
        const u=center+sign*(25-33*inShade+11*sin(i*4+z));
        const v=i*104-143*z+109;
        leaf(u,v,scale,a,i);
      }
    }
    c.save();
    const canopy=ease(.27,.426,z);
    c.globalAlpha=canopy;
    const size=.43+.68*z;
    for(const [i,u,v,k,angle] of [
      [3,289,222,.62,.068],[2,144,260,1.08,-.05],[1,312,35,.65,-.16],[0,102,37,.73,.04],
      [2,887,-3,.54,-.02],[0,978,28,.74,-.03],
    ]) {
      const anchor=u>500?920:209;
      const px=anchor+(u-anchor)*size, py=v+(1-touch)*(i%2 ? 35 : -32)-209*(1-canopy);
      const wave=.025*sin(t*1.36+i*3.1);
      const glint=manual ? .4 : ease(i-.44,i+.24,time-art.colors)-ease(i+.61,i+1.31,time-art.colors);
      c.save();
      c.translate(px,py);
      if (glint>0) {
        const sun=c.createRadialGradient(0,99,20,0,112,142);
        sun.addColorStop(0,'#fff3a6');
        sun.addColorStop(1,'#ffffc300');
        c.globalAlpha*=glint;
        c.fillStyle=sun;
        c.fillRect(-145,-35,290,290);
        c.globalAlpha=canopy;
      }
      if (v>100) {
        c.beginPath();
        c.moveTo(6,11);
        c.bezierCurveTo(58,-81,-106,-97,-126,-348);
        c.strokeStyle='#8b6d2c';
        c.lineWidth=6*size;
        c.stroke();
        leaf(-58,-104,size*.63,.94+wave,i);
      }
      const m=size*k*(1+.091*glint);
      bunch(0,0,m,wave+angle,i);
      leaf(-13,-27,m*.81,.86+wave*3,i+1);
      leaf(13,-41,m*.66,-.73+wave*3,i+2);
      c.restore();
    }
    c.restore();

    // 页边近景保留在第二自然段旁，翻到“五光十色”一行仍能看到果串。
    for(const sign of [-1,1]){
      const u=sign<0 ? 43 : 992;
      const v=(sign<0?742:913)-94*z;
      const sz=.41+.17*z;
      c.beginPath();
      c.moveTo(u-4*sign,v+13);
      c.bezierCurveTo(u+12*sign,v-52,u+91*sign,v-32,u+66*sign,v-166);
      c.strokeStyle='#828135';
      c.lineWidth=5;
      c.stroke();
      leaf(u+39*sign,v-44,.79,sign*1.47+.075*sin(t),2);
      bunch(u,v,sz,.063*sin(.93*t+sign),sign+1);
      leaf(u,v-22,.91*sz,-sign*.72+.08*sin(t),1);
      leaf(u,v-10,sz,sign*.82+.07*cos(t),2);
    }
    c.save();
    c.globalAlpha=greeting;
    c.translate(423-4*z,1162-45*greeting);
    spot(c,0,79,101,15,'#b4a46752');
    for(let i=0;i<4;i++)leaf(-57+39*i,58,.44,PI+(i-1.5)*1.1+.075*sin(t+i),i);
    for(let i=0;i<4;i++)bunch(-65+42*i,6+9*cos(i*21),.29,.74-i*.47,i);
    c.restore();
    light(t,z,32,606);
  }

  return (time: number,t: number,z: number,manual: boolean)=>{
    c.fillStyle=paper;
    c.fillRect(0,0,1000,1413);
    if(page) courtyard(time,t,z,manual);
    else vine(time,t,z,manual);
  };
}
