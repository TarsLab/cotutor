/**
 * 《场景歌》的原页画笔。四节共用一片天空和纸纹，按朗读时标换景。开读前可横滑预览四节，
 * 开读后拖动只改变远近。正文靠中，插图沿两边铺到页下注，原书的柳树与鸟留在近景。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'counters' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

function wash(c:Pen, y:number, end:number, ...colors:string[]) {
  const g=c.createLinearGradient(0,y,0,end);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}

function dab(c:Pen,x:number,y:number,w:number,h:number,color:string,a=0) {
  c.fillStyle=color;
  c.beginPath(); c.ellipse(x,y,w,h,a,0,2*PI); c.fill();
}

function shape(c:Pen,d:string,color:string|CanvasGradient) {
  c.fillStyle=color; c.fill(new Path2D(d));
}

function stroke(c:Pen,d:string,color:string,width:number) {
  c.lineWidth=width; c.strokeStyle=color; c.stroke(new Path2D(d));
}

function mist(c:Pen,x:number,y:number,w:number,h:number,color:string) {
  c.save(); c.translate(x,y); c.scale(w,h);
  const g=c.createRadialGradient(0,0,.2,0,0,1);
  g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
}

// 纸纤维固定在原纸上，推拉或停读时都不会闪。
function paper() {
  const p=layer(1000,1413);
  let seed=514;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<7000;i++) {
    const x=random()*1000,y=random()*1413;
    dab(p,x,y,random()*15+.2,random()*9+.5,i%2?'#fffefa18':'#6ca1ad09',random()-.5);
  }
  const grain=p.getImageData(0,0,1000,1413),b=grain.data;
  for(let i=0;i<b.length;i+=4) {
    if(b[i+3]>21) continue;
    const a=random();
    b[i]=a<.5?61:255; b[i+1]=a<.5?85:255; b[i+2]=a<.5?100:246; b[i+3]=random()*20;
  }
  p.putImageData(grain,0,0);
  return p.canvas;
}

function sky(c:Pen,ink:HTMLImageElement,t:number,z:number,kind:number) {
  const horizon=kind===0?670:792;
  c.fillStyle=wash(c,0,horizon,['#86d2e8','#95d9df','#92d6e7','#ffd5ad'][kind], '#f9feff','#fff9e9');
  c.fillRect(0,0,1000,1413);
  c.globalCompositeOperation='multiply';
  c.drawImage(ink,0,0,746,211,-145+50*sin(t*.08)-64*z,0,1400,horizon);
  c.globalCompositeOperation='source-over';
  const x=827-35*z;
  mist(c,x,227,173,173,'#fff5b8');
  dab(c,x,227,46,46,'#fffdda');
  for(let i=0;i<10;i++){
    const px=(i*257+t*(3+i%4)+62)%1470-230,py=111+i*37;
    for(let j=-2;j<=2;j++) mist(c,px+j*33,py+9*j*j,115,54,'#ffffff98');
  }
  for(let i=0;i<3;i++){
    const y=horizon-20+13*i;
    c.beginPath(); c.moveTo(-5,y+12);
    for(let x=-5;x<1010;x+=5){
      const a=x+z*(26+37*i)+195*i;
      c.lineTo(x,y-(1.58+.72*sin(a*.015)+.44*cos(a*.023)+.13*sin(a*.084)+.06*cos(a*.31))*(84-i*22));
    }
    c.lineTo(1010,y+12);
    c.fillStyle=wash(c,y-200,y,['#82bbcb76','#559bad75','#4399866a'][i],'#d4eade');
    c.fill();
  }
  c.fillStyle=wash(c,horizon,1413,...[
    ['#c4e8eb','#b2e6ed','#d0f1ed','#5cb4b9'], ['#cde49d','#fae8a9','#b3d689'],
    ['#c0dfb6','#d4f3d6','#79b289'], ['#c3e4ac','#fbe0ac','#89c981'],
  ][kind]);
  c.fillRect(0,horizon,1000,1413-horizon);
}

export function createCountersPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art) {
  canvas.width=1250; canvas.height=1766;
  const c=canvas.getContext('2d')!, next=layer(canvas.width,canvas.height);
  const texture=paper();
  // 把原画最左侧的一株柳树分出。顺着外枝收边，原来的白鸟仍从叶子间飞过。
  const willow=layer(207,327);
  willow.drawImage(ink,0,239,207,327,0,0,207,327);
  const pixels=willow.getImageData(0,0,207,327), p=pixels.data;
  for(let i=0;i<p.length;i+=4){
    const x=i/4%207,y=Math.floor(i/828);
    p[i+3]*=ease(206,144,x)*ease(0,62,y)*ease(327,290,y)*
      Math.max(ease(4,45,p[i+1]-p[i+2]),ease(142,31,p[i]),ease(194,208,y)*ease(169,123,x));
  }
  willow.putImageData(pixels,0,0);
  for(const pen of [c,next]) {
    pen.scale(1.25,1.25); pen.lineJoin='round'; pen.lineCap='round';
  }
  function draw(p:Pen,kind:number,t:number,z:number) {
    sky(p,ink,t,z,kind);
    if(kind===0) harbour(p,t,z);
    if(kind===1) village(p,willow.canvas,t,z);
    if(kind===2) crossing(p,t,z);
    if(kind===3) parade(p,t,z);
    if(kind!==0) p.drawImage(willow.canvas,-94+8*sin(t*.6)-59*z,1238,492+73*z,389);
    else shape(p,'M-5 1306Q106 1282 209 1353L282 1420H-5Z','#447f7c');
  }
  return (time:number,t:number,z:number,manual:boolean)=>{
    const preview=manual&&time<1;
    const progress=preview?z*4:time;
    const stages=preview?[1,2,3]:[art.paddy,art.bridge,art.team];
    const phase=stages.reduce((sum,at)=>sum+ease(at-(preview ? .13 : .35),at+(preview ? .13 : .22),progress),0);
    const kind=Math.floor(phase),alpha=phase-kind;
    const distance=preview ? .18+.78*ease(.05,.95,progress-kind) : z;
    draw(c,kind,t,distance);
    if(alpha>0) {
      draw(next,kind+1,t,preview ? .18 : z);
      c.globalAlpha=alpha; c.drawImage(next.canvas,0,0,1000,1413); c.globalAlpha=1;
    }
    c.drawImage(texture,0,0);
  };
}

// 倒影从船底沿水面拉开，波纹按远近改变间距。
function ripples(c:Pen,t:number) {
  for(let i=0;i<240;i++){
    const d=(i*113%241)/241;
    const x=(i*147.7)%1000, y=678+d*d*686;
    const f=sin(2*t+i);
    dab(c,x+f*(6+9*d),y,(.8+d)*(8+6*f),.9+1.7*d,i%4?'#ffffff88':'#1987af57',cos(i)*.047);
  }
}

function harbour(c:Pen,t:number,z:number) {
  shape(c,'M-10 781 Q69 806 165 835Q100 893 -8 961Z','#8ecfcc9c');
  shape(c,'M-10 760 Q100 784 178 830Q108 882 -8 952Z','#ffe3aa');
  shape(c,'M-10 740 Q145 781 173 837Q58 824 -8 905Z','#86b178');
  c.save(); c.translate(-30*z,836);
  for(let i=0;i<48;i++){
    const x=i*71%173,y=.0015*x*x+23*cos(i);
    dab(c,x,y-24,20,13,i%2?'#5b986c':'#99b459',sin(i));
  }
  stroke(c,'M0 113Q119 61 186 19','#fff6e0',4);
  c.restore();
  ripples(c,t);
  // 海湾左岸的灯塔是静止参照物。
  c.save();c.translate(115-35*z,693);c.scale(.72+z*.32,.72+z*.32);
  shape(c,'M-201 -68 Q-108 -23 -26 -42 Q39 -58 123 -8 L85 8 H-220Z','#508c85');
  shape(c,'M-201 -49 Q-72 -60 -14 -20 Q67 -28 160 6 Q32 26 -210 24Z','#4d7883');
  shape(c,'M-22 -21L-12 -122H12L22 -21Z','#fcf8ec');
  shape(c,'M-18 -54L-15 -83H15L18 -54Z M-15 -114H15V-125H-15Z','#d85a41');
  shape(c,'M5 -123H12L22 -21H11Z','#2d527349');
  shape(c,'M-13 -127V-149L0 -161L13 -149V-127Z','#446274');
  c.fillStyle='#ffdd7d';c.fillRect(-8,-146,16,14);
  c.restore();
  // 军舰、帆船各一艘。军舰吃水较深，随波起伏慢，前面的帆船向镜头左侧驶来。
  c.save(); c.translate(850-18*z+10*sin(t*.24),768+z*51+2*sin(t*1.8)); c.scale(.67+.33*z,.67+.33*z);
  dab(c,0,4,160,11,'#40798d80');
  c.rotate(.012*sin(t*1.9));
  shape(c,'M-132 -26L-67 -27L-58 -43H-45L-34 -67H-8L-6 -42H21L32 -63L66 -58L69 -35H97V-26H136L108 0H-111Z',wash(c,-59,0,'#b3cbd0','#748ea3','#355d72'));
  stroke(c,'M-126 -23H126 M-40 -50H-14 M24 -42H62','#fffcdf',3);
  stroke(c,'M-20 -63V-118 M-42 -84H1 M-31 -101H-12 M34 -61L32 -80H58L62 -59','#577080',4);
  stroke(c,'M-18 -92L-53 -45 M-18 -98L17 -48','#648599',1.4);
  shape(c,'M-20 -118L12 -121L7 -106L-20 -103Z','#d45349');
  for(let x=-98;x<100;x+=17) dab(c,x,-16,2,2,'#fff9de');
  stroke(c,'M-130 2Q-38 -8 38 2T161 2','#fafcf3',4);
  c.restore();
  c.save(); c.translate(115-47*z,1138+18*z);
  shape(c,'M-170 -176Q-112 -148 -62 -152Q-10 -115 0 -83Q84 -39 92 10Q-68 34 -160 32Z','#8cd2d4');
  for(let i=0;i<15;i++){
    const x=sin(i)*51, y=-113+i*9, w=18+i;
    dab(c,x,y,w,15,i%2?'#438881':'#4e9f88',sin(i)*.38);
    dab(c,x-2,y-10,w*.8,7,'#91b278');
  }
  c.restore();
  const s=.78+.32*z, x=839-5*z+9*sin(t*.38), y=1222+61*z+4*sin(t*1.73);
  for(let i=0;i<26;i++){
    const u=i/26;
    dab(c,x+9*sin(t*2+i*.8),y+i*5,(88-49*u+17*sin(i))*s,2,i<5?'#2b778a87':'#ffffe585');
  }
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(.046*sin(1.69*t));
  stroke(c,'M-5 -25V-186 M-90 -23L-5 -171L84 -22','#9b6845',2.8);
  shape(c,'M-2 -186L48 -172L-2 -165Z','#f16b49');
  shape(c,'M-10 -159Q-36 -97 -89 -42Q-36 -53 -11 -45Z',wash(c,-161,-45,'#ffefd9','#f5a45e','#db593f'));
  shape(c,'M-13 -121L-25 -112L-34 -94L-12 -106Z','#ffdb9b');
  shape(c,'M3 -165C34 -141 57 -89 77 -38Q47 -52 4 -45Z',wash(c,-148,-41,'#fff9de','#fffefa','#f2d7a3'));
  shape(c,'M3 -165Q11 -68 77 -38Q37 -48 4 -45Z','#cad3d164');
  shape(c,'M-102 -34Q-52 -23 96 -32L76 -9Q-70 10 -88 -11Z','#993f34');
  shape(c,'M-92 -25Q-21 -16 91 -27L78 -12Q-10 8 -80 -7Z','#344f6a');
  stroke(c,'M-85 -7Q-34 5 77 -7','#f7cb82',3);
  for(let i=0;i<4;i++)dab(c,i*20-29,-14,3,3,'#fbeabd');
  c.restore();
  c.save(); c.translate(835+32*cos(t*.63),391+136*z+21*sin(t*.77)); c.scale(.85+.40*z,.85+.40*z);
  c.rotate(-.16+.07*sin(t*.7));
  const flap=sin(t*3.6);
  for(const d of [1,-1]){
    c.save(); c.scale(d,.59+.34*flap+.11*d);
    shape(c,'M-6 8Q22 -80 98 -59Q48 -50 14 8Z','#faf8f1');
    shape(c,'M59 -62Q79 -68 98 -59L66 -48Z','#566d82');
    shape(c,'M-5 12Q28 -48 77 -53Q31 -32 17 10Z','#9cb7c7');
    c.restore();
  }
  shape(c,'M-36 1L-16 0Q4 -4 32 6L51 -2L37 17Q-23 26 -36 1Z','#fffef5');
  dab(c,-26,3,13,11,'#fffef5');dab(c,-30,1,2,2,'#355c68');
  shape(c,'M-37 3L-52 7L-36 9Z','#e09c39');
  c.restore();
}

function flowers(c:Pen,t:number,x:number,y:number,z:number) {
  c.save(); c.translate(x,y); c.scale(z,z);
  dab(c,0,28,138,41,'#83ad56');
  for(let i=0;i<54;i++){
    const a=i*31%216-106, b=-97+48*sin(i*.69)+.0027*a*a;
    const r=4+3*(1+sin(i*11)), px=a+4*sin(t*1.56+a*.02);
    c.beginPath(); c.moveTo(a,23); c.quadraticCurveTo(a-3,b/2,px,b);
    c.strokeStyle='#568a50'; c.lineWidth=1.5; c.stroke();
    dab(c,a+4,b+12,r*1.27,r*.42,'#629c4e',-.56);
    dab(c,a-7,b+22,r*1.34,r*.5,'#4e8a52',.7);
    const red=['#ff8069','#ffe082','#ef789b','#fffde9','#db5260'][i%5];
    for(let j=0;j<5;j++) dab(c,px+r*.71*sin(j*1.257),b+r*.71*cos(j*1.257),r*.54,r*.57,red);
    dab(c,px,b,r*.39,r*.39,'#f5ab39');
  }
  for(let j=0;j<76;j++) dab(c,j*13%260-130,17+21*sin(j*1.58),13,6,j%2?'#549459':'#a0c54c',cos(j));
  c.restore();
}

function village(c:Pen,willow:HTMLCanvasElement,t:number,z:number) {
  // 原书水彩的远柳在风里轻晃，近柳贴着塘岸垂下来。
  c.drawImage(willow,-39-41*z+6*sin(t),430-32*z,252+32*z,413+51*z);
  for(let j=0;j<4;j++) {
    const x=809+j*63-z*21,y=721+j*18;
    c.save();c.translate(x,y);c.scale(.64+.15*j,.64+.15*j);
    stroke(c,'M0 12Q-23 -43 15 -131 M-4 -45L-36 -105','#567454',10);
    for(let i=0;i<19;i++){
      const dx=cos(i*75)*75,dy=-124-37*sin(i*.9);
      const sx=dx+11*sin(t*1.43+i*.31);
      dab(c,dx*.7,dy+25,32,57,'#81be59b4',.22*sin(i));
      c.beginPath(); c.moveTo(0,-99); c.quadraticCurveTo(dx*1.25,dy-81,sx,dy+127);
      c.strokeStyle=i%2?'#518f52':'#adcf52';c.lineWidth=3;c.stroke();
      for(let j=1;j<7;j++) {
        const u=.5+j/13,v=1-u;
        dab(c,2*u*v*dx*1.25+u*u*sx,-99*v*v+2*u*v*(dy-81)+u*u*(dy+127),3,10,i%3?'#5da04ac9':'#acd74fc9',.25*sin(i+j));
      }
    }
    c.restore();
  }
  shape(c,'M694 746Q859 686 1020 715V1070Q757 856 694 746Z',wash(c,716,1070,'#f5d879','#deb253','#8fb25e'));
  for(let i=0;i<224;i++){
    const u=i*19%225/225,h=14+23*u;
    const x=720+i*37%330-z*13+5*sin(i),y=741+u*(x-620)*.61+11*sin(x*.014)+7*cos(i);
    const b=9*sin(t*2-x*.018+u*4);
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-4,y-h,x+b,y-h);
    c.strokeStyle='#9f913d';c.lineWidth=1.35;c.stroke();
    dab(c,x+b+3,y-h,9,3.2,i%2?'#fff1a3':'#d58b2f',.46);
    dab(c,x+b+2,y-h-3,6,1.7,'#ffe578',.42);
  }
  const px=791-13*z,py=1182+43*z;
  c.save();c.translate(px,py);c.scale(.67+.31*z,.67+.31*z);
  dab(c,0,0,305,91,'#89af59',-.076);
  dab(c,0,0,293,82,'#dce387',-.076);
  dab(c,0,0,282,75,'#74c7c2',-.076);
  dab(c,25,11,244,52,'#439dada9',-.076);
  for(let i=0;i<21;i++)dab(c,i*137%393-196+5*cos(t+i),i*41%84-42,19,1.6,'#f3f9dcae');
  for(let j=0;j<3;j++){
    const u=t*.47+j*2.15;
    c.save();c.translate(138*sin(u),cos(u)*26+12*j-18);
    c.scale(cos(u),1);c.rotate(-.25*sin(u));
    c.rotate(.087*sin(t*6+j));
    shape(c,'M-14 0L-44 -12Q-32 0 -44 13Z','#f78c4e');
    dab(c,0,0,27,11,'#ef6743'); dab(c,4,-4,10,4,'#ffd693');
    dab(c,17,-3,2.4,2.4,'#58392e');
    c.restore();
  }
  for(let j=0;j<4;j++){
    dab(c,113+j*32,-26+13*cos(j),24,8,'#327e6a');
    dab(c,112+j*32,-29+13*cos(j),24,7,'#91cb61');
  }
  c.restore();
  for(let i=0;i<7;i++){
    const x=i*31-17-z*15;
    shape(c,'M'+x+' 988l10 -10l10 10v126h-20Z','#f8efd4');
  }
  c.fillStyle='#fff7e6'; c.fillRect(0,1019,190,12);
  flowers(c,t,68-25*z,1122+z*6,.88+.29*z);
}

function crossing(c:Pen,t:number,z:number) {
  // 一条溪流从左岸绕至石桥下。桥的内拱沿水面映在水里。
  shape(c,'M-12 769C293 792 91 912 263 910C543 909 709 866 1054 1151L1010 1440H245C105 1354 714 1201 644 1129C361 915 -97 1094 -12 769Z',wash(c,785,1400,'#a9ddd5','#9cddde','#5ab8c0'));
  c.save(); c.translate(808-11*z,1215+57*z); c.scale(.71+.32*z,.71+.32*z);
  dab(c,0,14,192,28,'#43989a67');
  shape(c,'M-165 0Q-145 140 0 143Q145 140 165 0H136Q123 108 0 111Q-123 108 -136 0Z','#46828c92');
  for(let i=0;i<58;i++) dab(c,((i*137)%435)-229+sin(t*2.7+i)*9,6+i*23%146,9+i%17,1.7,'#ffffff9b');
  shape(c,'M-235 -7V-42Q-8 -148 235 -54V0L107 2C99 -107 -101 -107 -107 2Z',wash(c,-103,0,'#dfd8b8','#889891','#667478'));
  shape(c,'M-262 6L-237 -33Q-17 -151 236 -45L258 1H126C111 -99 -101 -107 -122 3Z','#d7ceb4');
  stroke(c,'M-122 0C-95 -107 111 -100 126 0','#fff2d3',6);
  for(let i=0;i<19;i++){
    const x=i*26-234, y=.00093*x*x-99;
    stroke(c,'M'+x+' '+y+'l'+x*.092+' 32','#9b957e',1.7);
    if(i%2)continue;
    stroke(c,'M'+x+' '+(y-28)+'v32','#c3c2ad',9);
    dab(c,x,y-31,6.7,6.7,'#f8e6bd');
  }
  stroke(c,'M-235 -71Q-20 -180 236 -80','#778b92',5);
  stroke(c,'M-251 -36Q-4 -153 250 -49','#f7eed8',9);
  for(const d of [-1,1]) for(let i=0;i<11;i++){
    const x=(174+i*47%94)*d;
    dab(c,x,-5+21*sin(i),28+i*5%15,15,i%2?'#6d8b82':'#88a090',i*.15-.6);
    dab(c,x-8,-12+21*sin(i),19,8,'#acd07c');
  }
  c.restore();
  // 翠竹节与枝叶一起弯曲，靠近时竹梢移出视口。
  for(let j=0;j<6;j++){
    c.save(); c.translate(18+j*17-32*z,1110+16*cos(j));
    c.rotate(-.14+.029*j+.015*sin(t+j)); c.scale(.75+.25*z,.72+.12*cos(j)+.25*z);
    for(let i=0;i<6;i++){
      c.translate(-2,-111);
      shape(c,'M-6 1Q-4 44 -8 111H6Q2 40 6 0Z',j%2?'#2f8c70':'#529d64');
      stroke(c,'M-9 0H9','#337957',4);
      stroke(c,'M-5 2L-5 108','#aad15e',2);
      if(i<2)continue;
      const d=(i+j)%2?1:-1;
      c.save(); c.scale(d*.68,.88); c.rotate(.1*sin(t*2+i));
      stroke(c,'M0 0Q62 -60 102 -54','#44795d',2);
      for(let k=0;k<8;k++){
        c.save();c.translate(25+k*10,-23-34*sin(k*.219));c.rotate((k%2?.43:-.81)+.26*sin(i+k));
        shape(c,'M0 0Q24 -11 54 13Q17 9 0 0',k%3?'#258874c1':'#89b857ef');c.restore();
      }
      c.restore();
    }
    c.restore();
  }
  flowers(c,t,51-19*z,1112,.68+.32*z);
  for(let i=0;i<10;i++){
    const x=755+i*71%207+17*cos(t*.45+i)-z*13, y=437+i*61%200+53*z+11*sin(t+i);
    c.save();c.translate(x,y);c.rotate(.3*sin(t+i));c.scale(1+.4*sin(i)+.35*z,.68+.47*sin(t*3.7+i*.23));
    shape(c,'M-25 -11Q-10 -11 0 -2Q16 -13 28 -10Q6 -4 0 7Q-11 -6 -25 -11','#365e73');c.restore();
  }
}

function pupil(c:Pen,x:number,y:number,size:number,t:number,i:number) {
  const step=sin(t*3.8+i*.48), girl=i%2;
  c.save();c.translate(x,y);c.scale(size,size);
  dab(c,-3,4,49,7,'#8a724d4d');
  for(const d of [1,-1]){
    const u=d*step;
    const lift=8*Math.max(0,d*cos(t*3.8+i*.48));
    const foot=u*21+d*8;
    stroke(c,'M'+d*8+' -48Q'+(u*10-7)+' -28 '+foot+' '+(-6-lift),'#aa684e',11);
    stroke(c,'M'+(foot-u*5)+' '+(-17-lift)+'L'+foot+' '+(-6-lift),'#fff7dd',10);
    dab(c,foot-4,-4-lift,12,5,'#35435b');
  }
  c.translate(0,-3*Math.abs(step));
  shape(c,girl?'M-18 -61L-29 -36Q-1 -27 29 -36L17 -61Z':'M-18 -66L-23 -36H-2L0 -48L4 -36H21L19 -66Z','#325587');
  shape(c,'M-15 -95Q0 -103 15 -95L20 -56Q1 -48 -21 -55Z','#fffef7');
  shape(c,'M12 -91L11 -53L22 -56Z','#bfdde4');
  for(const d of [1,-1]){
    c.save();c.translate(d*15,-87);
    c.rotate(i<2&&d===-1?2.11:i===4&&d===1?-2.39:d*(.34+.9*step));
    stroke(c,'M0 0V27L-5 41','#eea374',10);stroke(c,'M0 0V13','#fffefa',16);
    dab(c,-5,41,6.5,6.5,'#ffbf8d'); c.restore();
  }
  shape(c,'M-16 -96L-2 -78L14 -97L-10 -76L-18 -88Z M-3 -80L4 -57L-12 -63Z','#e53d37');
  c.save();c.translate(8,-88);c.rotate(.15*sin(5*t+i));
  shape(c,'M0 0Q27 -9 39 0L20 5L28 12Z','#e33a3b');c.restore();
  c.translate(-4,-117);c.rotate(.08*step);
  if(girl) for(const d of [-1,1]) {
    dab(c,24*d,-3,12,12,'#433734');dab(c,26*d,4,6,5,'#e35544');
    dab(c,32*d,12,7,14,'#483a39',-d*.62+step*.24);
  }
  dab(c,1,-1,27,28,'#403539');dab(c,1,5,25,22,'#ffa979');
  dab(c,-2,4,23,21,'#ffcc91'); dab(c,23,7,5,6,'#ffc390');
  shape(c,'M-25 1Q-29 -21 -4 -25Q24 -28 26 4L19 9L13 -5L4 0L7 -8L-10 -1L-5 -10Z','#493832');
  dab(c,-7,-17,11,3,'#735645',-.36);
  stroke(c,'M-17 6Q-14 1 -10 6 M1 6Q5 1 9 6','#513e39',2.3);
  dab(c,-16,10,5,3,'#f68d6a'); dab(c,11,10,5,3,'#f68d6a');
  shape(c,'M-10 12H2Q-4 24 -10 12Z','#ad4343');
  c.restore();
}

function parade(c:Pen,t:number,z:number) {
  shape(c,'M1000 792Q499 839 839 995Q1049 1098 -20 1270V1415H571Q1230 1142 911 1000Q573 836 1000 793Z',wash(c,803,1390,'#fff1b8','#ffe5ac','#eeb17b'));
  lane(c,t,z);
  flowers(c,t,46-z*28,1004,.9+.33*z);
  for(let i=0;i<5;i++) {
    const s=.68+.19*z-.04*i;
    const x=558+i*78+z*(i*13-11)+(i?32:0)+11*sin(.74*t), y=1292-i*13;
    pupil(c,x,y,s,t,i);
    if(!i){
      stroke(c,'M'+(x-48*s)+' '+(y-65*s)+'V'+(y-201*s),'#97734a',4);
      c.save();c.translate(x-48*s,y-201*s);
      c.scale(s,s);c.rotate(.06*sin(4*t));
      shape(c,'M0 -1Q41 -16 94 -5L71 17L97 42Q43 28 0 42Z','#ed403e');
      shape(c,'M33 0L38 12H50L40 20L44 32L33 25L22 32L25 20L15 12H28Z','#ffdf56');
      shape(c,'M24 31L38 10L42 13L28 33Z M37 8Q41 6 39 0Q46 3 46 7L50 1Q52 10 42 12Z','#fff2a5');
      c.restore();
    }
    if(i===1){
      c.save();c.translate(x-9*s,y-103*s);c.scale(s,s);c.rotate(.21+.05*sin(3.9*t));
      shape(c,'M-9 1L-55 -6L-84 -22V23L-56 9L-9 5Z','#c68330');
      shape(c,'M-9 1L-65 -7L-82 -18V1L-9 4Z','#ffe171');
      dab(c,-84,0,5,22,'#ffe694');dab(c,-85,0,3,17,'#a4612f');
      stroke(c,'M-24 3Q-11 23 -41 19Q-62 19 -52 4','#efab3c',4);c.restore();
    }
  }
}

// 队伍沿着小路走，近树枝叶比山脚的房舍移动得快。
function lane(c:Pen,t:number,z:number) {
  c.save();c.translate(89-33*z,793);c.scale(.66+.24*z,.66+.24*z);
  for(let i=0;i<3;i++){
    c.save();c.translate(57*i-51,13*sin(i*5));
    shape(c,'M-4 0V-52L25 -74L60 -54V0Z','#fff8db');
    shape(c,'M29 0V-54H60V0Z','#d9c7a4');
    shape(c,'M-18 -46L18 -80H48L71 -46H28L14 -66L-1 -46Z','#b76749');
    c.fillStyle='#718588';c.fillRect(6,-26,13,26);c.fillRect(36,-39,14,15);
    c.restore();
  }
  for(let i=0;i<32;i++)dab(c,i*19%243-91,13*cos(i),14,14,'#73aa67');
  c.restore();
  c.save(); c.translate(990-33*z,892+100*z); c.scale(.69+.32*z,.69+.32*z);
  shape(c,'M-85 13C-16 -18 -6 -104 -24 -191Q-79 -227 -167 -255L-148 -264L-38 -240L-130 -328L-102 -331L-23 -285L-32 -410L-5 -398L8 -248L107 -379L96 -324Q44 -229 29 -194Q9 -35 72 10Q-20 -3 -85 13Z',wash(c,-390,0,'#635849','#997454','#815e48'));
  for(let i=0;i<273;i++) {
    const a=i*2.39,r=14+15*Math.sqrt(i);
    const x=r*cos(a)-5+5*sin(t*.91+a),y=-368+r*.68*sin(a);
    dab(c,x,y,20+8*cos(i),27+8*sin(i),['#e98143be','#edb440b7','#e4bf62ba','#b3bf57bc','#ef71559a'][i%5],i);
    dab(c,x+2,y-8,7,4,'#fff6c792',i+t*.14);
  }
  for(let i=0;i<48;i++) dab(c,i*31%212-152,3+10*sin(i),14,12,i%3?'#87b254':'#679554');
  for(let i=0;i<12;i++){
    const a=(t*.166+i*.348)%1;
    dab(c,-160+97*cos(i)+23*cos(a*14+i),-285+423*a,6,3.2,i%2?'#e89848':'#ffcd54',i+t*2);
  }
  c.restore();
}
