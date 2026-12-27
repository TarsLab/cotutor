/**
 * 《落花生》。树上的果子随枝伸进来。花生的根、果针、荚果和茎叶共用一个支点，
 * 先让土遮住整串果实，跨页读完“成熟了”仍不移动，到“挖”才把它们带出。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, leaf, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'peanut'}>['art'];
const {sin,cos}=Math;

function twig(i:number) {
  const c=layer(216,254);
  stroke(c,'M21 10Q161 11 110 157','#62462d',7);
  for(let j=0;j<24;j++){
    const k=seed(i*97+j),x=68+66*k,y=20+69*seed(j+98);
    leaf(c,x,y,43+57*seed(j),i===0?19:33,j%2?.3+seed(j+5):3.72-seed(j+5),j%3?'#486746':'#849c61');
  }
  c.translate(106,170);
  const skin=i===0?['#fff1bc','#eb9476','#b43533']:i===1?['#eebe67','#c94c36','#872a2d']:['#ecc871','#db4631','#912936'];
  const g=c.createRadialGradient(-32,-31,7,3,3,74);
  skin.forEach((color,k)=>g.addColorStop(k/2,color));
  const form=i===0?'M0 -45C43 -82 99 2 0 70C-119 5 -56 -80 0 -45Z':
    i===1?'M-20 53C-88 18 -62 -65 1 -56 C66 -63 87 30 18 56L14 74L5 65L-3 75L-8 66L-21 71Z':
      'M1 -44Q62 -76 61 -5 Q48 71 1 52 Q-40 73 -62 0 Q-69 -63 1 -44Z';
  shape(c,form,g,'#974a3389',1.8);
  if(!i)stroke(c,'M-3 -41Q-30 5 -2 57','#a5383666',3);
  for(let j=0;j<98;j++)dot(c,75*seed(j)-40,58*seed(32+j)-39,1.35,1.5,'#ffedac60');
  dot(c,-28,-26,6,13,'#f9efb780',.7);
  stroke(c,'M1 -41Q2 -59 11 -74','#5b482f',4);
  leaf(c,7,-56,66,23,-.61,'#5c8549');
  return c.canvas;
}

// 每一对小叶对生，花生荚落在土中，连着弯下来的果针。
function seedling() {
  const p=layer(370,391);
  p.translate(185,199);
  for(let j=0;j<16;j++){
    const x=56*(seed(j+15)-.5);
    stroke(p,`M0 0q${x} 63 ${x*2} ${125*seed(j)+41}`,'#9c7247',1.6);
  }
  for(let j=0;j<8;j++){
    const x=(j-3.5)*25,y=58+seed(j*31)*62;
    stroke(p,`M${x*.43} -25Q${x*.93} 0 ${x} ${y}`,'#9c7137',3);
    p.save();p.translate(x,y);p.rotate(-.35*sin(j*13));
    shape(p,'M0 -5C25 -4 14 24 18 32C24 55 -12 66 -14 40Q-12 25 -16 21Q-23 -2 0 -5Z',
      wash(p,0,55,'#c88b45','#f5cf86','#d4954a'),'#855628',1.9);
    for(let n=0;n<6;n++)stroke(p,`M-12 ${n*8+4}q10 8 24 0`,'#94552188',1.4);
    for(let n=0;n<3;n++)stroke(p,`M${n*6-7} -1q3 24 ${1+n} 51`,'#92572585',1.6);
    p.restore();
  }
  for(let j=0;j<11;j++){
    const theta=-2.7+2.26*j/10;
    const x=114*cos(theta),y=109*sin(theta);
    stroke(p,`M0 3Q${x*.31} ${y*.39} ${x} ${y}`,'#577239',4);
    for(let i=0;i<4;i++){
      const r=1-(i%2)*.41;
      leaf(p,x*r,y*r,57+21*seed(j+i),37,theta+(i<2?-1:1)*(.56+i%2*.56),
        ['#517c43','#85a748','#49793a','#7c9e51'][(i+j)%4]);
    }
  }
  return p.canvas;
}
function loosen(c:Pen,lift:number) {
  dot(c,0,-1,77,13,'#664127ad');
  for(let j=0;j<59;j++){
    const v=seed(j),y=lift*(lift-1)*(47+194*seed(j*7));
    dot(c,(v-.5)*(71+192*lift),y+seed(j+42)*11,2+seed(j+91)*5,3.2,j%3?'#8e623a':'#cf9c68',j);
  }
}

export function createPeanutPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number) {
  const c=brush(canvas),paper=grain(c),fruit=[0,1,2].map(twig),plant=seedling();
  const garden=softEdge(812,168,[[0,0],[.36,1],[.65,1],[1,0]],[[0,0],[.18,1],[.86,1],[1,0]]);
  const p=garden.pen;
  p.fillStyle=wash(p,0,132,'#a9b28e','#a69866','#9b6446','#573928');p.fillRect(0,0,812,168);
  for(let j=0;j<872;j++) {
    dot(p,812*seed(j),164*seed(j+23),2+9*seed(j+61),2,j%4?'#532f1f3f':'#edd9949f',sin(j)*.36);
  }
  const bed=garden.finish();
  const porch=softEdge(1000,574,[[0,0],[.22,1],[1,1]]);
  porch.reserve(412,407,597,109,.32,.79);
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0) => {
    const moon=ease(a.plant,a.moon,d), close=ease(.329,a.high,d);
    const low=ease(a.high,a.low,d), inspect=ease(a.low,a.wait,d), lift=ease(a.dig,a.pods,d);
    const finale=ease(a.pods,a.still,d), breeze=sin(t*1.13)*.023*(1-finale);
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    if(!i) {
      c.save();c.globalAlpha=.49+.42*moon-.23*close;
      c.drawImage(ink,0,0,746,251,-95+88*moon-71*d,-22,1120,334);c.restore();
      porch.pen.clearRect(0,0,1000,574);
      porch.pen.drawImage(ink,0,251,746,394,-73-112*close,41-29*moon+12*finale,1109+194*close,564);
      c.drawImage(porch.finish(),0,840);
    } else {
      c.fillStyle=wash(c,0,560,'#dbe7ee','#f8fbfa','#e8eee3','#fff');
      c.fillRect(0,0,1000,572);
    }
    c.save();c.globalAlpha=presence;
    const fr=[ease(.36,a.fruit,d),ease(a.fruit,.467,d),ease(.467,.506,d)];
    if(close>0) {
      c.save();c.translate(i?891:51,-248+209*close-204*low);
      if(i)c.scale(.35,.35);
      for(let j=0;j<3;j++){
        c.save();c.translate(j===2&&!i?796:j*145,-175+175*fr[j]);c.rotate(breeze*(1+j*.31));
        c.drawImage(fruit[j],-28,0,186,229);c.restore();
      }
      c.restore();
    }
    // 读到枝头时，横屏在页尾用空着的下沿作比较。近景压在土面上，未挖时不画根。
    const show=ease(.082,a.plant,d);
    const x=i?933:465+49*low-51*finale,y=i?359:1173+9*inspect;
    const z=i?.386:.39+.083*low+.021*inspect;
    if(!i&&foot>.01&&close>0) {
      c.save();c.globalAlpha=presence*foot;
      c.translate(18,1063+13*low);
      for(let j=0;j<3;j++) if(fr[j]) {
        c.save();c.globalAlpha*=fr[j];c.rotate(breeze);c.drawImage(fruit[j],j*77,0,78,109);c.restore();
      }
      c.restore();
    }
    c.globalAlpha=presence*show;
    c.translate(x,y);c.scale(z,z);
    c.drawImage(bed,-406,-39,812,111);
    if(!i) for(const side of [-1,1]) {
      c.drawImage(plant,0,0,370,199,318*side-119,-144,250,143);
    }
    c.save();c.beginPath();c.rect(-245,-391,490,391);c.clip();
    const scale=i?1:1-.416*lift;
    c.scale(scale,scale);c.rotate(.072*lift);
    const height=199+178*lift;
    c.drawImage(plant,0,0,370,height,-185,-height,370,height);
    c.restore();
    if(lift>0)loosen(c,lift);
    c.restore();c.fillStyle=paper;c.fillRect(0,0,1000,i?566:1414);
  };
}
