/**
 * 《白鹅》沿用两幅纸片的毛边、墨线与食盆。步态在前，吃饭在后。水盆到最后才搬动，
 * 狗进院前要等鹅自己离开。读到第三页时仍让上一页饭罐和末句同窗。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, mix, paperWash, seed, shape, stroke, type Pen } from './scene-watercolor.ts';
import { softEdge } from './scene-edge.ts';
import { fowl, hound } from './goose-sketch.ts';

type Art=Extract<LandscapeDesign,{renderer:'goose'}>['art'];
const ink='#171a19';
const {sin,cos,PI,abs}=Math;
function yard(c:Pen) {
  for(let j=0;j<8;j++){
    const x=11+33*j,y=161+11*sin(19*j);
    stroke(c,'M'+(x-8)+' '+(y-58)+'l10 130','#c7ad85',12);
    stroke(c,'M'+(x-9)+' '+(y-54)+'l10 127','#7c674f',1.8);
  }
  stroke(c,'M-15 182L254 157','#9e835c',10);
  for(let j=0;j<58;j++){
    const x=658+126*seed(j+1), y=244+14*seed(j+29);
    leaf(c,x,y,20+43*seed(j+55),6+8*seed(j+91),-2.77+2.44*seed(j+18),['#456241','#7f8736','#333822'][j%3]);
  }
  dot(c,617,258,53,6,'#977446');
  for(let k=0;k<106;k++) {
    const x=seed(66+k)*770,y=262+26*seed(k+11);
    if(k%3)dot(c,x,y,2+12*seed(k+2),1.4,ink,-.06);
    else stroke(c,'M'+x+' '+y+'l-9 -13l9 7l4 -11',ink,2.8);
  }
}
function bowl(c:Pen,x:number,rice:number) {
  c.save();c.translate(x,273);
  shape(c,'M-45 -40Q-44 2 -24 2L28 3Q45 -14 44 -40Z','#965937',ink,4.8);
  stroke(c,'M-38 -15Q0 -9 38 -15','#e0ac6c',4);
  dot(c,0,-38,48,11,ink);
  if(rice>0) {
    c.save();c.beginPath();c.rect(-44,-70,88,38);c.clip();
    for(let j=0;j<78;j++) {
      const u=seed(j+5)*78-39;
      dot(c,u,-29-28*rice*(1-u*u/2400)*seed(j+7),4.7,3,j%4?'#fffef5':'#eadfc8',j);
    }
    c.restore();
  }
  c.restore();
}

function table(d:number,a:Art) {
  const e=(u:number,v:number)=>ease(u,v,d);
  const at=(u:number,v:number,h:number=.009)=>e(u-h,u)*(1-e(v,v+h));
  // 三次从饭罐到泥草。第一次说明顺序，第二次早归，第三次让狗吃完。
  const start=263;
  let x=start,dir=-1,peck=0,walk=0;
  const go=(u:number,v:number,from:number,to:number)=>{
    const f=e(u,v);
    walk=Math.max(walk,sin(PI*f));
    if(d>=u){x=mix(from,to,f);dir=to>from?1:-1}
  };
  go(.299,.375,start,330);go(.414,.47,330,587);go(.494,.53,587,start);
  go(.562,.574,start,330);go(.584,.6,330,587);go(.624,.636,587,268);
  go(.682,.705,268,330);go(.719,.73,330,587);go(.771,.798,587,start);
  go(.925,a.away,start,587);
  peck=at(a.meal,.292)+at(a.water-.007,.399)+at(a.bank-.004,.487)+at(.553,.557,.004)
    +at(.577,.58,.003)+at(.605,.617,.004)+at(.672,.675,.004)+at(.71,.713,.004)+at(.735,.761,.005)
    +at(a.returning,.802,.004)+at(.851,.86)+at(.911,.917,.004)+at(.98,.989);
  const bite=at(a.bite-.002,.649,.004);
  const rush=e(.601,.615)-e(.649,.662)+e(.731,.747)-e(.754,.773);
  const amount=e(a.dog-.042,a.dog-.028)*(1-e(.753,.771))+at(.868,.88,.008);
  const snatch=at(.616,.623,.004)+at(.747,a.empty+.006,.004);
  const water=mix(429,381,e(a.move-.013,.908));
  const food=1-.27*e(.283,.296)-.2*e(.551,.562)-.19*e(.614,.624)-.34*e(.746,.754)+e(.835,.852);
  return {x,dir,walk,peck,bite,amount,rush,snatch,water,food};
}

export function createGoosePainter(canvas:HTMLCanvasElement,inkSheet:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), paper=paperWash(1414,'#fffdf5','#fffefa','#fcf8eb');
  const tile=layer(800,358), food=layer(800,358), texture=grain(tile);
  const pond=cut(inkSheet,512,169,102,51,'M1 17Q9 -1 71 5L99 13L90 28L77 49L14 48Z');
  const trim=softEdge(800,358,[[0,0],[.12,1],[.82,1],[1,0]],[[0,0],[.12,1],[.9,1],[1,0]]);
  yard(food);
  return (_time:number,t:number,d:number,_hand:boolean,presence=1,foot=0)=>{
    c.drawImage(paper,0,0,1000,1414);
    if(!presence)return;
    c.globalAlpha=presence;
    const e=(u:number,v:number)=>ease(u,v,d);
    const feed=e(a.walk+.009,a.meal-.007), march=e(a.duck-.007,a.walk+.004);
    const call=sin(PI*e(.095,.128))+sin(PI*e(.633,.651))+sin(PI*e(.808,.835));
    tile.clearRect(0,0,800,358);
    if(feed<1){
      tile.save();tile.globalAlpha=1-feed;
      const show=e(.126,.14)*(1-e(.201,.219)), look=sin((d-.045)*252)*sin(PI*e(a.neck-.024,a.neck+.016));
      const duck=e(.136,.157), stride=e(.156,.208);
      if(show) {
        tile.save();tile.globalAlpha*=show;
        fowl(tile,274+374*duck,302,.83,1,duck*13,Math.min(1,2*sin(PI*duck)),.12,.6,0,t,true);
        tile.restore();
      }
      const g=mix(397,191+355*stride,show);
      fowl(tile,g,262-51*show,1.56-.41*show,d<a.duck-.018?-1:1,stride*6,
        Math.min(1,2*sin(PI*march)),.67*sin(PI*e(.22,.246)),look,call,t);
      tile.restore();
    }
    if(feed>0){
      const f=table(d,a);
      tile.save();tile.globalAlpha=feed;
      tile.drawImage(food.canvas,0,0);
      if(f.amount>0){
        tile.save(); tile.globalAlpha*=f.amount;
        const off=cos(22*t)*f.snatch;
        hound(tile,50+42*f.amount+143*f.rush,228+29*f.rush,7*f.rush,
          1-sin(PI*f.rush),f.snatch*(.93+.07*off));
        tile.restore();
      }
      const drink=f.peck>.3 && abs(f.x-330)<8;
      fowl(tile,f.x,254,1.07,f.dir,f.x/43,f.walk,Math.min(1,f.peck*(drink?.94:1)+.64*f.bite),
        .5*sin(2*t)*f.bite,call,t);
      tile.drawImage(pond,f.water-54,230,110,52);
      if(drink)dot(tile,f.water,249,17+5*sin(8*t),2,'#6c9ea5');
      bowl(tile,157,Math.max(0,f.food));tile.restore();
    }
    tile.fillStyle=texture;tile.fillRect(0,0,800,358);
    const pullBack=e(.121,.14), portrait=page===0 && pullBack<1;
    if(page===0||page===1) {
      // 裁取原纸的四周。中间不保留旧鹅的轮廓，纸边和署名仍贴着原书位置。
      c.save();
      const x=page?379:0, y=page?824:94, w=page?545:404, h=page?387:441;
      c.translate(x,y); c.scale(w/(page?378:290),h/(page?274:313));
      const outer=new Path2D();outer.rect(0,0,378,313);
      if(page)outer.rect(31,55,317,184);
      else outer.rect(44,36,211,244);
      c.save(); c.clip(outer,'evenodd');
      if(page)c.drawImage(inkSheet,290,0,378,274,0,0,378,274);
      else c.drawImage(inkSheet,0,0,290,313,0,0,290,313);
      c.restore();
      c.fillStyle=page?'#ede7d3':'#e6d9cf';
      if(page)c.fillRect(30,54,319,186);else c.fillRect(43,35,213,246);
      c.restore();
      if(portrait){
        const reveal=e(.019,.043);
        c.globalAlpha=presence*(1-reveal);
        c.drawImage(inkSheet,0,0,290,313,x,y,w,h);
        c.globalAlpha=presence*reveal;
        c.drawImage(tile.canvas,228*(1-pullBack),0,mix(339,800,pullBack),356,mix(70,46,pullBack),mix(164,190,pullBack),mix(271,315,pullBack),mix(330,194,pullBack));
        c.globalAlpha=presence;
        stroke(c,'M104 409l41 -6M228 410l53 8m-24 1l24 6',ink,3);
      }else{
        const left=page?395:46,top=page?864:190,width=page?504:315;
        c.drawImage(tile.canvas,left,top,width,page?298:194);
      }
    }
    trim.pen.clearRect(0,0,800,358);trim.pen.drawImage(tile.canvas,0,0);
    const edge=trim.finish();
    if(page===2)c.drawImage(edge,9,-12,338,125);
    else if(foot>0) {
      c.globalAlpha=presence*foot;
      if(page===0)c.drawImage(edge,387,1146,550,207);
      else c.drawImage(edge,53,-17,325,129);
    }
    c.globalAlpha=1;
  };
}
