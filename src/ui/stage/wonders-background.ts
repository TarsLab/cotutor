/**
 * 《我们奇妙的世界》第一张纸是天空的一天，第二张纸是大地的四季。分界处先收好星空，
 * 再让种子发芽。孩子手动拨动时，两段都可以在眼前这张纸上观察，翻页和点读位置不变。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, crown, cut, dot, leaf, ring, seed, shape, songbird, stroke, wash, type Pen } from './scene-watercolor.ts';
import { weatherPaper, weatherWash } from './weather-wash.ts';

type Art = Extract<LandscapeDesign,{renderer:'wonders'}>['art'];
const { sin, cos, PI }=Math;
function butterfly(c:Pen,x:number,y:number,t:number){
  c.save();c.translate(x,y);c.rotate(.48*sin(t*3));
  for(const sign of [-1,1]){
    c.save();c.scale(sign*(.17+.84*Math.abs(cos(13*t))),1);
    shape(c,'M0 1C33 -38 51 -29 40 -6L26 0Q47 21 15 22L0 7Z','#eca52a','#4a4338',3.4);
    stroke(c,'M0 0L32 -18M4 3L22 13M2 1L29 0','#755337',1.5);
    for(let j=0;j<4;j++)dot(c,17+6*j,-16-5*sin(j),2.2,2,'#fffddd');
    c.restore();
  }
  dot(c,0,1,3,19,'#523c38');stroke(c,'M-8 -24L0 -13L9 -24','#443427',1.53);c.restore();
}

function fruit(c:Pen,x:number,y:number,i:number,k:number){
  c.save();c.translate(x,y);c.scale(k,k);
  const g=c.createRadialGradient(-11,-13,2,-1,2,i===2?44:27);
  g.addColorStop(0,['#ffc49d','#b7a1c6','#fffbac'][i]);
  g.addColorStop(.48,['#db3b36','#6e4789','#f3cf68'][i]);
  g.addColorStop(1,['#992321','#2c304f','#c28031'][i]);
  stroke(c,'M0 -18Q-7 -43 18 -54','#6a6331',3);
  leaf(c,12,-49,48,19,-.09,'#778a39');
  if(i===2)shape(c,'M0 -49Q16 -48 21 -19C27 0 52 33 4 39C-53 41 -29 3 -18 -21Q-12 -44 0 -49Z',g);
  else dot(c,0,0,26,26+6*i,g);
  if(i===0){
    stroke(c,'M14 -51Q-25 -24 -36 3','#687038',3);
    c.translate(-42,11);dot(c,0,0,23,24,g);
  }
  dot(c,-11,-11,5,6,'#fffbe4a3',.56);
  c.restore();
}

function reflection(c:Pen,t:number,water:number,rain:number,y:number) {
  if(water<.002)return;
  c.save();c.translate(501,y);c.scale(.53+.47*water,.17+.83*water);
  c.globalAlpha=water;
  const pool='M-372 -8Q-315 -49 -195 -39Q-21 -117 197 -63C385 -63 436 17 241 32Q83 92 -104 50Q-346 64 -372 -8Z';
  shape(c,pool,wash(c,-84,86,'#617e93','#cce1e5','#89b0c1'),'#fbf5cfb8',4);
  c.clip(new Path2D(pool));
  for(let i=0;i<19;i++)dot(c,-372+i*42,47+16*cos(i+.3*t),56,17,'#f6faf564',.12*sin(i));
  if(rain<.6){
    // 两个人从水洼上沿探身。倒影跟着水纹轻晃，头顶朝下，衣领在池水边缘隐去。
    for(const side of [-1,1]){
      const tilt=.085*sin(t*.8+side),z=side===1?1.05:.91;
      c.save();c.globalAlpha*=.79*(1-ease(.25,.6,rain));
      c.translate(side*83+9*sin(t+side),-24+side*7-20*(1-water));
      c.scale(z,-z*(.71+.032*sin(2*t+side)));c.rotate(side*.23+tilt);
      const hair=side===1?'#433d3b':'#51423b';
      shape(c,'M-102 121Q-96 61 -24 55L28 53Q100 66 106 135Z',side===1?'#578594':'#c28065');
      shape(c,'M-27 62L0 87L26 60L0 49Z','#fcf4e4');
      if(side<0)for(const s of [-1,1]){
        dot(c,s*51,-35,24,27,hair);
        dot(c,s*51,-17,9,6,'#b86b4b');
      }
      dot(c,0,-8,61,63,hair);
      for(const s of [-1,1])dot(c,s*51,8,10,15,'#e0ad8c');
      dot(c,0,4,52,55,wash(c,-43,59,'#d49574','#f7d8b1','#edb292'));
      shape(c,side===1?'M-54 0Q-62 -60 -9 -65Q55 -68 55 -4L23 -30L25 -23L1 -31L6 -21L-34 -34Z':
        'M-55 6Q-64 -59 0 -63Q54 -62 57 7Q24 -11 26 -32Q12 -15 -20 -21L-14 -31Q-33 -13 -47 -15Z',hair);
      for(const s of [-1,1]){
        stroke(c,`M${s*12} -12q${s*9} -6 ${s*18} -2`,'#784d39',2.6);
        dot(c,s*20,4,4,6,'#373134');dot(c,s*20-1,2,1.5,2,'#fff9d8');
        dot(c,s*32,18,11,6,'#dd827588');
      }
      stroke(c,'M-13 26Q-2 36 13 26','#98554b',2.8);
      c.restore();
    }
    for(let i=0;i<16;i++)dot(c,193*cos(i*2.4+t*.4),-61+i*8,26+11*sin(t+i),1.3,'#dcf6ff93');
  }
  for(let i=0;i<42;i++){
    const x=680*seed(i)-349,y=145*seed(i+17)-77;
    dot(c,x+8*sin(t+i),y,18+19*seed(i+25),1.5,'#ecffff99');
    if(i%4===0 && rain>.05)ring(c,x,y,54,12,t*1.71+i*.63,'#fff');
  }
  c.restore();
}

function sprout(c:Pen,t:number,k:number) {
  const y=-128*ease(.21,.85,k);
  c.save();c.rotate(.019*sin(t*1.87));
  dot(c,0,0,15,8,'#b07840',.36);
  for(let j=0;j<4;j++){
    const len=40*ease(j/12,.58,k);
    stroke(c,`M0 3q${(j-2)*10} ${len*.41} ${(j-1.5)*26*k} ${len}`,'#ffe3ae',2.55);
  }
  if(y<-.01){
    stroke(c,`M2 0Q-21 ${y*.38} 0 ${y}`,'#628440',6);
    for(let i=0;i<3;i++){
      const side=i%2?1:-1;
      leaf(c,-7,y*(.3+i*.23),-y*.54,-y*.22,side===1?-.46:-2.47,i%2?'#81a749':'#4f8a4c');
    }
    const radius=42*ease(.695,1,k);
    if(radius>.1){
      for(let j=0;j<8;j++)leaf(c,0,y,radius,radius*.42,j*PI/4,j%2?'#ea9392':'#d87771');
      dot(c,0,y,radius*.29,radius*.286,'#ffda68');
    }
  }
  c.restore();
}

function eaves(c:Pen,t:number,k:number,melt:number,base:number) {
  c.save();c.translate(0,base);
  shape(c,'M0 -58L78 -163L471 -113V-4Z',wash(c,-150,-8,'#7a8393','#415262'));
  for(let i=0;i<15;i++){
    const x=i*33,y=-59+i*4;
    stroke(c,`M${x} ${y}l78 -105`,'#657988',20);
    stroke(c,`M${x-1} ${y}l69 -92`,'#98a9ae',4.6);
    dot(c,x,y,13,8,'#3c4e58',.06);
    if(i%2===0){
      const reach=k*(.96-.41*melt)*(58+79*seed(i+172));
      const glass=c.createLinearGradient(x-16,0,x+16,0);
      glass.addColorStop(0,'#52899b');glass.addColorStop(.46,'#e3fbff');glass.addColorStop(.77,'#94c5d2');glass.addColorStop(1,'#f9ffff');
      shape(c,`M${x-11} ${y}l10 ${reach}l13 ${-reach}Z`,glass,'#719dae',1);
      stroke(c,`M${x-4} ${y}l4 ${reach*.73}`,'#fff',2.1);
      const f=(t*.88+seed(i+8))%1;
      if(melt>0) {
        dot(c,x+1,y+reach+2+117*f*f,3*melt,5*melt,'#5996b9');
        dot(c,x,y+reach+118*f*f,1.16*melt,2*melt,'#fff');
      }
    }
  }
  stroke(c,'M-14 -78Q162 -44 466 -28','#f6fafd',15-8*melt);
  c.restore();
}

export function createWondersPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number,bottom:number) {
  const c=brush(canvas),base=weatherPaper(),clouds=weatherWash();
  const skies=cut(ink,0,0,715,1015),ground=cut(ink,715,0,717,1015);
  const green=crown(233,['#b1c967','#629857','#35805c']), gold=crown(233,['#ffcd61','#e38b35','#bb5932']);
  function day(t:number,d:number,foot:number) {
    const rain=ease(a.shower-.019,a.shower+.009,d)*(1-ease(a.shower+.021,a.pool-.012,d));
    const pool=ease(a.shower+.01,a.pool,d)*(1-ease(a.pool+.036,a.dusk-.003,d));
    const dusk=ease(a.pool+.024,a.dusk,d), night=ease(a.dusk+.028,a.night,d);
    base(c,d,c=>{
      const rise=ease(.033,.108,d);
      c.fillStyle=wash(c,0,1345,'#f2c0b5','#ffece1','#c4d9f1');c.fillRect(0,0,1000,1414);
      c.save();c.globalAlpha=.77+.23*rise;c.drawImage(skies,0,0,1000,1414);c.restore();
      // 原画的太阳只留一次。用同张图左边的纸色衔接移动日轮的天空。
      const veil=c.createRadialGradient(834,148,95,834,148,286);
      veil.addColorStop(0,'#f5eacb');veil.addColorStop(1,'#f5eacb00');
      c.fillStyle=veil;c.fillRect(493,-21,544,500);
      c.save();
      c.fillStyle=wash(c,0,724,'#ffc0c7b5','#ffc0c77a','#ffc0c700');
      c.globalAlpha=1-rise;c.fillRect(0,0,1000,731);
      c.fillStyle=wash(c,0,762,'#9bd8f3a6','#99cfff71','#bbdbff00');
      c.globalAlpha=rise;c.fillRect(0,0,1000,770);
      c.globalAlpha=dusk;
      c.fillStyle=wash(c,0,1120,'#c78098','#ffc6a0','#f0cfd9','#e1cedd');c.fillRect(0,0,1000,1414);
      c.restore();
      const sunX=878-71*rise+99*dusk, sunY=289-194*rise+139*dusk;
      c.save();c.globalAlpha=(1-night)*(1-rain*.89);
      const halo=c.createRadialGradient(sunX,sunY,14,sunX,sunY,146);
      halo.addColorStop(0,'#fffed5');halo.addColorStop(.49,'#ffec98df');halo.addColorStop(1,'#fef3b400');
      c.fillStyle=halo;c.fillRect(sunX-148,sunY-148,296,296);
      dot(c,sunX,sunY,56+13*rise,56+13*rise,dusk>.5?'#fff2a0':'#fffcdd');c.restore();
      c.globalAlpha=night;
      c.fillStyle=wash(c,0,bottom,'#8f9cbe','#dae1f1','#dce3f5','#d6ddf1','#c3cae1','#8799bb');
      c.fillRect(0,0,1000,1414);
    });
    if(night<.98)clouds(c,t*.8,d*2.7,rain,(1-night)*(.034+.151*ease(.1,.165,d)*(1-dusk)));
    if(rain>.01){
      c.save();c.globalAlpha=rain*.56;
      for(let j=0;j<187;j++){
        const y=(t*493+1332*seed(j))%1341,x=1051*seed(j+64)-.062*y;
        stroke(c,`M${x} ${y}l-2 19`,'#6489a4b3',1.52);
      }
      c.restore();
    }
    reflection(c,t,pool,rain,bottom-144);
    if(foot>0 && dusk>0) {
      // 横屏读完水洼后页眉已卷走。余晖在末行与出处之间落下，正文后没有第二个太阳。
      c.save();c.globalAlpha=foot*dusk*(1-night);
      c.fillStyle=wash(c,1035,bottom,'#edac9900','#f5a978bc','#b892b4');
      c.fillRect(0,1035,1000,340);
      dot(c,786+63*dusk,bottom-219+91*dusk,41,41,'#fff1a1');
      for(let i=0;i<21;i++) {
        dot(c,611+seed(i+78)*399,bottom-101+seed(i)*60,83*seed(i+48),2.6,'#f8d5ac99');
      }
      c.restore();
    }
    if(night>0){
      c.save(); c.globalAlpha=night;
      for(let i=0;i<217;i++) {
        const x=seed(i+72)*1020,y=seed(i)*bottom;
        if(x>110&&x<904&&y>196&&y<1117)continue;
        const blink=.68+.32*sin(2.6*t+i);
        dot(c,x,y,1+2.2*blink,1+2.2*blink,'#fff6c6');
        if(i%7===0){
          dot(c,x,y,15*blink,1.7,'#fff3c9b6');dot(c,x,y,1.87,14*blink,'#fffcdae5');
        }
      }
      c.restore();
    }
  }
  function earth(t:number,d:number) {
    const sprouting=ease(a.sprout-.035,a.sprout+.068,d);
    const summer=ease(a.sprout+.066,a.summer,d);
    const fall=ease(a.summer+.029,a.fall,d), chill=ease(a.fall+.049,a.frost,d);
    const melt=ease(a.frost+.028,a.thaw+.024,d);
    const y=bottom-48,gust=ease(.791,.847,d)*(1-chill);
    // 天空用 0 到 0.5 的色调值。大地只在入秋和入冬时改底色，给它独立的范围。
    base(c,1+fall+chill,c=>{
      c.fillStyle='#fdfbf7';c.fillRect(0,0,1000,1414);
      c.drawImage(ground,0,0,1000,1414);
      c.save();c.globalAlpha=.4+.43*chill;
      c.fillStyle=wash(c,0,1336,'#d6ebf6','#fff','#e6f3f7');c.fillRect(0,0,1000,1414);c.restore();
      c.fillStyle=wash(c,y-112,bottom,'#afc65900','#a3b764','#916e47');
      c.fillRect(0,y-112,1000,201);
      c.save();c.globalAlpha=fall;c.fillStyle=wash(c,y-122,bottom,'#ffc56900','#d4a765','#976844');
      c.fillRect(0,y-122,1000,192);c.restore();
    });
    c.save();c.translate(186,y+4);
    const size=.76+.29*summer;
    c.scale(size,.806*size);
    shape(c,'M-29 6Q-4 -40 -14 -95L-12 -152L-4 -183L-7 -207L-1 -204L1 -181L-4 -147L13 -73Q16 -3 48 10Z','#7e5d47');
    stroke(c,'M-4 -142Q15 -175 8 -208L19 -221M8 -205L-4 -220','#7e5d47',4);
    if(chill>0){
      c.save();c.globalAlpha=chill;
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        stroke(c,'M-4 -98Q48 -107 69 -191M14 -114L38 -183L26 -219M49 -147L106 -181L106 -217M89 -174Q122 -171 139 -190','#664c3c',5);
        stroke(c,'M-4 -104Q44 -113 65 -187M50 -152L103 -185M88 -177Q111 -175 132 -188','#f9fdff',6-4*melt);
        c.restore();
      }
      c.restore();
    }
    for(let j=0;j<8;j++){
      const theta=(j-3.5)*.383, x=106*sin(theta)+21*gust*sin(6*t+.46*j),ty=-86-55*cos(theta);
      stroke(c,`M0 -59Q${x*.54} -118 ${x} ${ty}`,'#7d6046',6);
      c.save();c.globalAlpha=(1-chill)*(.77+.23*summer);
      c.drawImage(green,x-69,ty-54,138,121);
      c.globalAlpha*=fall;c.drawImage(gold,x-69,ty-54,138,121);c.restore();
    }
    c.restore();
    if(d<.716){
      c.save();c.translate(503,y-5);c.globalAlpha=1-ease(.675,.71,d);
      sprout(c,t,sprouting);c.restore();
      for(let j=0;j<3;j++){
        const k=ease(.612+j*.013,.637+j*.013,d)*(1-ease(.68,.713,d));
        if(k>.01)fruit(c,657+j*128,y-61+8*cos(j),j,k);
      }
    }
    if(fall>0 && chill<1) {
      c.save();c.globalAlpha=fall*(1-chill);
      butterfly(c,515+43*sin(t*1.46),y-115+23*cos(t*2),t);
      c.save();c.translate(892-188*gust,y-77+11*sin(t*2));c.scale(.81,.81);
      songbird(c,'magpie',t,1);c.restore();
      for(let j=0;j<44;j++){
        const f=(seed(j)+t*.27)%1;
        const x=seed(j+31)*788+111;
        const lift=gust>0?156*(1-f):0;
        leaf(c,x+74*gust*sin(f*3.2),y+34*seed(j+26)-lift,24,11,t*gust*5+27*j,['#a55925','#f3a63f','#ded069'][j%3]);
      }
      c.restore();
    }
    if(chill>0){
      c.save();c.globalAlpha=chill;
      c.fillStyle=wash(c,y-91,bottom,'#ffffff00','#fafdfd','#dceef1');c.fillRect(0,y-91,1000,164);
      c.translate(617,y-42);c.scale(.96,.742);eaves(c,t,chill,melt,25);
      c.restore();
    }
  }
  return (_time:number,t:number,d:number,manual:boolean,_presence=1,short=0) => {
    const year=manual?d>.5:!!page;
    if(year)earth(t,Math.max(.502,d));else day(t,Math.min(.498,d),short);
    if(year && short>0){
      c.save(); c.globalAlpha=short;
      if(d<.7){
        c.save();c.translate(215,79);c.scale(.48,.44);
        sprout(c,t,ease(.52,.622,d));c.restore();
        for(let j=0;j<3;j++){
          const k=ease(.612+j*.013,.637+j*.013,d);
          if(k>0)fruit(c,745+73*j,51,j,k*.65);
        }
      } else if(d<a.frost) {
        c.save();c.translate(211,81);c.scale(.34,.34);
        stroke(c,'M0 0L-17 -109','#725933',18);
        c.drawImage(d<a.fall?green:gold,-127,-208,241,174);
        if(d>a.summer+.037)butterfly(c,143+23*cos(t),-113,t);
        c.restore();
      } else {
        c.translate(706,12);c.scale(.58,.27);eaves(c,t,1,ease(.924,.98,d),49);
      }
      c.restore();
    }
  };
}
