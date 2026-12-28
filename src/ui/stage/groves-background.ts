/**
 * 《日月明》左页边留一块可数的坡地。固定第一棵的根和树干，从一到二再到三。
 * “独木”先退回一棵，末句才露出远处成片的树林。原字与组合方式都留给书页。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, crown, liftPaper, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { bloom, softEdges } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'groves'}>['art'];
const { sin, cos, PI }=Math;

export function planting(a:Art,d:number){
  const other=(from:number,to:number)=>ease(from+.005,to-.006,d)*(1-ease(a.grove+.035,a.alone,d))+ease(a.alone,a.together,d);
  return {
    pair:other(a.three,a.pair),third:other(a.pair,a.grove),woods:ease(a.together-.019,a.gold,d),
    friends:[1,ease(a.one,a.two,d),ease(a.two,a.three,d)],
  };
}

function sapling(p:Pen,leaves:HTMLCanvasElement,x:number,y:number,size:number,t:number){
  if(size<=.005)return;
  p.save();p.translate(x,y);p.scale(size,size);
  dot(p,0,-1,53,9,'#7c764549');
  p.rotate(.011*sin(t+x));
  shape(p,'M-8 2Q-3 -30 -9 -139L1 -181L3 -98Q1 -56 9 -1Z',wash(p,-172,0,'#96a363','#89714a','#795539'));
  stroke(p,'M-2 -62L-36 -110L-43 -133M-2 -98Q33 -128 34 -143M-28 -98L-64 -106','#8d754b',4.2);
  p.drawImage(leaves,-95,-271,178,191);
  for(let j=0;j<18;j++){
    const phi=2*PI*seed(j+19),x=72*cos(phi),y=-169+56*sin(phi);
    leaf(p,x,y,12+10*seed(j+17),9,phi+.26*sin(j+t*1.85),'#72a34bab');
  }
  p.restore();
}

export function createGrovesPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),base=paperWash(1414,'#edf7f5','#fffefb','#fffffa','#eef4d8'),tex=grain(p);
  const leaves=crown(221,['#bbda71','#89ba50','#4c984d']);
  const back=crown(214,['#e0db79','#9ac969','#6eb16d']);
  const child=(path:string)=>liftPaper(cut(ink,0,303,610,502,path),237,254);
  const classmate=[
    child('M127 365L148 325L140 294L144 263Q131 229 150 205L133 203Q117 137 171 140Q189 140 195 190L181 204L206 217L216 211L213 181L190 117L224 93L261 145L225 196L232 217L225 239L226 256L230 385L251 388L249 406L195 405L222 380L200 367L172 310L158 362L159 389L137 387Z'),
    child('M278 199Q264 122 321 132Q361 137 339 192L351 200L326 223L325 254L354 291L362 323L351 337L334 343L329 352L308 358L291 356L305 330L289 328L285 290L302 268L291 257L295 197Z'),
    child('M253 390Q251 357 286 357L307 356L350 327L368 287L377 271L345 269Q309 244 329 214Q371 180 395 218L392 250Q455 237 479 274L465 295L463 345L460 372L485 388L480 415L457 419L425 373L399 384L392 426L342 414L364 396L379 349L396 331L361 351L316 383L302 401L262 400Z'),
  ];
  const planted=softEdges(cut(ink,0,303,581,502),96);
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    const q=planting(a,d),work=ease(a.grove,a.alone,d);
    p.drawImage(base,0,0,1000,1414);
    const sunset=ease(0,a.field,d);
    p.save();p.globalAlpha=1-ease(a.field,a.one,d);
    bloom(p,103,157,124,105,'#fddc86');dot(p,103,157,46,46,'#f6af4f');
    p.translate(274,115-25*sunset);p.rotate(-.3);
    shape(p,'M-21 -48A51 51 0 1 1 -39 36Q46 26 -21 -48Z','#ebc579');p.restore();
    bloom(p,188,651,271,142,'#d9ebac');bloom(p,184,1179,601,334,'#e8efc4');
    p.save();p.globalAlpha=q.woods*.73;
    for(let j=0;j<12;j++)sapling(p,back,47+31*j-18*d,507+44*seed(j+18),.54+.35*seed(j),t);
    p.restore();
    const high=1+.17*q.woods;
    sapling(p,back,212,577,.93*high*q.third,t);
    sapling(p,leaves,95,655,.94*high,t);
    sapling(p,leaves,319,654,.89*high*q.pair,t);
    for(let j=0;j<21;j++)leaf(p,47+15*j,671+22*seed(j),29,7,-1.94+seed(j+30)*.86,'#a2c361');
    const scale=.69+.15*work;
    const lift=244*fold*(1-ease(a.grove,a.together,d));
    const x=26+24*d,y=1170-425*scale-lift;
    // 下半页的三位同伴按“从”“众”聚到树旁，再交给原书完整插图。
    p.save();p.globalAlpha=1-ease(.71,.82,d);
    for(let j=0;j<3;j++){
      const near=q.friends[j];
      p.save();p.globalAlpha*=near;p.translate(x+63*(1-near),y);
      p.scale(scale,scale);
      dot(p,[175,326,412][j],[387,360,421][j],64,8,'#9381523f');
      if(j===0)dot(p,218,398,39,9,'#ad6f3e85');
      if(j===1){
        // 第三位同伴原先遮住了蓝衣孩子的袖口、裤脚和鞋。两个人时补齐，再让前景自然挡住。
        shape(p,'M317 235L333 197Q367 190 365 246L351 263L327 262Z','#60b4d6','#478b9c',1.5);
        shape(p,'M345 320L360 317L361 351L333 353Z','#554e9d');
        shape(p,'M331 350L359 346Q371 362 356 363L328 362Q324 357 331 350Z','#f7e0a3','#7f7263',1.4);
        stroke(p,'M329 360L361 359','#fffbea',3);
      }
      p.drawImage(classmate[j],0,0);
      if(j===1){
        shape(p,'M328 205Q343 188 351 204L347 251L334 278L320 261Z',wash(p,204,278,'#68bedc','#4296c5','#ecf6fb'),'#4f9abe',1);
        shape(p,'M331 264Q351 259 363 293L364 343L341 347Q333 327 327 297Z',wash(p,259,350,'#48478d','#6458a1'),'#4c467b',1);
        stroke(p,'M311 354L327 351','#fffbe8',3);
      }
      p.restore();
    }
    p.restore();p.save();p.globalAlpha=ease(.71,.82,d);p.translate(x,y);p.scale(scale,scale);p.drawImage(planted,0,0);
    p.restore();p.save();p.globalAlpha=q.woods;
    bloom(p,840,1155,301,212,'#c6de88');
    for(let j=0;j<6;j++)sapling(p,j%2?back:leaves,565+85*j,1177+112*seed(j),.56+.315*seed(j+17),t);
    p.restore();p.fillStyle=tex;p.globalAlpha=.42;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
