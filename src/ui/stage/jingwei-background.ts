/**
 * 《精卫填海》原画的两翼、身子和石子分别取样。鸟儿沿页眉飞两趟，投下的是小小的木石，
 * 海面仍然辽阔。左边的浪在注释上方和原书接合，两栏注释和习题仍是 PDF。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'jingwei'}>['art'];
type Feathers = ReturnType<typeof parts>;
const { PI, sin, cos } = Math;

function parts(ink:HTMLImageElement) {
  const wing=cut(ink,0,930,197,224,'M53 122L23 111 39 111 21 104 33 105 19 100 30 101 18 96 30 97 17 89 28 94 22 77 Q27 89 58 100Q70 111 79 116Z');
  const other=cut(ink,0,930,197,224,'M76 111Q71 86 81 67L79 54 84 62 90 47 102 75Q88 90 86 111Z');
  const body=cut(ink,0,930,197,224,'M50 140Q53 125 60 120L76 108 Q90 103 97 117L103 126 95 120 86 121Q82 136 57 143Z');
  const stone=cut(ink,92,1053,19,18,'M1 6Q7 -4 14 3L19 11Q16 16 8 16L2 13Z');
  const foam=layer(271,194);
  foam.drawImage(ink,0,0);
  foam.globalCompositeOperation='destination-in';
  foam.fillStyle=wash(foam,81,192,'#fff','#fff6','#fff0');
  foam.fillRect(0,0,271,194);
  liftPaper(foam.canvas,164,252);
  return {wing,other,body,stone,froth:foam.canvas};
}

// 两条长尾有根、有梢。转身时，尾端比身体晚一步改变方向。
function fly(c:Pen,b:Feathers,t:number,phase:number,high:number) {
  const beat=t*9.8+phase, a=sin(beat), scale=.74+.21*cos(beat);
  for (let j=0;j<2;j++) {
    const p=new Path2D();
    const tail=(v:number)=>[57-103*v+18*sin(v*PI+phase),138+12*j+(19-43*high)*v+11*sin(v*8-t*4+j*.8)*v];
    for(let i=0;i<=32;i++){
      const [x,y]=tail(i/32);
      if(i===0) p.moveTo(x,y); else p.lineTo(x,y);
    }
    stroke(c,p,j?'#e74034':'#cb2f30',6.5);
    for(let i=1;i<12;i++) {
      const [x,y]=tail(i/12); dot(c,x,y,2.9,1.1,'#392944',-.88);
    }
    stroke(c,`M56 140Q40 143 ${42-j*7} ${165+2*j}`,j?'#097c82':'#ed972e',1.7);
  }
  c.save(); c.translate(81,111); c.rotate(a*.62); c.scale(1,scale);
  c.drawImage(b.other,-81,-111); c.restore();
  stroke(c,'M73 127L77 138 87 138 M87 138l5 -5M87 138l5 3 M62 132L64 143 77 146l5 5','#a54329',2);
  c.drawImage(b.body,0,0);
  c.save(); c.translate(74,116); c.rotate(.24+a*.86);
  c.scale(1.05,.94+.27*cos(beat)); c.drawImage(b.wing,-74,-116); c.restore();
  stroke(c,'M96 117L102 125 95 120','#443445',1.4);
  dot(c,92,115,1.5,2,'#231d36'); dot(c,92.5,114,.75,.76,'white');
}

function west(c:Pen,t:number,pan:number) {
  c.save(); c.translate(-57*pan,0);
  for(let i=0;i<3;i++) {
    const x=94+71*i, y=98+i*24+11*pan;
    shape(c,`M${x-138} 246Q${x-47} ${y+18} ${x} ${y} Q${x+37} ${y+19} ${x+99} 245Z`,
      wash(c,y,246,i===0?'#678789':'#93ada1','#ebebd700'));
    for(let j=0;j<13;j++) {
      const h=y+11+53*seed(7*j), u=x+seed(7*j+3)*43-29;
      stroke(c,`M${u} ${h}l-11 19`,'#59756d4b',1.47);
    }
  }
  stroke(c,'M0 199Q47 161 76 157Q116 151 138 131M46 168Q87 169 107 185','#5b493b',4.7);
  for(let i=0;i<49;i++){
    const k=i*7, x=seed(k)*137, y=185-x*.36;
    leaf(c,x,y,10+seed(k+4)*23,7,-2.2+2.25*seed(k+5)+.12*sin(t*1.45+x),i%2?'#4c7759':'#7c985e');
  }
  c.restore();
}

export function createJingweiPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art) {
  const c=brush(canvas), b=parts(ink), paper=grain(c);
  const crest=cut(ink,0,0,275,248);
  liftPaper(crest,172,252);
  return (_time:number,t:number,d:number) => {
    const first=ease(a.branch,a.drop,d), second=ease(a.stone,a.splash,d);
    const back=ease(a.drop+.052,a.back,d), more=ease(a.splash+.044,1,d);
    const across=first-back+second-.66*more;
    const stone=d>=a.back, load=stone?second:first;
    const start=stone?a.stone:a.branch, stop=stone?a.splash:a.drop;
    const returnTrip=stone?more:back;
    const turn=ease(stop+.017,stop+.066,d)-(!stone?ease(a.back-.039,a.back,d):0);
    const water=227+sin(1.5*t)*4+across*10;
    c.fillStyle=wash(c,0,357,'#ecf4f8','#fffcf4','#fff');
    c.fillRect(0,0,1000,1414);
    west(c,t,across);
    // 以接缝为原点，水面起伏不会拉动原书的下半条浪。
    c.save(); c.translate(-18,468);
    c.transform(1,0,.031*sin(t*1.7)-.083*across,1+.029*sin(1.2*t),0,0);
    c.drawImage(crest,0,-306,375,338); c.restore();
    c.fillStyle=wash(c,water,319,'#74bad764','#b2d9e637','#fff0');
    c.fillRect(0,water,1000,112);
    for(let i=0;i<39;i++) {
      const x=seed(7*i)*924+105, y=water+63*seed(i+5);
      const l=40+13*cos(t+7*i);
      stroke(c,`M${x} ${y}q${l*.49} ${5*sin(t+i)} ${l} 0`,'#477fa543',1.22);
    }
    c.save(); c.translate(1025,water-42); c.scale(-.75,.74);
    c.drawImage(b.froth,0,0); c.restore();
    const x=179+599*across, high=ease(195,303,x)*(1-ease(662,754,x));
    const y=158+48*high-24*across*(1-high)+2.6*sin(t*3);
    const r=mix(1.24-.3*across,.60,high)*(1-.08*sin(PI*returnTrip));
    const angle=(-.24-.22*cos(PI*across))*(1-.83*high);
    c.save(); c.translate(x,y);
    const yaw=cos(PI*turn);
    c.scale(r*(yaw<0?-1:1)*(.48+.52*Math.abs(yaw)),r); c.rotate(angle); c.translate(-79,-122);
    fly(c,b,t,2*PI*turn,high); c.restore();

    // 拾起时贴着喙，松口以后沿重力方向落下，水纹仍向外散开。
    const picked=ease(start-.05,start,d), fall=ease(stop,stop+.038,d);
    const beakX=23*cos(angle)-3*sin(angle), beakY=23*sin(angle)+3*cos(angle);
    const tx=fall?801:x+beakX*r, ty=fall?mix(137,water+6,fall*fall):y+beakY*r+21*(1-picked);
    if(fall<1) {
      c.save(); c.translate(tx,ty); c.rotate(fall*1.89);
      if(stone) c.drawImage(b.stone,-10,0,21,20);
      else {
        stroke(c,'M-19 14L21 -8M-11 10L-9 0M5 1l9 5','#79502d',3.8);
        leaf(c,-9,2,13,5,-2.7,'#669157');
      }
      c.restore();
    }
    if (fall>.89 && load===1) {
      for(let i=0;i<3;i++) ring(c,801,water+8,104,16,(d-stop-.031)*13+i*.27+t*.24,'#508eb7af');
      for(let j=0;j<8;j++) {
        const q=ease(stop+.03,stop+.071,d);
        dot(c,801+(seed(j)-.5)*q*121,water+1-126*seed(j+7)*q*(1-q),2,4*(1-q),j%2?'#edfaff':'#3c809e',q-.5);
      }
    }
    c.fillStyle=paper; c.fillRect(0,0,1000,471);
  };
}
