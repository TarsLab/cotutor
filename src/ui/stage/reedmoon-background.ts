/**
 * 《月是故乡明》。故乡的苇坑没有山。四处远游各有不同的天际线，最后落回同一对芦苇。
 * 翻页前抬头，翻过去看倒影。只有梦里，水中的月亮才离开水面，与天上的月亮重合。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, leaf, mix, seed, shape, stroke, wash, willow, type Pen } from './scene-watercolor.ts';
import { glitter, ripples } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'reedmoon'}>['art'];
const { sin, cos } = Math;

function world(j:number) {
  const p=layer(1000,214);
  const colors=[['#435679','#b8c9d9','#e8edde'],['#8b7190','#f0b783','#ffdca0'],
    ['#485e82','#85a6ba','#e0d9c9'],['#364a70','#afb7cd','#f6d5b1']];
  p.fillStyle=wash(p,0,151,...colors[j]);p.fillRect(0,0,1000,214);
  if(j===1){
    shape(p,'M0 118Q180 93 284 119Q423 147 629 90C677 80 819 160 1000 82V214H0Z','#b37b5f');
    shape(p,'M0 141Q95 113 227 140Q405 166 637 91Q566 125 425 149L734 163Q912 112 1000 146V214H0Z','#fed090');
    shape(p,'M0 182Q215 98 483 172Q760 214 1000 150V214H0Z','#bd7a46');
    stroke(p,'M0 179Q215 97 483 168Q761 211 1000 149','#fff5c8',3);
  }else if(j===3){
    shape(p,'M0 140L113 56L151 94L182 78L222 121L376 39L491 149L672 99L753 33L884 127L942 83L1000 129V214H0Z','#667486');
    shape(p,'M0 144L113 56L81 113L136 91L151 94L182 78L173 103L222 121L375 39L291 124L347 90L330 120L401 79L458 134L376 103L191 170Z','#fcf2db');
    shape(p,'M0 181Q274 103 449 145T1000 138V214H0Z','#39455b');
  }else{
    if(!j)shape(p,'M0 129Q120 56 278 110Q315 126 389 118Q488 91 585 112Q637 61 700 106Q837 143 1000 69V176H0Z','#5c7586');
    p.fillStyle=wash(p,140,214,j?'#396187':'#a3bdcb','#354f74');p.fillRect(0,138,1000,76);
    if(!j)for(let k=0;k<53;k++)dot(p,988*seed(k),123+10*seed(k+3),1.8,1.7,'#ffdeb1');
    else for(let k=0;k<9;k++)stroke(p,'M0 '+(141+8*k)+'q128 -16 250 0t250 0t250 0t250 0',k%3?'#6ea4be':'#d1ebef',3);
  }
  return p.canvas;
}

function reed(c:Pen,t:number,side:number,x:number,y:number){
  c.save();c.translate(x,y);c.scale(side,1);
  for(let n=0;n<15;n++){
    const h=53+seed(n+74)*95,sway=13*sin(.88*t+n*.07)+8;
    c.save();c.translate(16*n,0);c.scale(.97-n*.017,1-n*.025);
    c.rotate(.35*sin(n*31));
    stroke(c,'M0 0Q-2 -67 '+sway+' '+(-h),'#4f6d60',1.8);
    for(let k=-1;k<2;k+=2)leaf(c,5,-.3*h,.61*h,12,-1.57+.64*k+.003*sway,'#658675db');
    leaf(c,sway,-h,.31*h,10,-1.22+.005*sway,'#998162ad');c.restore();
  }
  c.restore();
}

export function createReedmoonPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number) {
  const c=brush(canvas),paper=grain(c),journeys=[0,1,2,3].map(world);
  const upper=softEdge(1000,247,[[0,.71],[.26,1],[.47,i?.12:.42],[.61,0],[1,0]]);
  upper.reserve(476,91,307,184,.08,.63);
  const bottom=softEdge(1000,216,[[0,0],[.32,1],[.93,1],[1,.31]]);
  if(!i)bottom.reserve(176,34,559,171,.108,.68);
  const pond=layer(1000,214);
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    c.save();c.globalAlpha=.57;c.drawImage(ink,i?726:0,0,i?724:417,1015,0,0,1000,1376);c.restore();
    const sky=ease(a.plain,a.stars,d),reveal=ease(a.willow,a.moon,d);
    const travel=ease(a.dream+.024,a.lake,d)*(1-ease(a.alpine+.013,a.home,d));
    const far=1-ease(a.home-.02,a.home,d);
    const garden=ease(a.home,a.garden,d)*(1-ease(a.garden,a.memory,d));
    const over=ease(a.lake,a.desert,d)+ease(a.desert,a.sea,d)+ease(a.sea,a.alpine,d);
    const moonX=mix(813,752,travel)-118*garden+16*sin(7*d);
    const radius=30+11*reveal+11*travel-13*ease(a.alpine,a.home,d);
    const p=pond;p.clearRect(0,0,1000,214);
    p.fillStyle=wash(p,0,134,'#536b8f','#a2bacd','#d7e4dd');p.fillRect(0,0,1000,214);
    p.globalAlpha=.57;
    p.drawImage(ink,743,263,691,474,-98*d,0,1105,158);
    p.globalAlpha=1;
    p.fillStyle=wash(p,120,214,'#93a8bc','#527488');p.fillRect(0,126,1000,88);
    const u=1-ease(a.stars,a.moon,d);
    if(u>0){
      p.fillStyle='rgba(250,194,152,'+(.38*u)+')';p.fillRect(0,0,1000,125);
      for(let j=0;j<72;j++){
        const twinkle=.42+.56*seed(j+10);
        p.globalAlpha=sky*u;
        dot(p,seed(j)*1000,seed(48+j)*102,1+twinkle+sin(t*1.6+j)*.75,2,'#fffde3');
      }
      p.globalAlpha=1;
    }
    if(travel>0){
      const idx=Math.min(3,Math.floor(over)),v=over-idx;
      p.globalAlpha=travel;p.drawImage(journeys[idx],0,0);
      if(v>0){p.globalAlpha=v;p.drawImage(journeys[idx+1],0,0)}
      p.globalAlpha=1;
    }
    const mist=ease(a.lake,a.desert,d)*(1-ease(a.desert,a.sea,d))+ease(a.sea,a.alpine,d)*travel;
    const moon=1-ease(a.plain,a.pond,d)+reveal;
    const dream=ease(a.reflected,a.dream,d)*(1-ease(a.dream,a.lake-.013,d));
    const base=73-21*travel;
    if(moon>0){
      p.save();p.globalAlpha=moon;
      const halo=p.createRadialGradient(moonX,base,radius,moonX,base,radius*1.93);
      halo.addColorStop(0,'#fff6bb97');halo.addColorStop(1,'#fff5d000');
      dot(p,moonX,base,radius*2,radius*2,halo);dot(p,moonX,base,radius,radius,'#fff5c8');
      p.globalAlpha*=ease(a.moon-.01,a.reflected,d)*(1-mist);
      const y=mix(170,base,dream);
      dot(p,moonX,y,radius*.97,radius*(.62+dream*.38),'#fff2baba');
      if(dream<1)glitter(p,t,moonX,136,radius,74,'#fffaca',1.24);
      p.restore();
    }
    p.globalAlpha=1-mist;ripples(p,t,1000,133,81,74);p.globalAlpha=1;
    p.save();p.globalAlpha=1-travel;
    for(const side of [-1,1])reed(p,t+side,side,side===1?-41-134*d:1054+116*d,227);
    if(garden>0){
      p.globalAlpha=garden;
      for(let j=0;j<5;j++){
        const x=167+152*j+7*cos(j+t*.7);
        dot(p,x,183+10*sin(j),52,10,'#447868');
        for(let u=-1;u<=1;u++)leaf(p,x,171,25,19,-1.5+.66*u,'#facdbc');
      }
    }
    p.restore();
    // 看全页时，天月和水月分处上下两头。页眉离开视口后才在水面上方补出天空。
    if(i){
      c.fillStyle=wash(c,956,1082,'#fff0','#fafcffdd');c.fillRect(0,956,1000,126);
      c.fillStyle=wash(c,1230,1320,'#f8fcffdc','#fff0');c.fillRect(0,1230,1000,91);
    }
    const g=upper.pen;g.clearRect(0,0,1000,247);
    g.save();g.globalAlpha=i?.88:1;
    g.drawImage(p.canvas,0,0,1000,143,0,i?-7:7,1000,157);g.restore();
    const low=bottom.pen;low.clearRect(0,0,1000,216);
    const horizon=110*(1-Math.max(foot,dream));
    low.drawImage(p.canvas,0,horizon,1000,214-horizon,0,15,1000,207);
    if(!i&&sky>0&&far>0)for(let z=0;z<4;z++)willow(low,46+z*34,-3,99+26*seed(z),31,1,t+z);
    c.save();c.globalAlpha=Math.max(.18,presence)*(1-Math.max(foot,dream));c.drawImage(upper.finish(),0,0);c.restore();
    c.globalAlpha=presence*(.85+.15*foot);
    c.drawImage(bottom.finish(),0,i?1198:1158,1000,i?171:215);
    c.globalAlpha=1;c.fillStyle=paper;c.fillRect(0,0,1000,1372);
  };
}
