/**
 * 《暴风雨来临之前》两页没有原景，借用本册的远山和村舍补出一段路。
 * 同一棵树以根为锚，微风只抖梢头，大风才压弯树枝。两次静默时落地的尘土也要停。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, crown, cut, dot, leaf, liftPaper, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { weatherPaper, weatherWash } from './weather-wash.ts';

type Art = Extract<LandscapeDesign,{renderer:'gust'}>['art'];
const { sin, cos, PI }=Math;

function fowl(c:Pen,t:number,rooster:boolean,force:number) {
  const beat=sin(t*15)*force, chest=rooster?'#963f1e':'#b78e62';
  dot(c,0,-1,44,5,'#484c4152');
  for(const s of [-1,1]) {
    const y=-Math.max(0,s*beat)*9, x=9*s+16*beat*s;
    stroke(c,`M${s*9} -23L${x} ${y-2}l10 2m-10 -2l-5 3`,'#be7535',3);
  }
  c.save();c.translate(0,-32-6*Math.abs(beat));c.rotate(.19*force);
  for(let j=0;j<5;j++) {
    const k=j+1;
    stroke(c,`M-18 -4q${-16-k*3} ${-53+4*k-6*force*sin(t*14+k)} ${-23-k*4} ${rooster?-6-8*k:-13-k*3}`,
      rooster?['#183e42','#274f5a','#2b3b41'][j%3]:'#986a4a',rooster?8:5);
  }
  dot(c,0,0,35,24,chest,.16);
  for(let j=0;j<14;j++){
    const y=-15+29*seed(j), x=13-11*seed(j+38);
    leaf(c,x,y,32+23*seed(20+j),12,PI-.14+force*(.68*seed(j+4)+.24*sin(t*16+j)),
      rooster?['#954936','#424950','#5d3023'][j%3]:['#dab48b','#986446','#d09d69'][j%3]);
  }
  const neck=force*13+5*beat;
  stroke(c,`M21 -4Q25 -21 ${26+neck} ${-33+neck}`,rooster?'#dc7c2b':'#d8af7a',22);
  c.translate(26+neck,-36+neck);
  shape(c,'M4 -1L24 3L5 6Z','#d99a38');
  dot(c,0,0,13,12,rooster?'#e78735':'#e2bd8e');
  for(let i=0;i<3;i++)dot(c,i*6-8,-11,5,rooster?8:4,'#b6382c',-.21);
  dot(c,9,11,4,7,'#a53229'); dot(c,3,-2,2.8,2.7,'#232423');dot(c,3.8,-3,1,1,'white');
  c.restore();
}

function pasture(c:Pen,t:number,horse:boolean) {
  const coat=horse?'#865843':'#695e56', shade=horse?'#593d31':'#423a32';
  c.save();c.scale(horse?1:-1,1);
  dot(c,0,1,75,7,'#47594533');
  // 远侧两条腿颜色较深，马的跗关节后折，前蹄落在胸廓下面。
  for(const side of [-1,1]){
    const color=side<0?shade:coat;
    c.save();c.translate(7*side,0);
    shape(c,'M-49 -62Q-46 -37 -34 -29L-44 -7L-39 -2H-34L-36 -8L-23 -30L-24 -59Z',color);
    shape(c,'M24 -55L29 -29L25 -8L30 -3H36L33 -9L36 -31L42 -59Z',color);
    for(const x of [-36,32])shape(c,`M${x-4} -6l-2 7h13l-3 -7Z`,'#302b24');
    c.restore();
  }
  const tail=sin(t*2.47);
  stroke(c,`M-44 -71C-67 -57 -51 -29 ${-69+18*tail} -19`,shade,horse?8:3.5);
  dot(c,-69+18*tail,-22,horse?5:3.4,10,shade,.51);
  const chest=wash(c,-88,-26,horse?'#a06d4b':'#91816c',coat,shade);
  shape(c,'M-52 -52Q-53 -84 -23 -77Q5 -73 26 -80Q56 -81 51 -49Q48 -25 8 -30L-25 -35Q-44 -27 -52 -52Z',chest);
  if(horse){
    c.save();c.translate(29,-63);c.rotate(.056*cos(t));
    shape(c,'M-14 -15Q12 -21 22 -49Q36 -62 45 -43L41 -30Q26 -17 21 12L10 21Z',coat);
    for(let i=0;i<9;i++)stroke(c,`M${24-2*i} ${-47+i*4}q${-14+5*sin(t*8+i)} -1 -21 4`,shade,4.2);
    shape(c,'M28 -43L26 -63L35 -54L39 -63L43 -49L63 -32Q70 -24 61 -19L40 -28Q26 -26 28 -43Z',coat);
    dot(c,61,-26,6,5,shade);dot(c,43,-40,2.9,2.2,'#231a16');c.restore();
  }else{
    // 牛低头，额头向前，角尖分向两边。
    shape(c,'M35 -77Q64 -69 66 -39L73 -28L52 -22L31 -34Z',coat);
    c.save();c.translate(65,-26);c.rotate(-.08+.036*sin(t));
    for(const sign of [-1,1]){
      leaf(c,8*sign,-12,19,10,sign===1?.36:2.8,shade);
      stroke(c,`M${9*sign} -13q${17*sign} -5 ${16*sign} -19`,'#dfc693',4.3);
    }
    shape(c,'M-16 -12Q-6 -23 16 -13L12 10L8 18H-9L-13 9Z',shade);
    dot(c,0,15,12,6,'#b2957c');
    for(const sign of [-1,1]){dot(c,sign*5,14,2,1.5,shade);dot(c,sign*9,-6,2,1.8,'#211a16');}
    c.restore();
  }
  c.restore();
}

function tree(c:Pen,clump:HTMLCanvasElement,t:number,wind:number) {
  shape(c,'M-27 8Q-5 -130 -18 -250L0 -301L23 -6L45 10Z','#635849');
  stroke(c,'M-15 -13Q6 -153 -12 -215','#9c8b6c',8);
  for(let i=0;i<10;i++){
    const s=i%2===0?1:-1, y=-153-i*11;
    const z=97+154*seed(i), swing=wind*(.64+.34*sin(6*t+i*.45));
    const x=s*z*.51+47*Math.max(0,swing-.24);
    const k=y-82+36*cos(i*2)+34*swing;
    stroke(c,`M0 ${y}Q${s*43} ${y-22} ${x} ${k}`,'#605443',6+6*seed(i+61));
    c.drawImage(clump,x-z/2,k-z/2,z,z);
    for(let j=0;j<8;j++){
      const a=j*.785;
      const px=x+z*.38*cos(a),py=k+z*.38*sin(a);
      const sway=wind*(.68+.28*sin(j+10*t));
      leaf(c,px,py,32,13,mix(a,.08+.25*sin(t*11+j),sway),['#416348','#768740','#aeb974'][j%3]);
    }
  }
}

export function createGustPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number,bottom:number) {
  const c=brush(canvas),clouds=weatherWash(),base=weatherPaper(page?510:1414);
  const ridge=liftPaper(cut(ink,0,0,727,190),179,255);
  const village=liftPaper(cut(ink,0,190,442,156),143,218);
  const villageBrush=village.getContext('2d')!;
  villageBrush.globalCompositeOperation='destination-in';
  const fade=villageBrush.createLinearGradient(0,0,440,0);
  fade.addColorStop(0,'#0000');fade.addColorStop(.22,'#000');fade.addColorStop(1,'#000');
  villageBrush.fillStyle=fade;villageBrush.fillRect(0,0,442,156);
  const clump=crown(238,['#889758','#48684b','#314537']);
  return (time:number,t:number,d:number,manual:boolean,_presence=1,foot=0) => {
    const dark=ease(.03,a.hush,d),breeze=ease(a.breeze-.043,a.breeze+.064,d);
    const gale=ease(a.gale-.119,a.gale,d)*(1-ease(.811,a.calm,d));
    const wind=(.235*breeze+.76*gale)*(1-ease(.824,a.calm,d));
    const skyTime=(1-ease(.04,a.hush,d)+wind)*sin(t*.36)*2.7;
    const floor=page?471:bottom-28;
    base(c,Math.min(a.hush,d),c=>{
      c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
      c.fillStyle=wash(c,0,floor,'#bacfd2','#fdfff2','#fbf5df');c.fillRect(0,0,1000,floor);
      c.save();c.globalAlpha=dark;
      c.fillStyle=wash(c,0,floor*.67,'#b0c2d0','#e3eae6','#efebe3');c.fillRect(0,0,1000,floor);c.restore();
      if(d<.185) {
        c.save();c.globalAlpha=1-ease(.05,.185,d);
        dot(c,809,88,62,62,'#fff2b6');c.restore();
      }
      c.save(); c.globalAlpha=.55;
      c.drawImage(ridge,0,floor-273,1040,212);c.restore();
      c.drawImage(village,321,floor-118,796,152);
      c.fillStyle=wash(c,floor-96,floor+55,'#97a46500','#99ae79','#bbc98e');
      c.fillRect(0,floor-96,1000,177);
      shape(c,`M435 ${floor-67}q331 41 608 31v114H-35q42 -65 360 -95Q636 ${floor-20} 435 ${floor-67}Z`,'#dac798');
    });
    c.save(); c.scale(1,page ? .364 : .755);clouds(c,skyTime,d,dark);c.restore();
    if(!manual && time>a.flash[0] && time<a.flash[1]){
      c.save();c.globalAlpha=.86*sin(PI*ease(...a.flash,time));
      if(foot && !page){c.translate(354,854*foot);c.scale(.73,1);}
      stroke(c,'M812 -5L746 75L788 62L729 141L744 135L697 216M746 79L775 88L780 138','#fff8d5',4);
      c.restore();
    }
    // 把路的中段留淡，保证原字与拼音在阴天也清楚。
    c.save(); c.translate(10,floor-8);c.scale(page ? .34 : .56,page ? .57 : .96);
    tree(c,clump,t,wind);c.restore();
    if(!page){
      c.save();c.translate(618,floor-77);c.scale(.61,.64);pasture(c,t,false);c.restore();
      c.save();c.translate(781,floor-77);c.scale(.63,.54);pasture(c,wind || d<.244 ? t : 0,true);c.restore();
    }
    const run=ease(a.gale-.1,a.calm,d);
    for(let i=0;i<2;i++){
      c.save();
      c.translate(page ? 307+i*138+run*214 : 770+i*84+run*88,floor+2-8*i);
      const s=page ? .56 : i ? .56 : .61;
      c.scale(s,s); fowl(c,t,!i,gale);
      c.restore();
    }
    for(let i=0;i<155;i++){
      const x=seed(i)*1000,y=floor+26-64*seed(i+72);
      if(x<102 || x>891 || i%4===0)leaf(c,x,y,14+22*seed(i+45),5,-1.59+.45*cos(i)+wind*(1.18+.29*cos(8*t+i)),i%2?'#52733db8':'#859439bd');
      if(!wind)continue;
      const p=(seed(i+182)+t*(.4+.33*seed(i)))%1, dustX=78+(930*p+13*i)%860;
      const dustY=floor+4-(54+93*gale)*sin(PI*p)*seed(65+i);
      if(!page && dustX<684 && dustY>1244 && dustY<1291)continue;
      c.save();c.globalAlpha=wind*sin(PI*p);
      dot(c,dustX,dustY,2+6*seed(i),1.8,'#946538a6');
      if(i%7===0)leaf(c,dustX,dustY,23,8,t*4+i,'#987139');
      c.restore();
    }
    c.fillStyle=wash(c,floor+2,floor+33,'#fff0','#fff');c.fillRect(0,floor+2,1000,88);
  };
}
