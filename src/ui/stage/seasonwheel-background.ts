/**
 * 《四季》沿用课本四处插图。每一节保留另外几幅作参照，用草尖、圆叶、谷穗的重心和雪人前伸的肚子
 * 表现形状。冬景只在第二页练习栏上面，听到冬天再切换到下一页。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { bloom, ripple } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'seasonwheel'}>['art'];
const { sin, cos, PI }=Math;

export function seasons(a:Art,d:number){
  const bend=ease(a.rice,a.bow,d);
  return {tip:ease(a.soil,a.bud,d),round:ease(a.bird,a.lily,d),bow:bend-.3*ease(a.bow,a.frost,d),
    belly:ease(a.frost,a.belly,d)-.19*ease(a.belly,a.winter,d)};
}

function panicle(p:Pen,progress:number,t:number){
  const bend=.32+.78*progress+.018*sin(2*t);
  p.save();p.rotate(-bend);
  stroke(p,'M0 0Q6 -89 -15 -151','#a79a42',4);
  p.translate(-15,-151);p.rotate(-.4*bend);
  for(let i=0;i<13;i++){
    const angle=i*.139;
    const x=45*(cos(angle)-1),y=-45*sin(angle);
    dot(p,x,y,5.8,11,'#e6a73c',-angle);
    dot(p,x+6,y,5.7,9,'#f6c13b',.47-angle);
    dot(p,x-4,y+1,5.3,8.6,'#f6d575',-.76-angle);
    dot(p,x+3,y-2,2.8,3.7,'#ffec8b',-angle);
  }
  p.restore();
}

export function createSeasonwheelPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefa','#fffefb','#fffdfa'),tex=grain(p);
  if(i){
    const grove=liftPaper(cut(ink,506,338,441,364,'M0 0H441V364H0ZM78 159L90 314L318 328L323 192L287 145L241 135L214 76L84 73L85 165Z'),192,250);
    const head=cut(ink,506,338,441,364,'M97 100Q91 85 112 87L118 92Q166 74 206 91L224 114L229 112L222 125Q235 170 188 177L130 184Q113 166 105 104Z');
    const snow=cut(ink,506,338,441,364,'M91 169L126 188L148 174Q202 179 225 149Q278 146 297 198Q328 292 247 299Q95 337 110 233L121 203L90 189L112 186Z');
    return (_time:number,t:number,d:number)=>{
      p.drawImage(paper,0,0,1000,1414);
      const {belly}=seasons(a,d),k=1.01+.097*belly;
      bloom(p,249,324,238,202,'#d7ebf0');
      p.drawImage(grove,12-18*belly,94,496,406);
      dot(p,241,442,176+21*belly,18,'#afc6d640');
      // 双脚处的雪堆不动，身体绕它挺起，脑袋在围巾上轻轻后仰。
      p.save();p.translate(206+19*belly,443);p.scale(k,k);p.rotate(.112*belly);
      p.drawImage(snow,-179,-309);p.translate(-7,-136);p.rotate(-.33*belly+.018*sin(2.13*t));
      p.drawImage(head,-172,-173);p.restore();
      for(let j=0;j<29;j++){
        const x=(426*seed(3*j+71)+32+17*sin(j+t*.78)),y=(448*seed(j+55)+t*(11+21*seed(j+6)))%459;
        dot(p,x,y,3,3,'#a9d2e784');dot(p,x-1,y-1,2.75,2.75,'#fffc');
      }
    };
  }
  const bird=liftPaper(cut(ink,746,72,90,83),197,244);
  const grass=liftPaper(cut(ink,506,219,475,113));
  const lotus=liftPaper(cut(ink,0,0,261,217,'M68 159Q51 114 98 102Q139 12 191 41L166 81Q246 78 255 152L241 164L236 201Q128 245 90 167Z'),171);
  const jumper=cut(ink,0,0,506,330,'M103 249Q116 247 117 230Q136 211 183 226L231 226L229 219L243 211L236 198L242 171Q236 148 263 154Q286 134 291 162L312 168L315 182L305 197L327 196L314 221L307 229L323 236L345 290L326 292L319 280L295 280L294 251Q282 269 251 268L219 281Q155 283 103 258Z');
  const field=liftPaper(cut(ink,0,338,423,263));
  return (_time:number,t:number,d:number)=>{
    const q=seasons(a,d),sun=ease(0,a.bird,d),hop=ease(a.lily,a.frog,d);
    p.drawImage(paper,0,0,1000,1414);
    bloom(p,739,356,248,174,'#eef5d4');
    p.drawImage(grass,476,370,460,107);
    p.save();p.translate(642,442);p.rotate(.045*sin(2*t));
    const h=17+99*q.tip;
    shape(p,'M0 0Q-28 '+(-h*.58)+' 6 '+(-h)+'Q29 '+(-h*.5)+' 0 0Z',wash(p,-h,0,'#b6d940','#5f9c2f'));
    stroke(p,'M0 0Q-5 -26 3 '+(-h*.74),'#f6ec87',1.6);p.restore();
    p.save();p.translate(886-145*sun,133+106*sun+9*sin(3*t));p.scale(1+.34*sun,1+.34*sun);
    p.rotate(.13*sin(t*2));p.drawImage(bird,-45,-42);p.restore();
    bloom(p,269,743,320,108,'#cceef4');
    stroke(p,'M200 797Q197 715 188 663','#629d69',5);
    p.save();p.translate(165,676);p.rotate(.085*sin(1.5*t));
    p.scale(.64+.42*q.round,.64+.42*q.round);p.drawImage(lotus,-165,-151);p.restore();
    const y=553-14*q.round+5*sin(1.78*t)+8*sin(PI*hop);
    ripple(p,257,y+269,185,23,(t*.35)%1);
    p.drawImage(jumper,69+10*hop,y,520,329);
    bloom(p,699,1095,268,157,'#ffedbd');
    p.save();p.translate(723,1193);p.rotate(-.135*q.bow+.021*sin(t*1.37));
    p.drawImage(field,-199,-271,429,275);p.restore();
    p.save();p.translate(723,1132);panicle(p,q.bow,t);p.restore();
    p.fillStyle=tex;p.globalAlpha=.54;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
