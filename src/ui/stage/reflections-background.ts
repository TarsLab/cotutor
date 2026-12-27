/**
 * 《好的故事》给原页朗读和拖动观察共用。岸上只有一份红花、白云和塔。
 * 以水线为轴逐行反射，再按桨叶引起的波相重新取样，岸上的画不参与水中的变形。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, crown, cut, dot, grain, leaf, liftPaper, mix, ring, seed, shape, stroke, wash, willow, type Pen } from './scene-watercolor.ts';
import { glitter, ripples } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'reflections'}>['art'];
const { cos, sin, PI } = Math;

function lamps(){
  const p=layer(1000,353);
  p.fillStyle=wash(p,0,310,'#35434f','#515264','#855d46');p.fillRect(0,0,1000,353);
  for(let j=0;j<7;j++){
    p.fillStyle=j%2?'#554d4e':'#444552';p.fillRect(125*j,0,9,233);
  }
  p.fillStyle=wash(p,188,321,'#6d4133','#a66e44');p.fillRect(0,188,1000,164);
  for(let j=0;j<12;j++){
    p.save();p.translate(0,j*.94);
    shape(p,'M206 211Q289 193 447 225Q580 196 660 207L637 290Q531 263 443 292Q343 267 161 300Z',
      wash(p,216,293,'#f8dac0','#cdb093'),j%2?'#986b40':'#f7d7ad',1);p.restore();
  }
  for(let j=0;j<2;j++){
    shape(p,j?'M441 277Q368 222 172 280L204 182Q346 166 446 204Z':'M441 277Q523 244 636 265L664 186Q561 166 446 204Z',
      wash(p,186,298,'#fff0c9','#d2b482'),'#7f4931',1.8);
  }
  dot(p,799,267,127,28,'#43291c92');
  return p.canvas;
}
function lamp(p:Pen,t:number,room:HTMLCanvasElement,glow:number){
  p.drawImage(room,0,0);
  p.save();p.translate(788,126);
  const r=184+85*glow+5*sin(t*4);
  const light=p.createRadialGradient(0,-27,14,0,-27,r);
  light.addColorStop(0,'#ffc861d3');light.addColorStop(1,'#ffb24300');
  dot(p,0,-27,r,r,light);
  shape(p,'M-81 138Q-91 122 -23 110L-20 88C-112 64 -48 12 -24 18L27 20C87 33 70 75 18 86L24 108Q102 128 77 139Z',
    wash(p,28,138,'#513b27','#c89340','#543d2f','#e5a750','#644229'),'#5a3721',4);
  shape(p,'M-26 -114L-28 -60C-82 45 -31 33 -19 34H22Q66 22 28 -60L24 -114Z',
    wash(p,-117,18,'#93917d52','#ffe5aa40','#ffc97870'),'#f8e5c9ab',3.2);
  dot(p,-3,-114,27,5,'#f7e6c878');
  p.fillStyle='#281c21';p.fillRect(-5,4,10,25);
  p.save();p.translate(0,4);p.rotate(.08*sin(t*8));p.scale(.68+.4*glow,.42+.83*glow+.04*sin(7*t));
  shape(p,'M0 9C-36 -6 -4 -27 1 -58C24 -20 16 5 0 9Z','#ffe091');
  dot(p,0,-5,8,16,'#fffce2');p.restore();p.restore();
}

function backdrop(){
  const p=layer(1870,201),leaves=crown(166,['#53664d','#67885c','#88a674']);
  p.fillStyle=wash(p,0,202,'#90c5d8','#e2e8cb','#e7dcad');p.fillRect(0,0,1870,201);
  for(let n=0;n<61;n++){
    const y=44+24*sin(n*2.57);dot(p,1870*seed(n),y,36+59*seed(n+5),7+11*seed(n+2),'#fffdf57d');
    p.drawImage(leaves,n*31,129-37*seed(n+16),81,73);
  }
  for(let n=0;n<4;n++){
    p.save();p.translate(181+n*379,0);
    shape(p,'M-98 188V133L-76 102H38L72 138V187Z','#fff5da','#76563c',2);
    shape(p,'M-116 140L-81 103H41L81 142L17 136L-1 108L-19 141Z','#705341','#4d473a',3);
    p.fillStyle='#4c4f45';p.fillRect(-42,154,22,33);p.fillRect(3,147,38,22);
    p.restore();
  }
  p.save();p.translate(770,178);
  for(let j=0;j<5;j++){
    const r=36-3*j;
    p.fillStyle='#ae7d5b';p.fillRect(-r,-27,r*2,28);
    for(let z=-1;z<=1;z++){p.fillStyle='#675042';p.fillRect(z*r*.63-3,-22,6,15);}
    shape(p,'M'+(-r-25)+' -18Q-17 -24 0 -41Q16 -25 '+(r+25)+' -18Q0 -10 '+(-r-25)+' -18','#454c44','#414336',2);
    p.translate(0,-28);
  }
  stroke(p,'M0 0V-31','#785736',3);p.restore();
  stroke(p,'M1136 207Q1161 166 1097 66L1021 37M1106 94L1122 15L1196 -2','#736343',11);
  for(let j=0;j<17;j++)willow(p,1035+128*seed(j+3),26+24*seed(j+6),45+39*seed(j),8*sin(j),.53,1.77*j);
  const x=964;
  shape(p,'M916 159Q922 153 957 154L969 127L989 136L997 144L980 150L973 174L983 191H970L960 169L943 170L920 190H908L921 169L904 146Z','#957153','#4f4a32',2);
  dot(p,x+18,137,2,2,'#343a31');
  shape(p,'M-5 186Q453 173 986 192T1890 188V203H-5Z','#758b51');
  return p.canvas;
}
function bloom(p:Pen,x:number,y:number,r:number,red:string){
  for(let k=0;k<7;k++){
    const a=2*PI*k/7;
    dot(p,x+r*cos(a),y+r*sin(a),r*1.13,r*.71,red,a);
    dot(p,x+.7*r*cos(a),y+.7*r*sin(a),r*.77,r*.29,'#ef867962',a);
  }
  dot(p,x,y,r*.48,r*.49,'#ffdc73');
}
function flowers(){
  const p=layer(211,196);
  for(let n=0;n<3;n++){
    const x=44+62*n;
    stroke(p,'M'+x+' 196Q'+(x-15)+' 104 '+(x+1)+' '+(23+19*n),'#386241',4);
    for(let k=0;k<8;k++){
      const h=173-13*k;
      leaf(p,x-5,h,41,24,4.7+(k%2?-1.13:1.12),'#397548');
      if(!(k%3))bloom(p,x-16+5*k,h-13,10-k*.3,'#da5148');
    }
    bloom(p,x+1,30+n*22,17-n*3,n%2?'#df7367':'#c53332');
  }
  return p.canvas;
}
export function createReflectionsPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c),room=lamps(),land=backdrop(),flowersNear=flowers();
  const story=layer(1000,354),bank=layer(1280,201),layerScene=layer(1000,354);
  const bottom=softEdge(1000,446,[[0,0],[.34,.16],[.44,.97],[.91,1],[1,0]]);
  bottom.reserve(305,242,562,151,.153,.624);
  if(!i)bottom.reserve(706,286,173,36,.231,.61);
  if(i)bottom.reserve(799,128,241,54,.126);
  const head=softEdge(1000,257,[[0,1],[.296,.82],[.565,.125],[1,0]]);
  if(!i)head.reserve(501,131,237,146,.15);
  const original=liftPaper(cut(ink,i?745:0,681,745,358),209,249);
  return (_read:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const light=ease(0,a.light,d),dim=ease(a.light,a.dim,d),dream=ease(a.dim,a.dream,d);
    const go=ease(a.dream,a.shore,d),tower=ease(a.shore,a.pagoda,d),mirror=ease(a.pagoda,a.mirror,d);
    const push=ease(a.mirror,a.paddle,d),wave=ease(a.paddle,a.wide,d),spread=ease(a.wide,a.blend,d);
    const calm=ease(a.blend,a.restore,d),drift=ease(a.restore,a.float,d),flower=ease(a.float,a.flower,d);
    const split=ease(a.flower,a.shred,d),stretch=ease(a.shred,a.ribbon,d),weave=ease(a.ribbon,a.weave,d);
    const clear=ease(a.weave,a.clear,d),again=ease(a.clear,a.again,d);
    const shock=ease(a.again+.022,a.shake,d),pieces=ease(a.shake,a.shard,d),wake=ease(a.shard,a.room,d);
    const recall=ease(a.room,a.recall,d),power=(.17*push+.4*wave+.43*spread)*(1-calm)
      +(.37*split+.35*stretch+.28*weave)*(1-clear)+.46*again+.35*shock+.19*pieces;
    if(dream<1||wake>0)lamp(story,t,room,.88-.23*light-.47*dim+.08*recall);
    const over=dream*(1-wake);
    if(over>0){
      const dx=62+88*go+128*tower+151*mirror+39*drift+37*flower+23*weave;
      bank.drawImage(land,-dx,0);
      const x=1173-118*go-93*tower-47*mirror+76*push-121*flower+17*weave;
      bank.save();bank.translate(x,199);bank.rotate(.017*sin(t*.95));
      const f=.68+.21*mirror+.16*flower;
      bank.scale(f,f);bank.drawImage(flowersNear,-76,-194);bank.restore();
      const s=layerScene;
      s.drawImage(bank.canvas,-140,0,1280,201);
      // 水里只移动源行及其横向偏移，不拉动堤岸。拖回“复原”就能重新比对。
      const phase=2.7*t+17*d,amount=4+113*power;
      s.fillStyle='#89bbbe';s.fillRect(0,201,1000,153);
      for(let j=0;j<150;j+=2){
        const k=j/150,off=amount*(.35+.65*k)*(.61*sin(phase+k*19)+.31*cos(phase*1.6+k*37));
        const y=Math.max(0,Math.min(198,198-(j*1.27+power*14*cos(j*.67+phase))));
        const w=1+(.095*power+.48*stretch*(1-clear)+.37*again)*sin(.38*phase+j*.066);
        const stretchRow=Math.max(.98,1+power*.55*w);
        s.drawImage(bank.canvas,0,y,1280,2.7,-140+off-(stretchRow-1)*x,201+j,1280*stretchRow,2.55);
      }
      s.save();s.globalAlpha=.18+.16*power;s.fillStyle='#518889';s.fillRect(0,201,1000,153);s.restore();
      ripples(s,t,1000,202,148,102,'#fcfff9a1','#27585c6f',.66+.91*power);
      glitter(s,t,572,209,113,125,'#fbf4cfcc');
      const dip=Math.max(push*(1-calm),.39*split*(1-clear));
      if(dip>0){
        const blade=126+361*push-95*wave-263*spread;
        s.save();s.globalAlpha=dip;
        stroke(s,'M-41 475L'+blade+' 289','#694734',12);
        s.translate(blade,291);s.rotate(-.69);
        shape(s,'M-55 2Q-28 -32 58 -19L76 11Q-27 24 -55 2Z','#a47147','#603924',3);
        s.restore();
        ring(s,blade,288,139,28,t*.83,'#f5fbeb');
      }
      story.save();story.globalAlpha=over;story.drawImage(s.canvas,0,0);story.restore();
    }
    const lo=bottom.pen;lo.clearRect(0,0,1000,446);
    lo.drawImage(story.canvas,0,54,1000,328);
    lo.save();lo.globalAlpha=.36*over+.15*recall;lo.drawImage(original,0,104,1000,292);lo.restore();
    c.save();c.globalAlpha=.88+.12*presence;c.drawImage(bottom.finish(),0,946);c.restore();
    const u=head.pen;u.clearRect(0,0,1000,257);
    u.drawImage(story.canvas,0,45,1000,301,0,-18,1000,181);
    c.save();c.globalAlpha=mix(.29,.86,foot);c.drawImage(head.finish(),0,0);c.restore();
    c.fillStyle=paper;c.fillRect(0,0,1000,1392);
  };
}
