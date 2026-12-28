/**
 * 《小小的船》把跨页图里的月牙与身旁的星星移到课文上方。保留书上的孩子和月牙轮廓，
 * 用同一架前进的相机投影不同深度的星星，越过船沿，最后从船上仰望夜空。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, paperWash, seed } from './scene-watercolor.ts';
import { bloom } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'moonboat'}>['art'];
const { sin }=Math;

export function starPass(d:number,z:number){
  // 近星经过视点以后离开画面，远星仍留在原来那片天。
  const distance=z-.84*d;
  return { scale:z/Math.max(.12,distance), light:ease(.12,.38,distance) };
}

export function createMoonboatPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),base=paperWash(1414,'#eff8f8','#fffdfb','#fff');
  const surface=grain(p);
  const moon=cut(ink,50,1086,611,432,
    'M230 330Q282 349 322 345L322 337Q326 326 341 341L353 340L376 308L385 284Q391 278 415 276L436 260Q401 255 382 227L380 215L362 202L364 193L380 196L389 192L395 210L417 231L445 242L437 230L435 211L443 198Q440 181 460 178Q495 172 512 204Q537 142 516 59C627 132 610 288 502 380Q345 471 230 330Z');
  const friends=cut(ink,50,1086,242,211,
    'M30 122Q27 109 62 86Q75 74 80 51Q93 17 117 42L144 67Q141 47 169 54L191 37Q205 31 210 52L234 72Q240 84 215 99Q207 138 184 112L191 152Q194 182 150 169L131 163Q100 211 81 189L66 155Z');
  const lit=cut(ink,357,1013,124,124,'M42 65Q48 60 56 59Q66 39 74 58L87 64Q89 69 81 76L80 89Q76 94 66 89Q45 98 47 82L48 76Z');
  return (_time:number,t:number,d:number)=>{
    const approach=ease(a.dusk,a.tips,d),board=ease(a.tips,a.stars,d);
    const gaze=ease(a.aboard,a.deep,d);
    p.drawImage(base,0,0,1000,1414);
    bloom(p,806-25*d,209,704,456,'#a5d4ec');
    bloom(p,949-28*board,268,384,399,'#2c79ab');
    bloom(p,865,188,249,244,'#367eb2');
    for(let j=0;j<38;j++){
      const {scale,light}=starPass(d,1.12+seed(j+123)*6);
      const x=825+(seed(j+34)*750-570-20*d)*scale;
      const y=297+(seed(j+291)*465-307+46*gaze)*scale;
      if(y>535||x<610&&y>102)continue;
      const r=(1.8+seed(j)*2.4)*scale;
      p.save();p.globalAlpha=light*(.64+.32*sin(1.66*t+j*17.1));
      dot(p,x,y,r*.46,r*1.69,'#fffedd');dot(p,x,y,r*1.49,r*.52,'#fffce5');
      p.restore();
    }
    for(let j=0;j<3;j++){
      const {scale,light}=starPass(d,1.36+j*.48);
      const x=[310,859,981][j]+(j===1?-61:58)*(scale-1);
      const y=[79,65,372][j]+(42+15*j)*gaze+5*sin(.48*t+j);
      p.save();p.globalAlpha=light*.89;p.translate(x,y);p.rotate(.2*sin(.75*t+j));p.scale(.681*scale,.681*scale);
      bloom(p,0,0,73,73,'#fff7c1');p.drawImage(lit,-64,-71);p.restore();
    }
    const x=809-44*approach+91*board,y=272+38*approach+46*board+429*gaze+4*sin(.81*t);
    const k=.47+.222*approach+.38*board;
    p.save();p.translate(x,y);p.rotate(-.18+.22*approach+.045*sin(.77*t));p.scale(k,k);
    p.globalAlpha=1-ease(.32,.79,gaze);bloom(p,37,15,239,217,'#fff1ba');
    p.drawImage(moon,-405,-235);p.restore();
    // 两颗眨眼的星在近处掠过，云沿比远天移动得更快。
    const pair=starPass(d,.905);
    p.save();p.globalAlpha=pair.light;p.translate(657-64*(pair.scale-1),75-35*(pair.scale-1));
    p.rotate(-.18+.07*sin(t));p.scale(.367*pair.scale,.367*pair.scale);p.drawImage(friends,-120,-92);p.restore();
    p.save();p.globalAlpha=gaze;p.translate(812,244+34*gaze);p.scale(.86,.86);p.rotate(.1*sin(.94*t));
    p.drawImage(friends,-100,-90);p.restore();
    const drift=33*sin(.28*t)-307*d;
    for(let j=0;j<6;j++)bloom(p,36+147*j+drift,569+37*sin(j*2)+34*board,177,111,'#fbffff',-.18);
    p.fillStyle=surface;p.globalAlpha=.57;p.fillRect(0,0,1000,675);p.globalAlpha=1;
  };
}
