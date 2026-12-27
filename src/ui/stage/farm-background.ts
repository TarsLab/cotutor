/**
 * 《乡下人家》从同一扇门转到屋后，又回到门前吃晚饭。原画的白墙和桥相对位置不动，
 * 近景随转身让开。春雨、夏晚、秋夜各留一段停顿。最后一页只用页眉，读完仍能看到生字栏。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, dot, grain, leaf, paperWash, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { softEdge } from './scene-edge.ts';
import { light } from './scene-margin.ts';
import { borderFlowers, mallard, poultry, trellis } from './farm-yard.ts';

type Art=Extract<LandscapeDesign,{renderer:'farm'}>['art'];
const {sin,cos,PI}=Math;

function grove(p:Pen,t:number,rise:number) {
  for(let j=0;j<12;j++) {
    const x=28+142*sin(j*1.12),y=484+37*seed(j);
    p.save();p.translate(x,y);p.rotate(.29*sin(j*39)+.016*sin(1.2*t+j));
    stroke(p,'M0 8L0 -593','#496b39',14); stroke(p,'M-2 7L-3 -593','#96ae58',6);
    for(let m=1;m<6;m++) {
      const h=-99*m;
      stroke(p,'M-8 '+h+'h17','#385738',4);
      stroke(p,'M-8 '+(h+3)+'h17','#c3ce86',2);
      if(m<3)continue;
      p.save();p.translate(0,h);p.scale((j+m)%2?1:-1,1);
      stroke(p,'M0 0q66 -69 115 -49','#4c7140',2.3);
      for(let i=0;i<7;i++)leaf(p,21+i*14,-18-32*sin(.27*i),73,15,(i%2?.91:-.64)+.24*sin(t+i+j),i%2?'#478157':'#729b49');
      p.restore();
    }
    p.restore();
  }
  for(let i=0;i<9;i++){
    const s=ease(.06*i,.43+.07*i,rise),h=s*(57+(i*79)%86);
    p.save();p.translate(30+39*i,516+26*sin(i*.7));p.rotate(.2*sin(i*37));
    dot(p,0,0,31,6,'#75523678');
    if(h>0){
      p.scale(.74+.61*s,h/121);
      shape(p,'M-19 0Q-18 -79 7 -122Q28 -50 19 1Z','#d5a54f','#745337',2);
      for(let j=0;j<4;j++) {
        p.save();p.translate(0,-21*j);p.scale((j%2?-1:1)*(1-.13*j),1);
        shape(p,'M-18 0Q-4 -23 19 -36L19 -1Q2 6 -18 0Z',j%2?'#947532':'#ab8637','#634a30',1.4);
        leaf(p,18,-32,24,10,-1.34,'#697635');p.restore();
      }
    }
    p.restore();
  }
}

function dinner(p:Pen,t:number,bring:number) {
  p.save();p.translate(420+189*bring,373+78*bring);
  dot(p,4,59,177,17,'#60463352');
  for(const [i,x] of [-108,-45,45,102].entries()){
    p.save();p.translate(x,i===0||i===3?-4:-26);p.scale(x>0?-1:1,1);
    stroke(p,'M-29 -22V66M-42 27L13 26V61','#644732',7);
    dot(p,-3,-27,23,42,['#885040','#4a7464','#8c5554','#465f76'][i]);
    dot(p,0,-76,20,22,'#e2a974'); dot(p,-5,-86,21,14,'#3f3830',-.3);
    dot(p,10,-78,2.1,2.1,'#312f27');
    stroke(p,'M-1 -46q24 23 38 11','#d6a179',10);
    stroke(p,'M9 -35l41 '+(5+14*sin(2*t+i)),'#543728',2);
    p.restore();
  }
  stroke(p,'M-67 -5V65M62 -4V67','#64382a',10);
  dot(p,0,2,112,22,'#76442d');dot(p,0,-7,112,24,'#d79b55');
  for(let i=-2;i<=2;i++) {
    const y=i%2?-12:-22,x=i*39;
    dot(p,x,y,19,8,'#f7e3bd');dot(p,x,y-4,14,6,i%2?'#739445':'#ffebc4');
    dot(p,x-7,y-5,4,4,'#be4e2e');
  }
  p.restore();
}

function river(p:Pen,t:number,d:number,bridge:number) {
  shape(p,'M-22 353Q202 397 472 353T1023 340L1026 663H-22Z',wash(p,312,567,'#679981','#88bdad','#83b4ac','#e1cc8b'));
  for(let i=0;i<50;i++){
    const x=seed(i)*1000,y=357+seed(i+1)*156;
    if(y>387||x>430)dot(p,x+11*sin(t+i),y,4+seed(i+10)*38,1.4,i%3?'#eaf4c4':'#578c7d');
  }
  p.save(); p.translate(95-166*bridge,340);
  shape(p,'M-115 62V-57Q105 -101 266 -58V62H199C199 -69 -29 -72 -29 62Z','#b9b08d','#857952',3);
  stroke(p,'M-89 -72Q91 -113 251 -74M-34 37Q-22 -118 211 37','#eddcb0',12);
  for(let j=-1;j<6;j++)stroke(p,'M'+(44*j)+' -89v43','#dfcfae',13);
  p.restore();
  for(const [j,x] of [888,642,733,497,370].entries()){
    const y=401+47*sin(j*2.29)+j*15;
    const dab=ease(.562+.007*j,.598+.005*j,d)-ease(.613+.002*j,.643+.002*j,d);
    ring(p,x,y,97,9,.35*t+j*.4,'#d6f3dc');
    p.save();p.translate(x-106*bridge,y+3*sin(2*t+j));p.scale(-1,1);
    mallard(p,0,0,.78+j*.066,dab,t,j%2===0);p.restore();
  }
}

function moonlight(p:Pen,t:number) {
  light(p,783,126,141,'#ffe8b299','#fffcd400');
  dot(p,783,126,41,41,'#fff7ca');
  for(let j=0;j<29;j++)dot(p,997*seed(j),51+112*seed(j+41),1.1+.63*cos(t+j),1.3,'#fffde1bc');
}

export function createFarmPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas),paper=paperWash(1414,'#fffefc','#f3fbfc','#fbf9e8');
  const frame=softEdge(1000,620,[[0,0],[.105,.07],[.192,1],[.859,1],[1,.18]]);
  const p=frame.pen, texture=grain(p);
  p.lineCap=p.lineJoin='round';
  const header=softEdge(1000,133,[[0,.84],[.53,.86],[.82,.075],[1,0]]);
  header.reserve(509,26,228,63,.17);
  return (_time:number,t:number,d:number,_hand:boolean,presence=1,foot=0,viewportTop=0)=>{
    c.drawImage(paper,0,0,1000,1414);
    if(!presence)return;
    const e=(u:number,v:number)=>ease(u,v,d);
    const back=e(.252,a.bamboo)-e(.623,.714), gate=e(.034,a.gourd)-e(.263,.34);
    const blue=e(.493,a.bridge)-e(.627,.701), bridge=e(.501,.632);
    const sunset=e(.654,a.dusk),fall=e(.83,a.moon), breeze=e(.726,.824);
    const shoot=e(.347,a.sprout), move=e(.407,.503), table=e(.653,a.meal)-e(.805,.882);
    p.fillStyle='#eef7ee';p.fillRect(0,0,1000,620);
    const sx=46+327*back-18*gate, sw=1009-154*gate-117*back;
    p.drawImage(ink,sx,488,sw,527,0,0,1000,571);
    p.fillStyle=wash(p,370,567,'#ece1a900','#ebe5b5','#adc07a');p.fillRect(0,370,1000,244);
    p.save();p.globalAlpha=sunset;
    p.fillStyle=wash(p,0,530,'#cd7767','#ffb171','#ffca734d','#89342559');
    p.fillRect(0,0,1000,600);
    light(p,828,153+62*breeze,148,'#fff8cbfe','#ffc88900');
    for(let j=0;j<5;j++)dot(p,791-149*j-34*breeze,132+51*sin(j*2.6),121,6+6*seed(j),'#ffdeb28f',.048);
    p.restore();
    if(blue>0) {
      p.save();p.globalAlpha=blue;river(p,t,d,bridge);p.restore();
    }
    const flowers=e(.159,a.flower)-e(.261,.326),green=e(.248,.336)-e(a.chicks,.557);
    if(green>0){
      p.save();p.globalAlpha=green;
      p.translate(-132+283*green-431*blue-164*move,0);grove(p,t,shoot);p.restore();
    }
    if(move>0&&d<a.bridge) {
      p.save();p.globalAlpha=e(.395,.443)*(1-blue);
      for(let i=0;i<6;i++) {
        const x=147+44*i+139*move;
        poultry(p,x,508+24*cos(i*2),.33+.084*sin(i*8),move*26+i,.91*ease(.36,1,sin(3*t+i)),false,true);
      }
      poultry(p,397+193*move,475,1.03,move*12,.91*ease(.2,1,sin(3*t)),false);
      const cock=e(.468,.511);p.globalAlpha*=e(.475,.493);
      poultry(p,772+134*cock,462,1.33,cock*11,0,true);
      p.restore();
    }
    if(table>0){p.save();p.globalAlpha=table;dinner(p,t,table);p.restore();}
    if(sunset>0&&fall<1){
      p.save();p.globalAlpha=sin(PI*breeze);
      for(let j=0;j<7;j++) {
        const x=862-619*breeze+43*j,y=134+28*sin(j*1.22)+7*j,m=12*sin(t*5+j);
        stroke(p,'M'+x+' '+y+'q11 '+(m-5)+' 21 4q12 '+(m-6)+' 22 -3','#483e37',2.5);
      }
      p.restore();
    }
    if(fall>0) {
      p.save();p.globalAlpha=fall;
      p.fillStyle=wash(p,0,590,'#1b3451','#24486ae3','#24436ab9','#192d49c9');
      p.fillRect(0,0,1000,620);moonlight(p,t);
      for(const [x,y] of [[186,340],[407,361],[690,329]]){
        light(p,x,y,44,'#fdb752a5','#ffc67b00');
        for(let i=0;i<3;i++)dot(p,x+9*i,y,3,9,'#ffd68d');
      }
      p.restore();
    }
    // 转去屋后时瓜架从眼前掠过。回来仍用同一组杆子和叶脉，秋夜加深叶影。
    const vine=1-e(.223,.311)+e(.673,.812);
    if(vine>0) {
      p.save();p.translate(-556*(1-vine)-53*gate-211*flowers-118*table-154*fall,5-32*fall);
      p.scale(.96+.15*gate+.551*fall,1.02+.53*fall);
      trellis(p,t,e(.021,.101),e(.089,a.gourd),fall);
      p.globalAlpha=fall;
      light(p,73,128,407,'#112544a3','#162e4f00');
      p.restore();
    }
    if(flowers>0){p.save();p.globalAlpha=flowers;p.translate(71+101*flowers,0);borderFlowers(p,t,e(.184,.253));p.restore();}
    p.fillStyle=texture;p.fillRect(0,0,1000,620);
    const view=frame.finish();
    c.globalAlpha=presence;
    // 读末页时横屏只能看见上一页最下方一截。把月下瓜架移到控件以下，保持纺织娘的大小。
    const below=page===1?Math.max(0,Math.min(261,viewportTop-817))*fall:0;
    if(page!==2)c.drawImage(view,0,762+below,1000,620);
    // 横屏读到页首时把画卷收在页眉。最后一页翻过去还会依次看见月亮、瓜叶和纺织娘。
    if((page===2||foot>0)) {
      const h=header.pen;h.clearRect(0,0,1000,133);
      if(page===2) {
        h.drawImage(view,66,103,934,187,0,-11,1000,157);
      } else {
        h.drawImage(view,0,97,1000,439,0,-4,1000,157);
      }
      c.globalAlpha=presence*(page===2?1:foot);c.drawImage(header.finish(),0,0);
    }
    c.globalAlpha=1;
  };
}
