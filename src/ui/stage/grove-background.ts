/**
 * 《树之歌》按朗读顺序走过十一种树。原书照片在图集的上排按树形、下排按树冠和特写排放。
 * 树名和相框在 PDF 原字层，树根须留在各自的字旁。近处的枝叶从右页边探进来，供孩子比较。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer:'grove' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI, abs } = Math;
const trees = [
  // 图集 x、y、宽、高；书页根部 x、y、常态倍率、走近后的倍率。
  [4,4,126,320,868,1266,1.19,1.85], [4,328,223,128,207,884,1.28,1.78],
  [374,328,130,133,223,598], [513,4,162,175,593,1265,1.23,1.57],
  [345,4,164,211,748,1269,1.32,1.81], [825,4,89,151,511,1122,1.25,1.58],
  [508,328,133,133,223,399], [645,328,133,132,223,200],
  [134,4,207,218,291,1176,1.19,1.34], [679,4,142,183,128,1176,1.34,1.66],
  [231,328,139,97,420,1213,1.26,1.97],
];

function oval(c:Pen, x:number,y:number,w:number,h:number,fill:string,angle=0) {
  c.fillStyle=fill;
  c.beginPath(); c.ellipse(x,y,w,h,angle,0,2*PI); c.fill();
}
function gradient(c:Pen, x:number,y:number,w:number,h:number,...colors:string[]) {
  const g=c.createLinearGradient(x,y,w,h);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function stroke(c:Pen, path:string, width:number, color:string) {
  c.strokeStyle=color; c.lineWidth=width; c.stroke(new Path2D(path));
}

// 放大的叶子以叶柄为原点，按实际叶形分别画掌状脉、羽状脉和银杏的扇形分叉。
function blade(c:Pen, id:number, x:number,y:number,angle:number,s:number) {
  c.save(); c.translate(x,y); c.rotate(angle); c.scale(s,s);
  const fan=id===8, palm=id===2 || id===3;
  const edge=id===0 ? 'M0 0Q-41 -13 -46 22Q-37 60 0 103Q37 61 46 22Q41 -12 0 0' :
    id===2 ? 'M0 0Q-34 -18 -47 7L-65 39Q-33 28 -29 53Q-27 78 0 108Q25 85 28 52Q31 29 65 39L48 8Q36 -17 0 0' :
    id===3 ? 'M0 0L-41 -5L-25 16L-61 21L-51 26L-70 45L-42 43L-44 49L-21 44L-29 80L-14 72L0 105L14 72L29 80L21 44L44 49L42 43L70 45L51 26L61 21L25 16L41 -5Z' :
    id===7 ? 'M0 0L-28 15L-41 38L-34 39L-37 47L-30 49L-33 58L-23 60L-21 68L-12 73L0 100L12 73L21 68L23 60L33 58L30 49L37 47L34 39L41 38L28 15Z' :
    fan ? 'M0 0C-13 42 -68 41 -68 75Q-55 92 -39 90Q-24 103 -7 99L0 74L7 99Q31 105 40 92Q61 90 68 72C67 43 15 42 0 0' :
    'M0 0C-37 15 -38 68 -8 91L0 106L9 90C41 58 31 16 0 0';
  const colors=id===3 ? ['#ffc233','#e6531d','#ab1634'] : fan || id===7 ?
    ['#fff2a2','#ffd140','#d2841e'] : ['#cddd52','#74a83c','#266745'];
  const leaf=new Path2D(edge);
  c.fillStyle=gradient(c,-37,20,32,67,...colors); c.fill(leaf); c.clip(leaf);
  c.fillStyle='#fffeb32d'; c.fillRect(-72,-22,72,140);
  if(fan) {
    for(let i=-12;i<=12;i++) stroke(c,'M0 0Q'+i+' 40 '+i*8+' 100',1,'#fff9afad');
  } else {
    stroke(c,'M0 0Q-2 42 0 102',1.7,'#fff1a6d4');
    for(const side of [-1,1]) {
      c.save(); c.scale(side,1);
      if(palm) stroke(c,'M0 0L63 39 M0 0L25 79 M0 0L41 -3',1.35,'#ffea9ac2');
      for(let i=1;i<6;i++) stroke(c,'M0 '+(i*13-5)+'q16 4 42 26',.82,'#fffbaf94');
      c.restore();
    }
  }
  c.restore();
}

function spray(c:Pen,id:number,x:number,y:number,angle:number,s:number) {
  c.save(); c.translate(x,y); c.rotate(angle); c.scale(s,s);
  if(id===4) {
    for(let i=0;i<54;i++) {
      const dx=80*sin(i*3.85), dy=92+24*cos(i*2.13)-abs(dx)*.58;
      stroke(c,'M0 0Q'+dx*.86+' 21 '+dx+' '+dy,1.35,i%3 ? '#29634b' : '#8aaa50');
    }
  } else {
    const cedar=id===9;
    stroke(c,'M0 0Q-6 72 0 130',2.5,cedar ? '#a68846' : '#3a583a');
    for(let i=0;i<18;i++) for(const side of [-1,1]) {
      const w=(8+29*sin(PI*i/18))*side;
      const y=i*6, color=i%3 ? '#478653' : '#95b540';
      if(cedar) stroke(c,'M-2 '+y+'q'+w*.5+' -3 '+w+' 16',3.9,color);
      else {
        stroke(c,'M-2 '+y+'l'+w+' 23',5,'#426e42');
        for(let j=0;j<6;j++) oval(c,-2+w*j/5+2*sin(j*3),y+4.7*j,2.4,6,color,side*-.64);
      }
    }
  }
  c.restore();
}

function flowers(c:Pen,x:number,y:number,size:number,cotton:boolean) {
  c.save(); c.translate(x,y); c.scale(size,size);
  for(let i=0;i<(cotton ? 5 : 4);i++) {
    c.rotate(PI*2/(cotton ? 5 : 4));
    c.fillStyle=gradient(c,-10,8,8,43,...(cotton ? ['#992634','#ee4e21','#ff942f'] : ['#f19d13','#ffdc44','#fff097']));
    c.beginPath(); c.ellipse(0,25,17,26,.13,0,2*PI); c.fill();
    stroke(c,'M0 5Q-5 24 -5 40',1.3,'#ffea905c');
  }
  for(let i=0;i<16;i++) oval(c,10*sin(7*i),10*cos(i),2,3,'#ffd648',i);
  oval(c,0,0,7,7,'#8a4830');
  c.restore();
}

function specimen(id:number) {
  const c=layer(422,660);
  c.scale(2,2); c.translate(110,132); c.lineCap='round';
  c.fillStyle=id===7 ? '#e2dec9' : '#664934';
  c.fill(new Path2D('M112 -100Q69 -85 44 -41L-8 1L45 -30L97 -76L112 -76'));
  stroke(c,'M103 -89Q73 -81 45 -37L-6 0L-46 -24 M45 -37Q48 5 64 16',4.5,'#987241');
  if(id===7) stroke(c,'M84 -79L94 -66M73 -63L79 -64M61 -54L66 -47',4,'#3d392e');
  if(id===1) for(let i=0;i<8;i++) {
    const x=42+i*7;
    stroke(c,'M'+x+' '+(-37-i*6)+'q-8 90 3 '+(167+52*cos(i*8)),1.6,'#79583899');
  }
  if(id===6) {
    flowers(c,70,-79,.76,true); flowers(c,-49,-26,.67,true); flowers(c,63,18,.55,true); flowers(c,-2,6,1,true);
  } else {
    const draw=[4,5,9].includes(id) ? spray : blade;
    draw(c,id,57,-52,1.92,.62);
    draw(c,id,-45,-22,.4,.59);
    draw(c,id,65,16,-.36,.68);
    draw(c,id,-2,0,.05,.98);
    if(id===10) for(let i=0;i<18;i++) flowers(c,34+19*cos(i*4),-14+21*sin(i*6),.18+.04*cos(i),false);
  }
  return c.canvas;
}

// 多排树影间留出山谷和逆光，走近时各取景层移动速度不同。
function wood(ink:HTMLImageElement, row:number) {
  const c=layer(1820,470);
  const colors=['#6aaca6','#549680','#739552'];
  for(let i=0;i<78;i++) {
    const x=i*24+8*sin(i), y=200+70*cos(x*.016+row)+37*sin(i*.41);
    const [sx,sy,w,h]=trees[[5,0,9,10][i%4]];
    c.drawImage(ink,sx,sy,w,h,x-54,y-80,87,170);
  }
  c.globalCompositeOperation='source-in';
  c.fillStyle=colors[row]; c.fillRect(0,0,1820,470);
  c.globalCompositeOperation='destination-over';
  c.beginPath(); c.moveTo(0,470);
  for(let x=0;x<=1820;x+=4) c.lineTo(x,213+70*cos(x*.016+row)+34*sin(x*.017));
  c.lineTo(1820,470); c.fill();
  return c.canvas;
}

function canopy() {
  const c=layer(750,213);
  c.lineCap='round';
  for(let i=0;i<5;i++) {
    c.save(); c.translate(i*127,-11-i*6);
    stroke(c,'M-70 0Q0 37 83 9L145 43',4,'#767441');
    for(let j=0;j<14;j++) {
      const x=j*10+13*sin(j*i), y=16+16*cos(j*8);
      c.globalAlpha=.58+.4*cos(i*11+j);
      oval(c,x,y,33,16,'#65a05c',.9*sin(i+j));
      oval(c,x,y+5,20,14,'#99bd53',.6*cos(i+j));
    }
    c.globalAlpha=.94;
    for(let j=0;j<4;j++) {
      blade(c,1,j*39,26+15*cos(i+j),1.15*sin(j*4+i),.59+.21*sin(i*3+j));
    }
    c.restore();
  }
  return c.canvas;
}

export function createGrovePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art) {
  canvas.width=1250; canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  const branches=trees.map((_,i)=>specimen(i)), layers=[0,1,2].map(i=>wood(ink,i));
  const crown=canopy();
  const sky=gradient(c,0,0,0,900,'#aadddf','#e4f4df','#fff6cd');
  const meadow=gradient(c,0,843,0,1413,'#cbdb83','#e2eab3','#fff9df');
  return (time:number,t:number,z:number,manual:boolean)=>{
    const cursor=z*10, air=art.breeze, intro=manual ? 0 : ease(1,0,time);
    const focus=(id:number)=>ease(1,.1,abs(id-cursor));
    const warmth=focus(3)+focus(6)*.65+focus(8)*.68+focus(10)*.66;
    c.fillStyle=sky; c.fillRect(0,0,1000,1413);
    c.globalAlpha=warmth; c.fillStyle=gradient(c,0,0,0,840,'#efc081','#ffedbe','#fff7d7'); c.fillRect(0,0,1000,1050);
    c.globalAlpha=focus(7); c.fillStyle=gradient(c,0,0,0,840,'#a5ccdf','#f4fcff','#fbfbf4'); c.fillRect(0,0,1000,1050);
    c.globalAlpha=1;
    const sun=842-39*z;
    const light=c.createRadialGradient(sun,151,46,sun,151,399);
    light.addColorStop(0,'#fffed5ed'); light.addColorStop(1,'#fffedd00');
    c.fillStyle=light; c.fillRect(380,0,620,560);
    oval(c,sun,151,37,37,'#fffef3');
    for(let i=0;i<3;i++){
      c.globalAlpha=.14+i*.028;
      c.drawImage(layers[i],-32-i*55-(94+228*i)*z+intro*27,370+103*i+12*intro,1820,550);
    }
    c.globalAlpha=1;
    c.fillStyle=meadow;
    c.fill(new Path2D('M0 783Q265 897 517 887T1000 842V1413H0Z'));
    c.fillStyle='#f4de9242';
    c.fill(new Path2D('M537 908Q83 988 561 1064Q985 1151 315 1443H0Q660 1159 380 1082Q124 963 537 908'));
    for(let i=0;i<200;i++) {
      const x=(i*97.13+1720-376*z)%1130-55, y=904+374*((i*7.021)%19)/19;
      oval(c,x,y,12+8*cos(i),2+2*sin(i),i%3 ? '#fffaca4f' : '#72a5702b',.06*cos(i*9));
    }
    // 左侧相片与 PDF 中的圆框同心。镜头对准时，放大相片里的树皮、木棉花和梧桐叶。
    for(const i of [7,6,2]) {
      const [sx,sy,w,h,x,y]=trees[i], a=focus(i), s=187+73*a;
      if(a>0) oval(c,x,y,97,97,'rgba(255,242,150,'+a+')');
      c.save(); c.beginPath(); c.arc(x,y,89.5,0,PI*2); c.clip();
      c.globalAlpha=.76+.24*a;
      c.drawImage(ink,sx,sy,w,h,x-s/2+(4+5*a)*air*sin(.75*t+i),y-s/2,s,s);
      c.restore();
      if(i===2){
        c.strokeStyle='#add64b'; c.lineWidth=3.6; c.beginPath(); c.arc(x,y,89,0,PI*2); c.stroke();
      }
    }
    // 保持树根和文字相对位置。被念到的树在前排，松柏、银杏水杉成对出现。
    for(const i of [1,5,0,9,8,3,4,10]) {
      const [sx,sy,w,h,x,y,base,max]=trees[i], a=focus(i)*(1-intro), zoom=base+(max-base)*a;
      const width=w*zoom*(i===0 ? 1-.19*a : 1);
      c.save(); c.translate(x+(i===0 ? 37*a : 0),y);
      oval(c,0,-2,width*.44,8,'#58754426');
      oval(c,-6,-2,width*.21,4,'#54693642');
      c.transform(1,0,.018*air*sin(t*1.32+i),1,0,0);
      c.globalAlpha=.78+.22*a;
      c.drawImage(ink,sx,sy,w,h,-width/2,-h*zoom,width,h*zoom);
      c.restore();
    }
    // 近枝和远山的移动方向不同。两种叶片交接时分列上下，停在中间也可逐一辨认。
    for(let i=0;i<trees.length;i++){
      const d=i-cursor;
      if(abs(d)>=1) continue;
      c.save(); c.globalAlpha=ease(1,.53,abs(d));
      c.translate(1030+128*intro,398+d*410);
      c.rotate(.044*air*sin(t*1.61+i)-d*.13);
      const size=1.08-.17*abs(d); c.scale(size,size);
      c.drawImage(branches[i],-208,-132,211,330);
      c.restore();
    }
    for(const side of [-1,1]) {
      c.save(); c.translate(side<0 ? 1070 : -90,14+22*intro);
      c.scale(side,1); c.rotate(-.08+air*.016*sin(t));
      c.drawImage(crown,-105+108*sin(z*5+side),0,618,178);
      c.restore();
    }
    c.lineCap='round';
    for(let i=0;i<110;i++){
      const side=i%2 ? 1 : -1;
      const x=500+side*(511+14*sin(i+z)), y=1220+182*cos(15*i)+49*sin(z*5+i);
      const bend=9*air*sin(t*1.51+i)-(40+23*sin(i*.73))*side, h=66+43*cos(i);
      c.lineWidth=2; c.strokeStyle=i%3 ? '#5d9d6091' : '#99b3348b';
      c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(x,y-h*.82,x+bend,y-h); c.stroke();
      if(i%4===0) oval(c,x+bend,y-h,4,10,'#fff5a9',side*.68);
      else oval(c,x+bend*.55,y-h*.76,5,21,i%3 ? '#79a54a84' : '#649c728a',side*.83);
    }
    for(let i=0;i<36;i++){
      const u=(.017*t+i*.2567)%1, left=i%2;
      const x=(left ? 48 : 932)+64*sin(i*9)+26*air*cos(8*u+i);
      const y=1380*u;
      if(i%6===0) blade(c,focus(3)>.5 ? 3 : focus(8)>.4 ? 8 : 0,x,y,i+u*9,.19+.04*sin(i));
      else oval(c,x,y,2+2*sin(i)+focus(7),2+2*sin(i)+focus(7),focus(7)>.5 ? '#fffffff2' : '#fff7c6d4');
    }
  };
}
