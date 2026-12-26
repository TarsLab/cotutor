/**
 * 《去外婆家》原页。原书两张花坡照片反印，把远山、近坡和树枝放在不同距离。
 * 视点沿山路移动。山雀的脚跟手指共用落点，倒拖时也能停在飞来或停稳的一刻。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign,{renderer:'hillside'}>['art'];
type Pen = CanvasRenderingContext2D;
const {sin,cos,PI}=Math;

function oval(c:Pen,x:number,y:number,w:number,h:number,color:string,a=0) {
  c.beginPath(); c.ellipse(x,y,w,h,a,0,2*PI); c.fillStyle=color; c.fill();
}

function shape(c:Pen,path:string,color:string|CanvasGradient) {
  c.fillStyle=color; c.fill(new Path2D(path));
}

function stroke(c:Pen,path:string,color:string,width:number) {
  c.lineWidth=width; c.strokeStyle=color; c.stroke(new Path2D(path));
}

// 花蕊和斑点固定在每一片花瓣上。整枝在画面外按花骨朵和盛开两种比例绘制。
function azaleas() {
  const c=layer(342,217);
  c.translate(0,194);
  stroke(c,'M0 8 Q93 -41 283 -106 M109 -41 L169 -125 M165 -62 L284 -56','#704333',5);
  for(let i=0;i<37;i++){
    const x=27+(i*61)%260,y=-x*.35+26*sin(i);
    c.save();c.translate(x,y);c.rotate(i%2?-.73+.7*sin(i):.21+.5*cos(i));
    shape(c,'M0 0 Q32 -25 54 0 Q28 13 0 0', ['#2c653d','#68904e','#789d48','#3a7346'][i%4]);
    stroke(c,'M0 0 Q22 -3 48 0','#e8ef9b69',1);
    c.restore();
  }
  for(const [x,y,s,a] of [[92,-24,.56,1],[192,-70,.89,.6],[275,-91,.69,2],[159,-137,.74,2],[235,-132,1,.25],[112,-75,1,1.6],[254,-44,.67,.24]]){
    c.save();c.translate(x,y);c.scale(s,s);c.rotate(a);
    for(let i=0;i<5;i++){
      c.rotate(2*PI/5);
      const petal=c.createRadialGradient(0,0,4,2,-23,33);
      petal.addColorStop(0,'#a81852');petal.addColorStop(.66,i%2?'#f23864':'#fc4f70');petal.addColorStop(1,'#ffada8');
      shape(c,'M0 1 C-5 -10 -29 -18 -26 -40 Q-24 -54 -8 -51 Q3 -58 12 -49 C34 -49 24 -19 0 1',petal);
      for(let j=1;j<6;j++)oval(c,9*sin(j*3.8),-10-j*4,1,2,i?'#fff7ad5c':'#ac045a');
    }
    for(let i=0;i<8;i++){
      const dx=15*cos(i*3.4),dy=10*sin(i*3.4)-10;
      stroke(c,'M0 2 Q6 -6 '+dx+' '+dy,'#fff3aa',.72);oval(c,dx,dy,1.5,2,'#ffe7ac');
    }
    c.restore();
  }
  return c.canvas;
}

function pine() {
  const c=layer(512,310);
  shape(c,'M0 30 Q64 197 65 310 H0 M20 253 Q133 93 425 123 Q122 114 31 290','#573f35');
  stroke(c,'M67 223 Q141 116 324 132 Q423 143 484 71 M110 182 Q186 131 188 59 M258 126 L345 45','#765743',7);
  for(let i=0;i<640;i++){
    const x=8+475*(.5+.5*sin(343*i)),y=82+31*cos(i*8.3)+21*sin(x*.037)-17*cos(i);
    if(x>208 && x<414 && y<148)continue;
    oval(c,x,y,6+8*(1+cos(i*2)),3+2*sin(i),['#1f5242','#4d7937','#799844','#c1cb62','#427550'][i%5]+'bd',i*.8);
  }
  return c.canvas;
}

// 迎面经过的树梢在页边打开，枝条不进入正文行框。每簇叶的疏密沿枝尖递减。
function canopy() {
  const c=layer(352,310);
  for(let j=0;j<7;j++){
    c.save();
    c.translate(-32,14+j*13);
    c.rotate(-.25+j*.26);
    const len=336-22*j;
    stroke(c,'M0 0 Q116 34 '+len+' 1','#726343',4);
    for(let i=0;i<29;i++){
      const u=.03+.93*(i/29),d=i%2?1:-1;
      c.save();
      c.translate(len*u,52*u*(1-u));
      c.rotate(d*(.68+.45*cos(13*i+j)));
      c.scale(1.22-.51*u,.85+.35*sin(7*i+j));
      shape(c,'M0 0 Q35 -28 67 0 Q41 21 0 0',['#739940','#99b549','#539358','#2e7660','#658c42'][(i+j)%5]+'d0');
      stroke(c,'M1 0 Q27 -3 56 0','#ebed9c88',1.6);
      c.restore();
    }
    c.restore();
  }
  return c.canvas;
}

function cottage() {
  const c=layer(305,170);
  shape(c,'M36 155 L36 75 L92 33 L257 61 L257 154Z','#fff2c7');
  shape(c,'M93 45 L93 156 H252 L260 78Z','#efcc9b');
  for(const x of [51,119,216]){
    c.fillStyle='#775136';c.fillRect(x,96,25,33);
    c.fillStyle='#ffc174';c.fillRect(x+3,99,8,27);c.fillRect(x+14,99,8,27);
  }
  c.fillStyle='#805239';c.fillRect(163,91,35,67);c.fillStyle='#523426';c.fillRect(169,95,18,63);
  shape(c,'M5 91 L87 8 L212 13 Q262 64 298 76 L149 86 L88 28 L23 92Z','#435265');
  for(let i=0;i<22;i++)stroke(c,'M'+(92+i*5.6)+' 13 l60 66','#91a0a381',3);
  stroke(c,'M10 91 L88 17 L151 83 L294 78','#503f36',7);
  for(let i=0;i<110;i++){
    const x=12+(i*37)%282;if(x>145&&x<213)continue;
    oval(c,x,158+9*sin(i),10,7,['#486b3c','#8fa446','#5a8636'][i%3],i);
    if(i%4===0)oval(c,x,148+8*cos(i),3,3,'#fff3b4');
  }
  return c.canvas;
}

function harvest() {
  const c=layer(270,161);
  oval(c,137,98,121,34,'#845130');
  for(let i=0;i<18;i++){
    const x=43+i*61%181,y=44+(i*31)%68,r=i<5?29:i<12?16:22;
    c.save(); c.translate(x,y); c.scale(r/20,r/20);
    const g=c.createRadialGradient(-8,-11,1,0,2,24);
    g.addColorStop(0,i<5?'#ffd45d':i<12?'#ff7253':'#c88648');
    g.addColorStop(.65,i<5?'#f9801f':i<12?'#ca2926':'#874127');
    g.addColorStop(1,i<5?'#be3e17':i<12?'#a2172d':'#642e20');
    shape(c,i<12?'M0 -17 C34 -25 26 22 1 19 C-27 24 -32 -22 0 -17':'M-1 -24 C-6 -14 -27 -11 -20 13 Q-8 25 16 15 Q33 -3 -1 -24',g);
    if(i<12)shape(c,'M-13 -11 Q-12 -17 -4 -18 L-5 -23 L4 -18 L14 -19 L6 -14 L4 -9 L-3 -15','#597632');
    else oval(c,0,13,16,6,'#d39b5e');
    oval(c,-11,-7,3,5,'#ffffff75',.6); c.restore();
  }
  shape(c,'M14 97 Q138 133 258 97 L226 145 Q136 170 48 145Z','#b57138');
  for(let j=0;j<6;j++)stroke(c,'M'+(19+6*j)+' '+(107+7*j)+' q'+(118-6*j)+' 28 '+(236-12*j)+' 0','#e7b668',2.8);
  stroke(c,'M15 98 Q135 137 257 99','#f3c781',9);
  return c.canvas;
}

// 食指由右向左伸出，指尖在原点左方。树枝和掌心都在原文最后一行下方。
function hand(c:Pen) {
  const skin=c.createLinearGradient(0,1,0,82);
  skin.addColorStop(0,'#ffe0bb');skin.addColorStop(.49,'#f6bd98');skin.addColorStop(1,'#d87861');
  const path='M268 95 L173 40 Q135 19 95 24 L38 7 Q5 -2 -40 1 Q-61 7 -41 18 L34 34 L73 51 L33 42 Q8 38 -3 46 Q-8 54 12 57 L62 72 Q93 97 165 95 L237 154Z';
  shape(c,path,skin);stroke(c,path,'#bf6a5097',1.6);
  stroke(c,'M66 50 Q102 63 115 58 M103 35 Q132 43 139 68','#bf654873',2);
  shape(c,'M163 111 L202 43 Q289 65 370 130 V202 L236 166Z','#278583');
  stroke(c,'M177 114 L211 51','#d9f1d5',6);
}

function tit(c:Pen,t:number,flight:number) {
  // 两足先离枝，鸟翼绕肩关节拍动，降落后合在背上。尾羽有独立的俯仰。
  c.save();c.translate(-21,-34);c.rotate(.17*sin(3*t)-.45*flight);
  shape(c,'M0 -5 L-68 -28 L-64 -16 L-73 -16 L-5 8','#394a56');
  stroke(c,'M-65 -20 L-12 -2','#93b2bd',3); c.restore();
  for(const x of [-9,6]){
    c.save();c.translate(x,-18);c.rotate(.56*flight);
    stroke(c,'M4 -1 L0 17 L10 20 M0 17 L-6 20','#68483d',2.5);c.restore();
  }
  const g=c.createRadialGradient(7,-26,2,1,-36,35);
  g.addColorStop(0,'#ffe777');g.addColorStop(.78,'#e5b141');g.addColorStop(1,'#807f35');
  shape(c,'M35 -54 Q34 -10 -2 -14 Q-34 -20 -43 -50 Q-29 -69 18 -64Z',g);
  shape(c,'M34 -59 Q22 -44 18 -20 L10 -16 Q19 -42 13 -51Z','#223138');
  c.save();c.translate(20,-62);c.rotate(.10*sin(t*3)-.12);
  oval(c,0,0,24,23,'#202b34');
  shape(c,'M-22 2 Q-15 -16 15 3 Q11 20 -7 15 Q-17 13 -22 2','#fffee2');
  oval(c,7,-5,4.5,4.7,'#070f14');oval(c,8,-6,1.45,1.45,'#fff');
  shape(c,'M21 -4 L39 -1 L22 1','#413d35');
  c.translate(22,1);c.rotate(.27*Math.max(0,sin(t*15))*ease(.35,.89,sin(t*3.4)));
  shape(c,'M0 0 L16 -2 L1 4','#574133');c.restore();
  c.save();c.translate(0,-47);c.rotate(.16+.92*flight*(1+sin(39*t)));
  shape(c,'M8 -2 C-2 -28 -33 -17 -64 8 Q-19 16 -6 11 Q12 4 8 -2','#435766');
  stroke(c,'M-8 0 Q-23 -12 -49 4 M-9 5 Q-24 -5 -55 7','#92a8ae',2.8);
  stroke(c,'M-21 -13 Q-12 -5 -19 6','#ebf3de',4);
  c.restore();
}

export function createHillsidePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art,page:number) {
  canvas.width=1250;canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  const flowers=azaleas();
  if(page) return (_time:number,t:number,z:number)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,365);
    const a=ease(art.perch,art.bloom,z);
    c.save();c.translate(1051-76*z,250);c.scale(-.82,.55);c.rotate(.045*sin(.98*t));
    c.globalAlpha=.45+.55*a;c.drawImage(flowers,-114,0);c.restore();
    c.drawImage(flowers,-190-52*z,228+12*sin(t*.8),300,163);
  };
  const branch=pine(),house=cottage(),fruit=harvest(),leaves=canopy();
  const slope=layer(747,463);
  slope.drawImage(ink,0,463,747,463,0,0,747,463);
  const feather=slope.createLinearGradient(0,0,0,141);
  feather.addColorStop(0,'#fff0');feather.addColorStop(1,'#fff');
  slope.globalCompositeOperation='destination-in';
  slope.fillStyle=feather;slope.fillRect(0,0,747,463);
  const light=c.createLinearGradient(0,0,0,765);
  light.addColorStop(0,'#c6e5ef');light.addColorStop(.48,'#f2f9f6');light.addColorStop(1,'#fff');
  const sun=c.createRadialGradient(741,138,10,741,140,411);
  sun.addColorStop(0,'#ffffe6');sun.addColorStop(1,'#fffae000');
  return (_time:number,t:number,z:number)=>{
    const basket=ease(.065,art.fruit,z)*ease(art.woods,art.fruit+.045,z);
    const fly=ease(art.woods+.055,art.perch,z);
    const bloom=ease(art.perch+.028,art.bloom,z);
    const bird=ease(art.fruit+.07,art.woods,z)*(1-bloom);
    const sway=sin(t*.84);
    c.fillStyle='#fff';c.fillRect(0,0,1000,1413);
    c.fillStyle=light;c.fillRect(0,0,1000,1413);
    c.fillStyle=sun;c.fillRect(300,0,700,560);
    // 远山和坡地为原书两张照片。近坡露出时，原来的村舍从画面左侧退去。
    c.save();c.translate(1000,0);c.scale(-1,1);
    c.drawImage(ink,0,0,747,463,-90-120*z,696-49*z,1190+200*z,730+130*z);
    c.globalAlpha=bloom;
    c.drawImage(slope.canvas,-15-193*bloom,1041-51*bloom,1091+162*bloom,437);
    c.restore();
    const size=.62+.38*z;
    c.drawImage(house,598+458*ease(.02,.45,z),1320-size*170,305*size,170*size);
    const woods=ease(.19,art.woods,z);
    const cover=(.24+.76*woods)*(1-bloom);
    for(const side of [-1,1]){
      c.save();c.translate(side===1?0:1000,0);c.scale(side,1);
      c.globalAlpha=.29+.6*cover;
      c.translate(-269+132*cover+side*13,-118+72*cover+9*side);
      c.rotate(.03*sin(t*1.17+side));c.drawImage(leaves,0,0);
      c.restore();
    }
    if(bloom) {
      c.save();c.globalAlpha=bloom;
      c.translate(1077,124);c.rotate(.23+.025*sway);c.scale(-.91,.91);
      c.drawImage(flowers,0,-91);c.restore();
    }
    c.save();c.globalAlpha=woods*(1-bloom*.85);
    c.translate(1028+223*fly,1204+40*fly);c.scale(-1,.61);c.rotate(.015*sway);c.drawImage(branch,0,0);
    c.restore();
    if(basket){
      c.save();c.globalAlpha=basket;c.translate(630+53*cos(z*10),1330+95*(1-basket));c.scale(.94,.94);
      c.drawImage(fruit,-135,-161);c.restore();
    }
    if(bird){
      const onHand=ease(art.woods,art.perch-.035,z);
      const y=1289+94*(1-onHand)+sway*2;
      c.save();c.globalAlpha=bird;
      c.save();c.translate(584,y);hand(c);c.restore();
      const air=4*fly*(1-fly);
      const hop=Math.max(0,sin(4.25*t))**3*(1-fly);
      const sc=.73+.51*fly;
      c.translate(713-129*fly-68*air+10*hop,y*fly+(1278-13*hop)*(1-fly)-31*air);
      c.scale(-sc,sc);tit(c,t,air);c.restore();
    }
    if(bloom){
      c.save();c.globalAlpha=bloom;
      c.translate(1100-267*bloom,1266);c.rotate(.023*sway);c.scale(-1.04,.98);c.drawImage(flowers,-160,-95);
      for(let i=0;i<16;i++){
        const u=(i*.617+t*.115)%1;
        oval(c,(-137+i*143%776)+86*u+25*sin(t+i),-131+318*u,4.2,2+1.6*cos(i+t*4),'#fc698cba',i+t);
      }
      c.restore();
    }
  };
}
