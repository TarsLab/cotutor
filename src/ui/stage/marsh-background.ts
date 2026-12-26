/**
 * 《青蛙卖泥塘》把开头插牌和结尾的两幅水彩放回同一段岸线。按滑杆重建各层，
 * 拖回去可以一件一件拿掉改造，不保留刚才的树或屋。中页只剩页脚和左缘能画引水。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, crown, cut, dot, grain, leaf, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer:'marsh' }>['art'];
const { sin, cos, PI } = Math;

function pictures(ink: HTMLImageElement) {
  // 先有青蛙，再从它伸出的手下竖起木牌。保留牌上本来的手写字。
  const sign=cut(ink,0,321,360,405,
    'M218 242L333 208L346 211L345 268L299 287L296 388L267 387L269 296L229 311L217 305Z');
  const selling=cut(ink,0,321,360,405,
    'M131 146Q119 101 150 101L171 103Q181 67 208 94Q279 87 259 125L249 146L246 187L287 162L324 158L301 168L324 178L313 179L316 191L303 181L302 192L292 176Q279 211 230 217L228 232L257 224L280 220L289 224L274 230L293 247L283 248L263 237L274 254L266 254L257 244L239 250L217 247L217 287L201 292L201 310L188 312L189 345L218 349L232 364L211 357L220 372L204 363L207 378L174 361L167 312L146 312L135 354L162 361L185 359L168 367L184 379L161 373L167 389L144 380L113 370L122 310Q81 295 106 222L123 204L152 188Q113 177 131 146Z');
  const happy=cut(ink,715,530,714,487,
    'M232 260Q248 233 275 252Q326 235 343 237L355 238L338 221L316 170L310 176L305 194L300 189L301 171L281 188L276 182L296 167L270 164L266 156L295 158L281 145L285 140L322 156L355 205L381 221Q367 170 426 158Q454 120 484 164L486 180L499 183Q537 155 541 202L532 222Q553 283 521 283L497 306L516 317L559 310L605 326L579 330L600 347L594 351L569 339L580 365L568 360L561 340Q514 346 461 332L432 363L380 380L377 405L315 394L310 386L315 355L298 329L262 314L257 274L249 290L234 297L242 261Z',true);
  const violet=cut(ink,715,530,714,487,
    'M0 131Q27 134 56 177Q92 123 97 190L94 134L109 105Q135 68 163 62Q161 93 130 117L106 136L104 189L135 177L128 157L159 123L198 123L228 158L205 220L201 252L225 261L240 270L234 301L248 309L235 334L198 348L274 352L297 366L260 392L285 446L344 408L362 475L383 487H0Z',true);
  const butterfly=cut(ink,715,530,714,487,
    'M264 434Q251 419 269 437Q257 403 292 386L302 410Q344 388 334 434Q325 461 307 462Q302 486 284 473L273 452L256 453Z',true);
  return {sign,selling,happy,violet,butterfly};
}

function lawn() {
  const c=layer(1072,500);
  c.fillStyle=wash(c,0,500,'#badd7e00','#a9c874','#91bd58','#a1c562','#bedc84');
  c.fillRect(0,0,1072,500);
  for(let i=0;i<3800;i++){
    const x=1072*seed(i+23), y=85+415*seed(i);
    c.globalAlpha=ease(85,162,y);
    dot(c,x,y,seed(i+33)*16,seed(i+49)*4,i%3?'#fbffd326':'#3979431a',-.24);
    leaf(c,x,y,5+seed(i+54)*16,3,-2.3+1.34*seed(i+17),i%4?'#4176417d':'#eff8a77f');
  }
  return c.canvas;
}

function grove() {
  const p=layer(426,329);
  const top=crown(202,['#d9e566','#8ac551','#54894b']);
  shape(p,'M186 329L196 204L135 100L202 183L235 87L222 199L307 148L222 212L217 329Z',
    wash(p,101,328,'#6d613b','#986843','#896745'),'#6b634563',1);
  p.drawImage(top,4,64,209,194);p.drawImage(top,207,50,210,197);p.drawImage(top,98,0,217,196);
  stroke(p,'M201 316L211 192L235 157 M198 202L121 178 M199 252Q262 240 335 170','#726034',6);
  stroke(p,'M205 320L215 260L209 227M256 227L286 175M159 190L132 140','#967c50',3.5);
  for(let i=0;i<60;i++){
    const x=90+251*seed(i+47), y=123+84*seed(i)-40*sin(x*.04);
    leaf(p,x,y,12+seed(2*i)*26,13,i,i%2?'#adc941c9':'#35823ec7');
  }
  // 一本书里只看见这一户，沿着路就能找到门。
  const home=layer(277,199);
  shape(home,'M24 87L103 37L247 78V171L103 189L27 167Z',wash(home,75,195,'#ae7952','#fff0bf','#f9d696'),'#b47c59',2);
  shape(home,'M27 85L103 47L103 188L27 167Z','#e7b974');
  shape(home,'M196 10H214V53H196Z','#c6754f','#914d3b',2);
  shape(home,'M5 102L76 28L202 27L273 90L112 109L68 60Z',wash(home,23,121,'#ffae5a','#d7653b','#a94f3c'),'#964932',3);
  for(let i=0;i<10;i++){
    home.save();home.translate(82+13*i,31);
    stroke(home,'M0 0Q21 24 44 61','#f5b572b0',3);home.restore();
  }
  shape(home,'M140 182V129Q156 109 174 126V178Z','#6a7959','#965c3e',3);
  dot(home,165,152,2.9,2.9,'#ffe7a0');
  shape(home,'M196 125L226 122V150L196 154Z M48 107H75V139H48Z','#739391','#a8593b',4);
  stroke(home,'M212 124V151M197 139L226 135M48 123H74M61 109V140','#f9eebd',3);
  return {tree:p.canvas,home:home.canvas};
}

// 竹管分节接好以后才出水。中页的管口靠左，和页脚的小塘连在一起。
function pipe(c:Pen, length:number, connected:number, flow:number, t:number) {
  const w=length/5;
  for(let i=0;i<5;i++){
    const width=Math.min(1,connected*5-i)*w;
    if(width<=0) break;
    const x=w*i;
    c.fillStyle=wash(c,0,22,'#617434','#b7c74d','#899c45','#3f7138');
    c.fillRect(x,0,width,22);
    dot(c,x,11,4,12,'#7c8734');
    stroke(c,'M'+x+' 4h'+width,'#e5de7a',2);
  }
  if(connected>.98){
    dot(c,length,11,6,11,'#e3d38a');dot(c,length,11,4,8,'#626735');
    if(flow>0){
      c.save();c.translate(length,13);
      const w=flow*(7+sin(4*t));
      stroke(c,'M0 0 Q25 5 34 58','#69b9cb',w+2);
      stroke(c,'M0 -1 Q27 6 35 57','#e3fbff',w*.64);
      for(let i=0;i<13;i++) {
        const f=(t*1.62+seed(19+i))%1;
        dot(c,34+(seed(i)-.5)*38*f,57-50*f*(1-f),2*flow,2.8*flow,'#fff');
      }
      c.restore();
    }
  }
}

function wing(c:Pen,img:HTMLCanvasElement,x:number,y:number,t:number,w:number){
  c.save(); c.translate(x,y); c.rotate(sin(t)*.29-.32);
  c.scale((.64+.36*cos(14*t))*w,w);c.drawImage(img,250,380,96,106,-48,-53,96,106);c.restore();
}

export function createMarshPainter(canvas:HTMLCanvasElement, ink:HTMLImageElement, art:Art, index:number) {
  const c=brush(canvas), paper=grain(c), grass=lawn(), {tree,home}=grove();
  const {sign,selling,happy,violet,butterfly}=pictures(ink);
  const mini=index===1;
  return (time:number,t:number,d:number,manual:boolean)=>{
    // 每步在下一步之前完成，改动讲稿的停点时，收牌也不会早于盖房。
    const planting=(d-art.grass)/(art.water-art.grass), filling=(d-art.water)/(art.trees-art.water);
    const grow=ease(0,.55,planting), connect=ease(.64,1,planting);
    const full=ease(0,.74,filling), trees=ease(art.trees,art.flowers,d);
    const flowers=ease(art.flowers,art.path,d), road=ease(art.path,art.house,d);
    const house=ease(art.house,art.house+.7*(art.stay-art.house),d);
    const rethink=(d-art.stay)/(1-art.stay), stay=ease(.31,.79,rethink);
    const leap=sin(PI*stay);
    const stream=ease(0,.15,filling)*(1-.78*ease(art.trees,art.path,d));
    const swaying=sin(1.23*t);
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    c.save();
    // 引水这一页的文字一直排到 1240。页边的近景管口与页底远景同时保留。
    if(mini){
      c.translate(-16,1246); c.scale(.593,.21);
    } else c.translate(0,index===0?832:792);
    c.fillStyle=wash(c,0,487,'#fcf8e900','#faecd9','#dfb694','#f4d2ac','#ffedce');
    c.fillRect(-290,0,2450,700);
    c.globalAlpha=grow;
    c.drawImage(grass,-57-15*d,42,1158,561);
    if(mini) {c.drawImage(grass,-350,42,475,561);c.drawImage(grass,1066,42,1000,561);}
    c.fillStyle='#bedc84';c.fillRect(-240,600,2250,200);
    c.globalAlpha=1;
    if(road>0) {
      c.save();
      c.beginPath();c.rect(0,562-458*road,1062,580);c.clip();
      shape(c,'M782 165C748 245 994 251 953 356Q934 408 708 493L925 620L810 699L584 504Q570 434 763 393C1109 286 693 267 766 149Z',wash(c,149,571,'#ebc583','#ebca8b','#f7dcac'),'#d1b3768b',3);
      for(let j=0;j<12;j++)dot(c,795+88*sin(j*.21),208+14*j,5*seed(j),2,'#c99e6c75');
      c.restore();
    }
    if(house) c.drawImage(home,663+11*d,193-176*house,239,176*house);
    if(trees){
      c.drawImage(tree,848-23*d,269-264*trees,297,260*trees);
      c.drawImage(tree,184-45*d+3*swaying,206-218*trees,269,220*trees);
      if(trees>.92){
        c.save();c.translate(327+2*swaying,137);
        shape(c,'M0 2L-28 -13L-20 5L-11 9Z','#376775');
        dot(c,2,1,15,10,'#39657c');dot(c,12,-8,8,8,'#467389');
        dot(c,1,5,11,6,'#f1c876');dot(c,14,-9,1.7,1.7,'#152f38');
        shape(c,'M20 -9L28 -6L19 -5Z','#dd823a'); c.restore();
      }
    }
    c.globalAlpha=1-trees;
    if(!mini) {
      c.fillStyle=wash(c,67,125,'#edcc7a','#b9853c','#e7b861');
      c.fillRect(-18,69,417,15);c.fillRect(-18,120,417,15);
      dot(c,162,153,249,11,'#7b502528');
      for(let i=0;i<5;i++){
        c.save();c.translate(32+i*84,151);
        shape(c,'M-15 0V-105L0 -124L16 -105V0Z',wash(c,-112,0,'#f8dd8c','#da974a'),'#cf9355',1);
        c.restore();
      }
    }
    c.globalAlpha=1;
    // 塘岸固定，露在外面的泥滩随水位上升逐渐变窄。引水的小图也保留这条岸线。
    const x=mini?469:422+54*d, y=mini?309:297, width=378;
    const cy=y+18*(1-full), rx=width*(.56+.44*full), ry=64+61*full;
    dot(c,x,y,width+19,138,'#b8884e52');
    dot(c,x,y,width+7,131,'#f1d790');
    dot(c,x,y,width,125,wash(c,y-125,y+125,'#976446','#c09060','#d6aa7e','#cf9368'));
    for(let j=0;j<116;j++) {
      const a=seed(j+16)*2*PI, r=.58+.37*seed(j+56);
      dot(c,x+width*r*cos(a),y+122*r*sin(a),3+11*seed(j),1.5+3*seed(j+14),j%2?'#86533761':'#f1d3a564');
    }
    c.save();c.beginPath();c.ellipse(x,cy,rx,ry,0,0,2*PI);c.clip();
    c.fillStyle=wash(c,cy-ry,cy+ry,'#b1c49c','#89bfd1','#c2d9dd','#93b7cd');c.fillRect(x-rx,cy-ry,2*rx,2*ry);
    c.globalAlpha=.72-.55*full;
    c.drawImage(ink,361,519,96,100,x-rx,cy-ry,2*rx,2*ry);
    c.globalAlpha=.42*(1-full);
    c.fillStyle='#b89255';c.fillRect(x-rx,cy-ry,2*rx,2*ry);
    for(let j=0;j<6;j++) {
      c.beginPath(); c.ellipse(x+10,cy,rx*(.34+j*.105),ry*(.35+j*.11),0,0,2*PI);
      c.lineWidth=6; c.strokeStyle=j%2?'#f4edbc42':'#3c82ad36'; c.stroke();
    }
    c.globalAlpha=1;
    for(let j=0;j<81;j++){
      dot(c,x+(seed(j)-.5)*rx*2+7*sin(t+j),cy+(seed(j+81)-.5)*2*ry,4+27*seed(j+27),1.5,j%3?'#fffdf875':'#3a92ac77');
    }
    for(let j=0;j<6;j++) ring(c,x+58,cy+21,rx*.7,ry*.7,j/6+t*.13,'#f7fffd');
    c.restore();
    if(!mini){
      c.save();c.translate(1008,153);c.scale(-1,1);c.rotate(.171);
      pipe(c,253,connect,stream,t);c.restore();
      if(stream) {
        // 最初水浅，水从坡面淌到塘里。涨满后竹管落点就在水面上。
        const bankFlow=stream*(1-ease(.18,.69,full));
        if(bankFlow){
          stroke(c,'M733 264Q710 283 684 280Q654 278 631 303','#8ac1cd',14*bankFlow);
          stroke(c,'M733 264Q710 283 684 280Q654 278 631 303','#edfff6',3*bankFlow);
        }
        ring(c,738,262,78,18,t*.84,'#fff');
      }
    }
    if(full){
      c.globalAlpha=full;
      for(let j=0;j<4;j++){
        c.save();c.translate(535+55*j,285+21*sin(t*.86+j*21));
        c.scale(j===1?1.1:.67,.5);c.rotate(.27*j);
        c.beginPath();c.moveTo(0,0);c.arc(0,0,74,.197,6);c.closePath();
        c.fillStyle=wash(c,-70,80,'#b7d152','#7da749','#a1bb36');c.fill();
        for(let k=0;k<8;k++) stroke(c,'M0 0L'+cos(k*.75)*63+' '+sin(k*.75)*63,'#658b3f');
        c.restore();
      }
      c.globalAlpha=1;
    }
    if(flowers){
      for(let i=0;i<54;i++){
        const xx=334+seed(12+i)*650, yy=i<33?169+seed(i)*38:430+seed(i)*91;
        if(road && xx>609 && xx<805 && yy>400)continue;
        const r=(4+seed(i+1)*5)*flowers;
        for(let j=0;j<5;j++) dot(c,xx+r*cos(j*1.257),yy+r*sin(j*1.257),r*.82,r*.65,['#f9f1df','#f58b63','#f7b06b'][i%3]);
        dot(c,xx,yy,r*.42,r*.46,'#edc12d');
      }
      c.globalAlpha=flowers;
      if(mini) c.drawImage(violet,-74,551-404*flowers,545,404*flowers);
      if(!mini) wing(c,butterfly,527+168*cos(.42*t),134+55*sin(.92*t),t,.56);
    }
    if(!mini && stay<1) {
      c.globalAlpha=1-stay;
      const x=32+242*d;
      // 岸线在脚边探进水中，插牌的位置高于水面。
      const shore=new Path2D('M0 303 Q180 377 228 371 Q471 351 554 392 Q520 435 401 431L0 460Z');
      c.save();c.clip(shore);
      c.fillStyle=wash(c,358,449,'#ce9965','#f1cda6','#f3d8b000'); c.fillRect(0,297,573,172);
      c.globalAlpha=(1-stay)*grow;c.drawImage(grass,-57-15*d,42,1158,561);c.restore();
      dot(c,x+210,394,156,9,'#80452033');
      const raise=manual?1:ease(...art.sign,time);
      c.save();
      c.translate(x+270,391);
      c.rotate((1-raise)*.53);
      c.globalAlpha=raise*(1-ease(0,.31,rethink));
      c.drawImage(sign,-270,-371,345,388);
      c.restore();
      // 一块木牌消失后，青蛙跳起来。跃到最高处换姿势，停在任意位置都只有一只青蛙。
      c.globalAlpha=1;
      if(stay<.5) c.drawImage(selling,x+141*stay,20-83*leap+sin(t*1.6)*2,345,388);
    }
    if(stay>=.5 && !mini) {
      const lift=sin(t*1.66);
      // 原图的脚藏在叶后。跳到水面时补出弯曲的腿和蹼，脚尖着地处留一圈涟漪。
      dot(c,509,425,75,18,'#65943480');
      c.save();c.translate(157-141*(1-stay),-34-83*leap-8*lift);
      shape(c,'M247 257Q204 219 194 260L194 282L188 312Q202 311 213 283L236 299Q245 297 240 276L254 275Z',
        wash(c,241,298,'#32642d','#8aba38','#6b933a'),'#49782e',2);
      stroke(c,'M213 247L217 257 M230 253L232 262','#275232',6);
      dot(c,349,456,74,14,'#3f6e1725');
      shape(c,'M331 382Q343 418 324 435Q318 455 341 458L412 459Q421 450 373 448Q413 443 403 437Q384 437 364 442Q376 421 376 383Z',
        wash(c,380,454,'#59903c','#8baf36','#68882a'),'#52733e',2);
      stroke(c,'M352 404L362 407 M345 421L354 423','#275232',6);
      c.drawImage(happy,0,0);
      c.restore();
      wing(c,butterfly,261+39*sin(.72*t),417+18*sin(t),t,.92);
    }
    if(!mini && flowers) {
      c.save();c.globalAlpha=flowers;
      c.translate((index===2?-160:-250)+122*d+4*swaying,index===2?562:459);c.rotate(-.13*(1-stay));
      const h=index===2?515:357;
      c.drawImage(violet,0,-h*flowers,h*1.466,h*flowers);
      c.restore();
    }
    c.restore();
    if(mini){
      c.save();c.translate(12,889);c.rotate(1.456);c.scale(1,-1);
      pipe(c,389,connect,stream,t);c.restore();
      if(stream) ring(c,130,1303,45,9,t*.91,'#fff');
    }
    c.fillStyle=paper;c.fillRect(0,mini?870:812,1000,601);
  };
}
