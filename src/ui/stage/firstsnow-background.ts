/**
 * 《第一场雪》从同一排屋顶看天气变化。降雪、枯枝折断和晴后树上抖下的雪末各走自己的路。
 * 两页村庄接成一条岸，翻页时随课本把近枝交给外侧的页边，避开夹批。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'firstsnow'}>['art'];
const {sin,cos}=Math;

function bough(p:Pen,t:number,wind:number,load:number,snap:number,shake:number) {
  p.save();
  p.rotate(.05*sin(t*2)*wind+.09*load+.051*shake);
  const trunk='M-9 48Q75 86 123 65T270 41M35 68Q96 40 107 -7M154 54Q194 29 204 -16';
  stroke(p,trunk,'#505653',7);
  stroke(p,'M-7 52Q45 71 66 70','#655344',15);
  for(let j=0;j<13;j++) {
    const x=51+j*16, y=68-26*ease(80,214,x);
    p.save();p.translate(x,y);p.rotate(-.21-seed(j)*.19+.1*wind*cos(t*2+j));
    const twig='M0 0Q16 -21 36 -51M17 -21L13 -58M26 -38L54 -54';
    stroke(p,twig,'#594c3e',2.5);
    if(load>.01)stroke(p,twig,'#f9feff',load*3.3);
    p.restore();
  }
  if(load>.01) {
    stroke(p,'M0 40Q74 78 123 60T270 35','#bfd2da',load*14);
    for(let j=0;j<19;j++) dot(p,13+j*14,60-28*ease(81,216,j*14)-12*seed(j),16,(9+seed(j)*7)*load,'#f7fcfd',-.11);
  }
  p.translate(191,47);
  p.rotate(.23+load*.23+.71*snap);
  p.translate(9*snap,148*snap*snap);p.globalAlpha*=1-ease(.54,1,snap);
  const tip='M0 0Q48 26 108 13L151 27M39 13L61 45L84 47M72 17L126 -7M60 43L73 64';
  stroke(p,tip,'#4f4943',3.4);
  if(load>.01)stroke(p,'M2 -3Q48 17 109 9L144 20','#f6fcfc',load*16);
  p.restore();
}

function silver(p:Pen,t:number,load:number,gust:number,throwSnow:number) {
  const arch='M-9 -4Q69 -49 211 -18M53 -24Q103 -54 138 -75';
  stroke(p,arch,'#52616a',8);
  if(load>.01)stroke(p,'M-9 -13Q69 -54 206 -22','#ecf7ff',10*load);
  for(let i=0;i<11;i++){
    p.save();p.translate(-8+19*i,-9-19*sin(i*.259));p.scale(.92,.89+seed(i+50)*.38);
    const bend=22*sin(i*4)+11*sin(i+t*.94)+gust*(28+16*sin(i+t*3));
    const h=138+128*seed(i+3);
    const vine='M0 0 Q'+(19*sin(i)+bend*.17)+' '+h*.44+' '+bend+' '+h;
    stroke(p,vine,'#617179',2.7);
    if(load>.01) {
      stroke(p,vine,'#82adc7',(14+seed(i)*5)*load);
      stroke(p,vine,'#f6fcff',(6+seed(i)*8)*load);
      for(let j=0;j<9;j++) {
        const u=.08+.9*seed(i*61+j+13);
        const x=2*(1-u)*u*(19*sin(i)+bend*.17)+u*u*bend;
        dot(p,x-2,u*h,1.5+1.2*load,4*load,'#fff');
      }
    }
    p.restore();
  }
  if(throwSnow>0) {
    for(let j=0;j<133;j++){
      const f=seed(j*4+8),u=throwSnow*(.59+.65*f),x=157*seed(j)+u*(85+182*seed(j+2));
      const y=205*seed(j*19)+u*u*291-97*u;
      dot(p,x,y,1+4*f,1+4*f,j%2?'#eefbff':'#fff');
    }
  }
}

// 雪团的下缘露出松针。树枝受力下弯，掉雪后稍微抬头。
function fir(p:Pen,t:number,load:number,wind:number) {
  p.save();p.rotate(.087*load+.072*wind*sin(t*2.6));
  stroke(p,'M-17 55Q71 92 151 16L205 -15','#5d5045',12);
  for(let j=0;j<7;j++){
    const x=j*29,y=66-76*(j/6)**2;
    p.save();p.translate(x,y);p.rotate(-.15*j);
    for(let i=0;i<33;i++){
      const a=-.52+seed(i+j*6)*1.8,h=24+42*seed(i*8+j);
      stroke(p,'M0 0l'+h*cos(a)+' '+h*sin(a),i%2?'#335d53':'#496851',2.4);
    }
    if(load>.01){
      dot(p,7,-6,29,20*load,'#c1d3de');
      dot(p,7,-12,27,(23+seed(j+8)*8)*load,'#eff9ff');
      dot(p,9,-13-11*load,23,15*load,'#fff');
    }
    p.restore();
  }
  p.restore();
}

function weather(p:Pen,t:number,snow:number,rain:number,breeze:number) {
  if(rain>0) {
    p.save();p.globalAlpha=rain*.54;p.beginPath();
    for(let j=0;j<84;j++){
      const x=997*seed(4*j),y=(seed(j+47)*1421+t*342)%1421;
      p.moveTo(x,y);p.lineTo(x-3,y+19);
    }
    p.strokeStyle='#778b98';p.lineWidth=1.2;p.stroke();p.restore();
  }
  if(snow<=0)return;
  p.save();p.globalAlpha=snow;
  for(let j=0;j<255;j++){
    const k=seed(j*23),phase=t*(39+56*k);
    const y=(1454*seed(j*7)+phase)%1454-14;
    const x=(seed(j+120)*1000+36*sin(phase*.014+j)+17+21*breeze*cos(phase*.016))%1046;
    const r=.97+4*k*k;
    dot(p,x,y+.8,r+.53,r+.43,'#a7b9cf70');
    dot(p,x,y-.76,r,r*.93,'#fff');
  }
  p.restore();
}

function bow(p:Pen) {
  const colors=['#c97979','#e7a85a','#e5d069','#8abc82','#93c2cb','#8fa3cd','#a99ac8'];
  for(const [i,color] of colors.entries()){
    p.strokeStyle=color;p.lineWidth=5.6;p.beginPath();
    p.arc(366,358,315-5.2*i,-2.8,-.31);p.stroke();
  }
}

export function createFirstsnowPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas),edge=softEdge(800,1129,
    [[0,1],[.14,.97],[.45,.81],[.69,.84],[.89,.99],[1,.94]]);
  // 书页本身只染一层浅蓝，不用白色圆斑托字。暗色仅在外沿、页眉及林间渐深。
  const p=edge.pen;p.scale(.8,.8);p.lineJoin=p.lineCap='round';
  const bank=layer(1492,184);bank.drawImage(ink,0,873,1492,184,0,0,1492,184);
  const soil=layer(1492,184);soil.drawImage(bank.canvas,0,0);
  soil.globalCompositeOperation='multiply';soil.fillStyle=wash(soil,9,173,'#fff','#c9cab7','#9d9975','#a3ac91');
  soil.fillRect(0,0,1492,184);
  // 第一场雪以前还能看见深色的瓦。屋脊的位置和插图相同。
  for(const [x,y,w] of [[161,125,53],[211,124,48],[291,131,74],[348,131,40]]){
    shape(soil,'M'+x+' '+y+'l6 -8h'+w+'l10 8Z','#676657');
  }
  for(const b of [bank,soil]){
    b.globalCompositeOperation='destination-in';
    b.fillStyle=wash(b,0,53,'#0000','#0007','#000');
    b.fillRect(0,0,1492,184);
  }
  const dusk=p.createLinearGradient(0,0,1000,0);
  for(const [x,v] of (page?[[0,.54],[.15,.085],[.63,.12],[.77,.21],[1,.92]] :
    [[0,1],[.18,.59],[.29,.11],[.61,.074],[.86,.15],[.99,.78]]))dusk.addColorStop(x,'rgba(24,48,78,'+v+')');
  const dust=grain(p);
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,short=0,top=0)=>{
    const e=(lo:number,hi:number)=>ease(lo,hi,d),gale=e(.098,a.gale)*(1-e(a.gale,a.calm));
    const dark=e(.258,a.night)*(1-e(.426,a.sun)),day=e(.429,a.sun);
    const load=e(a.calm,.42),snap=e(a.crack-.01,a.crack+.013);
    const blow=e(a.pine,a.gust)*(1-e(a.gust,a.spray));
    const powder=e(a.gust-.006,a.spray+.02),field=e(.86,a.corn);
    const flurry=e(a.calm,a.flakes)*(1-e(.429,a.sun));
    const warm=e(.01,.07)*(1-e(.072,.124)), cold=e(.067,.12)*(1-e(.32,.48));
    c.fillStyle='#fff';c.fillRect(0,0,1000,1415);
    p.fillStyle=wash(p,0,1408,'#c9e2ef','#f0f7f7','#f6f9fc','#d3e2ec');p.fillRect(0,0,1000,1415);
    p.save();p.globalAlpha=.25*warm;p.fillStyle='#fbe8a2';p.fillRect(0,0,1000,1415);
    p.globalAlpha=.34*cold;p.fillStyle=wash(p,0,1119,'#6e7b89','#8698ad','#e6e7e8');p.fillRect(0,0,1000,1415);p.restore();
    // 双页村庄沿岸展开。先抬头，积雪之后视线下落到屋脊，再转到屋后空田。
    const bankX=14+69*d+231*field+page*(345+421*(1-presence));
    const bankY=1415;
    const k=1.43+.13*e(.03,.35)-.1*field;
    const village=(y:number,x:number,scale:number)=>{
      p.save();p.translate(-x,y);p.scale(scale,scale);
      const opacity=p.globalAlpha;
      p.drawImage(soil.canvas,0,0);
      p.globalAlpha=opacity*e(.241,.431);p.drawImage(bank.canvas,0,0);
      p.restore();
    };
    village(bankY-k*184+page*12,bankX,k);
    if(short>.001){
      p.save();p.globalAlpha=short*.39;
      village(18,bankX*.56,1.11);
      p.restore();
    }
    if(field>0){
      p.save();p.globalAlpha=field;
      shape(p,'M0 1332Q223 1264 712 1332Q929 1336 1000 1284V1414H0Z','#fbffff');
      for(let j=-4;j<7;j++){
        const x=490+94*j;
        stroke(p,'M'+x+' 1324l'+(j*35)+' 93','#cbdce9',6);
        stroke(p,'M'+(x-11)+' 1326l'+(j*35)+' 93','#e2ebf1',3);
      }
      p.restore();
    }
    p.save();p.globalAlpha=dark;
    p.fillStyle=wash(p,0,1414,'#476480','#bfcfdf','#dce6ed','#9cb4ca');p.globalAlpha=dark*.55;
    p.fillRect(0,0,1000,1414);
    p.globalAlpha=dark*.9;p.fillStyle=dusk;p.fillRect(0,0,1000,1414);
    p.fillStyle=wash(p,0,1414,'#12335472','#2f527200','#23446800','#3e5b7a59');p.fillRect(0,0,1000,1414);
    if(dark>.28) {
      p.globalAlpha=dark;
      for(let j=0;j<3;j++)dot(p,(194+76*j)*k-bankX,1415-52*k,5,3,'#fddc9d');
    }
    p.restore();
    // 旁批和页脚落在窄边内。垂直改变天空亮度，让注释与整行纸色连在一起。
    if(dark+cold>0){
      p.save();
      const start=page?38:149, end=page?646:424;
      p.globalAlpha=Math.min(.74,dark*.71+cold*.17);
      p.fillStyle=wash(p,start,end,'#d4e3ec00','#e2ecf3cd','#e2ecf3cd','#d4e3ec00');
      p.fillRect(0,start,1000,end-start);
      p.fillStyle=wash(p,1130,1414,'#dce6f000','#d9e7f6a3','#dde6f5ea');
      p.fillRect(0,1130,1000,284);
      p.restore();
    }
    const light=e(a.spray-.026,a.bow)*(1-e(a.bow,.826));
    p.save();p.globalAlpha=day*(1-field*.82)*(1-.5*short);
    p.drawImage(ink,page*746,0,746,398,-11-43*d,-24,1070,501);
    const sunX=page?141:820;
    dot(p,sunX,122,60,60,'#fff3c044');dot(p,sunX,122,42,42,'#fffad9');
    p.restore();
    p.save();p.globalAlpha=presence;
    if(page){p.translate(1000,0);p.scale(-1,1);}
    // 风停再落雪。折断后留一截枝梢，清早才把身边的柳条和松枝带近。
    const y=page?23:87+Math.min(630,Math.max(0,top));
    p.save();p.translate(0,y);p.scale(page?.91:.88,.97);
    bough(p,t,gale,load,snap,blow*cos(t*4));p.restore();
    const place=page?626:Math.max(509,Math.min(796,top+194));
    const near=e(.494,a.willow)*(1-field*.82);
    p.save();p.translate(-75+73*near,place);if(page)p.scale(.83,.51);
    silver(p,t,load*(1-powder*.86),gale+blow,powder<1?powder:0);p.restore();
    p.save();p.translate(-51+54*e(a.willow,a.pine),place+(page?113:279));
    fir(p,t,load*(1-powder*.73),gale+blow);p.restore();
    p.restore();
    if(light>0) {
      p.save();p.globalAlpha=light*.44;p.translate(page?231:-46,page?-19:Math.max(0,top+60));bow(p);p.restore();
    }
    weather(p,t,flurry,e(.242,.25)*(1-e(.25,.254)),blow);
    p.fillStyle=dust;p.fillRect(0,0,1000,1415);
    c.drawImage(edge.finish(),0,0,1000,1414);
  };
}
