/**
 * 《山居秋暝》只取第九十二页的上半幅。远山、松月、原图石泉和贴水的莲叶
 * 各走自己的距离。人隔竹才显，船的涟漪先推开近叶，下方夜泊的船留在原页。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, leaf, liftPaper, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'pinebrook'}>['art'];
const {sin,cos,PI} = Math;

function pine() {
  const c=layer(432,332);
  shape(c,'M434 322 Q377 256 374 177 L326 140 299 94 269 90 307 88 333 129 369 148 354 102 373 130 394 189 448 198Z','#324642');
  stroke(c,'M432 186Q330 141 272 135L212 131 M298 143L336 88 383 62 M337 134L421 205','#30463f',7);
  for(let i=0;i<5;i++){
    const x=128+i*65, y=[92,123,50,155,81][i];
    stroke(c,`M${x+94} ${y+41} q-17 -25 -99 -42 l-35 17`,'#364c46',5);
    for(let j=0;j<27;j++){
      const X=x+seed(i*54+j)*161-80,Y=y+seed(634+j)*41-30;
      dot(c,X,Y,14+18*seed(j),7,'#43635b39');
      for(let z=0;z<16;z++){
        const b=(z/15-.93)*3.23+.6*seed(j),l=9+9*seed(j*z+51);
        stroke(c,`M${X} ${Y}l${cos(b)*l} ${sin(b)*l}`,z%4?'#29453fc1':'#66806eab',.8+seed(i+z));
      }
    }
  }
  return c.canvas;
}

function bamboo(i:number) {
  const c=layer(155,274);
  for(let j=0;j<3;j++){
    const x=52+j*25,y=236-59*j,k=i*75+j;
    stroke(c,`M${x+8} 274 Q${x+4} ${y} ${x-5} ${y-142}`,'#486651',3-j*.52);
    for(let n=0;n<3;n++){
      const X=x-2*n,Y=y-43*n;
      stroke(c,`M${X-4} ${Y}h7`,'#273e37',2);
      for(let z=0;z<7;z++) {
        const a=seed(n*53+k+z)*2.44-1.38;
        leaf(c,X,Y,18+35*seed(k+z+n*22),4+3*seed(z+6),a+(z%2 ? PI : 0),['#597c60b5','#386053dc','#294e44cf'][z%3]);
      }
    }
  }
  return c.canvas;
}

function returning(c:Pen,x:number,y:number,s:number,phase:number,blue:boolean) {
  c.save();c.translate(x,y);c.scale(s,s);
  const dress=blue?'#466667':'#995744';
  for(const k of [-1,1]) stroke(c,`M0 -11l${k*6*sin(phase)} 10h3`,'#403b32',2);
  shape(c,'M-13 -8 Q-7 -14 -6 -34 L0 -42 5 -40 Q5 -25 12 -9 L4 -5Z',dress);
  dot(c,1,-43,5.1,6.6,'#d4ab7d');
  shape(c,'M-4 -37 Q-13 -48 -1 -50 Q5 -52 7 -45 Q0 -48 -4 -37Z','#303530');
  dot(c,-4,-49,4.6,4.1,'#273434');
  stroke(c,'M-4 -36L2 -26 10 -30','#ebc897',2.2);
  shape(c,'M2 -28 Q14 -31 24 -29 L22 -21 Q12 -18 5 -21Z','#b8864d','#65523a',1.1);
  stroke(c,'M5 -29 Q12 -43 22 -29 M7 -26H22','#675136',1);
  stroke(c,'M7 -30L12 -32 21 -30','#fff4d6',2.7);
  c.restore();
}

function fishing(c:Pen,x:number,y:number) {
  c.save();c.translate(x,y);c.scale(-.91,.91);
  dot(c,0,6,102,6,'#22454624');
  shape(c,'M-104 -18 Q-82 -6 9 -8 Q86 -9 114 -26 L89 -1 Q0 11 -82 0Z','#764831','#373a34',1.5);
  stroke(c,'M-100 -14Q22 0 101 -18','#c59360',2);
  shape(c,'M-9 -10Q-6 -54 39 -49L68 -45Q91 -41 86 -12Z','#ad8052','#604d32',2);
  shape(c,'M-10 -10Q-6 -48 14 -47Q35 -46 38 -10Z','#483c2e');
  for(let i=0;i<4;i++) stroke(c,`M${38+i*13} -13q0 -34 -22 -35`,'#69533a',1.3);
  stroke(c,'M-59 -44L-9 7','#3c4239',2);
  shape(c,'M-56 -9L-48 -42L-38 -43L-24 -10Z','#304843');
  dot(c,-46,-45,5,7,'#bc8865');
  shape(c,'M-65 -48 L-45 -58 -30 -48Z','#987140','#4e4a38');
  stroke(c,'M-39 -37L-51 -29L-56 -34','#5e7d76',4);
  c.restore();
}

export function createPinebrookPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art) {
  const c=brush(canvas), hills=liftPaper(cut(ink,0,0,745,233)), tree=pine(), stalks=[0,1,2].map(bamboo);
  const shore=softEdge(436,250,[[0,0],[.12,.49],[.36,1],[.91,1],[1,0]]);
  shore.reserve(202,81,177,62,.83);
  shore.pen.drawImage(liftPaper(cut(ink,0,233,436,250)),0,0);
  const bank=shore.finish();
  const ridges=softEdge(1000,333,[[0,1],[.66,1],[1,0]]);
  ridges.reserve(323,175,393,162,.27);
  const water=softEdge(1000,312,[[0,0],[.39,1],[.67,1],[1,0]]);
  water.reserve(359,54,457,113,.053,.76);
  water.reserve(202,308,410,99,0,.76);
  const rock=softEdge(1000,400,[[0,0],[.43,.99],[.9,1],[1,0]]);
  rock.reserve(453,44,557,120,.107,.83);
  rock.reserve(295,293,267,196,0,.76);
  const paper=grain(c);
  return (_time:number,t:number,d:number) => {
    const dusk=ease(0,a.dusk,d), moon=ease(a.dusk,a.moon,d), close=ease(a.moon,a.rocks,d);
    const swish=ease(a.rocks,a.rustle,d), walk=ease(a.rustle,a.returning,d), part=ease(a.returning,a.lotus,d);
    const glide=ease(a.lotus,a.rest,d), relax=ease(a.bow,1,d);
    c.fillStyle='white';c.fillRect(0,0,1000,1414);
    const p=ridges.pen;
    p.clearRect(0,0,1000,333);
    p.fillStyle=wash(p,0,320,'#b6c5c9','#f9e3cf','#fff');p.fillRect(0,0,1000,333);
    p.globalAlpha=dusk*.66;p.fillStyle=wash(p,0,319,'#42617a','#96aaad','#fffaee');p.fillRect(0,0,1000,333);
    const mx=823-d*134,my=197-67*moon+16*relax;
    p.globalAlpha=moon;
    const glow=p.createRadialGradient(mx,my,33,mx,my,108);
    glow.addColorStop(0,'#fff3cf98');glow.addColorStop(1,'#fffde200');
    dot(p,mx,my,110,110,glow);dot(p,mx,my,34,34,'#fffae5');
    p.globalAlpha=.81;p.drawImage(hills,-48*d,27-12*close,1076,337);
    p.globalAlpha=.51+.47*moon;p.drawImage(tree,741-141*moon-24*d,-4+12*d,378+105*moon,303);
    p.globalAlpha=1;
    c.drawImage(ridges.finish(),0,0);
    c.fillStyle=paper;c.fillRect(0,0,1000,750);
    const r=rock.pen;
    r.clearRect(0,0,1000,400);
    r.save();r.translate(1000,280+8*relax);r.scale(1.36+.38*close-.37*glide,1.36+.38*close-.37*glide);
    r.drawImage(bank,-435,-198);
    for(let i=0;i<35;i++){
      const h=(seed(i)+t*(.55+.23*seed(i+27)))%1;
      const x=341-80*h-7*sin(h*10)+seed(i+892)*6;
      dot(r,x-435,115+82*h-198,1.3,1+2.5*seed(i+27),'#fffef09f',.69);
    }
    ring(r,-173,4,39,6,t*.47,'#fff8d9');
    r.restore();
    const q=water.pen;
    q.clearRect(0,0,1000,312);
    q.fillStyle=wash(q,78,268,'#f6fcf900','#e0ece6','#a3bcba','#769695');
    q.fillRect(0,65,1000,247);
    for(let i=0;i<82;i++){
      const k=seed(i),x=980*seed(i+41)+19*sin(t*.41+i);
      dot(q,x,176+80*k,34*k+2,.4+.73*k,i%3?'#436c6d3f':'#f1fffadd',sin(i+t)*.06);
    }
    for(let i=0;i<27;i++){
      const b=(seed(i+1)+.1*t)%1;
      dot(q,705+70*seed(i+8)+8*sin(i+t),174+72*b,8+seed(i+9)*19,1,'#fff5cd9c');
    }
    c.drawImage(water.finish(),0,513);
    c.drawImage(rock.finish(),0,497);
    if(part>0) {
      ring(c,209+286*glide,718,106,12,.11+.57*part+.28*glide,'#e9f8ef');
      c.save();c.globalAlpha=ease(0,.35,glide);
      fishing(c,83+333*glide,702+sin(t*2)*1.5);
      c.restore();
    }
    c.save();c.translate(-284+331*swish-71*relax,709);
    dot(c,10,0,215,11,'#65837498');dot(c,28,-4,179,12,'#596954d4');
    c.save();c.globalAlpha=.37;
    for(let i=0;i<6;i++) c.drawImage(stalks[i%3],i*29-112,-112,85,112);
    c.restore();
    c.save();c.globalAlpha=walk;
    for(let i=0;i<2;i++) returning(c,38+66*walk-39*i,-9,1.04-i*.13,walk*13+i*4,!!i);
    c.restore();
    for(let j=0;j<4;j++){
      c.save();c.translate([-37,15,113,154][j],4);
      c.rotate(.21-.15*j+(.019+.096*swish*(1-walk))*sin(t*2.5+j*2));
      c.drawImage(stalks[j%3],-44,-[196,75,57,72][j],74,[196,75,57,72][j]);
      c.restore();
    }
    c.restore();
    for(let i=0;i<16;i++) {
      const z=seed(i+31),off=seed(i*8)-.5;
      const x=614+off*474-272*swish-part*(42+51*off)+39*glide+18*sin(z*8+part*3.3);
      const y=719+18*z-(1-z)*(12+22*part)+2*sin(t+i);
      const size=(.44+.72*z)*(.36+swish*.64);
      c.save();c.translate(x,y);c.scale(size,size);
      c.rotate(.09*sin(t+i)+off*.5+part*(1-glide)*.48*sin(i));
      stroke(c,'M-2 15Q5 3 1 -3','#557559',1.8);
      shape(c,'M0 0L-13 -14Q-47 -17 -47 4Q-25 21 5 13Q35 12 37 -1Q24 -21 -8 -15Z',i%3?'#386557da':'#73936cf0');
      stroke(c,'M-30 -6L0 1L32 -7M-4 9L0 1 10 -13','#d5da994c');
      c.restore();
    }
  };
}
