/**
 * 《小马过河》。三张原图各自取角色。用岸石的水痕固定观察位置，改变眼睛高度，
 * 水面前后两岸按各自距离投影。下河只由朗读触发，拖到松鼠一侧也不会把它带进水里。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer:'ford' }>['art'];
const { PI, sin }=Math;

// 在图集原像素里沿轮廓套印，脚下留一小撮原来踩着的草。不把两张纸上的小马接成一段跑步。
function figures(ink:HTMLImageElement) {
  function animal(x:number,y:number,w:number,h:number,outline:string) {
    const p=layer(w,h);
    p.translate(-x,-y);p.clip(new Path2D(outline));p.drawImage(ink,0,0);
    return p.canvas;
  }
  const ox=animal(444,114,240,178,'M493 117Q470 120 482 135Q506 128 519 143Q551 141 533 124Q549 129 535 150Q547 135 575 135Q622 118 656 137Q678 144 677 176Q677 205 626 194L648 199L656 236L654 266L640 269L626 230L614 276L601 278L611 223Q587 229 558 224L555 285L539 288L533 227L511 188L487 198L483 208L466 205L467 198Q443 198 453 178L467 156Q452 159 446 154L468 140Q459 114 493 117M658 147Q670 170 658 189Q682 184 658 147Z');
  const back=animal(324,154,83,151,'M331 199L335 188Q325 163 348 158L358 156L361 172L372 181L367 191L356 192L360 199Q385 199 389 220L394 252L404 298L397 302L383 275L374 303L366 302L365 262L347 243L348 268L350 286L342 290L338 278L338 247L332 244Z');
  const pony=animal(860,67,201,214,'M867 82L879 87L892 77L891 70L901 74Q939 69 958 112Q973 102 995 112L1006 123L1013 125Q1030 104 1046 120Q1063 138 1041 158Q1036 168 1046 174Q1025 188 1021 160Q1019 150 1032 136Q1025 122 1017 128L1021 178L1033 214L1023 258L1015 256L1022 214L996 188L985 250L970 258L981 205L980 189Q965 195 954 191L947 206L938 219L927 273L918 274L925 237L902 228L901 217Q919 186 917 151L910 153L899 148L895 135L880 123Q868 118 873 95Z M930 198L914 219L927 225Z');
  // 印在马蹄前面的几片草留在岸边，抬起的前蹄要连着腿。
  const leg=pony.getContext('2d')!;
  shape(leg,'M54 160L66 168L62 177L51 169Z','#47392f');
  shape(leg,'M59 191L72 194L67 208Q60 212 54 208Z','#43332b');
  shape(leg,'M154 186L166 186L165 196L153 196Z','#453629');
  const squirrel=animal(739,197,136,119,'M801 302C746 297 774 213 742 238Q741 201 767 212Q801 218 799 282Q797 268 813 253L813 238L802 232L806 240L804 230L817 232L809 210L816 211L812 201L821 204Q833 197 847 211L847 222L845 234L864 235L870 229L871 237L847 250L842 272Q854 284 843 302L854 309L828 312L828 302L815 298L801 305Z');
  const wading=animal(158,500,207,128,'M161 518L185 523L187 505L196 515Q226 503 252 547Q272 528 313 562Q344 532 333 582Q369 585 353 599L321 598L319 571L313 609L265 619L205 618L219 590L196 587L193 565Q159 555 167 533Z');
  return {ox,back,pony,squirrel,wading};
}

function stone() {
  const p=layer(244,148);
  const line='M7 130Q2 112 22 87L56 44Q70 35 91 34L136 12Q160 7 177 20L214 74L237 129Q182 143 121 136L67 141Z';
  shape(p,line,wash(p,11,137,'#e5debd','#a5a087','#5b7573','#485e59'),'#586e5a94',2);
  p.clip(new Path2D(line));
  shape(p,'M5 105L64 50L101 40L167 17L110 63L107 81L72 88Z','#fff7d98c');
  shape(p,'M165 17L174 49L198 87L233 122L153 125L122 76Z','#57646050');
  stroke(p,'M60 124L74 88L105 79L116 67 M184 48L154 32L118 51','#65583b6e',2);
  for(let k=0;k<410;k++) dot(p,seed(k)*233,seed(k+48)*135,seed(k+17)*5,seed(k+21)*2,k%2?'#61735b44':'#f9f1ca55',-.3);
  // 湿石与干石的交界留在石头上的同一高度。
  shape(p,'M0 104Q64 108 126 102T243 103V148H0Z','#245c6277');
  stroke(p,'M27 96L40 94 M171 101L197 97','#fff5c58e',2);
  return p.canvas;
}

function blades() {
  const p=layer(170,180);
  for(let i=0;i<54;i++){
    const x=seed(19*i)*115+28;
    leaf(p,x,171,41+seed(i+64)*93,4+seed(i+11)*10,-1.98+seed(i+41)*.88,['#597334','#afc05c','#789d51'][i%3]);
  }
  for(let j=0;j<5;j++){
    const x=35+j*19, y=38+sin(j*4)*18;
    stroke(p,'M'+x+' 175 q18 -73 0 '+(y-175),'#476942',1.3);
    for(let i=0;i<10;i++) dot(p,x+5*sin(i*4),y+i*3.4,4.5,3,i%2?'#7c98c5':'#5b7ab2',i);
  }
  return p.canvas;
}

function landscape(ink:HTMLImageElement) {
  const p=layer(1190,228);
  p.drawImage(ink,0,0,714,136,0,0,1190,228);
  // 牛角上沿只占最后几行，收进水面前的草丛里。
  p.drawImage(ink,236,110,98,26,749,182,167,46);
  p.drawImage(ink,98,111,102,25,995,183,195,45);
  return p.canvas;
}

function reflections(c:Pen, t:number, horizon:number, base:number, x:number, angle:number, span:number) {
  c.fillStyle=wash(c,horizon,base+30,'#b7d6c6','#d4e9e3','#86c1c1','#568e9b');
  c.fillRect(0,horizon,1000,base+40-horizon);
  for(let j=0;j<260;j++){
    const k=seed(j+11), y=horizon+(base+16-horizon)*k*k;
    const dx=(seed(j)*1160+t*(7+28*k))%1160-80;
    const w=6+seed(j+498)*42;
    dot(c,dx,y,w,.6+k*1.68,j%4?'#fffff592':'#578c8f69',sin(3*j+t)*.032);
  }
  // 近处的细波从石头旁分开，水线一直横穿石头下部，低视点只能看见窄窄的水面。
  for(let i=0;i<9;i++){
    const r=span*(.3+seed(33+i)*.96);
    ring(c,x+32*i-93,angle+8+sin(i*4)*11,r,4+span*.05,t*.33+seed(i),'#ffffff');
  }
}

export function createFordPainter(canvas:HTMLCanvasElement, ink:HTMLImageElement, art:Art, index:number) {
  const c=brush(canvas), paper=grain(c), bank=landscape(ink), stoneArt=stone(), grasses=blades();
  const {ox,back,pony,squirrel,wading}=figures(ink);
  const meadowStrip=layer(714,135);
  meadowStrip.drawImage(ink,0,398,714,135,0,0,714,135);
  // 末页的马耳在岸线上。移走前景小马时，用旁边无人处的草坡接上。
  meadowStrip.drawImage(ink,22,488,128,45,158,90,128,45);
  const hills=meadowStrip.canvas;
  const riverEdge=layer(688,36);
  for (let i=0; i<95; i++) {
    const x=seed(i+202)*683;
    dot(riverEdge,x,17,4+seed(i)*13,2+seed(i+4)*6,i%2?'#6d765e':'#b3b29c',i*.088);
    dot(riverEdge,x-1,15,4+seed(i)*8,1+seed(i+4)*4,'#eef0cd93',i*.09);
  }
  const twig=cut(ink,735,0,339,64,undefined,true);
  const meadow=cut(ink,0,293,313,105);
  for(const img of [meadow,twig]){
    const p=img.getContext('2d')!;
    p.globalCompositeOperation='destination-in';
    p.fillStyle=img===meadow?wash(p,0,76,'#fff0','#fff'):wash(p,32,64,'#fff','#fff0');
    p.fillRect(0,0,img.width,img.height);
  }
  const window=index===1, last=index===2;
  // 右页从树下向左看，原书把整幅插画反印。透明渐隐只用于画幅外缘。
  const field=layer(1000,590);
  const frame=window?field:c;
  function stand(g:Pen, img:HTMLCanvasElement,x:number,y:number,h:number,flip=false) {
    const w=h*img.width/img.height;
    g.save();g.translate(x,y);g.scale(flip?-1:1,1);
    dot(g,0,-4,w*.54,Math.max(3,h*.049),'#53602e36');
    g.drawImage(img,-w/2,-h,w,h);g.restore();
  }
  return (time:number,t:number,d:number)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const [low,mid,high]=art.eyes;
    const eye=d<.5?mix(low,mid,d*2):mix(mid,high,d*2-1);
    const bob=sin(t*.96), move=sin(t*1.7);
    const v=frame;
    v.save();
    // 地面在前后方向的投影长度随观察高度改变，远处变化小，贴近的草叶掠过岸石。
    const level=window?467:last?1292:1232;
    const span=window?127:last?83:133;
    const horizon=last?1263-66*eye:level-26-186*eye;
    const stoneX=window?234-103*d:292-107*d;
    if(window) {
      v.clearRect(0,0,1000,590);
      v.fillStyle=wash(v,0,452,'#bedaCA','#ebf9ea','#d9e8b5','#9db85f');
      v.fillRect(0,0,485,552);
      v.drawImage(twig,-32+10*bob,-1,508,92);
      v.drawImage(meadow,-15,303-64*eye,505,201);
      const y=398-73*eye;
      stand(v,pony,153+22*d,y+6,284-39*d,true);
      stand(v,squirrel,345-38*d,y+28,153-52*d,true);
      v.drawImage(grasses,-5+move*3,y-125,211,202);
      v.drawImage(grasses,142+move*2,y-16,87,87);
      v.drawImage(grasses,401+move*4,y-103,114,154);
      // 草坡前方留出松鼠的落脚处。
      const edge=y+42;
      reflections(v,t,edge,542,stoneX,level,span);
      v.drawImage(riverEdge.canvas,-8,edge-20,510,36);
    } else {
      v.fillStyle=wash(v,horizon-235,horizon,'#e0f3fc00','#d7f0ed','#b3d6c4');
      v.fillRect(0,horizon-235,1000,257);
      v.drawImage(bank,-70-43*d,horizon-234,1170,238);
      if(last) {
        v.drawImage(hills,-19+16*d,horizon-142,1040,149);
      }
      reflections(v,t,horizon,1416,stoneX,level,span);
      if(last) v.drawImage(riverEdge.canvas,0,horizon-15,1000,31);
    }
    const size=span*(1.1-.19*eye);
    const w=size*1.63;
    const foot=level-(window?0:11)+9*eye;
    v.drawImage(stoneArt,stoneX-w/2,foot-size*.72,w,size);
    v.fillStyle=wash(v,foot,foot+size*.36,'#8fcbc996','#95cacc','#87b5b500');
    v.beginPath();v.ellipse(stoneX,foot+size*.19,w*.56,size*.198,0,0,2*PI);v.fill();
    // 从牛伯伯的高度能多看到一截迎光的石顶。
    dot(v,stoneX-.04*w,foot-size*.56,w*.211,1+eye*size*.065,'#e9e0c093',-.22);
    for(let j=0;j<36;j++){
      const u=seed(17*j);
      dot(v,stoneX+(u-.5)*w*1.1,foot+4+seed(j)*23,3+sin(j+t)*2+seed(j)*24,1+seed(j),j%3?'#f6fff7ac':'#86b8afcc');
    }
    ring(v,stoneX,foot+9,w*.84,17,t*.45,'#f5ffff');
    if(!window){
      // 原书的三只动物留在沙洲上。声音的方向与视点一致，越贴近水面，水声越清楚。
      const y=last?horizon-3:1253-eye*42;
      if(!last) {
        const side=new Path2D('M386 '+(y+58)+' Q414 '+(y-38)+' 760 '+(y-98)+' Q890 '+(y-112)+' 1000 '+(y-92)+'V1414H320Z');
        v.save();v.clip(side);
        v.fillStyle=wash(v,y-110,y+142,'#eaf1bb','#acc865','#9cbb4c','#d1cb7e');
        v.fillRect(300,y-144,700,425);
        v.globalAlpha=.45;v.drawImage(meadow,312,y-82,694,256);
        for(let i=0;i<820;i++){
          const x=361+seed(1321+i)*650, base=y-102+244*seed(i);
          v.strokeStyle=i%3?'#8d9f51':'#637949';v.lineWidth=.6;
          v.beginPath();v.moveTo(x,base);v.lineTo(x+7*seed(i+18)-3,base-8*seed(i+29));v.stroke();
        }
        v.restore();
        stand(v,ox,807-12*d,y-23,202+20*d);
        stand(v,back,557+22*d,y-7,165-4*d);
        stand(v,squirrel,634-49*d,y+63,76-16*d,true);
        v.drawImage(grasses,731+20*d+2*move,y+20,185,151);
        for(let j=0;j<16;j++) dot(v,544+seed(j)*416,y+27+seed(j+2)*51,3,2,j%2?'#fffce1':'#db8758');
      } else {
        const step=ease(...art.crossing,time);
        const x=741-284*step;
        if(!step) stand(v,pony,741,y+1,84);
        else {
          const b=y+step*(1314-y), h=90+step*61;
          v.save();v.translate(x,b);
          v.beginPath();v.rect(-192,-215,380,215);v.clip();
          v.globalAlpha=1-ease(.04,.24,step);
          stand(v,pony,0,h*.28*step,h);
          v.globalAlpha=ease(.04,.24,step);
          v.drawImage(wading,-.84*h,-h*.96+sin(6*PI*step)*3,h*1.68,h*1.04);
          v.restore();
          ring(v,x,b-1,h*.89,8,t*.79,'#fff');
          ring(v,x,b+2,h*.81,9,t*.74+.3,'#fffae9');
        }
      }
      v.drawImage(grasses,-48-95*d+3*bob,1175+72*eye,213,216);
      v.drawImage(grasses,932+37*d-3*move,1303-98*eye,124,129);
    }
    if(window){
      v.globalCompositeOperation='destination-in';
      const g=v.createLinearGradient(408,0,492,0);
      g.addColorStop(0,'#fff');g.addColorStop(.98,'#fff0');
      v.fillStyle=g;v.fillRect(0,0,1000,590);
      v.fillStyle=wash(v,487,570,'#fff','#fff0');v.fillRect(0,0,1000,590);
      c.drawImage(field.canvas,0,0);
    }
    v.restore();
    c.fillStyle=paper;c.fillRect(0,window?0:910,1000,window?570:510);
  };
}
