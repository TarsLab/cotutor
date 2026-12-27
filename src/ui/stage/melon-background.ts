/**
 * 《少年闰土》朗读的四页原图和回忆。少年、猹、近叶和月亮各取自课本插图。
 * 院墙向内围合时保留同一片天空，退回海边时四角再打开。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, leaf, mix, seed, shape, songbird, stroke, wash, type Pen } from './scene-watercolor.ts';
import { glitter, ripples } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'melon'}>['art'];
const { sin, cos, PI } = Math;

function moonlit(ink:HTMLImageElement){
  const child=cut(ink,0,0,744,442,
    'M248 168L291 143L297 144L440 67L438 59L457 48L465 53L582 0L592 0L468 58Q469 70 453 81Q445 99 441 133L470 151Q447 110 484 100Q536 86 531 159L552 168Q597 169 614 193Q604 211 570 221L611 261L586 281L569 275Q624 337 652 345L665 366L691 396L662 397L656 392Q639 409 555 348Q504 276 463 398L454 430L436 426L436 400Q388 394 415 354L426 317L454 290Q412 278 438 230L461 186L418 147Q409 126 439 76L301 148L304 152L259 182L299 152L297 150L250 175L295 147L291 146Z');
  const animal=cut(ink,42,366,168,97,'M3 84L51 40Q69 12 99 32L117 25L116 9L129 15L159 4L149 24L140 35L151 66L165 78L151 79L133 73Q112 87 78 77L61 67L29 91L37 76Z');
  const moon=cut(ink,241,37,72,71,'M3 34A33 33 0 1 0 69 34A33 33 0 1 0 3 34');
  const leaves=cut(ink,0,321,397,47,'M0 19Q20 -2 78 9Q121 2 160 14Q199 6 236 2Q276 23 312 8Q341 2 397 11V48H0Z');
  const vine=cut(ink,207,375,189,117,'M4 29Q13 24 42 19L70 25L79 5Q98 24 137 14L187 7L188 117H0Z');
  const grass=cut(ink,0,411,277,81,'M0 65L179 55L223 16L263 12L276 26V81H0Z');
  const patch=layer(1260,227);
  patch.fillStyle='#388579';patch.fillRect(0,47,1260,181);
  for(let j=0;j<4;j++)patch.drawImage(leaves,j*342,6,402,73);
  for(let j=0;j<14;j++){
    const sx=119*(j%10)-93,sy=62+(j%3)*22;
    patch.drawImage(vine,sx,sy,236,151);
  }
  for(let j=0;j<203;j++){
    const x=seed(7*j+19)*1259,y=24+193*seed(17*j+1);
    leaf(patch,x,y,23,19,3.17+1.8*seed(j+33),j%3?'#25736a':'#5bad92');
    if(j%9===0)dot(patch,x,y-8,6,3,'#fdf7b1',1);
  }
  return (p:Pen,t:number,rise:number,move:number,hero:number,run:number)=>{
    p.fillStyle=wash(p,0,521,'#154a89','#3788b7','#76b8cc','#8cc4ae');p.fillRect(0,0,1000,521);
    for(let j=0;j<56;j++)dot(p,42+931*seed(j)-26*move,295*seed(j+47),1.44,1.42,'#f6efbebd');
    const mx=411-54*rise-105*move,my=119-36*rise+11*hero;
    const glow=p.createRadialGradient(mx,my,37,mx,my,108);
    glow.addColorStop(0,'#fffacb81');glow.addColorStop(1,'#ffffe600');dot(p,mx,my,111,111,glow);
    p.drawImage(moon,mx-46,my-45,92,91);
    p.fillStyle=wash(p,283,377,'#346d8f','#5797ab','#80b9be');p.fillRect(0,283,1000,97);
    glitter(p,t,mx,283,59,72,'#fff9d0bf');
    p.drawImage(patch.canvas,-174*move+2*sin(t*.51),352-24*move,1260,231);
    const zoom=.81+.188*move+.068*hero;
    const ax=147+36*move+873*run,ay=397-13*move+11*sin(run*PI);
    p.save();p.translate(ax,ay);p.rotate(-.054+.031*sin(t*3));p.drawImage(animal,-88,-39,167,99);p.restore();
    p.save();p.translate(388-264*move-111*hero,71-74*move);p.scale(zoom,zoom);
    p.drawImage(child,0,0);p.restore();
    for(let j=0;j<6;j++){
      const x=256*j-198-220*hero+cos(t+j)*3;
      p.drawImage(grass,x,427+8*sin(5*j)-21*move,361,100);
    }
  };
}

function courtyard(p:Pen,amount:number){
  const left=-67+335*amount,top=-38+166*amount,r=1000-left,b=527-top;
  const paths=[
    'M-5 -5H1006L'+r+' '+top+'H'+left+'Z',
    'M-5 -5L'+left+' '+top+'V'+b+'L-5 526Z',
    'M1007 -5L'+r+' '+top+'V'+b+'L1007 526Z',
    'M-7 529H1007L'+r+' '+b+'H'+left+'Z',
  ];
  const clay=['#846d61','#b38a77','#896052','#65473e'];
  for(let j=0;j<4;j++)shape(p,paths[j],clay[j],'#594136',3);
  for(const y of [top,b]) {
    const s=y===b?1:-1;
    for(let n=0;n<4;n++){
      const x=left-27*n;
      stroke(p,'M'+x+' '+(y+s*13*n)+'H'+(1000-x),n===0?'#2b3234':'#986449',n===0?19:5);
    }
    for(let j=0;j<26;j++){
      const x=left+(r-left)*j/25;
      dot(p,x,y,10,7,'#49494a');dot(p,x,y,6,4,'#756e64');
      stroke(p,'M'+x+' '+(y+9*s)+'l'+((x-500)*.26)+' '+(27*s),'#632d25',5);
    }
  }
  for(const x of [left,r]){
    stroke(p,'M'+x+' '+top+'V'+b,'#403933',19);
    stroke(p,'M'+(x+4)+' '+top+'V'+b,'#928571',3);
    for(let j=0;j<17;j++){
      const y=top+j*(b-top)/16;
      dot(p,x,y,8,8,'#65584e');
    }
  }
}
function home(p:Pen,t:number,d:number){
  const x=817-413*d;
  p.fillStyle=wash(p,0,530,'#789ca7','#f6e1c0','#f5dbb8');p.fillRect(0,0,1000,529);
  shape(p,'M-70 247Q189 160 492 198T1011 193V456H-39Z','#dfbb9a');
  p.save();p.translate(x,217);
  p.fillStyle='#a87654';p.fillRect(-354,-168,704,355);
  p.fillStyle='#604133';p.fillRect(-102,-144,204,331);
  shape(p,'M-110 -146L-24 -113V127L-110 193ZM111 -146L22 -113V127L111 193Z','#8b4230','#582f26',4);
  for(const s of [-1,1]){
    const left=222*s-76;
    p.fillStyle='#ffde93';p.fillRect(left,-121,152,195);
    for(let j=0;j<5;j++){
      stroke(p,'M'+(left+j*38)+' -121v195M'+left+' '+(j*48-121)+'h152','#813b30',7);
    }
    p.save();p.translate(s*141,-125);p.rotate(.059*sin(t*1.7));stroke(p,'M0 0V176','#8c472c',4);
    dot(p,0,89,42,55,'#a93222');dot(p,0,89,23,54,'#d95827');
    stroke(p,'M-16 31H16M-16 146H16','#ffca64',7);p.restore();
  }
  shape(p,'M-444 -134L-360 -214H352L455 -135Q26 -107 -444 -134Z','#534b49','#342f31',6);
  p.restore();
  if(d>.64){
    p.save();p.globalAlpha=ease(.64,.95,d);
    p.fillStyle='#9b4634';p.fillRect(576,416,457,112);
    dot(p,811,431,115,17,'#512f2c');
    p.beginPath();p.ellipse(802,406,108,41,0,0,PI*2);
    p.lineWidth=16;p.strokeStyle=wash(p,362,448,'#fcf1d7','#8b918f','#fafbef','#a9b3ba');p.stroke();p.restore();
  }
}
function winter(p:Pen,t:number,clear:number,birds:number){
  p.fillStyle=wash(p,0,488,'#84afca','#e5eef2','#f9fbfc');p.fillRect(0,0,1000,522);
  for(let j=0;j<9;j++){
    const x=348*seed(93*j+12)+(j%2?641:0),y=250+60*seed(4*j);
    p.save();p.translate(x,y);p.rotate(.1*sin(j));p.scale(.65+seed(31*j),.72+seed(j)*.32);
    stroke(p,'M0 0Q-17 -178 11 -301M-8 -109L-88 -215M-4 -195L52 -248M-43 -164L-104 -181','#766659',9);
    stroke(p,'M-15 -104L-93 -208M-42 -158L-97 -179','#fff',6);p.restore();
  }
  shape(p,'M-7 239Q382 298 580 243T1010 226V548H-7Z','#f6fafc');
  if(clear>.001){
    p.save();p.globalAlpha=clear;
    dot(p,474,369,324*clear,77,'#c6b29b');
    const swoop=ease(.01,.37,birds),settle=ease(.41,.81,birds);
    const tilt=-.317+.302*settle,dy=404;
    for(let j=0;j<3;j++){
      p.save();p.translate(845-106*j-206*swoop,176+187*swoop+12*j);
      p.scale(-1.1,1.1);songbird(p,j===0?'blue':'warbler',t+j,1-ease(.07,.33,birds));p.restore();
    }
    p.save();p.translate(276,dy);p.rotate(tilt);
    shape(p,'M0 0Q111 -107 296 -83Q413 -67 488 2Z',wash(p,-123,0,'#866044','#cc9755','#926337'),'#72513a',3);
    for(let j=0;j<17;j++)stroke(p,'M'+(j*28+13)+' -1l'+((8-j)*12)+' '+(-78*sin(.174*(j+1))),'#e5c08c',3);
    for(let j=0;j<5;j++)stroke(p,'M'+(48*j)+' '+(-16*j)+'h'+(480-95*j),'#765139',3);
    p.restore();
    for(let j=0;j<62;j++)dot(p,381+324*seed(24*j+8),389+27*seed(j+13),4,2,'#8b5b2f',j);
    const x=276+454*cos(tilt)+188*settle,y=dy+454*sin(tilt)-15+26*settle;
    stroke(p,'M'+x+' '+y+'L'+(751+113*settle)+' 406L1021 '+(429-33*settle),'#725840',5);p.restore();
  }
  for(let j=0;j<114;j++){
    const x=(seed(j*11)*1040+t*14)%1030,y=(seed(j+9)*555+t*(43+41*seed(j)))%542;
    dot(p,x,y,1.7+2*seed(j),3,'#ffffffde');
  }
}
function summer(p:Pen,t:number,shell:number,surf:number,fish:number){
  p.fillStyle=wash(p,0,406,'#64a9cd','#dee9e2','#ead8b0');
  p.fillRect(0,0,1000,521);
  dot(p,265+46*fish,123,37,37,'#fff3ce');
  p.fillStyle=wash(p,202,466,'#247f97','#4fa9ac','#e5f2dd');p.fillRect(0,202,1000,321);
  ripples(p,t,1000,210,241,141);glitter(p,t,265+46*fish,209,120,105,'#ffeeb5');
  const y=276+128*surf+11*sin(t);
  const path='M-8 '+y+'q58 68 238 31Q421 '+(y+10)+' 600 '+(y+68)+'q131 31 438 -28V546H-8Z';
  shape(p,path,wash(p,y,523,'#d3b996','#f7e5c7'),'#f8fcf4',11);
  for(let j=0;j<5;j++){
    p.save();p.translate(112+161*j-176*surf,392+47*sin(j*11)+135*surf);p.rotate(j*.81);
    const s=.37+.38*shell+.217*sin(j);p.scale(s,s);
    shape(p,'M0 48Q-82 2 -58 -42Q-15 -78 43 -54T0 48',j%2?'#e2836a':'#7aafa3','#936d53',3);
    for(let k=0;k<8;k++)stroke(p,'M0 43L'+(k*14-49)+' '+(-54+16*seed(k)),'#fae5ba',5);
    p.restore();
  }
  for(let j=0;j<5&&fish>0;j++){
    const q=(t*.65+.259*j)%1,h=Math.max(0,sin(q*PI));
    p.save();p.globalAlpha=fish;p.translate(67+j*186+93*q,388-165*h);p.rotate(-1.04+2.12*q);
    dot(p,0,0,27,8,'#45626c');dot(p,16,-6,8,5,'#446169');
    dot(p,19,-7,2,2,'#ffffe5');
    shape(p,'M-19 0L-43 -9L-38 7ZM-1 4L14 14L9 5Z','#263d48');p.restore();
  }
}

export function createMelonPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c),night=moonlit(ink);
  const q=layer(1000,521);
  const main=softEdge(1000,521,i===0?[[0,1],[.87,1],[1,0]]:
    [[0,0],[.4,.12],[.639,.25],[.75,1],[.864,1],[1,0]]);
  const edge=softEdge(1000,350,
    i===1?[[0,0],[.58,.17],[.714,.61],[.789,1],[1,1]]:[[0,0],[.35,.18],[.52,1],[1,1]],
    [[0,.1],[.357,.14],[.542,.87],[1,1]]);
  if(i===2)edge.reserve(260,232,501,87,.089,.67);
  const h=softEdge(1000,440,i===3?[[0,1],[.17,.8],[.259,.189],[.626,.13],[.761,.97],[.88,.91],[1,0]]:
    [[0,1],[.14,.88],[.26,.137],[.54,0],[1,0]]);
  return (_read:number,t:number,d:number,_manual:boolean,presence=1,foot=0,local=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const rise=ease(0,a.moon,d),move=ease(a.moon,a.fruit,d),hero=ease(a.fruit,a.boy,d),run=ease(a.boy,a.dodge,d);
    const first=ease(a.dodge,a.year,d),visit=ease(a.year,a.visit,d),silver=ease(a.visit,a.silver,d);
    const white=ease(a.talk,a.snow,d),clear=ease(a.snow,a.patch,d),birds=ease(a.patch,a.birds,d);
    const sea=ease(a.birds,a.shore,d),shell=ease(a.shore,a.shell,d);
    const returnNight=ease(a.shell,a.night,d),watch=ease(a.night,a.rustle,d),again=ease(a.rustle,a.pass,d);
    const tide=ease(a.pass,a.tide,d),fish=ease(a.tide,a.jump,d),walls=ease(a.jump+.012,a.walls,d);
    const farewell=ease(a.walls,a.leave,d),gift=ease(a.leave,a.gift,d);
    const fade=(v:number,draw:()=>void)=>{if(v>0){q.save();q.globalAlpha=v;draw();q.restore();}};
    q.fillStyle='#f7f6ee';q.fillRect(0,0,1000,521);
    if(first<1)night(q,t,rise,move,hero,run);
    if(white<1)fade(first,()=>home(q,t,.18+.46*visit+.36*silver));
    if(sea<1)fade(white,()=>winter(q,t,clear,birds));
    if(returnNight<1)fade(sea,()=>summer(q,t,shell,0,0));
    if(tide<1)fade(returnNight,()=>night(q,t,1,watch,watch,again));
    fade(tide,()=>summer(q,t,1-fish,tide,fish*(1-walls)));
    if(walls>0){
      q.save();q.globalAlpha=walls;
      q.fillStyle=wash(q,0,412,'#3d86b1','#a5d1e0','#e7e4d0');q.fillRect(0,0,1000,521);
      dot(q,475-151*farewell,208,33,33,'#fbf4d2');
      courtyard(q,walls);q.restore();
    }
    fade(farewell,()=>home(q,t,.51+.083*gift));
    if(gift>0){
      q.save();q.globalAlpha=gift;
      shape(q,'M72 395L285 316L448 376L249 466Z','#f3dfbb','#93673d',3);
      for(let j=0;j<3;j++){
        q.save();q.translate(211+34*j,367+j*9);q.rotate(.12-.51*j);
        leaf(q,0,0,183,43,-.45,j%2?'#305e80':'#787250');
        stroke(q,'M-15 9Q71 -37 158 -78','#f9ecc7',3);
        for(let z=0;z<5;z++)stroke(q,'M'+(65+9*z)+' '+(-30-4*z)+'l25 -27','#d8cc92',3);
        q.restore();
      }
      for(let j=0;j<3;j++){
        q.save();q.translate(184+66*j,382+sin(j*2)*11);q.rotate(-.64+.77*j);
        shape(q,'M0 33Q-69 -27 -21 -47Q28 -64 47 -31Q49 -6 0 33Z',
          wash(q,-50,44,'#fff6d1',j===1?'#6c9591':'#d68263'),'#925b41',2);
        for(let k=0;k<8;k++)stroke(q,'M0 31L'+(k*9-29)+' '+(-44+12*seed(k)),'#f9eecc',2.6);
        q.restore();
      }
      q.restore();
    }
    const p=main.pen;p.clearRect(0,0,1000,521);
    if(!i){p.drawImage(q.canvas,0,0);c.drawImage(main.finish(),0,0);}
    else if(i<3){
      const e=edge.pen;e.clearRect(0,0,1000,350);
      e.fillStyle=wash(e,27,337,'#deedf3','#e1dfca','#ddc6ab');e.fillRect(0,0,1000,350);
      // 书下空白只剩百余行像素，近处的小景守在注释右边，按原画比例画全。
      const x=i===1?436:526;
      const w=i===1?562:481;
      e.drawImage(q.canvas,x,338-w*.521,w,w*.521);
      const fade=e.createLinearGradient(x-112,0,x+119,0);
      fade.addColorStop(0,'#0006');fade.addColorStop(.47,'#0000');fade.addColorStop(.48,'#0000');fade.addColorStop(1,'#000');
      e.save();e.globalCompositeOperation='destination-in';e.fillStyle=fade;e.fillRect(0,0,1000,350);e.restore();
      c.save();c.globalAlpha=.15+.85*presence;c.drawImage(edge.finish(),0,988);c.restore();
    }
    if(i){
      const u=h.pen;u.clearRect(0,0,1000,440);
      if(i===3)u.drawImage(q.canvas,0,0,1000,439);
      else u.drawImage(q.canvas,0,70,1000,312,0,-23,1000,163);
      c.save();c.globalAlpha=(i===3?1:mix(.26,.98,foot))*ease(-526,-122,local);c.drawImage(h.finish(),0,0);c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,i===0?1023:i===3?455:1370);
  };
}
