/**
 * 《寒号鸟》三页共用一个河谷。崖缝里的小兽、衔草和停在枝头的喜鹊均取自本册。
 * 镜头沿河岸向另一侧走，远山移动慢，过近的树枝会从眼前掠过。倒拖不会改变季节。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer:'homes' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

function wash(c: Pen, y: number, end: number, ...colors: string[]) {
  const g = c.createLinearGradient(0,y,0,end);
  colors.forEach((v,i) => g.addColorStop(i/(colors.length-1),v));
  return g;
}

function oval(c: Pen, x: number, y: number, w: number, h: number, color: string, angle = 0) {
  c.fillStyle = color;
  c.beginPath(); c.ellipse(x,y,w,h,angle,0,2*PI); c.fill();
}

// 第二幅画比第一幅低 514 像素。用局部坐标描边，羽毛内部的白色也能保留下来。
function parts(ink: HTMLImageElement) {
  function cut(top: number, x: number, y: number, w: number, h: number, edge: string) {
    const c=layer(w,h);
    c.translate(-x,-y); c.clip(new Path2D(edge)); c.drawImage(ink,0,-top);
    return c.canvas;
  }
  const cliff=cut(0,0,0,531,514,'M0 0H421L419 34Q460 42 436 129Q415 159 414 250Q418 283 438 314Q438 352 487 386L530 510H0Z');
  const gap=cliff.getContext('2d')!;
  gap.resetTransform();
  gap.fillStyle=wash(gap,245,332,'#392e23','#1e1e17','#66503a');
  gap.fill(new Path2D('M39 268 Q99 276 208 266 L236 259Q297 271 314 248L320 255L346 281L374 292Q306 297 273 318L232 311Q209 318 166 324L113 321L57 327L0 333V303Z'));
  const sleeper=cut(0,99,263,161,65,'M100 311Q109 293 127 287L121 274Q137 270 151 273L191 266Q234 267 245 274L256 291Q260 300 251 317L225 312Q118 338 100 311');
  const treeBird=cut(514,104,169,208,114,'M107 171L202 213L259 216Q284 203 298 218L312 232L295 226L286 233Q275 249 249 257L247 269L261 280L246 277L239 258L225 258L221 265L217 262L215 251L201 235L110 188L109 180L133 190L109 177Z');
  const body=cut(0,457,222,174,70,'M460 223Q488 234 552 251L583 252Q604 239 613 258L630 266L628 271L614 264L598 283L586 292L599 271Q566 299 529 263Q460 243 460 223');
  const wing=cut(0,528,133,104,136,'M564 266Q517 214 535 167L538 146L545 157L544 138L558 155L552 138L562 155L567 133L573 163L579 149L581 203L596 183L610 171L604 185L629 172L620 192L630 187L592 255Z');
  const peak=cut(514,361,85,385,367,'M361 295Q389 230 433 211L465 187L546 96L574 92Q612 93 646 130L727 203L746 210V442L454 445L378 395L390 335L361 338Z');
  const mountain=peak.getContext('2d')!;
  mountain.resetTransform(); mountain.globalCompositeOperation='destination-in';
  const side=mountain.createLinearGradient(0,0,385,0);
  side.addColorStop(0,'#0000'); side.addColorStop(.28,'#000'); side.addColorStop(.72,'#000'); side.addColorStop(1,'#0000');
  mountain.fillStyle=side; mountain.fillRect(0,0,385,367);
  mountain.fillStyle=wash(mountain,179,314,'#000','#0000'); mountain.fillRect(0,0,385,367);
  // 书上崖脚化入留白。镜头退到河心会露出上下两端，用同一块岩石的纵纹补全。
  const wall=layer(560,1160);
  wall.translate(0,440);
  wall.save();
  wall.clip(new Path2D('M0 -440H383L397 -377L364 -258L437 -85L421 -48V21H0Z'));
  wall.drawImage(cliff,0,0,420,44,0,-440,444,460); wall.restore();
  wall.save();
  wall.clip(new Path2D('M0 325H425L436 417L426 513L473 572L525 691L558 719H0Z'));
  wall.drawImage(cliff,3,0,395,211,0,327,558,402);
  wall.fillStyle=wash(wall,344,635,'#5c4533','#3a291977','#ac957200');
  wall.fillRect(0,327,558,402); wall.restore();
  wall.save();
  wall.clip(new Path2D('M0 0H461L437 330L414 348Q377 407 252 415Q149 432 83 410L0 409Z'));
  wall.drawImage(cliff,0,0); wall.restore();
  wall.save();
  wall.clip(new Path2D('M0 -430H350L406 -102L420 -59L414 48L372 125L326 175L69 201L0 189Z'));
  wall.drawImage(cliff,0,0,420,206,0,-414,420,620); wall.restore();
  return { cliff:wall.canvas,sleeper,treeBird,body,wing,peak };
}

// 树干、窝底、窝沿只在入画时画一次。分开窝底和窝沿，喜鹊可以落进草窝里。
function poplar() {
  const bark=layer(854,810), cup=layer(390,199), rim=layer(390,199);
  const trunk=new Path2D('M520 810Q534 448 499 388Q387 374 252 344L100 313L43 277L117 307L229 325L119 176L62 148L115 164L111 91L136 169L241 288L216 189L263 294L293 331L467 347L330 182L282 65L319 129L344 53L337 154L477 301L453 128L490 221L512 0L535 182L653 67L575 199L826 111L737 164L596 221L530 315L544 371L681 299L808 290L686 320L582 394Q585 560 672 810Z');
  bark.save(); bark.clip(trunk);
  bark.fillStyle=wash(bark,90,690,'#77736a','#ac916c','#6f6255','#635042'); bark.fill(trunk);
  for(let i=0;i<3300;i++){
    const x=95+(i*79.615)%692, y=i*31.693%810;
    oval(bark,x,y,1+i%4,4+i%14,i%2?'#fff4ce25':'#3a363238',x<491 ? -.96 : -.1+sin(i)*.16);
  }
  bark.restore();
  bark.strokeStyle='#5b584c91'; bark.lineWidth=2; bark.stroke(trunk);
  // 裸枝的小杈和越冬芽，托出窝外的积雪。
  const twigs=new Path2D('M113 107Q106 85 87 77M96 82L96 67M88 299Q44 271 20 242M54 279L43 239M336 88L330 30M304 111L244 76M177 220L163 126L139 104M163 148L180 109M455 144L451 111L413 55M465 157L488 77L482 38M645 84L682 35M638 91L645 42M637 311L655 240L683 216M661 249L651 227');
  bark.lineWidth=3.2; bark.lineCap='round'; bark.stroke(twigs);
  bark.strokeStyle='#4c433950'; bark.lineWidth=1.2;
  for(let i=0;i<22;i++){
    const x=539+i*2;
    bark.beginPath(); bark.moveTo(x,407+46*sin(i)); bark.quadraticCurveTo(x-29,488,x+21,680+79*cos(i)); bark.stroke();
  }
  cup.fillStyle=wash(cup,27,179,'#bc9667','#85532f','#624329');
  cup.fill(new Path2D('M38 42Q192 -15 352 42Q326 173 239 178L154 171Q66 164 38 42'));
  oval(cup,196,58,162,41,'#784f33');
  oval(cup,196,62,136,33,'#62422a');
  for(let i=0;i<150;i++){
    const u=(i*3.61)%1, x=60+25*sin(i*2.7)+61*u;
    const y=36+sin(13*i)*13+60*u, c=i%4 ? rim : cup;
    c.beginPath(); c.moveTo(x-28,y);
    c.quadraticCurveTo(168+sin(i)*71, (c===rim?120:3)+132*u,405-x,y-3+sin(i*17)*29);
    c.lineWidth=.9+i%5;
    c.strokeStyle=['#cba36aaf','#b1804e95','#5b39287e','#78482bcc','#f1c980ba'][i%5];
    c.stroke();
  }
  return {trunk:bark.canvas,cup:cup.canvas,rim:rim.canvas};
}

function river(c: Pen, t: number, z: number, cold: number) {
  c.save();
  c.translate(477-193*(z-.5),0);
  const banks=new Path2D('M26 388C-219 414 128 465 -54 497Q-273 530 -646 679V714H824Q660 586 104 535C-56 514 201 473 28 434Q-95 408 31 388Z');
  c.strokeStyle=cold>.2?'#bbd0c8':'#b9bf84'; c.lineWidth=6; c.stroke(banks);
  c.save();
  c.clip(banks);
  c.fillStyle=wash(c,387,649,'#e0f1de','#96c5bc','#6eb3b9','#468c9a'); c.fillRect(-760,344,1700,380);
  c.fillStyle='rgba(219,234,241,'+cold*.39+')'; c.fillRect(-760,344,1700,380);
  for(let i=0;i<117;i++){
    const d=(i*.618+t*.064)%1;
    const x=78*cos(10*d)-22+sin(i*37)*434*d;
    oval(c,x,390+312*d,3+34*d,1.7*d,'#ffffffe0');
  }
  c.restore();
  for (const side of [-1,1]) {
    c.save(); c.translate(side*163,side===1 ? 521:505);
    for(let i=0;i<116;i++) {
      const dx=i*2.62, h=28+14*sin(i*7)+13*cos(i*.13);
      const x=dx*side, y=dx*.18+14*sin(i*7);
      c.beginPath(); c.moveTo(x,y);
      c.quadraticCurveTo(x+sin(i)*5,y-h*.59,x+22*sin(i)+2*sin(t*2),y-h);
      c.strokeStyle=cold>.3?'#716e515e':'#82612564'; c.lineWidth=.8+i%3; c.stroke();
    }
    c.restore();
  }
  c.restore();
}

export function createHomesPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art, page: number) {
  canvas.width=1250; canvas.height=1766;
  const c=canvas.getContext('2d')!;
  c.scale(1.25,1.25);
  const {cliff,sleeper,treeBird,body,wing,peak}=parts(ink);
  const {trunk,cup,rim}=poplar();
  const intro=page===0, last=page===2;
  return (time: number,t: number,z: number,manual: boolean) => {
    const moment=manual && time===0 ? art.blizzard+3 : time;
    const built=ease(art.build-.2,art.build+2,moment);
    const snow=ease(art.blizzard,art.blizzard+1.8,moment);
    const morning=ease(art.dawn,art.dawn+1.5,moment);
    const freeze=ease(art.winter-.5,art.winter+1.5,moment)-ease(art.thaw,art.thaw+1,moment);
    const wind=freeze*.74+snow*(1-.93*morning), cold=freeze*.75+snow*(1-.29*morning);
    const fall=ease(8.5,9.8,moment)-ease(10,11,moment);
    c.fillStyle=wash(c,0,1413,'#ffefd8','#fffcf8','#fff','#fcf9ea');
    c.fillRect(0,0,1000,1414);
    if(intro) {
      c.save(); c.translate(0,1049); c.scale(1,.53);
      c.globalAlpha=.6; river(c,t,z,cold);
      c.restore();
    }
    c.save();
    if(last){ c.translate(0,852); c.scale(1,.85); }
    if(intro) c.scale(1,.393);
    c.beginPath(); c.rect(0,0,1000,700); c.clip();
    c.fillStyle=wash(c,0,620,'#f5ce98','#ffebad','#f7f2ce','#d5bb8c'); c.fillRect(0,0,1000,700);
    c.globalAlpha=cold;
    c.fillStyle=wash(c,0,654,'#7da5bf','#bed9e3','#edf6f8','#fff'); c.fillRect(0,0,1000,700);
    c.globalAlpha=1;
    const sx=732-421*z, sy=136+22*morning;
    const light=c.createRadialGradient(sx,sy,37,sx,sy,221);
    light.addColorStop(0,'#fffadc'); light.addColorStop(1,'#ffedb800');
    c.globalAlpha=1-.91*wind;
    c.fillStyle=light; c.fillRect(sx-221,sy-221,442,442);
    oval(c,sx,sy,49,49,'#ffffed');
    c.globalAlpha=1;
    // 山脊、草岸和河湾各自按距离改变取景，山尖上的积雪比深谷的更早显现。
    for(let i=0;i<5;i++){
      c.save(); c.globalAlpha=(.24+i*.063)*(intro?.48:1);
      c.translate(110+274*i-z*(101+31*i),392+i*11);
      c.scale(i%2?1:-1,1);
      c.drawImage(peak,-177,-213-73*sin(i*8),470,234+73*sin(i*8)); c.restore();
    }
    c.fillStyle=wash(c,367,674,'#ffffff00','#faf4db','#dccda1');
    c.fillRect(0,367,1000,333);
    c.globalAlpha=cold; c.fillStyle=wash(c,349,450,'#edf8fb00','#edf8fbde'); c.fillRect(0,349,1000,360); c.globalAlpha=1;
    river(c,t,z,cold);
    const ls=(intro?.7:1.86)/(1+z*1.7), rs=(intro?.83:1.68)/(1+(1-z)*1.64);
    const left=ls*157-458*ease(.46,.95,z), right=1000-rs*(intro?204:282)+508*ease(.54,.16,z);
    const y=365;
    c.save();
    c.translate(left,y); c.scale(ls,intro?ls*2.28:ls); c.translate(-170,-291);
    // 暗处的小兽只在受冻时发抖。天亮后让积雪遮住缝口。
    c.drawImage(cliff,0,-440);
    const cover=ease(art.dawn-.36,art.dawn+1.45,moment);
    c.globalAlpha=1-cover;
    c.drawImage(sleeper,99+wind*1.4*sin(39*t),263+sin(t*2)*.72+wind*1.9*cos(44*t));
    c.globalAlpha=1;
    c.fillStyle='rgba(81,120,154,'+cold*.26+')'; c.globalCompositeOperation='source-atop';
    c.fill(new Path2D('M0 -440H421V0Q438 80 414 250Q418 283 438 314L400 411L410 740H0Z'));
    c.globalCompositeOperation='source-over';
    if(snow){
      c.globalAlpha=snow;
      for(const shadow of [true,false]){
        for(let i=0;i<64;i++){
          const u=i/64, drift=cover*(10+17*sin(PI*u));
          const h=327-22*u+6*sin(5*u)-drift+1.5*cos(i);
          oval(c,3+370*u,h+(shadow?5:0),15+i%11+drift,4+6*Math.abs(sin(i*43))+drift,
            shadow?'#b3cfd6':'#f1f8fd',-.11);
        }
      }
    }
    c.restore();
    c.save();
    c.translate(right,y); c.scale(rs,intro?rs*2.28:rs); c.translate(-295,-291);
    c.drawImage(trunk,0,0);
    if(moment<11){
      for(let j=0;j<76;j++) {
        c.globalAlpha=(1-ease(8.91+j%11*.1,10+j%11*.1,moment))*.76;
        const x=[137,311,458][j%3]+71*sin(17*j)+3*cos(t*3);
        const h=124+72*cos(13*j);
        oval(c,x,h,11+j%4,6+j%5,['#db8635','#b77d36','#dcb951','#ae4e27'][j%4],2*j+.24*sin(t));
      }
      c.globalAlpha=1;
    }
    const sway=sin(1.8*t)*(.4+wind*.56);
    if(built) {
      c.globalAlpha=built; c.drawImage(cup,96,211);
      const glow=c.createRadialGradient(290,268,17,290,268,148);
      glow.addColorStop(0,'#ffdc7b89');glow.addColorStop(1,'#ffda6300');
      c.fillStyle=glow; c.fillRect(126,104,324,300); c.globalAlpha=1;
    }
    const rise=(a: number,b: number) => ease(a-.55,a+.55,moment)-ease(b-.7,b+.3,moment);
    const flight=rise(14,17)+rise(21,29)+rise(45,50);
    c.save(); c.globalAlpha=1-flight;
    c.translate(322,328-38*built-12*morning+sway);
    c.scale(-1.35,1.35); c.drawImage(treeBird,-131,-105); c.restore();
    if(built) { c.globalAlpha=built; c.drawImage(rim,96,211); c.globalAlpha=1; }
    if(snow) {
      c.globalAlpha=snow;
      for(let i=0;i<14;i++) oval(c,77+i*9,285+i*2.9,13,6+2*sin(i),'#fffefc',.37);
    }
    c.restore();
    if(flight){
      c.save(); c.globalAlpha=flight;
      const x=moment<18 ? right-(intro?60:171)-47*sin(moment) : left+(intro?207:288)*ls;
      c.translate(x,y-79+16*sin(t*3)); c.scale((moment<18?1:-1)*(intro?.67:1.1),intro?1.6:1.1);
      c.drawImage(body,-110,-38);
      c.rotate(sin(t*9)*.54); c.drawImage(wing,-39,-127); c.restore();
    }
    if(wind || fall){
      const speed=fall+wind;
      for(let i=0;i<(fall?32:165);i++) {
        const depth=1+(i%5)*.34;
        const x=((i*47.293+depth*(z*71+t*103))%1230)-99;
        const v=(i*39.793+t*depth*(fall ? 74 : 44))%712;
        c.globalAlpha=speed*ease(.87,.44,z)*.67+speed*.21;
        if(fall) oval(c,x,v,5*depth,2*depth,['#cd7934','#c44722','#cf9732'][i%3],i+t*3);
        else if(snow) oval(c,x,v,1.63*depth,.96*depth,'#fcffff',.38);
        else oval(c,x,v,11*depth,.48*depth,'#fff8',-.12);
      }
      c.globalAlpha=1;
    }
    if(last){
      c.fillStyle=wash(c,0,77,'#fffbed','#fffbed00'); c.fillRect(0,0,1000,80);
    }else{
      c.fillStyle=wash(c,546,698,'#fff0','#fffcf8'); c.fillRect(0,546,1000,155);
    }
    c.restore();
  };
}
