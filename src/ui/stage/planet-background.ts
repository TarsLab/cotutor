/**
 * 《只有一个地球》跟读底画。沿课本云层升高，用同一颗球的大小表达退远。
 * 这是观察远近的示意，不用球径表示宇宙距离。到地面才画岩层、水和林地。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, leaf, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { ripples } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'planet'}>['art'];
const { sin, cos, PI, pow } = Math;

// 洋面、岸线、云和大气分开。云的亮处取自本课第二页的无字照片。
function orb(ink:HTMLImageElement){
  const p=layer(512,512),air=layer(512,512);
  const cloud=cut(ink,746,8,746,418),q=cloud.getContext('2d')!;
  const data=q.getImageData(0,0,746,418);
  for(let i=0;i<data.data.length;i+=4){
    const v=data.data[i];
    data.data[i+3]*=ease(127,236,v)*.95;
    data.data[i]=data.data[i+1]=data.data[i+2]=255;
  }
  q.putImageData(data,0,0);
  const ocean=p.createRadialGradient(159,133,33,248,251,280);
  for(const [j,col] of ['#69c7dc','#2884ba','#0c4d94','#0c336b','#061530'].entries())ocean.addColorStop(j/4,col);
  dot(p,256,256,248,248,ocean);
  p.beginPath();p.arc(256,256,248,0,PI*2);p.clip();
  // 在球面上投影简化的海岸，不画国家边界。
  function land(path:number[][],fill:string|CanvasGradient){
    p.beginPath();
    const lat0=12*PI/180;
    for(const [lng,lat] of path){
      const a=(lng-118)*PI/180,b=lat*PI/180;
      const x=256+248*cos(b)*sin(a),y=256-248*(cos(lat0)*sin(b)-sin(lat0)*cos(b)*cos(a));
      p.lineTo(x,y);
    }
    p.closePath();p.strokeStyle='#9ee7c1a1';p.lineWidth=3;p.stroke();
    p.fillStyle=fill;p.fill();
  }
  const green=wash(p,15,356,'#e0e9e1','#688878','#aea273','#67875b','#3d7a68','#44856d');
  land([[49,64],[67,73],[88,74],[98,78],[110,73],[130,70],[142,73],[164,69],[181,68],[190,65],[164,60],[160,56],[157,51],[156,58],[145,59],[135,55],[140,49],[138,45],[131,42],[127,40],[129,35],[126,35],[124,39],[120,40],[118,39],[121,37],[119,34],[122,31],[119,25],[116,23],[109,21],[108,18],[105,19],[109,13],[106,10],[101,13],[100,6],[104,2],[100,5],[96,16],[90,23],[86,20],[80,14],[78,8],[73,16],[72,21],[65,25],[58,25],[57,28],[45,30],[54,46]],green);
  land([[113,-22],[114,-27],[115,-34],[120,-34],[130,-31],[135,-35],[140,-36],[145,-39],[150,-37],[153,-28],[151,-23],[145,-17],[143,-11],[141,-16],[137,-17],[136,-13],[131,-12],[128,-15],[124,-14],[122,-18],[116,-20]],wash(p,296,446,'#8da476','#c3956d','#91765a','#5d855e'));
  for(const path of [
    [[129,32],[134,35],[139,38],[141,43],[145,44],[142,39],[139,35],[135,33],[131,31]],
    [[120,25],[122,25],[121,21]],[[120,18],[123,16],[122,13],[126,9],[125,6],[122,10]],
    [[109,3],[116,7],[119,5],[117,-4],[111,-3]],
    [[95,5],[100,4],[106,-5],[114,-8],[106,-7],[99,-2]],
    [[131,-1],[139,-3],[145,-5],[151,-10],[141,-8],[135,-4]],
    [[143,50],[145,48],[143,46]],[[79,9],[82,8],[81,5]],[[120,1],[124,1],[123,-4],[120,-6]],
  ])land(path,'#648a69');
  const g=air.createRadialGradient(161,132,118,215,210,316);
  g.addColorStop(0,'#daffff1d');g.addColorStop(.53,'#0d40900a');g.addColorStop(.92,'#0016388f');g.addColorStop(1,'#031332d4');
  dot(air,256,256,248,248,g);
  return (c:Pen,t:number,r:number,veil:number)=>{
    c.save();c.scale(r/248,r/248);
    const halo=c.createRadialGradient(0,0,242,0,0,270+8*veil);
    halo.addColorStop(0,'#e0fbff');halo.addColorStop(.22,'#65dcffbb');halo.addColorStop(1,'#53a6e000');
    dot(c,0,0,278,278,halo);c.drawImage(p.canvas,-256,-256);
    c.beginPath();c.arc(0,0,248,0,tau);c.clip();
    c.save();c.rotate(.14*sin(t*.053)+.18*veil);
    c.globalAlpha*=.91;c.drawImage(cloud,-449+92*sin(t*.046),-255,955,520);
    c.restore();c.drawImage(air.canvas,-256,-256);
    const limb=c.createRadialGradient(0,0,210,0,0,248);
    limb.addColorStop(0,'#95ecff00');limb.addColorStop(.78,'#96dbff42');limb.addColorStop(1,'#e4feffec');
    dot(c,0,0,248,248,limb);c.restore();
  };
}

const tau=PI*2;
function landscape(){
  const q=layer(1000,340);
  shape(q,'M0 77Q184 34 391 111Q561 181 1000 63V396H0Z',wash(q,50,329,'#837355','#cc9566','#836449','#49383a'));
  for(let j=0;j<29;j++){
    q.save();q.translate(0,10+8*j);
    stroke(q,'M-23 89Q198 44 400 120T1041 56',j%2?'#583a3237':'#e3bd8485',3+6*seed(j));q.restore();
  }
  for(let j=0;j<581;j++){
    const x=seed(j)*1010,y=seed(j+81)*163+160;
    dot(q,x,y,7*seed(j+22)+1,3.4*seed(j+23)+1,j%5?'#38292b50':'#f0d1a26e',sin(j));
  }
  for(let j=0;j<31;j++){
    const x=46+439*seed(j+26),y=144+67*seed(j+51)+.15*x;
    dot(q,x,y,21,10,'#565050',.45);
    dot(q,x-3,y-3,14,7,j%2?'#eac679':'#c29459',.45);
  }
  return q.canvas;
}
function trees(){
  const p=layer(740,209);
  for(let j=0;j<73;j++){
    const x=38+651*seed(8*j+71),y=113+48*seed(j+1),h=38+76*seed(j+92);
    stroke(p,'M'+x+' '+y+'v-'+h,'#4f5036',4);
    for(let n=0;n<18;n++){
      const v=n/18;
      leaf(p,x,y-h+v*h*.85,(34*v+3)*h/88,12+11*v,n%2?.59:PI-.55,n%3?'#176652':'#649553');
    }
  }
  shape(p,'M0 152Q313 104 737 158V184H0Z','#779957');
  return p.canvas;
}

export function createPlanetPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c),earth=orb(ink),ground=landscape(),forest=trees();
  const top=softEdge(1000,460,
    i?[[0,1],[.19,1],[.45,.72],[.83,.28],[1,0]]:[[0,1],[.37,1],[.58,.23],[1,0]],
    i?[[0,1],[.057,.91],[.162,.36],[.312,.17],[.811,.13],[1,.25]]:[[0,.21],[.42,.19],[.584,.28],[.647,.44],[.766,.94],[.94,1],[1,1]]);
  const bottom=i?null:softEdge(1000,465,[[0,0],[.43,.22],[.592,.28],[.68,.94],[.95,1],[1,0]]);
  bottom?.reserve(321,312,505,87,.16,.63);
  const sky=layer(1000,458);
  return (_read:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const lift=ease(0,a.cloud,d),round=ease(a.cloud,a.full,d),veil=ease(a.full,a.veil,d);
    const retreat=ease(a.veil,a.retreat,d),small=ease(a.retreat,a.mote,d),near=ease(a.mote,a.orbit,d);
    const land=ease(a.orbit,a.stone,d),slab=ease(a.stone,a.strata,d);
    const woods=ease(a.strata,a.living,d),less=ease(a.living,a.thin,d);
    const away=ease(a.thin,a.vast,d),out=ease(a.vast,a.reach,d),seek=ease(a.reach,a.wait,d);
    const home=ease(a.wait,a.return,d),care=ease(a.return,a.fragile,d),careful=ease(a.fragile,a.garden,d),end=ease(a.garden,a.end,d);
    const surface=land*(1-away)+careful;
    const x=i?77+9*seek-14*home:835-28*lift+31*small-123*near+142*away-79*seek+29*home;
    const wind=7*sin(.26*t),y=i?96+19*seek-7*home:135+18*retreat+17*care-26*end;
    const r=185-64*round+12*veil-65*retreat-57*small+82*near+91*land-151*away-25*out+21*seek+91*home+12*care;
    sky.fillStyle=wash(sky,0,425,'#0a162d','#103e66','#2c7091','#bcdadd');sky.fillRect(0,0,1000,458);
    for(let j=0;j<194;j++){
      const s=.44+2*pow(seed(j+57),5);
      sky.globalAlpha=.37+.24*sin(.71*t+j);
      dot(sky,(1140*seed(j)+132+15*small-33*away-51*home)%1140,366*seed(7*j+3),s,s,'#ebf5ff');
    }
    sky.globalAlpha=1;
    if(round<1){
      sky.save();sky.globalAlpha=1-round;
      sky.drawImage(ink,0,0,746,618,-.8*lift*105,-47+31*lift,1211,812);
      sky.restore();
    }
    if(round>0){
      sky.save();sky.globalAlpha=round*(1-land*(1-away));
      sky.translate(x,y);earth(sky,t,i?Math.min(58,r*.6):r,veil);sky.restore();
    }
    if(surface>0){
      sky.save();sky.globalAlpha=surface;
      sky.fillStyle=wash(sky,0,295,'#77b1cd','#dbede5','#faeac7');sky.fillRect(0,0,1000,458);
      sky.save();sky.globalAlpha=.63;
      sky.drawImage(ink,746,0,746,569,-105+wind,0,1233,311);sky.restore();
      const drift=312+131*slab+67*woods+36*less-113*end;
      sky.drawImage(ground,-513+drift,83+63*woods,1530,346);
      const alive=woods*(1-less*.57)+careful*.57;
      sky.save();sky.globalAlpha=alive;
      sky.drawImage(forest,-217+drift,55,941,177);
      sky.fillStyle=wash(sky,218,366,'#84c4c7','#3786a5','#214b61');sky.fillRect(0,218,1000,248);
      ripples(sky,t,1000,222,143,101,'#edf5e7b4','#20665c5b');sky.restore();sky.restore();
    }
    const u=top.pen;u.clearRect(0,0,1000,460);u.drawImage(sky.canvas,0,0);
    c.drawImage(top.finish(),0,0);
    if(bottom){
      const q=bottom.pen;q.clearRect(0,0,1000,465);
      if(surface>0||foot>.01){
        q.save();q.globalAlpha=Math.max(foot,.89*surface);
        q.drawImage(sky.canvas,0,94+66*(1-surface));q.restore();
      }
      q.save();q.globalAlpha=(1-foot)*(1-surface)*(.28+.38*presence);
      q.drawImage(ink,746,68,746,470,0,12,1000,479);q.restore();
      c.drawImage(bottom.finish(),0,941);
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,i?460:1376);
  };
}
