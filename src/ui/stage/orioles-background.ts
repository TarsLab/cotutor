/**
 * 《绝句》原页。近柳、草堂和江船按原画轮廓分开，雪岭在它们背后。
 * 一行白鹭从柳梢飞起，窗格退入两侧页边时正好框住远峰。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, mix, ring, seed, shape, stroke, wash, willow, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{ renderer:'orioles' }>['art'];
const { sin, cos }=Math;

function egret(c: Pen,x: number,y: number,s: number,phase: number) {
  c.save(); c.translate(x,y); c.scale(s,s); c.rotate(-.13);
  const flap=sin(phase);
  stroke(c,'M-9 2L-41 4M-13 0L-42 0','#505869',1.35);
  c.save(); c.scale(1,.29+.73*cos(phase-.45));
  shape(c,'M8 -2Q-2 -23 -34 -21Q-20 -7 -6 4Z','#e5ebee','#92a9bd');
  c.restore();
  shape(c,'M-21 2Q-18 -1 -8 -4L11 -3C20 2 12 -15 30 -9L30 -6Q22 -8 19 3Q15 9 -21 2Z','#fffef7','#829aad',.94);
  shape(c,'M29 -10L43 -8L29 -7Z','#c78d40');
  dot(c,26,-8.5,1.1,1.1,'#323b3b');
  c.save(); c.scale(1,flap*.89+.12);
  shape(c,'M6 0Q0 -22 -30 -29L-28 -24L-33 -24L-29 -19L-33 -20Q-20 -4 -8 1Z','#fffefc','#9fb5c3',1.05);
  stroke(c,'M-12 -9L-26 -18M-8 -12L-23 -21','#b3cbd9',1.1);
  c.restore();
  c.restore();
}

// 窗棂只从两侧进入，上下沿跟着窗棂合拢，避开书眉、页码和诗句。
function lattice() {
  const p=layer(112,1414);
  const wood=p.createLinearGradient(0,0,112,0);
  wood.addColorStop(0,'#704735'); wood.addColorStop(.8,'#ab7856'); wood.addColorStop(1,'#79533c');
  p.fillStyle=wood; p.fillRect(0,0,24,1414); p.fillRect(84,0,13,1414); p.fillRect(104,0,6,1414);
  p.lineJoin='round';
  for(let j=0;j<10;j++) {
    p.save(); p.translate(23,j*152-65);
    stroke(p,'M0 0H62M0 64L62 108M0 108L62 64M0 22H39V45H23M62 136H23V114H34','#80573f',8);
    stroke(p,'M0 -3H62M0 62L62 106M0 106L62 62M0 19H41V45','#e1a971',1.8);
    p.restore();
  }
  for(let i=0;i<80;i++) dot(p,seed(i)*22,i*18,1,17,'#4e321f44',.04);
  return p.canvas;
}

function casement(c: Pen,window: HTMLCanvasElement,open: number,edge: number) {
  for(const right of [false,true]) {
    c.save();
    if(right) { c.translate(1000,0); c.scale(-1,1); }
    c.drawImage(window,edge-110,0);
    if(open>0) {
      c.globalAlpha=open;
      c.translate(edge,0);
      for(const top of [true,false]) {
        // 下沿在页码下方，孩子页裁底后仍看得见窗台。
        c.save(); c.translate(0,top?79:1342);
        if(!top) c.scale(1,-1);
        const length=502-edge;
        c.fillStyle=wash(c,-14,8,'#633f2e','#b58360','#865030','#583b2c');
        c.fillRect(-9,-11,length+10,17);
        stroke(c,'M0 1H'+length,'#f1c292',2);
        if(top) {
          stroke(c,'M0 112V78H22V52H48V26H78V3M4 85Q18 26 92 5','#754b35',6);
          stroke(c,'M4 114V83H27V57H53V31H83V7','#b5754f',2.5);
        }
        c.restore();
      }
    }
    c.restore();
  }
}

// 以原画的两处爪尖为支点，黄鹂交替低头、抬头。柳枝留在爪下。
function perched(tree: HTMLCanvasElement,x: number,y: number,outline: string) {
  const p=layer(88,86), path=new Path2D(outline);
  p.translate(44-x,43-y); p.clip(path); p.drawImage(tree,0,0);
  const base=tree.getContext('2d')!;
  shape(base,path,'#adc663');
  return (c: Pen,angle: number)=>{
    c.save(); c.translate(x,y); c.rotate(angle);
    c.drawImage(p.canvas,-44,-43);
    c.restore();
  };
}

function ridge() {
  const p=layer(1160,492);
  shape(p,'M0 277Q79 216 121 233L215 173L316 255L462 141L552 202L652 150L708 182L789 79L837 110L965 52L1160 184V480H0Z',
    wash(p,64,446,'#bcd5da','#d5e2da','#fffaeb'));
  shape(p,'M289 362L445 306L571 245L612 196L658 223L778 114L805 112L877 29L910 66L926 63L964 114L996 98L1154 255V438H289Z',
    wash(p,30,422,'#829db2','#a5bccb','#dfeddf','#bed4c9'),'#7697ae91');
  shape(p,'M677 207L779 112L805 111L877 28L911 66L926 63L966 114L997 97L1075 174L998 133L1013 164L953 122L939 135L905 93L913 148L877 72L845 143L856 88L775 193L807 130L743 183L760 160Z','#fffef4');
  shape(p,'M876 31L845 106L783 219L810 143L756 202L781 147Z','#e1f2f3');
  for(let i=0;i<115;i++) {
    const x=460+673*seed(i),y=108+Math.abs(x-875)*.56+109*seed(i+139);
    dot(p,x,y,14+31*seed(i+417),1+6*seed(i+90),i%3?'#57779a22':'#f6faf67d',x<875?-.88:.74);
  }
  for(let i=0;i<54;i++) dot(p,100+980*seed(i),240+156*seed(i+211),98+84*seed(i+132),8+6*seed(i+21),'#f8fcf438');
  return p.canvas;
}

export function createOriolesPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  const c=brush(canvas),paper=grain(c),peak=ridge(),window=lattice();
  const sky=cut(ink,0,0,424,277);
  const skyEdge=sky.getContext('2d')!;
  skyEdge.globalCompositeOperation='destination-in';
  skyEdge.fillStyle=wash(skyEdge,161,276,'#fff','#ffffff00'); skyEdge.fillRect(0,0,424,277);
  const tree=liftPaper(cut(ink,0,385,427,515,'M0 0L135 8L204 68Q268 80 295 206L307 316L346 363L401 515H0Z'),198,243);
  const above=perched(tree,138,241,'M128 241L128 207L136 213L140 193L153 191L157 217L151 235L152 261L142 253Z');
  const below=perched(tree,196,318,'M174 318L182 306L177 293L199 303L237 318L228 326L209 324L195 352L187 334L187 321L178 327Z');
  const bank=liftPaper(cut(ink,263,542,453,358,
    'M41 9H261L253 157L270 158L279 191L266 205L283 210L302 232L362 238L453 251V358H0L44 173L37 82Z'),194,243);
  const boats=liftPaper(cut(ink,533,602,183,171,'M0 0H183V145L105 165L6 163L0 126Z'),189,245);
  const air=wash(c,0,1414,'#b3d9ec','#fffef8','#f9fbf2','#c3d9d4');
  return (_time: number,t: number,d: number) => {
    const lift=ease(art.flight,art.window,d), frame=ease(art.window,mix(art.window,art.boats,.59),d), sail=ease(art.boats,1,d);
    const river=ease(0,.217,d)*.12+.19*lift+.69*sail;
    c.fillStyle=air; c.fillRect(0,0,1000,1414);
    c.drawImage(sky,-10-16*d,0,1040,558);
    const summit=866-124*frame+33*sail;
    c.save(); c.globalAlpha=.75;
    c.drawImage(peak,-47-28*d,summit,1180,472);
    c.restore();
    c.fillStyle=wash(c,1020,1415,'#d0deda00','#b3d0cc','#f7f0d9','#a7c4be');
    c.fillRect(0,1020,1000,395);
    for(let j=0;j<29;j++){
      const x=290+758*seed(j)+12*sin(.6*t+j);
      dot(c,x,1126+211*seed(j+14),11+48*seed(j+33),1.6,j%3?'#fffde5aa':'#739ca066');
    }
    const sBank=1.42+1.04*river, bankX=mix(371,-115,river), bankY=918-17*lift-139*sail;
    const bx=bankX+264*sBank,by=bankY+60*sBank+4*sin(t*1.32);
    c.save(); c.translate(bx,by); c.scale(sBank,sBank);
    // 只倒映船底，越向下越碎。船身仍系在岸边。
    for(let j=0;j<10;j++) {
      c.globalAlpha=.27*(1-j/10);
      c.drawImage(boats,3,155-j*3,176,3,3+3*sin(t*2+j),160+j*1.7,176,1.7);
    }
    c.globalAlpha=1;
    c.translate(61,159); c.rotate(.013*sin(1.53*t)); c.drawImage(boats,-61,-159);
    c.restore();
    for(let i=0;i<6;i++) ring(c,bx+sBank*(48+seed(i)*120),by+(164+seed(i+2)*16)*sBank,65,8,t*.4+seed(i),'#fffceb');
    c.drawImage(bank,bankX,bankY,453*sBank,358*sBank);
    const s=1.82-.32*lift+.15*frame;
    const x=-157-273*sail-41*lift, y=613+79*lift+52*frame;
    c.drawImage(tree,x,y,427*s,515*s);
    c.save(); c.translate(x,y); c.scale(s,s);
    above(c,.07*sin(t*1.62)+.18*Math.max(0,sin(t*3.5))**3);
    below(c,.046*sin(t*1.96)-.16*Math.max(0,-sin(t*3.5))**3);
    c.restore();
    for(let i=0;i<6;i++) {
      const a=i<3?65:128;
      willow(c,x+(a+i%3*32)*s,y+(i<3?78:124)*s,(116+seed(i)*105)*s,29+29*sin(t*1.5+i*.23),.85,t+i);
    }
    for(let i=0;i<6;i++) {
      const px=182+633*lift-i*88+15*sin(t*.49);
      const py=133+332*(1-ease(7,379,px))+17*sin(i*.61)+6*cos(t*1.5+i);
      egret(c,px,py,1.03+.13*sin(i),t*4.05+i*1.02);
    }
    const visible=frame*(1-sail);
    casement(c,window,visible,69*visible+18*(1-lift));
    c.fillStyle=paper; c.fillRect(0,0,1000,1414);
  };
}
