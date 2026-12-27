/**
 * 《白鹭》的三幅水墨。水田从近鸟退到一方田边，晨光里细枝与鸟脚共用支点，
 * 暮色里翼尖在水上轻掠。三个观察场合各自收笔，不把同一只鸟从田里赶到树上。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, crown, cut, dot, grain, leaf, liftPaper, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'egret'}>['art'];
const {sin,cos}=Math;

function branch() {
  const q=layer(364,300), shrub=crown(220,['#9ea771','#698763','#345753']);
  for(let j=0;j<14;j++) {
    const w=69+55*seed(j+31);
    q.drawImage(shrub,seed(j+73)*243,142+seed(7+j)*58,w,w*.81);
  }
  shape(q,'M179 307 Q146 186 174 140 Q195 97 177 42 Q167 24 183 17 Q172 32 190 52 Q205 102 188 135 Q166 177 202 305Z','#324242');
  stroke(q,'M178 142Q140 88 89 93L53 77 M180 153Q229 114 242 80L281 65 M101 96Q89 72 91 49 M184 44Q215 26 231 39','#435642',4);
  stroke(q,'M171 219Q167 169 179 151Q194 125 191 87','#b3a778',1.9);
  for(const [x,y] of [[237,37],[66,76],[89,54],[113,114],[272,64],[228,118]]) {
    for(let i=0;i<44;i++) {
      const b=seed(i+31),angle=6.27*seed(i+x);
      leaf(q,x+33*b*cos(angle),y+17*b*sin(angle),10+b*13,3+b*6,angle,b>.61?'#879763a7':'#425f4fb1');
    }
  }
  return q.canvas;
}

function flight(c:Pen,t:number) {
  const tilt=sin(3.9*t),tip=sin(3.9*t-.83);
  for(const far of [true,false]){
    c.save();c.translate(far?13:2,-3);
    c.transform(far?.86:-1,.14-.24*tilt,0,1,0,0);
    shape(c,`M-6 4Q12 ${-32*tilt-12} 48 ${-48*tilt}Q69 ${-46*tilt+14} 95 ${-23*tilt-48*tip} Q87 ${-17*tilt-47*tip+17} 47 ${-39*tilt+21} Q22 ${-17*tilt+26} -5 8Z`,
      far?'#b2c9c9':'#fffcf6','#495c63',1.9);
    for(let j=0;j<6;j++) stroke(c,`M${50+j*5} ${-39*tilt-j*tip*4+12} l${12+j} ${-12*tip-3}`,'#53707479',1.2);
    c.restore();
    if(far) {
      stroke(c,'M-20 3L-70 23L-79 21 M-20 5L-64 17L-74 16','#172c32',2);
      shape(c,'M-41 9Q-11 -13 13 -8 Q28 -19 36 -8Q46 -19 60 -24Q71 -27 75 -21L104 -20 L73 -17Q59 -18 47 3 Q37 16 16 6Q-4 16 -41 9Z','#fffef5','#42565b',2);
      dot(c,68,-21,1.7,1.8,'#263837');
    }
  }
}

export function createEgretPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number) {
  const c=brush(canvas), paper=grain(c), tree=branch();
  const near=liftPaper(cut(ink,511,0,256,191)), perched=liftPaper(cut(ink,173,65,32,39));
  const distant=liftPaper(cut(ink,223,42,91,88)), hill=liftPaper(cut(ink,0,157,498,146));
  const base=softEdge(364,300,[[0,1],[.77,1],[1,0]]);
  base.pen.drawImage(tree,0,0);
  const twig=base.finish();
  const margin=softEdge(1000,425,[[0,0],[.18,.94],[.78,1],[1,0]]);
  margin.reserve(i?337:277,i?190:310,i?486:326,i?317:77,.092,i?.87:.69);
  const field=layer(958,174);
  shape(field,'M5 1H932L956 168H0ZM18 156H943L918 6H36Z','#6c8156aa');
  for(let j=0;j<151;j++){
    const m=seed(j+71),x=j%4===1 ? 26-m*15 : j%4===2 ? 924+m*25 : 926*m;
    const y=j%4===0?165:j%4===3?5:m*159;
    leaf(field,x,y,4+28*seed(j+14),2+2*seed(j),-1.2-seed(j),j%3?'#607b56':'#94a363');
  }
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0,top=0) => {
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const wide=.54*ease(a.quill,a.field,d)+.46*ease(a.field,a.frame,d);
    const dawn=ease(a.frame,a.dawn,d),dusk=ease(a.perch+.036,a.evening,d);
    const bird=ease(a.evening,a.skim,d),still=ease(a.skim,a.quiet,d);
    // 横屏从页眉向下卷时，在左边和页底交接。不能沿对角线穿过正文。
    const view=(upper:boolean,alpha:number) => {
      if(!alpha)return;
      const alt=i||upper?1:0, y=i?141:upper?41+Math.max(0,top)*.58:934;
      const x=i?871:mix(716-70*wide+101*dawn,131,alt),s=mix(1,.62,alt);
      const b=margin.pen;
      b.clearRect(0,0,1000,425);
      b.fillStyle=wash(b,0,250,'#ffffff','#c6dcdc','#f5fffa','#bdd4d4');
      b.fillRect(0,0,1000,425);
      b.globalAlpha=dawn;
      b.fillStyle=wash(b,0,357,'#cbdfea','#ffeccd','#f7f1cf','#becfbc');b.fillRect(0,0,1000,425);
      b.globalAlpha=dusk;
      b.fillStyle=wash(b,0,380,'#a5a7b7','#f2c7a7','#f6d09f','#90aaa5');b.fillRect(0,0,1000,425);
      b.globalAlpha=dawn*.81;dot(b,i?938:368,112+89*dusk,31,30,'#fffbe1');
      b.save();b.globalAlpha=.21;b.translate(1000,0);b.scale(-1,1);
      b.drawImage(hill,-42-121*d,91+108*dusk,768,164);b.restore();
      b.globalAlpha=.59;b.drawImage(hill,-22-251*d,112+102*dawn,796,181);
      for(let j=0;j<43;j++)dot(b,985*seed(j)+34*sin(j+t*.31),263+134*seed(55+j),42*seed(j+32)+5,.75,j%3?'#fffdf2':'#4e72804d');
      b.globalAlpha=wide*(1-dawn); b.drawImage(field.canvas,-129+158*wide,205,1190-232*wide,164);
      b.globalAlpha=(1-wide)*.67;b.drawImage(distant,256-83*wide,79,126,122);
      b.globalAlpha=1;
      c.save();c.globalAlpha=alpha*(upper?.31:1);c.drawImage(margin.finish(),0,y);c.restore();
      c.save();c.translate(x,y+251);c.scale(s,s);c.globalAlpha=presence*alpha*(1-dawn);
      const z=1.59+.53*ease(.029,a.quill,d)-.96*wide;
      if(c.globalAlpha) {
        c.save();c.scale(z,z);
        // 原画的倒影按水深分开，每一行只左右摆动。嘴尖和脚下的涟漪不随波漂移。
        shape(c,'M-14 -42Q-6 -47 -11 -59 Q-20 -72 5 -74Q39 -78 51 -50 L25 -51 Q11 -41 -9 -46 L-12 -39Z','#fffdf7');
        c.drawImage(near,0,0,256,111,-146,-110,256,111);
        for(let j=111;j<191;j+=4)c.drawImage(near,0,j,256,4,-146+Math.min(2,(j-110)*.044)*sin(t*2+j*.5),j-110,256,4);
        ring(c,-17,1,61,9,t*.39,'#2c6568b0');ring(c,-17,1,56,8,t*.39+.42,'#f2f7f1');
        c.restore();
      }
      c.globalAlpha=presence*alpha*dawn*(1-dusk);
      if(c.globalAlpha) {
        c.save();c.translate(0,142);c.rotate(.018*sin(t*.92)+.022*ease(a.dawn,a.perch,d));
        c.drawImage(twig,-168,-274,333,297);
        stroke(c,'M-4 -253Q4 -264 13 -253M6 -254L10 -290','#354544',2.4);
        shape(c,'M28 -294Q-11 -304 -3 -328L0 -357Q-3 -369 11 -364L7 -358Q-3 -349 10 -329Q27 -321 30 -310Z','#fffef4');
        c.drawImage(perched,-54,-382,111,139);c.restore();
      }
      c.restore();
      c.save();c.globalAlpha=presence*alpha*dusk;
      if(c.globalAlpha){
        c.translate(i?808+101*bird:mix(213+543*bird,94+70*bird,alt),y+158+61*bird-26*still+4*sin(t*1.95));
        c.scale(s,s);flight(c,t);
      }
      c.restore();
    };
    view(false,i?1:1-foot);
    if(!i)view(true,foot);
    c.fillStyle=paper;c.fillRect(0,0,1000,i?571:1372);
  };
}
