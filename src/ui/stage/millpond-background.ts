/**
 * 《池子与河流》同一阵风推着叶片和木筏。页边的河按原图弯道取样，
 * 木筏的朝向跟着水流的切线转动。池岸只随故事过去的年月改变，水纹按自然时间继续。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'millpond'}>['art'];
const { sin, cos, PI }=Math;

function pool(c:Pen, t:number, d:number, a:Art, rocks:HTMLCanvasElement, wide=false) {
  const silt=ease(a.silt,a.moss,d), moss=ease(a.moss-.063,a.reeds,d);
  const reeds=ease(a.reeds-.076,a.dry,d), dry=ease(a.reeds+.071,a.dry+.025,d);
  const w=314-37*silt-192*dry,h=109-26*silt-65*dry;
  c.save();
  const clay=c.createRadialGradient(0,0,117,0,0,359);
  clay.addColorStop(0,'#ba9864');clay.addColorStop(.82,'#dbc99a');clay.addColorStop(1,'#e3d7a500');
  c.save();c.scale(1,.4);dot(c,0,0,359,352,clay);c.restore();
  c.save();c.globalAlpha=.19+.48*silt;
  c.beginPath();c.ellipse(0,3,315,119,0,0,2*PI);c.clip();
  c.drawImage(rocks,0,303,716,140,-329,-129,655,257);c.restore();
  c.save();c.globalAlpha=dry*.88;
  for(let j=0;j<34;j++){
    const x=235*sin(j*11.2),y=94*cos(j*1.72);
    stroke(c,`M${x} ${y}l16 9l33 -4l9 7m-9 -7l9 -12`,'#7d664d8c',1.8);
  }
  c.restore();
  if(dry<1){
    c.save();c.globalAlpha=1-dry;
    c.beginPath();c.ellipse(0,0,w,h,0,0,2*PI);c.clip();
    c.fillStyle=wash(c,-120,123,'#7aa5a2','#b5d7cb','#5d9b9e');c.fillRect(-350,-126,700,257);
    for(let j=0;j<88;j++){
      const x=623*(seed(j)-.5), y=209*(seed(j+116)-.5);
      dot(c,x+7*sin(t+j),y,6+24*seed(j+4),1+seed(j+19),'#f3f6d581');
    }
    // 小叶在倒影旁上下摇动，水面可见时始终不离开原落点。
    const land=ease(a.leaf-.021,a.leaf+.046,d);
    const px=66+13*sin(t),py=14+7*sin(2*t)-97*(1-land);
    ring(c,px,py,92,25,t*.26,'#fff');
    c.save();c.globalAlpha*=land;
    leaf(c,px-27,py,76,41,.18*cos(t),'#e39e28');
    stroke(c,`M${px-46} ${py+3}l65 ${5*sin(t)}`,'#875c27',2.7);c.restore();
    for(let j=0;j<460;j++){
      const f=(j*2.4),r=seed(j+74);
      if(r<1-moss*1.15)continue;
      dot(c,r*w*cos(f),r*h*sin(f),15+27*seed(j+6),8+10*seed(j+21),['#71813dd5','#a6ae59dc','#5d8549bb'][j%3]);
    }
    c.restore();
  }
  for(let j=0;j<88;j++){
    const x=652*(seed(j)-.5),y=(j%3?-1:1)*(1-(x/341)**2)**.5*108;
    const z=seed(j+64);
    const length=10+21*z+reeds*(64+87*z);
    if(y>0 && Math.abs(x)<239 && dry>.5) continue;
    const bend=18*cos(j*4)+8*sin(t+j);
    leaf(c,x,y,length,7+8*reeds,-1.55+bend/53,['#8c923cba','#c4b75bda','#6a773bcb'][j%3]);
    if(reeds>.18 && !(j%3)) {
      stroke(c,`M${x} ${y}q0 ${-.7*length} ${bend} ${-length}`,'#8c8135',2);
      dot(c,x+bend,y-length,4,13*reeds,'#a27337',bend*.016);
    }
  }
  if(wide && reeds>.02) {
    c.save();c.globalAlpha=reeds*.72;
    c.drawImage(rocks,0,122,716,222,-352,-246,680,159);c.restore();
  }
  c.restore();
}

// 每一小段用相邻四点求切线，进出湾道时木筏不能横着漂走。
const rivers=[
  [[-48,754],[68,823],[162,877],[189,978],[104,1078],[20,1168],[-111,1210]],
  [[1046,372],[964,515],[841,672],[914,843],[972,994],[881,1118],[703,1247],[546,1359],[407,1463]],
  [[551,46],[375,125],[168,204],[86,379],[116,586],[267,841],[227,1039],[108,1230],[-94,1390]],
  [[734,912],[819,1022],[863,1132],[775,1230],[802,1344],[953,1410]],
];

function current(path:number[][],f:number) {
  const p=(path.length-1)*f, i=Math.floor(p),q=p-i;
  const at=(j:number)=>path[Math.min(path.length-1,Math.max(0,j))];
  const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
  const coord=(k:number)=>b[k]+.5*q*((c[k]-a[k])+q*((2*a[k]-5*b[k]+4*c[k]-d[k])+q*(3*(b[k]-c[k])+d[k]-a[k])));
  return [coord(0),coord(1)];
}

function raft(c:Pen, boat:boolean) {
  if(boat){
    shape(c,'M-63 0Q-42 -32 43 -18L68 0Q26 28 -28 20Z','#aa7441','#725439',2);
    shape(c,'M-37 -12H34L42 11H-35Z','#76513a');
    for(let j=-2;j<2;j++)dot(c,j*16,1,11,11,j%2?'#bf9656':'#dcbb7b');
    return;
  }
  for(let i=-2;i<=2;i++){
    stroke(c,`M${-58+3*i} ${i*9}h114`,'#8d603c',9);
    stroke(c,`M${-58+3*i} ${i*9-1}h113`,'#eac790',5.2);
  }
  stroke(c,'M-33 -24v48M32 -24v48','#6c5842',3);
  dot(c,4,0,10,10,'#8c6b40');dot(c,4,0,8,8,'#d2ae73');
  stroke(c,'M2 4l35 44','#82664c',3.2);
}

export function createMillpondPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number,bottom:number) {
  const c=brush(canvas),paper=grain(c),path=rivers[page];
  const rocks=liftPaper(cut(ink,1434,377,716,440),181,240);
  const flow=new Path2D();
  for(let j=0;j<=90;j++) {
    const [x,y]=current(path,j/90);
    flow.lineTo(x,y);
  }
  return (_time:number,t:number,d:number)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    if(page===1 || page===2){
      c.drawImage(ink,page===1?0:718,0,page===1?718:716,1015,0,0,1000,1415);
    } else {
      c.save();
      for(let j=0;j<5;j++)stroke(c,flow,['#80d0d51c','#84c7d22b','#6ac7da61','#94dbe194','#58bdcf72'][j],204-25*j);
      c.restore();
    }
    for(let j=0;j<103;j++){
      const f=(seed(j+17)+t*(.038+.012*seed(93+j)))%1;
      const [x,y]=current(path,f),[u,v]=current(path,Math.min(1,f+.01));
      dot(c,x+113*(seed(45+j)-.5),y,9+18*seed(j),.84+1.3*seed(j+28),j%2?'#f8fff9b2':'#1a879938',Math.atan2(v-y,u-x));
    }
    for(let k=0;k<3;k++){
      const f=(.12+.333*k+t*.044+d*.72)%1;
      const [x,y]=current(path,f),[u,v]=current(path,Math.min(f+.01,1));
      const exposure = page===2 ? ease(103,244,y) : page===1 ? 1-ease(1123,1244,y) : 1;
      c.save();c.globalAlpha=exposure;c.translate(x,y);c.rotate(Math.atan2(v-y,u-x));c.scale(.79,.79);
      dot(c,-10,4,59,22,'#275b6e3d');raft(c,k===0);c.restore();
    }
    if(page!==2){
      c.save();
      if(!page){c.translate(153,634); c.scale(.435,.68);}
      if(page===1){c.translate(769,193);c.scale(.414,.49);}
      if(page===3){c.translate(352,bottom-127);c.scale(1,.857);}
      pool(c,t,d,a,rocks,page===3);
      c.restore();
    }
    if(page===3){
      c.save();c.translate(122,329);c.scale(.344,.54);pool(c,t,d,a,rocks);c.restore();
      // 沿最后几行继续看水从池边流走，留出完整的生字栏。
      c.fillStyle='#fff';c.fillRect(0,816,1000,174);
      c.fillStyle=wash(c,990,1031,'#fff','#fff0');c.fillRect(0,990,1000,41);
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,bottom);
  };
}
