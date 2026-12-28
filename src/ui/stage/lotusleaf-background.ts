/**
 * 《荷叶圆圆》把同一根叶柄当成水面上下的参照。从俯看叶面到贴着水面，再从叶背看透光的叶脉。
 * 前页的画面在题名与首句之间，续页在末句下方。两张纸都能单独横滑走完全程。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, paperWash, seed, shape, stroke, wash } from './scene-watercolor.ts';
import { bloom, carplet, lily, dragonfly, pearl, ripple } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'lotusleaf'}>['art'];
const { sin, PI }=Math;

export function lotusView(a:Art,d:number){
  const depth=ease(a.song-.019,a.dive,d);
  const face=.57-.88*depth;
  const perched=ease(a.pearl+.027,a.landing,d);
  return {
    depth,face,perched,under:face<0,
    fly:1-perched+ease(a.wings,a.stage-.052,d),
    open:ease(a.landing-.012,a.wings-.009,d),
    frog:ease(a.wings+.021,a.stage-.038,d),
    song:ease(a.stage-.013,a.song-.021,d)*(1-ease(a.song,a.umbrella,d)),
  };
}

export function createLotusleafPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const p=brush(canvas),surface=grain(p),base=paperWash(1414,'#fffefd','#fcfefb','#fffcf8');
  const flower=liftPaper(cut(ink,0,729,303,424,
    'M17 181Q54 129 120 147Q126 196 228 248L268 290L250 330L296 368L279 375Q302 429 261 411Q180 367 96 389Q22 391 12 353Z'),169,238);
  const frog=liftPaper(cut(ink,0,729,503,333,'M299 249L319 247L299 233L329 243L333 219L326 201L345 201Q374 181 380 211L392 219L398 202L391 187L400 192L406 180L412 192L424 186L414 222L408 235Q444 222 459 247L454 256L485 254L485 270L445 276L398 298L376 296L352 330L333 324L334 302L338 277L332 265L298 265Z'),221,249);
  const arch=liftPaper(cut(ink,326,729,389,193,'M0 0H389V171L360 186L197 168L101 168L13 171Z'),174,240);
  const bud=cut(ink,0,0,591,729,'M302 151L324 152L351 140L376 143L367 185L346 198L319 199L299 176Z',true);
  const edge=cut(ink,0,729,715,707,'M424 567Q439 524 492 491L537 475L538 446L502 426Q485 386 443 362Q419 287 479 256Q528 213 566 255L625 265L715 298L715 575Q613 574 561 506L567 450L552 451Q568 577 424 567Z');
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    const q=lotusView(a,d),deep=q.depth,zoom=ease(a.pond,a.cradle,d);
    const y=i?935-343*fold+99*deep*fold:498+204*fold-106*deep;
    const horizon=y+69-175*deep;
    const x=520-48*zoom+66*ease(a.wings,a.song,d);
    const center=y+23-(i?101:62)*deep+4*sin(t*1.8);
    const r=(181+88*zoom+26*deep)*(i?1.08:1-.34*fold);
    const tilt=.028*sin(1.81*t)-.038;
    p.drawImage(base,0,0,1000,1414);p.save();
    const low=i?480:185,foot=i?1403:804;
    p.beginPath();p.rect(0,low,1000,foot-low);p.clip();
    bloom(p,557,y,728,foot-low,'#d5edf2');bloom(p,237,y+116,601,234,'#b0dce5');
    // 先铺远处的花与水面，擦过水线时叶缘只剩一条窄弧。
    p.save();p.globalAlpha=.84*(1-deep);
    p.drawImage(arch,599+46*d,y-253,419,221);
    stroke(p,'M'+(223-64*d)+' '+(y-209)+'q-96 54 -108 205','#68aa84',5);
    p.drawImage(bud,-81-64*d,y-367,552,624);
    p.drawImage(flower,-77-39*d,y-364,337,479);
    for(let j=0;j<7;j++)lily(p,104+j*156-52*d,horizon+28*seed(j),48+42*seed(j+32),17,.12*sin(j),false,j);
    p.restore();
    if(deep>0){
      p.save();p.globalAlpha=deep;
      p.fillStyle=wash(p,low,foot,'#d7f3ec','#70bcc0','#327c8a');p.fillRect(0,low,1000,foot-low);
      for(let j=0;j<9;j++){
        const u=-51+169*j+23*sin(t*.27+j);
        shape(p,'M'+u+' '+low+'l-228 877h99l165 -877Z','#ebffed29');
      }
      for(let j=0;j<8;j++){
        const u=142*j-27;
        stroke(p,'M'+u+' '+(low+10)+'q92 366 43 937','#447c6852',6+5*seed(j));
        lily(p,u,low+33+61*sin(j),125,36,.11*sin(j),true,j);
      }
      for(let j=0;j<36;j++){
        const v=1-((seed(j)+.068*t)%1);
        dot(p,1050*seed(67+j)+8*sin(j+3*t),low+(foot-low)*v,2.6,2.8,'#e9ffff99');
      }
      p.restore();
    }
    const cast=ease(.18,.65,deep);
    if(cast<1){
      p.save();p.globalAlpha=1-cast;
      dot(p,x+15,horizon+65,r*.93,r*.18,'#4186864a');
      for(let j=0;j<3;j++)ripple(p,x,horizon+9,324,48,(t*.36+j*.33)%1);
      p.restore();
    }
    p.save();p.globalAlpha=ease(.66,.83,d);
    p.translate(x+172-381*ease(a.umbrella-.073,a.splash,d),center+138-46*fold+18*sin(3*t));
    p.scale(-1.22,1.22);carplet(p,t+.36,false,true);p.restore();
    const stem=foot-center+19;
    stroke(p,'M'+x+' '+center+'q-47 135 24 '+stem,'#377a59',12);
    stroke(p,'M'+(x-3)+' '+center+'q-47 135 24 '+stem,'#7eab61',5.3);
    if(q.under)dot(p,x+23,center+209,r*.91,54,'#15566242',-.08);
    p.save();p.translate(x,center);p.rotate(tilt);
    lily(p,0,0,r,Math.max(4,Math.abs(q.face)*r),0,q.under,6);
    if(q.face>.001){
      const above=ease(0,.24,q.face);
      const roll=ease(a.green,a.cradle,d)-ease(a.cradle,a.pearl,d);
      const u=-72+72*roll+16*sin(1.82*t),v=-5+11*sin(1.82*t+.74);
      p.save();p.globalAlpha=above*(1-ease(a.wings,a.stage,d));
      pearl(p,u,v,32+6*zoom);pearl(p,u-53,v+31,10);pearl(p,92,56,13);
      const blink=.22+.78*ease(0,.14,Math.abs(sin(t*1.9)));
      for(const dx of [-12,10])dot(p,u+dx,v-1,3,4.4*blink,'#145c6b');
      p.restore();
      p.save();p.globalAlpha=above;
      const narrow=i?0:fold;
      p.translate(122-81*narrow+573*q.fly,-34+18*narrow-98*q.fly-9*q.fly*sin(5*t));
      p.scale(-1.35+.26*narrow,1.35-.26*narrow);dragonfly(p,t,q.open,q.fly);p.restore();
      if(q.song>0){
        for(let j=0;j<3;j++){
          const phase=(t*.94+.34*j)%1;
          p.save();p.globalAlpha=above*q.song*sin(PI*phase);
          p.translate(-83-109*phase,-88-58*phase-15*sin(j));p.rotate(-.21);
          dot(p,0,0,6.8,4,'#3686ad',-.5);stroke(p,'M5 -1V-22Q10 -24 14 -16','#3686ad',2.9);p.restore();
        }
      }
      const jump=1-q.frog;
      p.save();p.globalAlpha=above*q.frog;p.translate(9-288*jump,18-71*sin(PI*jump));
      p.drawImage(frog,-381,-309);
      dot(p,-36,-69,10+q.song*1.8,3+q.song*(3+2*sin(17*t)),'#8f2732',-.48);
      dot(p,-36,-66,6,2.7,'#df6458',-.48);
      p.restore();
    }
    p.restore();
    if(!q.under){
      p.save();p.globalAlpha=1-deep;
      p.drawImage(edge,253+67*zoom,y-356,761,748);p.restore();
    }
    if(deep>0){
      const swim=ease(a.song,a.dive,d),leap=ease(a.dive,a.splash,d);
      const u=x-358+swim*469+135*leap,v=center+200-96*fold+26*sin(2*t)-111*sin(PI*leap);
      p.save();p.globalAlpha=deep;p.translate(u,v);
      p.rotate(.13*sin(2*t)-.48*sin(2*PI*leap));p.scale(1.67,1.72);carplet(p,t,true,true);p.restore();
      for(let j=0;j<8;j++){
        const s=seed(j+6),dv=(t*.67+s)%1;
        if(leap>0)pearl(p,u+(j-3)*29*dv,v-47-146*dv,(1-dv)*8*leap);
      }
    }
    // 画面边缘沿纸张自然收色，正文始终是同一层原字。
    p.fillStyle=wash(p,low,low+62,'#fffefb','#fffefb00');p.fillRect(0,low,1000,62);
    const margin=i?139:55;
    p.fillStyle=wash(p,foot-margin,foot,'#fffefb00','#fffefb');p.fillRect(0,foot-margin,1000,margin);
    p.restore();p.fillStyle=surface;p.globalAlpha=.51;p.fillRect(0,low,1000,foot-low);p.globalAlpha=1;
  };
}
