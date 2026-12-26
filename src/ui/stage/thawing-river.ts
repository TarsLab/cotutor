/**
 * 《数九歌》原页下半张。用同一段河岸对照九个时节，房屋和柳树来自园地原画。
 * 节候只跟滑杆，来回拖能看清哪儿先开河。水波、柳梢、雁翅各走自己的时间。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer:'nines' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

function dot(c:Pen,x:number,y:number,w:number,h:number,color:string,angle=0) {
  c.fillStyle=color;
  c.beginPath(); c.ellipse(x,y,w,h,angle,0,2*PI); c.fill();
}

function wash(c:Pen,y:number,to:number,...colors:string[]) {
  const g=c.createLinearGradient(0,y,0,to);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}

// 用三倍坐标沿屋檐和主枝分层。房墙上的纸白和画外的纸白分开处理。
function village(ink:HTMLImageElement) {
  const house=layer(690,690), leaves=layer(230,230);
  house.clip(new Path2D(`M0 630 L34 624 Q-5 562 6 500 L31 437 L17 496 Q69 428 74 408
    L123 377 Q50 443 56 514 Q62 563 77 562 Q79 520 111 490 Q75 565 119 605 L151 604
    Q123 556 130 474 Q130 441 158 409 Q126 467 142 491 L192 420 Q169 464 173 484
    Q206 432 249 420 Q170 474 200 580 L216 606 Q212 570 237 516 L258 455
    L250 502 L309 432 L268 502 Q341 439 408 449 Q319 457 284 508 Q341 477 391 488
    Q346 488 288 515 L306 505 L382 505 L397 492 L465 492 L495 536 L479 537 L478 625
    Q510 631 524 664 L454 665 L451 670 L0 674Z`));
  house.drawImage(ink,0,60,230,230,0,0,690,690);
  leaves.drawImage(ink,0,60,230,230,0,0,230,230);
  const image=leaves.getImageData(0,0,230,230), p=image.data;
  for(let i=0;i<p.length;i+=4) {
    const y=Math.floor(i/920);
    p[i+3]*=ease(2,28,p[i+1]-p[i])*ease(212,198,y);
  }
  leaves.putImageData(image,0,0);
  return [house.canvas,leaves.canvas];
}

// 固定远景和纸上的渗色。暖、冷两层同一条田埂，渐融时水岸不跳动。
function valley(warm:boolean) {
  const c=layer(1120,550);
  c.fillStyle=wash(c,0,390,'#fff',warm?'#ffe9bf':'#d7e7f6','#fffdf6');
  c.fillRect(0,0,1120,550);
  for(let k=0;k<3;k++) {
    c.fillStyle=(warm?['#e1e2c5','#c5d8c3','#a2c3b3']:['#cfdfe9','#b9cfde','#97b4ce'])[k];
    c.beginPath();c.moveTo(0,216);
    for(let x=0;x<1125;x+=5) {
      const h=128+k*18-(.65+.35*cos(.0065*x))*(54+34*sin(.021*x+2*k)+18*cos(.057*x+k)+3.5*cos(.48*x));
      c.lineTo(x,h);
    }
    c.lineTo(1120,216);c.fill();
    c.fillStyle=wash(c,35+42*k,159+18*k,'#ffffff00','#ffffffeb');
    c.fillRect(0,39,1120,176);
  }
  c.fillStyle=wash(c,163,471,...(warm?['#c5dab4','#f6e2a5','#bbd992','#96c584']:['#edf5ff','#bdd6e6','#f2faff','#c3d5df']));
  c.fillRect(0,163,1120,387);
  for(let i=0;i<17;i++){
    const y=167+6*i+.64*i*i;
    c.fillStyle=i%3?(warm?'#aebd7459':'#aad0df4d'):(warm?'#e6ba775c':'#ffffffbb');
    c.beginPath(); c.moveTo(0,y+10);
    c.quadraticCurveTo(758,y-44,1120,y+26*cos(i));
    c.lineTo(1120,y+20);c.closePath();c.fill();
  }
  for(let i=0;i<1400;i++) {
    const x=i*133.77%1120,y=174+(i*75.2%187)+17*cos(.025*x);
    dot(c,x+9*sin(4*i),y+5*cos(i*25),2+2*(1+sin(i)),1,warm?'#607f5d38':'#6296bb30');
  }
  // 在田埂外侧用浅笔勾出春耕的垄沟和远处的树。
  for(let i=0;i<12;i++) {
    c.strokeStyle=warm?'#99603952':'#7795ae44';
    c.lineWidth=1.65; c.beginPath();c.moveTo(1140,286+i*10);
    c.quadraticCurveTo(967,341+i*3,815,315+i*6);c.stroke();
  }
  for(let i=0;i<29;i++) {
    const x=854+i*12, y=172+14*sin(i*1.06);
    c.strokeStyle='#7460525a';
    c.lineWidth=1.3; c.beginPath();c.moveTo(x,193); c.lineTo(x-3,y-7);
    c.moveTo(x,183);c.lineTo(x+10,y-4);c.stroke();
    for(let j=0;j<7;j++) dot(c,x+8*sin(j*19),y-4*j,8+3*cos(i),6+3*cos(j),warm?'#8aa05449':'#849fae26');
  }
  return c.canvas;
}

// 从同一组顶点分割冰面。开河时先裂开缝隙，碎冰再沿水流移动和消融。
function floes() {
  // 在河道平面按最近的种子分块，画到纸上时压缩纵向距离。
  const seeds=Array.from({length:102},(_,i)=>[97*(i%12)+38*sin(i*26)-48,92*Math.floor(i/12)+36*sin(i*73)]);
  const pieces=[];
  for(const [x,y] of seeds) {
    let cells=[[-210,-210],[210,-210],[210,210],[-210,210]];
    for(const [u,v] of seeds) {
      const dx=u-x,dy=v-y,mid=(dx*dx+dy*dy)/2;
      if(!mid||mid>48000)continue;
      const next=[];
      for(let i=0;i<cells.length;i++){
        const [a,b]=cells[i],[e,f]=cells[(i+1)%cells.length];
        const l=a*dx+b*dy-mid, r=e*dx+f*dy-mid;
        if(l<=0)next.push([a,b]);
        if((l>0)!==(r>0))next.push([a+(e-a)*l/(l-r),b+(f-b)*l/(l-r)]);
      }
      cells=next;
    }
    const shape=new Path2D();
    cells.forEach(([a,b],i)=>i?shape.lineTo(a,b*.61):shape.moveTo(a,b*.61));
    shape.closePath();
    pieces.push({x,y:137+y*.61,shape,phase:.5+.5*sin(x*39+y*31)});
  }
  return pieces;
}

function geese(c:Pen,t:number,z:number) {
  c.save();
  c.globalAlpha=ease(0,.34,z);
  c.translate(63+183*z+29*sin(t*.34),76+5*cos(t*.55));
  for(let i=-3;i<5;i++) {
    const x=-42*Math.abs(i),y=i*14+sin(i*13)*4;
    const wing=11*sin(t*4.6+i*.82);
    c.beginPath();c.moveTo(x-18,y-wing);
    c.quadraticCurveTo(x-9,y-7,x,y);
    c.quadraticCurveTo(x+8,y-8,x+20,y-wing);
    c.lineWidth=2.4;c.strokeStyle='#53636d';c.stroke();
    dot(c,x+2,y,6.8,1.8,'#45555b',-.2);
  }
  c.restore();
}

// 两条近腿与另一侧的腿错步。肩轭牵着犁尖，身后的垄沟随它向前延伸。
function plow(c:Pen,t:number,z:number) {
  c.save();c.globalAlpha=ease(0,.34,z);
  c.translate(1040-174*z,286+39*z); c.scale(.69+.19*z,.69+.19*z);
  dot(c,33,2,100,7,'#93794e4e');
  c.strokeStyle='#705137'; c.lineWidth=3;
  c.beginPath();c.moveTo(-25,-51);c.lineTo(95,-16);c.lineTo(78,0);c.lineTo(224,-3);c.stroke();
  c.beginPath();c.moveTo(78,1);c.lineTo(111,-47);c.stroke();
  const cycle=t*3.7;
  for(let j=0;j<4;j++){
    const x=j%2?29:-24, a=cycle+j*1.57, k=x+5*cos(a);
    c.beginPath();c.moveTo(x,-39);c.lineTo(k-(j%2?-5:4),-19);
    c.lineTo(x+13*cos(a),-2-7*Math.max(0,sin(a)));
    c.lineWidth=6;c.strokeStyle=j<2?'#5a3f34':'#8e5838';c.stroke();
  }
  c.translate(0,1.9*cos(2*cycle));
  c.fillStyle=wash(c,-65,-27,'#ae774d','#784732');
  c.fill(new Path2D('M-47 -44 Q-35 -68 -11 -60 Q-3 -59 26 -62 Q47 -62 33 -31 Q15 -25 -32 -29 L-49 -30Z'));
  c.beginPath();c.moveTo(33,-54);c.quadraticCurveTo(48,-40,40+8*sin(cycle),-18);
  c.strokeStyle='#563625';c.lineWidth=2.2;c.stroke();
  dot(c,-48,-37,14,18,'#855438',.59);dot(c,-56,-22,9,5,'#49352f',.22);
  dot(c,-52,-39,2,2,'#211d1a');
  c.strokeStyle='#51362e';c.lineWidth=3;
  c.stroke(new Path2D('M-54 -48 Q-68 -53 -59 -65 M-44 -49 Q-30 -50 -28 -63'));
  c.strokeStyle='#c7a661';c.stroke(new Path2D('M-25 -62 L-32 -30'));
  for(const leg of [-1,1]){
    c.beginPath();c.moveTo(124,-35);c.lineTo(123+leg*12*cos(cycle),-4);
    c.strokeStyle='#394e57';c.lineWidth=6;c.stroke();
  }
  c.strokeStyle='#3f6d79';c.lineWidth=17;c.stroke(new Path2D('M123 -31 L116 -55'));
  c.lineWidth=6;c.stroke(new Path2D('M119 -54 L104 -42'));
  dot(c,114,-64,7,9,'#965836');
  c.fillStyle='#cb914f';c.fill(new Path2D('M94 -68 L112 -80 L133 -68Z'));
  c.restore();
}

export function createNinesPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art) {
  canvas.width=1250;canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25); c.translate(0,816);
  c.beginPath(); c.rect(0,0,1000,597);c.clip();
  const [house,leaves]=village(ink);
  const ice=floes(),winter=valley(false),spring=valley(true);
  const river=new Path2D(`M737 163 C951 190 759 226 537 247 C211 275 204 333 672 371
    Q886 385 1100 437 L1100 550 L-100 550 L-100 251
    C204 156 1052 218 737 163Z`);
  const water=c.createLinearGradient(0,165,0,530);
  water.addColorStop(0,'#9ec7c9');water.addColorStop(.51,'#6ebcbe');water.addColorStop(1,'#a4dad1');
  const frost=wash(c,163,521,'#d4e7f2','#a5cce1','#e2f2fc');
  const paper=layer(650,350);
  for(let i=1;i<9800;i++) {
    const x=i*61.37%650+16*sin(i),y=i*113.33%350+5*cos(i);
    dot(paper,x,y,1+3*(1+sin(i)),1+sin(i*.3),i%2?'#fef9e311':'#4158560a',sin(i)*.6);
  }
  // 题名与歌谣横跨河道中央，中段的水和远山用纸本的淡色。
  const light=c.createLinearGradient(0,0,1000,0);
  for(const [p,a] of [[0,0],[.23,0],[.33,.69],[.65,.7],[.76,.62],[.822,.03],[1,0]]) {
    light.addColorStop(p,'rgba(255,255,255,'+a+')');
  }
  const bottom=wash(c,463,571,'#ffffff00','#fff');

  return (_time:number,t:number,z:number,_manual:boolean)=>{
    const green=ease(art.willow,art.open,z), melt=ease(art.open,art.geese,z);
    const warmth=ease(art.willow-.09,art.geese,z);
    c.save();
    c.fillStyle='#fff';c.fillRect(0,0,1000,597);
    c.drawImage(winter,-60+24*z,0);
    c.globalAlpha=warmth;
    c.drawImage(spring,-60+24*z,0);
    c.globalAlpha=1;
    const sun=c.createRadialGradient(855,63,17,855,63,69);
    sun.addColorStop(0,'#fffdf0df');sun.addColorStop(1,'#fff6be00');
    c.fillStyle=sun;c.fillRect(783,0,145,140);
    dot(c,855,63,23,23,'#ffffffda');
    c.globalAlpha=warmth; dot(c,855,63,23,23,'#fa8653bd');
    c.globalAlpha=1;

    c.save();
    c.lineWidth=2.8;c.strokeStyle='#62876540';c.stroke(river);
    c.clip(river);
    c.fillStyle=water;c.fillRect(0,156,1000,405);
    // 倒影先贴着岸边，在碎冰之间露出来。
    c.save();c.globalAlpha=.34;
    c.translate(-12+12*z,435);c.scale(1.39,-.5);
    c.drawImage(leaves,0,-225);
    c.drawImage(house,0,-225,230,230);c.restore();
    for(let i=0;i<128;i++) {
      const x=(i*281.2+52*t)%1150-75, y=181+i*161.1%340+2*sin(t*2+i);
      dot(c,x,y,14+12*sin(i*4+t),.52+i%3*.23,i%3?'#fffdf6b8':'#1d777845',.04*sin(i));
    }
    if(melt<1) {
      c.globalAlpha=1-ease(0,.31,melt);c.fillStyle=frost;c.fillRect(0,155,1000,396);
      for(const {x,y,shape,phase} of ice) {
        const thaw=ease(.16*phase,.75+.41*phase,melt), size=1-thaw;
        if(size<.01)continue;
        c.save(); c.globalAlpha=(1-ease(.6,1,melt))*Math.sqrt(size);
        c.translate(x+44*thaw,y+7*thaw*sin(t*1.5+phase*6));
        c.scale(size,size);c.rotate((phase-.5)*thaw*.72);
        c.fillStyle=phase>.65?'#ebf7ffcc':'#c2e1f8c9';c.fill(shape);
        c.lineWidth=2;c.strokeStyle='#fffef7b9';c.stroke(shape);c.restore();
      }
      for(let i=0;i<60;i++) {
        c.globalAlpha=1-melt;
        dot(c,i*491.57%1000,205+i*17.6%340,8+i%22,.78,'#ffffffbd',-.24);
      }
    }
    c.restore();

    c.save();c.translate(-17+14*z,123);c.scale(1.39,1.39);
    c.save();c.globalAlpha=green;c.drawImage(leaves,0,0);c.restore();
    // 枝梢每帧有少许错动，近岸的主干和房屋不随风晃动。
    for(let i=0;i<15;i++){
      const x=11+37*(i%3),y=178-7*cos(i);
      const dx=15+i*7.7+4*sin(1.5*t+i*.27),dy=126-4.3*i+16*sin(i*4);
      const cx=x+6+sin(i)*13,cy=y-dy*.75;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(cx,cy,x+dx,y-dy);
      c.lineWidth=1.1;c.strokeStyle=green>.6?'#55833ccd':'#655c52ac';c.stroke();
      for(let j=2;j<13;j++) {
        const f=j/13, m=1-f;
        const u=m*m*x+2*f*m*cx+f*f*(x+dx),v=m*m*y+2*f*m*cy+f*f*(y-dy);
        const angle=-.92+.39*f+(j%2?.42:-.38)+.19*sin(i+j+t*2.4);
        c.beginPath(); c.moveTo(u,v);c.lineTo(u+7*cos(angle),v+7*sin(angle));
        c.strokeStyle='#624d394a';c.lineWidth=.7;c.stroke();
        if(green) dot(c,u+6*cos(angle),v+6*sin(angle),7*green,1.65*green,j%3?'#6f9f4a':'#a0bd48',angle);
      }
    }
    c.drawImage(house,0,0,230,230);
    c.globalAlpha=1-warmth;
    c.fillStyle=wash(c,204,222,'#ffffffec','#8cb8d8');
    c.fill(new Path2D('M0 215 Q42 198 141 210 Q165 207 174 222 L0 223Z'));
    c.strokeStyle='#fff';c.lineCap='round';c.lineWidth=5;
    c.stroke(new Path2D('M-5 212 Q70 191 143 210 L164 211 M91 180 L103 168 L126 168 L135 179 M128 168 L133 164 L154 164 L164 177'));
    c.restore();
    if(z>art.plow)plow(c,t,ease(art.plow,1,z));
    if(z>art.geese)geese(c,t,ease(art.geese,art.plow,z));
    c.globalAlpha=1-ease(art.willow*.23,art.willow+.06,z);
    for(let i=0;i<113;i++) {
      const x=(i*137.71+19*t)%1060-30+9*sin(i+t);
      const y=(i*47.3+(25+i%23)*t)%500;
      dot(c,x,y,1.4+i%3,1.4+i%3,'#fffefaec');
    }
    c.globalAlpha=1;
    c.drawImage(paper.canvas,0,0,1000,540);
    c.fillStyle=light;c.fillRect(0,0,1000,550);
    c.fillStyle=bottom;c.fillRect(0,463,1000,134);
    c.restore();
  };
}
