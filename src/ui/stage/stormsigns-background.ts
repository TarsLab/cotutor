/**
 * 《要下雨了》在三张原页找三处征兆。燕子追着湿翅小虫下探，鱼从水下到水面，蚂蚁沿路搬运。
 * 雷声只是随读短音。到“哗”才落雨，翻到下一张纸时不预演后文的大雨。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, paperWash, seed, stroke, wash, type Pen } from './scene-watercolor.ts';
import { bloom, pearl, reeds, ripple } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'stormsigns'}>['art'];
const { sin }=Math;

export function signsBeforeRain(a:Art,d:number){
  const first=ease(a.bend,a.low,d),second=ease(a.pool,a.surface,d),third=ease(a.leave,a.carry,d);
  const rain=ease(a.thunder+.031,a.downpour,d);
  return {first,second,third,rain,water:ease(a.low,a.wet,d),run:ease(a.carry,a.run,d),
    cloud:ease(0,a.dark,d)+.35*ease(a.run,a.thunder,d)};
}

function ant(p:Pen,x:number,y:number,k:number,t:number,parcel:number){
  p.save();p.translate(x,y);p.scale(k,k);
  const stride=sin(t*10);
  for(let j=0;j<3;j++)for(const side of [1,-1]){
    const a=(j-1)*7,b=a*1.6+stride*side*(j===1?-5:5);
    stroke(p,'M'+a+' 0L'+b+' 9L'+(b+3*side)+' '+(18+stride*side*2),'#634732',2.2);
  }
  dot(p,-14,-2,12,8,wash(p,-8,6,'#b37f49','#493324'),.31);
  dot(p,-1,0,6,5,'#5d3f29');dot(p,9,-7,9,8,'#785538',-.37);
  dot(p,13,-9,2,2,'#24160e');dot(p,-19,-4,3.7,1.2,'#f9df9499');
  stroke(p,'M11 -13Q12 -23 21 -25M7 -13Q4 -24 11 -29','#4d3724',1.4);
  p.translate(19,-4+1.7*stride);p.rotate(.079*stride);
  if(parcel%2)leaf(p,0,-4,43,18,-.56,'#8aab50');
  else dot(p,7,1,12,8,wash(p,-9,7,'#ffe373','#e48a20'),-.45);
  p.restore();
}

export function createStormsignsPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefd','#fffefb','#fffefb'),grainy=grain(p);
  const clouds=liftPaper(cut(ink,474,0,716,138),165,248);
  if(!i){
    const grass=liftPaper(cut(ink,0,0,474,651,'M0 246L49 177L234 182L238 246L450 279V651H0Z'),213,248);
    const bird=(path:string)=>liftPaper(cut(ink,474,138,195,114,path),170,242);
    const back=bird('M86 59Q120 22 195 25Q142 48 128 65L98 72Z');
    const wing=bird('M87 66L103 75Q106 97 72 98Q41 91 11 113Q28 82 76 82Z');
    const body=bird('M0 0H38Q48 54 91 55Q119 48 130 74L111 75L98 82L76 74L65 54L7 36Z');
    return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
      const q=signsBeforeRain(a,d),chase=ease(a.wet,a.catch,d);
      p.drawImage(paper,0,0,1000,1414);
      bloom(p,147,475,456,355,'#e0eedd');
      p.save();p.globalAlpha=.22+.43*q.cloud;p.drawImage(clouds,42-107*d,19-57*d,1084,192);p.restore();
      p.drawImage(grass,-72*fold,161,552,744);
      p.save();p.translate(179+q.water*205+fold*(1-chase)*(176-31*q.water),461+fold*282-129*(1-q.water)+4*sin(2.6*t));
      p.globalAlpha=ease(a.skim-.016,a.low,d)*(1-chase);
      for(const j of [-1,1])dot(p,j*10,-11,9,16,'#94bfcebe',j*(.64+.24*sin(19*t)));
      dot(p,0,0,15,6,'#785538');dot(p,10,-4,6,6,'#91572b');
      if(q.water>0)pearl(p,-11,-16,7*q.water);
      p.restore();
      const x=25+344*ease(a.bend-.049,a.skim,d)-203*ease(a.skim,a.low,d)+158*chase+fold*(1-chase)*(202-125*ease(a.bend,a.skim,d)+50*ease(a.skim,a.low,d));
      const y=187+107*q.first+276*fold+149*chase+29*sin(1.48*t);
      p.save();p.translate(x,y);p.rotate(.26*sin(2.2*t)-.15);
      p.scale(1+.24*q.first,1+.24*q.first);
      const flap=.59*sin(t*13);
      p.save();p.rotate(flap);p.drawImage(back,-98,-64);p.restore();
      p.save();p.rotate(-.7*flap);p.drawImage(wing,-98,-64);p.restore();
      p.drawImage(body,-98,-64);p.restore();
      p.fillStyle=grainy;p.globalAlpha=.41;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
    };
  }
  if(i===1){
    const bank=liftPaper(cut(ink,0,658,628,455,'M0 0H628V339Q486 292 320 320Q96 311 0 455Z'),220,251);
    const fish=[cut(ink,0,658,628,455,'M196 352L240 363L300 361L308 396L220 410Z'),
      cut(ink,0,658,628,455,'M409 341L442 327L493 388L451 405L414 365Z')];
    return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
      const q=signsBeforeRain(a,d),breath=ease(a.surface,a.air,d),nudge=ease(a.air,a.leave,d);
      p.drawImage(paper,0,0,1000,1414);
      bloom(p,554,492,723,193,'#9cdbe8');
      p.drawImage(bank,17-63*breath,13+51*fold,947+72*breath,625);
      for(let j=0;j<2;j++){
        const h=ease(.09*j,1,q.second);
        const x=370+310*j+(j?-1:1)*(61*breath+11*sin(t+j));
        const y=510+78*fold+38*(1-h)+8*sin(t*1.95+j*3);
        p.save();p.globalAlpha=.26+.74*h;p.translate(x,y);p.rotate(.16*sin(t*2+j));
        p.scale(1.32,1.32);p.drawImage(fish[j],j?-456:-249,j?-367:-381);p.restore();
        if(h>0){
          ripple(p,x,y+17,111,32,(t*.68+j*.4)%1);
          for(let k=0;k<3;k++){
            const f=(t*.75+k*.37)%1;
            if(f<.91)pearl(p,x+(j?-49:68)-8*f,y-7-42*f,3+4*f);
          }
        }
      }
      // 末两句在池岸已经滚走以后才响，向读者送来一圈余波。
      if(nudge>0)ripple(p,164,1293,156,24,(t*.64)%1);
      p.fillStyle=grainy;p.globalAlpha=.44;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
    };
  }
  const trunk=liftPaper(cut(ink,697,698,633,693,'M0 0H138L312 224L404 312L382 358L284 384L159 391L214 439L172 484L188 504L82 524L0 515Z'),185,249);
  const runner=cut(ink,697,698,633,693,'M178 387Q230 420 291 385L296 402L304 381L333 360L345 382L394 379L447 362Q448 313 505 309L490 238L508 234Q532 262 525 311L555 277L597 269L590 301L539 335L546 356L567 345L574 375L537 386L523 403L580 391L578 426L505 433L499 449L548 453L558 517L516 526L508 504Q469 588 372 506L368 472L289 474L282 466L244 487L194 478L245 457L275 428L217 428L180 407Z');
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    const q=signsBeforeRain(a,d);
    p.drawImage(paper,0,0,1000,1414);
    const dark=ease(a.run,a.thunder,d);
    bloom(p,511,1096,798,385,'#e5ebc2');
    p.save();p.globalAlpha=dark;bloom(p,541,1096,817,426,'#d2e1ca');p.restore();
    p.drawImage(trunk,-112*q.run,554,847,928);
    bloom(p,521,1237,683,83,'#efdaa7');
    for(let j=1;j<=6;j++){
      const x=48*j-105*q.run,y=1081+25*sin(j*2.4);
      p.save();p.globalAlpha=.61;
      bloom(p,x,y+63,171,84,'#9fbc73');
      reeds(p,x,y,.41+.38*seed(j),t+j);p.restore();
    }
    for(let j=1;j<=44;j++){
      const x=1040*seed(j+648),y=1247+79*seed(j);
      dot(p,x,y,4+11*seed(61+j),1+2.8*seed(j+8),'#af7c443d',.23*sin(j));
    }
    const x=-114+241*q.run+19*sin(t*3.2)*q.run,y=513-21*Math.abs(sin(t*6))*q.run;
    dot(p,x+474,1216,216,23,'#87723129');
    p.drawImage(runner,x,y,760,832);
    for(let j=0;j<7;j++){
      const u=(j/7+.183*q.third+.018*t)%1;
      ant(p,-36+1065*u,1291-49*u+7*sin(u*9),1.46,t+9*u,j);
    }
    if(fold>.001){
      p.save();p.globalAlpha=fold*ease(a.leave,a.ant,d)*(1-ease(a.carry,a.run,d));
      for(let j=0;j<4;j++)ant(p,546+99*j+66*q.third,355+4*sin(j),1.06,t+j,j);
      p.restore();
    }
    if(dark>0){
      p.save();p.globalAlpha=.46*dark;p.drawImage(clouds,61-117*dark,686,1076,204);p.restore();
    }
    if(q.rain>0){
      p.save();p.globalAlpha=q.rain;
      for(let j=0;j<193;j++){
        const l=seed(j+34),fall=(t*(.61+l*.57)+seed(j+4))%1;
        const x=1140*seed(j)-fall*167,y=753+619*fall;
        dot(p,x,y,.85+l,9+16*l,'#6f98afc0',.232);dot(p,x+2,y-3,.84,11,'#fffeee',.232);
        if(j<19)ripple(p,x,1202+163*l,29,7,fall);
      }
      p.restore();
    }
    p.fillStyle=grainy;p.globalAlpha=.48;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
