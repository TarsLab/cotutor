/**
 * 《珍珠鸟》的窗边分层。书上的小图只印了喝茶的一个瞬间，单取墨水瓶、书册和杯身，
 * 把杯沿补在同一坐标。原来趴在杯上的雏鸟交给活动画笔，避免一只到肩头、一只留在杯上。
 */
import { layer } from './garden-art.ts';
import { cut, dot, leaf, liftPaper, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

export function study(ink:HTMLImageElement) {
  const books=liftPaper(cut(ink,0,14,155,108),207,250);
  const mug=liftPaper(cut(ink,154,70,95,68),227,254);
  const pane=layer(795,223), shelf=layer(792,114),pads=layer(790,124);
  pane.fillStyle=wash(pane,0,195,'#acd0d0','#e5e9c8','#f0d89a');pane.fillRect(0,0,795,223);
  for(let j=0;j<153;j++) {
    const x=seed(17+j)*695,y=seed(23+j)*207;
    dot(pane,x,y,16+seed(j)*36,8+seed(j+31)*31,j%2?'#52836524':'#eec67b29');
  }
  for(let i=0;i<5;i++) {
    const x=58+i*150;
    pane.fillStyle='#876344';pane.fillRect(x,0,8,151);
    pane.fillStyle='#edd1a3';pane.fillRect(x+6,0,3,150);
  }
  pane.fillStyle='#906440';pane.fillRect(0,134,782,12);
  pane.fillStyle='#f2d7ac';pane.fillRect(0,131,779,4);
  // 窗口、书架、桌面三层移动距离不同。柜顶到窗框之间留出一段空处。
  for(let i=0;i<8;i++) {
    const x=292+i*19,h=54+seed(9*i)*27;
    shelf.fillStyle=['#7d9572','#ce855a','#66818b','#ddc697'][i%4];shelf.fillRect(x,92-h,18,h);
    shelf.fillStyle='#ecdeb7';shelf.fillRect(x+2,97-h,14,3);shelf.fillRect(x+2,79,14,4);
  }
  shelf.fillStyle='#91694d';shelf.fillRect(275,92,194,11);
  shelf.fillStyle='#b88c5a';shelf.fillRect(147,61,118,51);
  shelf.fillStyle='#714d35';shelf.fillRect(139,56,132,7);
  pads.fillStyle=wash(pads,0,103,'#efcb98','#d0a478','#a16a43');pads.fillRect(0,0,790,124);
  for(let j=0;j<133;j++){
    const x=seed(j+64)*771,y=seed(j)*113;
    stroke(pads,'M'+x+' '+y+'l'+(14+seed(j)*79)+' 0','#85543554',.7);
  }
  shape(pads,'M248 41L494 16L621 99L226 128Z','#fcf6e7','#b88a72',1);
  for(let j=0;j<12;j++) {
    const x=310+j*15;
    for(let n=0;n<6;n++) {
      const y=46+n*11-j*1.28;
      if(j>7&&n<4)stroke(pads,'M'+x+' '+y+'q5 -5 8 1l-4 1l3 4','#4a52568c',1.4);
      else stroke(pads,'M'+x+' '+y+'l7 1','#a880703d',1.3);
    }
  }
  pads.drawImage(books,52,-4,164,114);
  return {pane:pane.canvas,shelf:shelf.canvas,desk:pads.canvas,mug};
}

export function curtain(p:Pen,x:number,t:number,q:number) {
  p.save();p.translate(x,-21);
  const length=139+45*seed(x);
  const sway=6*Math.sin(t*.67+x);
  stroke(p,'M0 0q-36 57 '+sway+' '+length,'#526b43',2.6);
  for(let j=0;j<15;j++){
    const u=j/15,y=u*length,z=-71*u*(1-u)+sway*u*u;
    p.save();p.translate(z,y);
    p.rotate((j%2?-.92:.68)+.13*Math.sin(t*.65+j));
    const w=5+seed(x+j)*6,h=(25+seed(x+j+26)*33)*q;
    shape(p,'M0 0Q'+(-w*1.8)+' '+(h*.6)+' 0 '+h+'Q'+w+' '+(h*.27)+' 0 0',j%4===1?'#37664b':j%2?'#669051':'#89a45c');
    stroke(p,'M0 1Q-3 11 0 '+(h*.92),'#d8dd88ad',1.38);p.restore();
  }
  p.restore();
}

export function cage(p:Pen) {
  shape(p,'M9 17L138 13L140 113L8 116Z','#7e5b373d','#796039',4);
  for(let j=0;j<11;j++)stroke(p,'M'+(11+12.3*j)+' 17v94','#967343',2);
  for(let j=0;j<4;j++)stroke(p,'M7 '+(17+31.5*j)+'l130 -2','#c29656',4.7);
  shape(p,'M3 113L141 110V120L4 122Z','#785432');
  for(let i=0;i<25;i++)leaf(p,39+i*2,100,29+seed(i)*13,5,i*.16-2.93,'#be9b61');
}

export function cup(p:Pen,mug:HTMLCanvasElement) {
  dot(p,293,215,53,8,'#56391a43');
  shape(p,'M257 146H324V191Q324 217 290 216Q257 213 257 201Z','#98bfbe','#739896',1.5);
  stroke(p,'M315 154Q350 141 340 176Q336 193 316 189','#98c7c1',8);
  p.save();p.globalAlpha=.62;p.drawImage(mug,255,159,95,67);p.restore();
  dot(p,291,147,35,9,'#f8f8e9');dot(p,291,147,31,6.7,'#a2c3bd');
  dot(p,291,148,28,4.4,'#b98240');dot(p,279,147,7,1.2,'#f5e3b5');
  stroke(p,'M264 159L264 192','#faf4de',3);
}

export function write(p:Pen,motion:number,t:number) {
  const dx=motion*4.8*Math.cos(t*5.7),dy=motion*3.2*Math.sin(t*9.3);
  p.save();p.translate(417+dx,214+dy);
  p.rotate(.027*motion*Math.sin(6.1*t));
  shape(p,'M0 0L5 -22L19 -12Z','#d3ae5b','#5a4b29',1.3);
  stroke(p,'M1 -2L10 -15','#4f4a36',1.6);
  shape(p,'M3 -21L17 -10L134 -142L121 -154Z','#29434a');
  stroke(p,'M10 -21L122 -147','#90b0ac',2.2);
  stroke(p,'M43 -69L56 -57','#d2b15f',5.3);
  p.restore();
  p.save();p.translate(.58*dx,.79*dy);
  shape(p,'M506 80Q519 63 542 74L592 106L608 145Q540 184 512 148L464 132Q456 116 491 119Q488 100 506 80Z','#e5ac88','#be8463',1.4);
  shape(p,'M526 90Q519 78 512 86L479 120Q463 139 487 139L518 116Q539 111 526 90Z','#f3c89e','#bb825f',1.6);
  stroke(p,'M501 133Q507 152 532 149M523 122Q538 145 557 141','#be865d',1.8);p.restore();
}

export function shoulder(p:Pen) {
  shape(p,'M521 260C541 147 529 87 604 86Q688 88 742 146L774 255Z',wash(p,64,236,'#99bfb4','#54868a','#315865'));
  shape(p,'M541 139Q583 198 577 246L622 248Q567 187 541 139Z','#a6c9ab4a');
  stroke(p,'M539 154Q556 72 630 91','#cfddbf',2.4);
  stroke(p,'M661 109Q603 181 650 258','#3d636b',3);
}
