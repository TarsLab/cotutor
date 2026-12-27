/**
 * 《小毛虫》两张原页。腹足交替定在叶面，抽丝后在相同的位置包成茧。
 * 本册结尾是飞蛾，羽状触角和两对翅分开画。跟读飞入蓝雾，手动则停在还能看清翅纹的地方。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer:'cocoon' }>['art'];
const { sin, cos, PI }=Math;

const rim = (q: number) => 46-29*sin(q*PI)+7*sin(2*q*PI);
function blade() {
  const p=layer(398,182);
  const path=new Path2D();
  path.moveTo(0,43);
  for(let i=1;i<=58;i++){
    const q=i/58;
    path.lineTo(397*q,rim(q)-4*(i%2));
  }
  for(let i=57;i>=0;i--) {
    const q=i/58;
    path.lineTo(397*q,44+119*sin(q*PI)+2*sin(q*9)+6*(i%2));
  }
  shape(p,path,wash(p,12,160,'#d9dc78','#aac24e','#628535','#37552e'),'#697837',1.4);
  p.clip(path);
  for(let j=0;j<900;j++) dot(p,398*seed(j),174*seed(j+90),2+8*seed(j+434),1+4*seed(j+81),
    j%2?'#354f240f':'#f8ec9e24',-.72);
  for(let i=0;i<17;i++) {
    const x=i*20, y=49+26*sin(PI*x/398);
    stroke(p,'M'+x+' '+y+'q39 -23 78 -75M'+x+' '+y+'q45 17 91 112','#dde68c83',2);
  }
  stroke(p,'M0 52Q129 100 398 43','#e6e493c1',4);
  return p.canvas;
}

// 先定住胸足收腹，再定住腹足伸头。两片叶子各自摆动，足点取较高的那片叶缘。
function larva(c: Pen,progress: number,t: number,wind: number,weave: number) {
  const phase=progress*8, step=Math.floor(phase), part=phase-step;
  const rear=8+28*(step+ease(.03,.55,part)), front=109+28*(step+ease(.48,1,part));
  const arch=1-(front-rear-73)/28;
  const floor=(x: number)=>{
    const a=x+112, b=x-123;
    return Math.min(a<278 ? -14+(rim(a/278)-3)*121/182+a*.023*wind : Infinity,
      b>=0 ? -9+(rim(b/298)-3)*135/182+b*(-.036+.017*wind) : Infinity);
  };
  const turn=ease(0,.45,weave);
  let chin=[0,0];
  for(let j=0;j<10;j++) {
    const k=j/9, x=mix(mix(rear,front,k),255+58*k,turn);
    const r=10+5*sin(k*2.5);
    const foot=floor(x), y=foot-r-2-19*arch*sin(k*PI)-k**5*(2+1.5*sin(t*2.5)+turn*(11+7*sin(weave*39)));
    if(j===0 || (j>=2 && j<=5) || j>=7) {
      const a=sin(phase*2*PI+j*.55);
      const z=Math.min(foot+1,y+r+3);
      stroke(c,'M'+x+' '+y+'L'+(x+3*a)+' '+z+'l4 1','#4d7428',3);
    }
    dot(c,x,y,r*.78,r,wash(c,y-r,y+r,'#d4d74b','#a7c62a','#4f9d2f','#4b8723'));
    dot(c,x,y-1,1.8,1.25,'#c76b29');
    dot(c,x-2,y-5,1.3,1.3,'#f5ef85');
    if(j===9) {
      chin=[x+8,y+6];
      dot(c,x+2,y,9,12,'#dfd33d',.42);
      dot(c,x+5,y+2,7,10,'#6a4b27',.36);
      dot(c,x+7,y-1,2.1,2.3,'#232417');
      dot(c,x+7,y-2,.8,1,'#fff');
    }
  }
  return chin;
}

// 手动回滑需要逐圈退丝。先在叶面两端牵起疏网，再把交错的丝圈逐层包在虫身外。
function strands() {
  return Array.from({length:84},(_,i)=>{
    const q=i/84, a=i*2.4;
    const x=(5+q*48)*sin(a), y=-10-.1*x;
    const w=70-Math.abs(x)*.93, h=(23+15*ease(0,.52,q))*Math.sqrt(1-(x/73)**2);
    const loop=new Path2D();
    loop.ellipse(x,y,w,h,.36*sin(3.4*a),0,2*PI);
    return {loop,x,y,h};
  });
}

function silk() {
  const p=layer(338,200);
  p.translate(169,102);
  dot(p,0,0,134,76,wash(p,-76,73,'#ead9a3','#fffbdb','#f3e8c7','#b59c69'),-.06);
  for(let i=0;i<324;i++) {
    const x=226*seed(i)-113, a=Math.sqrt(1-(x/138)**2);
    p.strokeStyle=['#b08b5049','#fffff8c9','#fff3c28f','#c2a0626e'][i%4];
    p.lineWidth=1+1.5*seed(i+444);
    p.beginPath(); p.ellipse(x,-x*.05,11+28*seed(i+32),76*a-10+12*seed(i+89),.8*seed(i+44)-.4,0,2*PI); p.stroke();
  }
  for(let j=0;j<79;j++) {
    const y=-65+128*seed(j);
    stroke(p,'M-135 8Q-53 '+(y*2.1)+' 131 -9',j%2?'#fffdf49a':'#b794502e',1.5);
  }
  return p.canvas;
}

function wing(fore: boolean) {
  const p=layer(296,255);
  p.translate(8,159); p.scale(2,2);
  const edge=fore?'M0 0C18 -30 79 -75 121 -71Q144 -60 105 -10Q92 3 78 7L4 24Z'
    :'M2 5C32 -7 90 -10 98 9Q97 30 74 40Q18 52 2 5Z';
  shape(p,edge,fore?wash(p,-70,24,'#593b4a','#a3443f','#de793d','#edb052','#995435'):
    wash(p,-10,42,'#b3513c','#e38a48','#693346'),'#623f39',1.7);
  p.clip(new Path2D(edge));
  if(fore) {
    shape(p,'M32 -60Q66 -40 60 -29Q76 -19 89 19L104 14Q95 -23 78 -34Q71 -43 58 -76Z','#fbe5a6');
    shape(p,'M71 -70Q110 -49 118 -19L150 -26L126 -81Z','#65516a');
    stroke(p,'M20 -44Q53 -13 48 16M80 -80Q116 -51 125 -14','#793848',3.5);
  } else stroke(p,'M14 23Q46 33 88 24L103 16','#ffe7a4',6);
  for(let i=0;i<7;i++) {
    const y=fore?-70+16*i:2+6*i;
    stroke(p,'M0 6L130 '+y,'#813b434a',.84);
    dot(p,fore?115-i*4:84-i*9,fore?-52+i*9:29+4*sin(i*.5),2.7,1.8,'#ffe7b1',-.47);
  }
  const x=fore?45:63,y=fore?-14:9;
  dot(p,x,y,13,10,'#f2b746',-.34); dot(p,x,y,9,8,'#593847');
  dot(p,x+1,y,6,5,'#77bac2'); dot(p,x-1,y-1,4,3,'#192d3b');
  dot(p,x-1,y-3,1.6,1.6,'#fff8d7');
  for(let i=0;i<350;i++) dot(p,126*seed(i),-71+113*seed(100+i),.9,1.4,'#fff4dc49',.7);
  return p.canvas;
}

function moth(c: Pen,fore: HTMLCanvasElement,hind: HTMLCanvasElement,spread: number,fly: number,t: number) {
  // 翅膀沿胸部纵轴开合。前翅领先后翅一点，触角和足不跟着展宽。
  const angle=.17+fly*.58+.12*sin(t*2.6);
  for(const sign of [1,-1]) {
    c.save(); c.scale(sign,1);
    for(let i=0;i<3;i++) stroke(c,'M2 0L16 '+(7*i-8)+'L26 '+(12*i-11),'#764535',1.6);
    const phase=t*14+sign*.15;
    const flap=angle*(.44+.56*sin(phase));
    for(const [j,p] of [hind,fore].entries()) {
      // 刚钻出时，翅尖还垂在身后，等胸部越过茧口再往两侧伸展。
      c.save(); c.scale((.26+.74*spread)*cos(flap+.13*(1-j)),.48+.49*spread);
      c.rotate((1-spread)*1.86+.10*fly*sin(phase)-.035);
      c.drawImage(p,-4,j?-84:-69,148,127.5); c.restore();
    }
    c.restore();
  }
  dot(c,0,12,9,35,'#884332');
  for(let i=0;i<8;i++) dot(c,0,4+i*5,9-i*.59,3.6,i%2?'#ba7242':'#e9a752');
  dot(c,0,-6,12,19,'#b76936'); dot(c,0,-21,10,10,'#69372b');
  for(let i=0;i<65;i++) dot(c,18*seed(i)-9,26*seed(i+418)-19,1,4,i%2?'#f4b661a3':'#f5dea3aa',-.66+1.35*seed(i+60));
  for(const sign of [-1,1]) {
    c.save(); c.scale(sign,1);
    dot(c,7,-23,4,5,'#28262e'); dot(c,8,-25,1.3,1.3,'#fff');
    c.translate(4,-25); c.rotate(.067*sin(t*3.4));
    stroke(c,'M0 0Q7 -23 30 -28','#713c32',1.35);
    for(let j=1;j<13;j++) {
      const a=j/13, x=14*a+16*a*a, y=-46*a+18*a*a;
      dot(c,x,y,1.2,6*sin(a*PI),'#7c4732',.53);
    }
    c.restore();
  }
}

export function createCocoonPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art, index: number) {
  const c=brush(canvas),paper=grain(c);
  const garden=index ? cut(ink,716,0,716,1018) : cut(ink,0,0,716,779,'M0 102L174 67L260 0H716V779H0Z');
  const branch=index?undefined:liftPaper(cut(ink,0,779,442,297,'M0 0H442V263H173L145 199L121 181L56 166L0 239Z'),196,247);
  const bee=index?undefined:liftPaper(cut(ink,442,779,142,79),194,249);
  const leaf=blade(),shell=silk(),threads=strands(),fore=wing(true),hind=wing(false);
  const sky=wash(c,0,1414,'#d9edf3','#e5f2f6','#d1e7ed','#accfd9');
  return (time: number,t: number,d: number,manual: boolean) => {
    const crawl=ease(.02,art.weave,d), weave=ease(art.weave,art.rest,d);
    const hatch=ease(art.hatch,.726,d), open=ease(.68,art.flight,d);
    const fly=ease(art.flight,1,d);
    const fade=manual?0:ease(...art.fade,time);
    const wind=sin(t*1.42)+.28*sin(t*2.76);
    c.fillStyle='#fffef7'; c.fillRect(0,0,1000,1414);
    if(index) c.drawImage(garden,-45+43*fly,0,1070,1436);
    else {
      c.drawImage(garden,-21*crawl,350,1030,1396);
      c.save(); c.translate(-30,1305+3*wind); c.rotate(-.09);
      c.drawImage(leaf,0,0,233,118); c.restore();
      shape(c,'M0 448Q46 333 195 178L157 139Q97 237 0 320Z',
        wash(c,163,413,'#8b704b','#b49763','#6d4d31'));
      for(let j=0;j<24;j++) {
        const a=seed(j);
        stroke(c,'M0 '+(334+97*a)+'Q72 '+(242+77*a)+' '+(145+31*a)+' 179',
          j%3?'#6943273b':'#f6dea657',1+seed(j+87)*5);
      }
      c.drawImage(branch!,0,-7,468,316);
    }
    c.save(); c.globalAlpha=.57*fly;
    c.fillStyle=sky; c.fillRect(0,0,1000,1414); c.restore();
    if(bee && d<.23) {
      const x=728+315*ease(.027,.068,d)+36*sin(t*1.48),y=245+28*cos(t*2.1);
      c.drawImage(bee,x-75,y-46,147,83);
    }
    // 两张纸各自的留白不同，复用同一段行程、叶脉和丝线坐标。
    const s=index?1.32-.29*fly:.797-.062*fly;
    const x=index?336-77*crawl-104*fly:23-19*crawl;
    const y=index?1243+53*fly:269+24*fly;
    c.save(); c.translate(x,y+wind*2); c.scale(s,s);
    c.save(); c.translate(-112,-14); c.rotate(.023*wind);
    c.drawImage(leaf,0,0,278,121); c.restore();
    c.save(); c.translate(123,-9); c.rotate(-.036+.017*wind);
    c.drawImage(leaf,0,0,298,135); c.restore();
    const restY=-10+2.72*wind;
    let mouthX=0, mouthY=0;
    if(weave<1) {
      c.save(); c.globalAlpha=1-ease(.35,.82,weave);
      [mouthX,mouthY]=larva(c,crawl,t,wind,weave);
      c.restore();
    }
    c.translate(283,restY);
    if(weave>0) {
      c.save();
      c.globalAlpha=ease(.15,.96,weave);
      c.drawImage(shell,-85,-59,169,100);
      c.restore();
      if(weave<1) {
        c.save();
        const last=weave*threads.length, opacity=1-ease(.74,1,weave);
        for(let i=0;i<last;i++) {
          c.globalAlpha=opacity*Math.min(1,last-i);
          stroke(c,threads[i].loop,i%3?'#fffbeddf':'#bf96558f',i%3?1.25:.86);
        }
        const {x,y,h}=threads[Math.floor(last)];
        c.globalAlpha=opacity*ease(0,.03,weave);
        const strand=new Path2D();
        strand.moveTo(mouthX-283,mouthY-restY);
        strand.quadraticCurveTo(65,-59,x,y-h);
        stroke(c,strand,'#b48c4b',2.2); stroke(c,strand,'#fffdf2',1.65);
        c.restore();
      }
    }
    if(hatch>0) {
      dot(c,15,-29,26*hatch,13*hatch,'#7d5638',-.35);
      c.save();
      c.globalAlpha=(1-fade)*ease(.06,.28,hatch);
      const dx=fly*(index?302:769)+23*sin(fly*PI)+fly*12*wind;
      // 先露触角、再探头，身子留在茧里直到钻过破口。
      if(open<.65)
        c.clip(new Path2D('M-110 -185H132V25Q121 -39 41 -27L25 -23L17 -21L0 -20L-26 -31Q-87 -32 -110 14Z'));
      // 首页的课题在两片叶子右上方，从题名下穿过。续页则沿课文结尾右侧升高。
      const dy=(index?-122*fly:8*fly+68*sin(PI*fly))+fly*10*sin(t*1.48);
      c.translate(12+dx,16-86*hatch-19*ease(.03,.59,open)*(1-fly)+dy);
      c.rotate(.1*sin(t*1.72)+.42*fly);
      const radius=(.77+.17*hatch)*(1-(manual?.33:.78)*fly)*(1-.54*fade);
      c.scale(radius,radius);
      moth(c,fore,hind,open,fly,t);
      c.restore();
      // 破口的近沿盖住刚钻出来的腹部，展翅后空茧留在原来的叶片上。
      c.save(); c.translate(15,-22); c.scale(hatch,hatch); c.translate(-15,22);
      shape(c,'M-13 -17L-3 -28L4 -21L14 -27L21 -24L33 -33L43 -29L36 -16L17 -8Z',
        wash(c,-30,-8,'#fff7d9','#eed9a2'));
      c.restore();
    }
    c.restore();
    c.fillStyle=paper; c.fillRect(0,0,1000,1414);
  };
}
