/**
 * 《雨点儿》保留两张原画笑脸，大小雨点分别沿书页外缘下降。右坡先有红花，
 * 左坡起初只有黄土。分开控制变红和从无到有，手动倒看时两块地也跟着复原。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, mix, paperWash, seed, stroke, type Pen } from './scene-watercolor.ts';
import { bloom, pearl, ripple } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'rainpair'}>['art'];
const { sin, PI }=Math;

export function hillsAfterRain(a:Art,d:number){
  return {
    small:ease(a.meadow-.041,a.land-.016,d),
    large:ease(a.dry-.041,a.land+.019,d),
    red:ease(a.land,a.richer,d),
    grass:ease(a.richer-.017,a.shoot,d),
    sprout:ease(a.shoot-.036,a.bloom,d),
    flowers:ease(a.shoot+.015,a.bloom+.017,d),
    blades:ease(a.bloom-.032,a.green,d),
  };
}

function daisy(p:Pen,x:number,y:number,height:number,size:number,wind:number,red:number){
  if(height<=0)return;
  p.save();p.translate(x,y);p.rotate(wind);
  stroke(p,'M0 0Q-9 '+(-.58*height)+' 0 '+(-height),'#5f954b',2.6);
  leaf(p,-3,-height*.24,.39*height,.079*height,-.67,'#749933');
  leaf(p,-3,-height*.51,.33*height,.072*height,-2.68,'#acc85c');
  p.translate(0,-height);
  if(size>0){
    p.scale(size,size);
    for(let j=0;j<6;j++){
      p.rotate(PI/3);
      dot(p,0,-9,7,11,'#f09f87');
      p.save();p.globalAlpha*=red;dot(p,0,-11,8,12,'#dc4942de');p.restore();
    }
    dot(p,0,0,6.3,6.3,'#f8ce41');
  }
  p.restore();
}

export function createRainpairPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),paper=paperWash(1414,'#dcecec','#fefffc','#fffdf8','#fffdf6'),texture=grain(p);
  const cloud=cut(ink,0,0,745,240,'M0 0H745V127Q571 68 358 117L227 61L26 125L0 137Z');
  const drops=[
    cut(ink,94,74,121,141,'M105 7C97 72 72 142 23 133Q-27 78 105 7Z'),
    cut(ink,370,317,74,83,'M62 12Q54 74 20 76Q-9 51 62 12Z'),
  ];
  return (_time:number,t:number,d:number)=>{
    const q=hillsAfterRain(a,d),rain=1-ease(a.land,a.bloom,d),dark=ease(a.cloud,a.fall,d);
    p.drawImage(paper,0,0,1000,1414);
    p.save();p.globalAlpha=.25+.62*rain;
    p.drawImage(cloud,-50-77*d,-92*(1-rain)-17*dark,1162,218);p.restore();
    bloom(p,109,172,345,453,'#b9dfe7');bloom(p,950,286,223,466,'#d8eff4');
    for(let j=0;j<106;j++){
      const x=(1215*seed(j+49)+t*19)%1190-79,y=(1392*seed(j+72)+t*(125+114*seed(j+21)))%1406;
      if(x>115&&x<934&&y>261&&y<1124)continue;
      p.save();p.globalAlpha=(.24+.54*seed(j+128))*rain;
      dot(p,x,y,1.23,8+4*seed(j),'#80b9cb',.27);dot(p,x,y-2,1.14,5,'#fcfeff',.27);p.restore();
    }
    // 脚注在左坡上方，两个坡面的高度各自限制，保持原来的识字区。
    bloom(p,235,1359,436,95,'#ddc496');
    bloom(p,826,1313,482,166,'#b3ca7b');
    p.save();p.globalAlpha=q.blades;bloom(p,197,1367,455,101,'#95bd58');p.restore();
    for(let j=0;j<112;j++){
      const wet=j>=56,x=(j%56)*9+(wet?512:0);
      const g=wet?.59+.4*q.grass:q.blades;
      if(g<.01)continue;
      const y=wet?1290+63*seed(j+3):1347+31*seed(j+3);
      leaf(p,x,y,(32+53*seed(j+10))*g,(3+6*seed(j+33))*g,-2.21+seed(j+7)*1.24+.11*sin(3*t+j),
        wet&&q.grass<seed(2*j+3)?'#b7c67d':(j%2?'#7aa145':'#55894f'));
    }
    for(let j=0;j<9;j++){
      const sway=.105*sin(j+t*1.79);
      daisy(p,561+49*j,1301+20*sin(j),65+52*seed(j+78)+24*q.grass,.52+.29*seed(j)+.29*q.red,sway,q.red);
      daisy(p,45+j*55,1373+7*sin(j),(34+32*seed(3*j+7))*q.sprout,(.62+.38*seed(j+2))*q.flowers,sway,1);
    }
    for(const [i,f] of [q.large,q.small].entries()){
      const z=ease(0,a.speak,d);
      const startX=i?756:220,edge=i?963:58,target=i?742:212;
      const y=mix(61,212,z)+(i?1031:1114)*(.15*f+.85*f*f)+(1-f)*(10*sin(t*1.86+i));
      const x=mix(mix(startX,edge,ease(a.speak-.093,i?a.meadow-.03:a.dry-.055,d)),target,ease(.916,1,f));
      if(f<1){
        const r=i?1.1:.93-.22*ease(.24,.43,d);
        p.save();p.translate(x,y);p.scale(r,r);p.rotate(-.48+.11*sin(2*t+i));
        bloom(p,0,0,i?62:94,i?76:117,'#74bcd5');p.drawImage(drops[i],i?-37:-60,i?-44:-72);p.restore();
      }
      const splash=ease(i?a.land-.023:a.land+.01,i?a.land+.074:a.land+.13,d);
      if(splash>0&&splash<1){
        ripple(p,target,y,118,19,splash);
        for(let k=-3;k<=3;k++)pearl(p,target+29*k*splash,y-214*sin(PI*splash)*seed(k+74),6*(1-splash));
      }
    }
    p.fillStyle=texture;p.globalAlpha=.55;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
