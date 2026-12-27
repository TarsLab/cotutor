/**
 * 《琥珀》把原图的松干、海滩和课文末行连起来。树脂被埋时从水下看泥沙逐层覆盖，
 * 退水后才在沙滩上看见它。第三页的观察点在生字栏上方，和课后题分开。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, mix, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light, margin } from './scene-margin.ts';
import { softEdge } from './scene-edge.ts';
import { resin } from './amber-resin.ts';

type Art=Extract<LandscapeDesign,{renderer:'amber'}>['art'];
const { sin, cos }=Math;

function woods(ink:HTMLImageElement) {
  const back=layer(909,366), trunk=layer(480,471);
  back.fillStyle=wash(back,0,353,'#ededa2','#7b9a56','#b9b870'); back.fillRect(0,0,909,366);
  back.drawImage(ink,736,0,708,143,0,0,912,414);
  for(let i=0;i<36;i++) {
    const x=seed(i+33)*909;
    stroke(back,'M'+x+' -13l'+(seed(i)-.62)*41+' 390',i%2?'#30544237':'#5e483027',3+19*seed(i));
  }
  for(let i=0;i<256;i++){
    const x=seed(i*34)*951, y=seed(i+735)*360, r=6+32*seed(i);
    dot(back,x,y,r,r,i%5?'#5c89342d':'#fbf5a140');
  }
  trunk.save();
  trunk.clip(new Path2D('M129 -21L472 -11L376 464L11 473Z'));
  trunk.fillStyle=wash(trunk,0,471,'#b67d46','#7b4927','#452c21'); trunk.fillRect(0,0,480,471);
  for(let j=0;j<253;j++) {
    const x=475*seed(7*j), y=531*seed(j+74)-81, h=26+174*seed(9*j);
    const w=4+24*seed(j+23);
    shape(trunk,'M'+x+' '+y+'l'+(-.18*h)+' '+(.6*h)+'l'+(-w)+' '+(.4*h)+'l'+(-.19*w)+' '+(-h*.48)+'Z',
      ['#d09d5a61','#2f19175b','#3b423464','#b06c4d6a'][j%4]);
    stroke(trunk,'M'+x+' '+y+'l'+(-.12*h)+' '+h*.48,'#ffd8814a',1.25);
  }
  trunk.globalAlpha=.33;
  trunk.drawImage(ink,69,0,154,128,0,0,480,465);
  trunk.restore();
  light(trunk,242,138,206,'#ffc26396','#ffe87800');
  return (c:Pen,t:number,d:number,wide:number)=>{
    const approach=ease(.034,.175,d);
    c.drawImage(back.canvas,-31-121*approach,0);
    const k=.78+.31*approach-.61*wide;
    for(let i=-1;i<=1;i++) {
      const x=366+i*(587-328*wide);
      c.drawImage(trunk.canvas,x-245*k+(1-approach)*169,-54,480*k,476);
    }
    light(c,635-44*approach,41,249,'#fff9bdb6','#ffe48100');
    for(let i=0;i<57;i++) {
      const y=365*seed(i+300), x=(seed(i)+.009*t)%1;
      dot(c,x*722,y+8*sin(t*.74+i),1.7,1.9,'#fff5ad7b');
    }
  };
}

function sand(c:Pen,y:number,t:number,tone:string,id:number) {
  const top=(x:number) => y+8*sin(x*.021+id)+4*cos(x*.038+id*3)+t+2*seed(x);
  const p=new Path2D(); p.moveTo(-4,374);
  for(let x=-4;x<=734;x+=7) p.lineTo(x,top(x));
  p.lineTo(741,374); shape(c,p,tone);
  for(let j=0;j<80;j++) {
    const x=727*seed(53*j+id);
    dot(c,x,top(x)+4+seed(j*19)*31,1+seed(j)*4.3,.6+j%3*.55,j%4?'#64392d44':'#fff4b968');
  }
}

function coast(c:Pen,t:number,bury:number,free:number,tide:number) {
  const trans=ease(.14,1,free);
  const h=mix(390,-25,tide)+144*trans;
  const surface=new Path2D();
  surface.moveTo(0,381);
  for(let x=0;x<=745;x+=6) surface.lineTo(x,h+7*sin(x*.037+2*t)+3*cos(x*.063+t));
  surface.lineTo(745,381); surface.closePath();
  c.save(); c.clip(surface);
  c.globalAlpha=.72+.28*bury;
  c.fillStyle=wash(c,h,361,'#75c2c3','#457d85','#244357');
  c.fillRect(0,h-19,744,411-h);
  for(let i=0;i<83;i++){
    const x=728*seed(13*i)+8*sin(i+1.8*t);
    dot(c,x,h+4+165*seed(i+18),4+27*seed(i),1.2,'#eefede72');
  }
  for(let i=0;i<11;i++) {
    const x=i*89+11*sin(i+t*.32);
    shape(c,'M'+x+' '+h+'h27l-141 385h-89Z','#fefbd719');
  }
  c.restore(); stroke(c,surface,'#d6fcf3',3.4);
  const beach=360-bury*42-free*114;
  sand(c,beach,0,free>.2?'#f2d48f':'#be9776',1);
  if(free>.09) {
    c.save(); c.globalAlpha=free;
    stroke(c,'M-4 177Q79 222 205 180T397 183Q530 223 741 161','#fff7d5b8',6);
    for(let i=0;i<170;i++) dot(c,729*seed(i+23),217+145*seed(i),2.7,1.4,'#9b784696');
    c.restore();
  }
}

function sediment() {
  const bed=layer(733,274);
  for(let i=0;i<6;i++) sand(bed,10+42*i,0,['#c49c68','#936650','#caa676','#896453','#70523c','#af7859'][i],i);
  return bed.canvas;
}

export function createAmberPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas), forest=woods(ink), bed=sediment();
  const paper=paperWash(1414,'#fffadc','#fffdf4','#fefbf1','#fff7e0');
  const water=paperWash(1414,'#9cc8d4','#e8f4eb','#ecf7f4','#9cd3cd');
  const pine=cut(ink,0,0,727,1016), shore=cut(ink,727,0,727,1016);
  // 原树上已经画了两只虫。把它们所在的弯道留给同一棵树的近景，避免滴落后又露出第二对。
  const tree=pine.getContext('2d')!;
  tree.save();
  tree.clip(new Path2D('M1 134L85 119L167 123L135 148L120 180L93 199L61 274L3 267Z'));
  tree.drawImage(ink,13,234,48,104,0,114,145,156); tree.restore();
  tree.save(); tree.beginPath(); tree.ellipse(36,377,15,33,.17,0,Math.PI*2); tree.clip();
  tree.drawImage(ink,16,271,36,84,17,342,36,84); tree.restore();
  const view=layer(730,366), tex=grain(view), close=margin(691,421,.634);
  const beach=softEdge(727,201,[[0,0],[.16,1],[1,1]]);
  beach.pen.drawImage(shore,0,815,727,201,0,0,727,201);
  const sweep=softEdge(730,366,[[0,1],[.56,1],[.82,.72],[1,0]]);
  const tide=softEdge(730,366,[[0,0],[.27,1],[.9,1],[1,1]]);
  const beachEdge=beach.finish();
  const picture=(x:number,y:number,w:number,h:number,amount:number,magnify:number)=>{
    if(amount<=0) return;
    const m=close.pen;
    const frame=730-magnify*351;
    m.drawImage(view.canvas,365-frame/2,180-frame*.244,frame,frame*.492,0,0,691,421);
    c.globalAlpha=amount;
    c.drawImage(close.finish(),x-w/2,y-h/2,w,h); c.globalAlpha=1;
  };
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0) => {
    const flood=ease(a.flood-.004,a.flood+.066,d), bury=ease(a.flood+.052,a.bury,d);
    const sand=ease(a.bury-.026,a.bury+.026,d), free=ease(a.shore-.052,a.shore,d);
    const shoreward=ease(a.shore-.04,a.shore,d);
    const wet=flood*(1-shoreward);
    const land=ease(.03,.168,d)*(1-flood);
    c.drawImage(paper,0,0,1000,1414);
    if(wet>0) { c.globalAlpha=wet; c.drawImage(water,0,0,1000,1414); c.globalAlpha=1; }
    if(page===0) {
      c.globalAlpha=1-.93*flood; c.drawImage(pine,-5-11*land,0,1016+14*land,1413); c.globalAlpha=1;
    }
    if(page===1 && free>0) {
      c.globalAlpha=free;
      c.drawImage(beachEdge,0,1138,1000,279); c.globalAlpha=1;
    }
    if(!presence) return;
    if(bury<1) forest(view,t,d,ease(a.coats,a.flood+.053,d));
    if(bury>=1 || free>0) {
      view.fillStyle=wash(view,0,209,'#b3dedd','#fff2c3'); view.fillRect(0,0,730,366);
    }
    if(flood>0) coast(view,t,bury,free,flood);
    resin(view,a,t,d);
    if(sand>0 && free<1) {
      const level=365-209*sand+214*free;
      view.save(); view.globalAlpha=1-.58*ease(a.bury-.021,a.bury+.027,d); view.drawImage(bed,0,level); view.restore();
    }
    view.fillStyle=tex; view.fillRect(0,0,730,366);
    if(page===2) {
      // 末行止于 x=517，黑圈在右侧的留白里。下方整块生字表与课后题仍来自原页。
      picture(769,627,342,125,presence,.28);
    } else if(page===0) {
      picture(801,144,567,286,presence*(.8+.2*land),.32);
      picture(733,1263,462,173,foot*presence,.42);
    } else {
      sweep.pen.drawImage(view.canvas,0,0);
      c.globalAlpha=presence; c.drawImage(sweep.finish(),0,-18,1000,355); c.globalAlpha=1;
      if(free>0) {
        // 原图脚边已有琥珀，浪退到那里时只添湿沙上的反光。
        c.globalAlpha=free;
        light(c,811,1318,57+5*sin(t*1.2),'#ffc9506d','#ffb76c00');
        stroke(c,'M283 1333q54 -41 92 -28t87 -19','#fffdfaaf',2.4);
        c.globalAlpha=1;
      }
      const below=presence*foot*(1-free);
      if(below>0) {
        tide.pen.drawImage(view.canvas,0,0);
        c.globalAlpha=below; c.drawImage(tide.finish(),0,1168,1000,192); c.globalAlpha=1;
      }
    }
  };
}
