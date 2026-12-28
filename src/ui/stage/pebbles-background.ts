/**
 * 《乌鸦喝水》用原画的陶瓶、乌鸦和小石子。只让沉进水里的部分排水，
 * 把落点和水位都写成视角的函数，孩子顺拖、倒拖或停下来比较时不会多算。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, mix, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { bloom, ripple } from './first-nature.ts';

type Art = Extract<LandscapeDesign,{renderer:'pebbles'}>['art'];
const { sin, PI }=Math;
const tones=['#cf9972','#7b736d','#b8aa7d'];

// 窄瓶里从最初水面到瓶颈留三段距离。每颗石子下降以后仍能在瓶底找到它。
export function waterInJar(a:Art,d:number) {
  const rest=337, lip=244;
  const drops=[a.first,a.second,a.third].map((at,i)=>{
    const start=i?[a.first,a.second][i-1]:a.lift;
    const f=ease(start,at,d),top=rest-i*(rest-lip)/3;
    const tossed=ease(.11,.57,f),fall=ease(.57,.957,f);
    const cx=183+i*26;
    const x=mix(cx,111,tossed)+(i-1)*9*fall;
    const y=mix(mix(428,201,tossed)-75*sin(PI*tossed),411-i*24,fall*fall);
    const h=fall>0?Math.min(1,Math.max(0,(y-top+14)/28)):0;
    return { x,y,f,tossed,fall,wet:h*h*(3-2*h),cx };
  });
  const level=rest-(rest-lip)*drops.reduce((n,q)=>n+q.wet,0)/3;
  return {level,drops};
}

function stone(p:Pen,x:number,y:number,i:number,k=1){
  p.save();p.translate(x,y);p.rotate(.21+i*.78);p.scale(k,k);
  shape(p,'M-14 1Q-13 -12 -5 -13Q7 -16 14 -5Q18 6 7 11Q-5 15 -14 8Z',
    wash(p,-13,13,'#f4d9a7',tones[i],'#554538'),'#584838',1.25);
  stroke(p,'M-9 -4Q-5 -11 2 -9','#fff6ccac',2.4);p.restore();
}

export function createPebblesPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number) {
  const p=brush(canvas),grainFill=grain(p),paper=paperWash(1414,'#fffdf8','#fffdfa','#fffdf4');
  // 轮廓按画稿坐标取，嘴、脚和瓶口分别有自己的支点。
  const bird=cut(ink,0,0,232,249,'M37 22Q41 19 51 41Q42 0 53 11L64 37Q59 -12 72 14L78 35Q82 -14 87 20L86 47Q104 0 94 42L87 88Q125 99 141 118Q202 112 225 181Q220 187 200 161Q224 219 202 193L190 170Q192 210 181 200L172 156L150 132Q182 183 146 209L128 244L127 222L116 241L125 203L104 161L112 219L113 231L110 243L97 246L87 239L83 209L76 181Q89 254 78 240L67 196Q71 282 55 226Q44 264 46 194Q31 244 34 190Q36 158 73 133Q41 107 37 22Z');
  const bottle=cut(ink,0,0,220,455,'M84 255Q78 265 84 287Q43 303 41 352Q40 413 53 443L170 450Q192 348 163 304Q154 295 139 285L137 262Z');
  const stones=cut(ink,149,460,81,32,'M2 24L7 6L29 2L46 8L63 0L75 19L80 29H1Z');
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0,local=0)=>{
    const {level,drops}=waterInJar(a,d);
    const sip=ease(a.high,a.drink,d);
    p.drawImage(paper,0,0,1000,1414);
    if(i){
      // 续页写字格以上只留一眼从瓶口望进去的水面，不覆写纸上的拼音和习字区。
      const visible=ease(-410,-180,local);
      p.save();p.globalAlpha*=visible;p.translate(697,371);
      bloom(p,0,0,289,70,'#ebd3a1');
      dot(p,0,0,142,55,'#835937');dot(p,0,-3,138,52,'#d7ad77');
      dot(p,0,-3,124,43,'#5f4531');
      const height=(337-level)/93;
      dot(p,0,9-12*height,103+19*height,30+12*height,'#76b9bb');
      for(const [j,v] of drops.entries())if(v.wet>0){
        p.save();p.globalAlpha*=.46*v.wet;stone(p,(j-1)*42,6+j%2*9,j,.86);p.restore();
      }
      ripple(p,0,-3,116,37,(t*.47)%1);p.restore();return;
    }
    // 阅读到第二页时仍尽量把上一页的瓶子留在屏幕内。横屏上半页在右侧留白看瓶口。
    const near=ease(0,a.reach,d);
    const normal=1.12+.28*near,head=fold,tail=ease(541,950,local);
    const scale=mix(normal-.42*head,.69,tail);
    const rim=mix(865-200*head,1174,tail);
    p.save();p.translate(677+22*(1-near),rim);p.scale(scale,scale);p.translate(-110,-246);
    bloom(p,115,258,190,253,'#e5c374');bloom(p,224,393,132,121,'#cad791');
    p.save();p.globalAlpha*=.25+.5*near;
    for(let j=0;j<21;j++){
      const x=13+235*seed(j+18);
      dot(p,x,373+62*seed(71+j),12+7*seed(j),7,'#889b563d',-.18);
    }
    p.restore();
    dot(p,110,444,124,12,'#9b80554a');p.drawImage(bottle,0,0);
    dot(p,111,248,31,25,'#86654c');dot(p,111,247,29,21,'#d9b98d');dot(p,111,246,22,16,'#4a3c35');
    const inside='M90 244C94 282 85 295 84 320Q80 399 85 427Q107 435 136 427C145 351 130 277 132 244Z';
    shape(p,inside,wash(p,244,435,'#7c5642','#f4d8a5','#dec89e'),'#604535',1.5);
    p.save();p.clip(new Path2D(inside));
    for(const [j,v] of drops.entries())if(v.wet>0)stone(p,v.x,v.y,j);
    p.fillStyle=wash(p,level,440,'#83d8d4b3','#297f9bc7');p.fillRect(76,level,74,200);
    p.globalAlpha=.96;
    for(const [j,v] of drops.entries())if(v.wet>0)stone(p,v.x,v.y,j,.94);
    const wave=1.3*sin(t*2.2)+2*sin(t*7.4)*sip;
    dot(p,110,level+wave,28,5+3*sip,'#b1efdd');stroke(p,'M84 '+level+'q26 -5 52 0','#fffee5',2.3);
    stroke(p,'M85 337H97M123 337H136','#fef7dfce',1.65);
    for(let j=0;j<5;j++)dot(p,95+31*seed(j),level+8+48*((1+t*.32+j*.347)%1),1.28,1.28,'#fff9');
    p.restore();
    bloom(p,200,439,96,29,'#aba263');
    p.drawImage(stones,156,437,88,34);
    for(const v of drops)if(v.y>400&&!v.fall)dot(p,v.cx,442,18,4,'#70533866');
    let x=157,y=196,r=-.22;
    const enter=ease(.02,a.find,d),stretch=ease(a.find,a.short,d)-ease(a.short,a.think,d);
    x+=83*(1-enter)-43*stretch;y-=71*(1-enter)-26*stretch;
    const pick=ease(a.think,a.lift,d);
    x=mix(x,183,pick);y=mix(y,413,pick);
    for(const [j,v] of drops.entries()){
      if(!v.wet)stone(p,v.x,v.y,j);
      if(d>=a.lift&&v.f>0){
        const descend=ease(.72,1,v.f);
        x=mix(mix(v.cx,111,v.tossed),j<2?v.cx+26:121,descend);
        y=mix(mix(413,186,v.tossed)-75*sin(v.tossed*PI),j<2?413:193,descend);
        r=-.34+.36*v.tossed-.34*descend;
      }
    }
    x=mix(x,112,sip);y=mix(y,245+3*sin(t*4.2),sip);
    const flap=1-enter+pick*(1-sip)*.36;
    p.save();p.translate(x,y+flap*3*sin(t*6));p.rotate(mix(r,-.045,sip)+.043*flap*sin(t*8));
    p.scale(.8+.15*near-.26*flap,.8+.15*near-.26*flap);p.drawImage(bird,-122,-240);p.restore();
    p.fillStyle=grainFill;p.globalAlpha*=.55;p.fillRect(-13,11,290,470);p.restore();
  };
}
