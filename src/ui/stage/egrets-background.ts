/**
 * 《秋晚的江上》从原画里取出夕阳、鸟身和芦苇。两翼翻转时，日轮还在天上，
 * 视点沿斜光下移，让江面接住同一列光。合篇的题名和阅读提示留在原页上方。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light } from './scene-margin.ts';

type Art = Extract<LandscapeDesign,{renderer:'egrets'}>['art'];
const { cos, sin, PI } = Math;

// 肩、肘和外侧飞羽各有角度。侧转时先见翼缘，再见另一面。
function wing(c:Pen, far:boolean, beat:number, bank:number) {
  const spread=sin(beat), side=far?-1:1, y=side*bank;
  const elbowX=-20-10*spread+4*side, elbowY=42*y+17*cos(beat);
  c.save(); c.translate(-4,far?-4:2);
  const border=far?'#cb833133':'#ce873734', fill=far?'#fff4dc':'#fffff8';
  shape(c,`M-16 0 Q-32 ${elbowY*.58} ${elbowX} ${elbowY}
    L${elbowX+27} ${elbowY+7*y} Q26 ${elbowY*.48} 24 0Z`,fill,border,1);
  for (let i=0;i<10;i++) {
    const f=i/9, x=elbowX+22*f, tipX=elbowX+15+29*spread+25*f-11*f*f;
    const tipY=elbowY+y*(72-44*f)+13*cos(beat);
    shape(c,`M${x-2} ${elbowY-8*y} Q${x-1} ${mix(elbowY,tipY,.59)} ${tipX} ${tipY}
      Q${x+13} ${mix(elbowY,tipY,.34)} ${x+7} ${elbowY-12*y}Z`,i%4?fill:'#ffefcb',border,.6);
  }
  shape(c,`M-18 0 Q-29 ${elbowY*.77} ${elbowX} ${elbowY+4*y}l13 ${8*y} -3 ${-6*y}
    Q${elbowX+30} ${elbowY+19*y} 20 0Z`,fill);
  stroke(c,`M-17 -2Q-31 ${elbowY*.87} ${elbowX+3} ${elbowY+9*y}`,'#da933e60',1.2);
  c.restore();
}

function bird(c:Pen,body:HTMLCanvasElement,t:number,turn:number,carry:number) {
  const beat=3.45*t+.4, bank=cos(PI*turn), level=bank*(.77+.19*sin(beat));
  c.save();
  c.rotate(.062*sin(beat)-.21*carry+.28*sin(PI*turn));
  c.translate(0,4*cos(beat));
  wing(c,true,beat,level);
  stroke(c,'M19 -2L92 -7l6 -2 -2 2 5 1 M19 1L95 3l6 -2 -2 2 6 2','#543223',2.1);
  c.drawImage(body,-119,-17);
  // 原画最浅的羽缘和日光相接，留一线赭色标出鸟背。
  stroke(c,'M-110 24L-87 16M-79 10Q-68 4 -56 10Q-39 19 -28 4Q-15 -13 18 -9','#c6753878',1.3);
  wing(c,false,beat+.21,level);
  c.restore();
}

function bank() {
  const p=layer(1332,157);
  for (let i=0;i<480;i++) {
    const x=seed(3*i+12)*1332, y=94+21*sin(x*.007)+11*cos(x*.012);
    dot(p,x,y+20*seed(i+4),2+seed(i+8)*44,3+seed(i+2)*23,i%3?'#c7813836':'#ffeda751');
    p.fillStyle='#d08c3a24'; p.fillRect(x-12,y+9,29,80);
  }
  p.fillStyle=grain(p); p.fillRect(0,0,1332,157);
  return p.canvas;
}

// 同一穗芦花从根部弯起。由叶尖到近岸逐穗染红。
function plume(red:boolean) {
  const p=layer(108,57);
  stroke(p,'M104 45Q66 14 12 19',red?'#c45229':'#ae793e',1.6);
  for(let i=0;i<180;i++) {
    const k=i*7, f=seed(k), x=7+90*f, y=18+19*f*f+sin(f*6);
    const a=x+4*seed(k+4), b=y+(seed(k+5)-.52)*20;
    stroke(p,`M${x} ${y}L${a-6} ${b}`,red?'#dd552ea8':'#fff5ca94',2);
    dot(p,a-4,b,2+5*seed(k+1),2,red?(i%3?'#f77946b8':'#ffc576ad'):'#fffdf0d9',f*.6);
  }
  return p.canvas;
}

export function createEgretsPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art) {
  const c=brush(canvas), riverbank=bank(), white=plume(false), red=plume(true);
  // 第一只归鸟的头、弯颈和躯干。向后伸的细腿另画，免得沾上原画的斜阳。
  const body=cut(ink,203,660,220,53,
    'M0 45L26 34Q32 15 68 29L83 28 102 7 128 2 151 5 156 8 144 9 154 14 145 17 150 20 123 20 105 24 94 35 74 40 44 34Z');
  const paper=grain(c), sky=layer(a.width,556);
  sky.drawImage(ink,0,0);
  sky.globalCompositeOperation='destination-in';
  sky.fillStyle=wash(sky,356,555,'#fff','#fffd','#fff0'); sky.fillRect(0,0,a.width,556);
  const stubble=layer(361,a.height-774);
  stubble.drawImage(ink,-386,-774);
  stubble.globalCompositeOperation='destination-in';
  stubble.fillStyle=wash(stubble,0,65,'#fff0','#fffc'); stubble.fillRect(0,0,361,114);
  const side=stubble.createLinearGradient(0,0,158,0);
  side.addColorStop(0,'#fff0'); side.addColorStop(1,'#fff');
  stubble.fillStyle=side; stubble.fillRect(0,0,361,114);
  const reeds=(x:number,y:number,h:number,t:number,f:number,j:number)=>{
    const bend=(.32+.31*seed(j+91)+.038*sin(t*1.54+j*.61))*h;
    const end=x-bend;
    stroke(c,`M${x} ${y}Q${x-.27*bend} ${y-h*.67} ${end} ${y-h}`,'#8e6435ab',.008*h+1);
    shape(c,`M${x} ${y}q${-.06*h} ${-.43*h} ${-.62*h} ${-.52*h}Q${x-.18*h} ${y-.5*h} ${x} ${y}Z`,
      j%3?'#99702f88':'#b8883582');
    c.save(); c.translate(end,y-h); c.rotate(-.057+.12*sin(t*1.21+j));
    const k=.34+h*.00173;
    c.scale(k,k); c.drawImage(white,-101,-43);
    if(f>0) { c.globalAlpha*=f; c.drawImage(red,-101,-43); }
    c.restore();
  };
  return (_time:number,t:number,d:number) => {
    const carry=ease(.02,a.carry,d), flip=ease(a.carry+.056,a.turn+.058,d);
    const down=ease(a.turn-.042,a.water+.072,d);
    const top=308-163*down, level=1041-187*down, left=5+16*carry+21*down;
    const sun=left+206, sunY=top+346;
    c.fillStyle='#fff'; c.fillRect(0,0,1000,1414);
    c.drawImage(sky.canvas,left+16,top,1030,580);
    // 金色斜线向近岸延伸。背景原鸟从未画进江面。
    const glow=c.createLinearGradient(128,top+421,385,top+825);
    for(const [i,color] of ['#fff6de00','#ffe9b055','#ffc66992','#f5a54746','#ffe9b000'].entries())
      glow.addColorStop(i/4,color);
    c.fillStyle=glow; c.fillRect(0,332,1000,895);
    c.fillStyle=wash(c,level-252,level,'#ffdd9e00','#fbcf815c','#e8b063c1');
    c.fillRect(0,level-252,1000,256);
    light(c,sun,sunY,172,'#fffcaec7','#fff5bc00');
    dot(c,sun,sunY,64,64,'#fffef0');
    c.drawImage(riverbank, -48-99*down,level-128);
    c.fillStyle=wash(c,level,1342,'#f3c773','#f6d599','#f1c274','#e9a354');
    c.fillRect(0,level,1000,1414-level);
    const beam=ease(a.turn-.028,a.water,d);
    c.save(); c.globalAlpha=.12+.88*beam;
    light(c,sun,level+39,227,'#fff6b4','#ffcd6c00');
    for(let i=0;i<182;i++) {
      const k=7*i, f=(seed(k+9)+t*.041)%1;
      const y=level+441*f*f, x=sun+(seed(k)-.5)*(89+380*f)+18*cos(t*1.42+17*f);
      const w=3+(7+32*f)*seed(k+6);
      dot(c,x,y,w,.6+f*2.9,i%4?'#fff9c2b5':'#fffef3ed',.035*sin(i));
    }
    c.restore();
    for(let i=0;i<96;i++) {
      const f=seed(i+4), x=1000*seed(7*i+2)+23*sin(i+t);
      dot(c,x,level+400*f*f,3+35*f,.38+1.4*f,i%4?'#a259282b':'#ffffd59e',sin(i+t*.69)*.052);
    }
    c.save(); c.globalAlpha=.55;
    c.drawImage(stubble.canvas,464,1179,652,221); c.restore();
    for(let i=2;i>=0;i--) {
      const v=d-i*.068, land=ease(.004,a.carry,v);
      const x=sun+349*(1-ease(.005,.187,v))+i*31-661*ease(a.carry+.018,.743,v);
      const y=sunY+62+361*(1-land)+i*71+137*ease(a.turn,.752,v);
      if(x< -192||x>1197) continue;
      c.save(); c.translate(x,y); c.rotate(-.11+.18*land);
      const k=[1.09,.68,.56][i]*(.83+.19*land);
      c.scale(k,k);
      bird(c,body,t+i*.73,i?ease(a.carry+.04,a.turn+.055,v):flip,land);
      c.restore();
    }
    for(let j=0;j<35;j++){
      const f=seed(4*j+22), x=664+519*f-48*down;
      const y=1413+61*seed(j+6), h=118+(121+214*f)*seed(j+11)+53*down*f;
      const color=ease(a.blush+.058*f-.017,1,d);
      reeds(x,y,h,t,color,j);
    }
    c.fillStyle=paper; c.fillRect(0,332,1000,1082);
    c.fillStyle=wash(c,332,408,'#fff','#ffffff00'); c.fillRect(0,332,1000,77);
  };
}
