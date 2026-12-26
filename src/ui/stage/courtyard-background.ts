/**
 * 园地三《闻鸡起舞》。原画的树、两个人和屋脊在同一张蓝墨插画上。分开后才能先看空院，
 * 闻鸡再见二人。横滑时一直留住同一对练武的身影，让孩子比较寒冬和酷暑。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, {renderer:'courtyard'}>['art'];
type Pen = CanvasRenderingContext2D;
const { cos, sin, PI } = Math;
const seed = (n:number) => Math.abs(sin(734.71*n + 17)*4311.4) % 1;
const mix = (a:number,b:number,k:number) => a+(b-a)*k;
function tint(a:string,b:string,k:number) {
  const v=[1,3,5].map(i=>Math.round(mix(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),k)));
  return '#'+v.map(n=>n.toString(16).padStart(2,'0')).join('');
}
function wash(c:Pen, top:number, bot:number, ...colors:string[]) {
  const g=c.createLinearGradient(0,top,0,bot);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function oval(c:Pen,x:number,y:number,w:number,h:number,color:string,angle=0) {
  c.fillStyle=color;
  c.beginPath();c.ellipse(x,y,w,h,angle,0,PI*2);c.fill();
}
function glow(c:Pen,x:number,y:number,r:number,color:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}

// 衣褶、握剑的手和两腿之间的空隙按原图像素定位。保留墨线，让人物在晨光里仍看得清。
const training = new Path2D(
  'M170 632L178 626L180 627L228 608L230 609L181 631L180 637Q194 658 212 663L214 660Q208 658 211 650Q208 642 217 644Q235 642 226 664L247 668L267 661L268 650L271 648L271 654L277 658Q261 686 252 685L232 680L226 689Q248 682 249 698L238 727L240 738L232 736L229 730L226 737L228 768L224 773L218 771L219 760L210 758L211 740L201 702L204 689L199 679L180 668Q171 662 176 644L173 636L170 636Z '+
  'M232 710L223 712L227 720Z '+
  'M280 725L288 719L313 696L324 692L337 677L337 655L294 629L303 630L343 651L346 647Q343 629 354 630Q364 628 361 645L384 637L390 639L406 628L402 636L406 637L392 643Q390 668 378 670L374 666L361 674L379 678Q387 679 380 695L380 710L383 720L375 720L371 711L362 704L367 692L360 694L360 700L351 700L342 694L318 707L310 716L301 715L290 726Z');
const roof = new Path2D('M417 681L444 654L439 647Q464 617 468 602Q482 615 535 612L541 604Q571 644 588 649L584 655L576 658L580 701L465 705L424 699L424 683Z');

function plates(ink:HTMLImageElement) {
  const inkLayer = (shape:Path2D) => {
    const p=layer(600,207);
    p.translate(0,-570);p.clip(shape,'evenodd');p.drawImage(ink,0,0);
    return p.canvas;
  };
  // 屋脊上的鸡与树梢用纸色分出细边。只在开画时读一次像素。
  function cut(x:number,y:number,w:number,h:number) {
    const p=layer(w,h);
    p.drawImage(ink,-x,-y);
    const im=p.getImageData(0,0,w,h), d=im.data;
    for(let i=0;i<d.length;i+=4){
      const row=y+Math.floor(i/4/w);
      const a=ease(177-50*ease(582,693,row),98-22*ease(582,693,row),d[i]);
      d[i+3]*=a*(x===0?ease(708,680,row):1);
      if (a>0) for(let j=0;j<3;j++) d[i+j]=Math.min(d[i+j],(j===2?119:74)+a*48);
    }
    p.putImageData(im,0,0);
    return p.canvas;
  }
  const tree=cut(0,436,134,272), leaves=layer(tree.width,tree.height);
  leaves.drawImage(tree,0,0);
  leaves.globalCompositeOperation='source-atop';
  leaves.fillStyle=wash(leaves,0,254,'#95b968e8','#397663da','#203e42a0');
  leaves.fillRect(0,0,134,272);
  const men=inkLayer(training),lit=layer(600,207);
  lit.drawImage(men,0,0);
  lit.globalCompositeOperation='lighter';
  lit.globalAlpha=.35;lit.drawImage(men,0,0);
  return {tree,leaves:leaves.canvas,men,lit:lit.canvas,house:inkLayer(roof),bird:cut(459,578,33,25)};
}

// 远山的轮廓先画好，相机向屋顶推进时三层山脊错开。
function peaks(depth:number) {
  const p=layer(1060,200);
  for(let j=0;j<5;j++){
    p.beginPath();p.moveTo(0,200);
    for(let x=0;x<=1060;x+=2) {
      const u=x+depth*173;
      p.lineTo(x,80+20*sin(u*.017)+13*cos(u*.037)+7*sin(u*.087)+2*sin(u*.24)+seed(x+j)*3+j*4);
    }
    p.lineTo(1060,200);
    p.fillStyle=wash(p,40,176,'#395d7e48','#4d75902a','#e0d8d100');p.fill();
  }
  return p.canvas;
}
function branches(c:Pen,summer:number,winter:number,bloom:number,autumn:number,wind:number) {
  c.save();c.translate(773,672);c.rotate(wind);
  c.fillStyle='#51483f';
  c.fill(new Path2D('M0 0Q-22 -42 -51 -75L-99 -112L-57 -86L-72 -128L-47 -81L-22 -58L-35 -90L-17 -66L3 -43Z'));
  for(let j=0;j<9;j++){
    c.save();c.translate(-33-6*j,-59-5*j);
    c.rotate(-.16+.66*sin(j*1.3)+wind*j*.21);
    const len=34+seed(j)*61;
    c.beginPath();c.moveTo(0,2);c.quadraticCurveTo(-len*.42,2,-len,-21);
    c.quadraticCurveTo(-len*.42,-1,0,-2);c.fillStyle='#51483f';c.fill();
    for(let i=0;i<13;i++){
      const u=i/13;
      const x=-len*u,y=-21*u*u, phase=i*5.1+j;
      if(summer+autumn>.02) {
        c.globalAlpha=Math.max(summer,autumn)*.84;
        const leaf=i%2?tint('#35664b','#a34124',autumn):tint('#789447','#df9032',autumn);
        oval(c,x-5,y-3,6+seed(phase)*7,2+seed(i)*2,leaf,sin(phase)*.98);
      }
      if(bloom>.02 && i%3===0){
        c.globalAlpha=bloom;
        for(let k=0;k<5;k++)oval(c,x+3*cos(k*1.257),y+3*sin(k*1.257),3.4,2.6,'#ffddd4',k*1.257);
        oval(c,x,y,1.8,1.5,'#c87d51');
      }
      if(winter>.03){c.globalAlpha=winter*.82;oval(c,x,y-2,4,1.3,'#fffdf8',u*.45)}
    }
    c.restore();
  }
  c.restore();
}

export function createCourtyardPainter(canvas:HTMLCanvasElement, ink:HTMLImageElement, art:Art) {
  canvas.width=1490;canvas.height=2106;
  const c=canvas.getContext('2d',{alpha:false})!, p=plates(ink);
  const hills=[0,1,2].map(peaks);
  const grain=layer(250,250),paper=grain.createImageData(250,250);
  for(let i=0;i<paper.data.length;i+=4){
    paper.data[i]=paper.data[i+1]=paper.data[i+2]=seed(i)>.5?255:27;
    paper.data[i+3]=seed(i+1)*9;
  }
  grain.putImageData(paper,0,0);
  const texture=c.createPattern(grain.canvas,'repeat')!;
  // 原画的坐标原点在纸顶以下约 230 像素。给下边的裁底和页码多留一点位置。
  c.setTransform(2,0,0,2,0,420);
  return (time:number,t:number,d:number,manual:boolean) => {
    const [call,again]=art.calls, [wind,clear]=art.rain;
    const day=manual?1:ease(call-.7,art.yard+3.1,time);
    const practice=manual?1:ease(art.yard-.07,art.yard+.79,time);
    const near=manual?0:.16*ease(0,1.2,time)+.84*ease(call-2.3,call,time)-ease(call+1.2,art.yard+.3,time);
    const rain=manual?0:ease(wind+.18,wind+.65,time)*ease(clear,again+.22,time);
    const gust=manual?0:ease(wind-.13,wind+.21,time)*ease(clear,again-.1,time);
    const year=manual?1:ease(art.yard+3,art.yard+4.23,time);
    // 随读从酷暑经风雨回到冬天时落叶，往春天走的手动滑杆仍是花瓣。
    const autumn=manual?0:ease(again,clear,time)*ease(.04,.4,d)*ease(.83,.61,d);
    const winter=year*ease(.36,.07,d),summer=year*ease(.47,.92,d);
    const bloom=year*ease(.16,.42,d)*ease(.73,.48,d)*(1-autumn);
    const light=day*(1-.69*rain),drift=(d-.5)*2,pan=sin(t*.29);
    const sky=tint('#556692','#f7b984',light);
    c.fillStyle=wash(c,-210,604,'#fbfaf4',tint('#eef1f8','#fff7e6',day),'#fffdf6',tint('#fafafb','#fff8ea',day),tint('#f4f5fa','#fcf3e4',light),sky);
    c.fillRect(0,-210,745,1060);
    c.fillStyle=wash(c,465,695,'#f4f4fa00',tint('#596b99',tint('#ffb885','#9fc9dc',winter),light),tint('#adb7d0','#ffefd3',light));
    c.fillRect(0,465,745,270);
    const x=560-drift*57-85*near, y=541-33*light;
    glow(c,x,y,112,tint('#ffefd8','#fff2bb',light)+'86');
    oval(c,x,y,25,25,tint('#fff7e6','#fff3bd',light));
    c.globalAlpha=1-day;
    for(let i=0;i<52;i++) {
      oval(c,745*seed(i),478+97*seed(2*i+1),.9,.86,'rgba(255,253,212,'+(.62+.34*sin(i+t))+')');
    }
    c.globalAlpha=1;
    for(let i=0;i<3;i++) {
      c.globalAlpha=.46+.17*i;
      c.drawImage(hills[i],-145-(11+9*i)*drift-(16+i*13)*near,466+37*i-26*near);
    }
    c.globalAlpha=1;
    // 院墙后的炊烟和远岫分别移动，近树枝尖有风时才明显摆动。
    for(let i=0;i<12;i++) {
      const u=(t*.057+i/12)%1;
      oval(c,612+u*48+8*sin(t*.6+u*9)-33*drift,661-u*91,5+u*17,11,'rgba(255,250,231,'+(.078*(1-u))+')');
    }
    c.fillStyle=wash(c,668,820,tint('#647198',tint('#c6ae78','#d9ecf3',winter),light),
      tint('#303555',tint(tint('#777459','#51765a',summer),'#b8cfdc',winter),light),
      tint('#202941',tint('#3b5450','#7897ae',winter),light));
    c.beginPath();c.moveTo(0,850);
    for(let i=0;i<=750;i+=4)c.lineTo(i,686+8*sin(i*.009)+5*cos(i*.031)+seed(i)*3-24*near);
    c.lineTo(750,850);c.fill();
    for(let i=0;i<72;i++){
      oval(c,((seed(i)*940-72*drift+940)%940)-85,691+seed(i+3)*131,4+seed(i*3)*37,seed(i+19)*1.9,'#fcf1da21',sin(i)*.052);
    }

    // 鸡与屋檐共用落脚点。第一声推近，第二声留出整座庭院。
    c.save();
    c.translate(517-drift*21-141*near,604-32*near);c.scale(1.12+.92*near,1.12+.92*near);c.translate(-470,-604);
    oval(c,508,699,91,5,'#33365143');
    c.drawImage(p.house,0,570);
    if(winter>0){
      c.globalAlpha=winter;c.fillStyle='#ecf6fe';
      c.fill(new Path2D('M443 640L466 601Q493 611 541 602L584 645L571 639L537 611Q499 619 469 609Z M420 678L450 649L484 655L455 655Z'));
      c.globalAlpha=1;
    }
    c.save();c.translate(471,604);
    const crow=manual?0:Math.max(0,...art.calls.map(v=>ease(v-.12,v+.25,time)*ease(v+1.2,v+.45,time)));
    c.rotate(-.11*crow+.017*sin(t*2.2));c.scale(1.34,1.34);
    c.drawImage(p.bird,-12,-24);c.restore();
    c.globalAlpha=.92*(1-practice);
    glow(c,507,673,45,'#fcbc6995');
    c.fillStyle='#ffd18b';
    for(let i=0;i<3;i++) for(let j=0;j<2;j++) c.fillRect(495+i*7,663+9*j,5,7);
    c.restore();

    c.save();
    c.globalAlpha=practice;
    c.translate(291-drift*38-65*near,712);c.scale(1.13+.04*d,1.13+.04*d);c.translate(-282,-723);
    oval(c,339,720,61,5,'#232b4766',-.04);oval(c,232,771,42,4,'#232b4766');
    c.drawImage(p.men,0,570);
    c.globalAlpha=practice*day;c.drawImage(p.lit,0,570);
    c.restore();
    c.save();
    c.translate(-36-26*drift-112*near,711);c.scale(1.27+.11*d,.79);
    c.rotate(.017*pan+.052*gust);c.drawImage(p.tree,0,-271);
    c.globalAlpha=summer;c.drawImage(p.leaves,0,-271);c.restore();
    branches(c,summer,winter,bloom,autumn,.04*pan+.17*gust);
    // 前景的草丛从右页角伸入，脚下的雪停在原页码之外。
    c.save();
    c.translate(674-62*drift-135*near,809);
    const blade=tint('#354061',tint(tint('#7d7344','#38654b',summer),'#6e879d',winter),light);
    for(let i=0;i<92;i++) {
      const base=seed(i)*266-55,h=(24+seed(i+4)*63)*ease(-63,72,base);
      const dx=(seed(i+3)-.5)*63+h*(.09*sin(t*1.5+i*.23)+.42*gust);
      c.fillStyle=blade+(i%3?'bc':'89');
      c.beginPath();c.moveTo(base,0);c.quadraticCurveTo(base+dx*.38,-h*.7,base+dx,-h);
      c.quadraticCurveTo(base+dx*.52+6,-h*.63,base+11,0);c.fill();
      if(winter>.1 && i%3===0)oval(c,base+dx,-h,6,2,'#fcffffbe',dx/45);
    }
    c.restore();
    if(winter+bloom+summer+rain+autumn>0) for(let i=0;i<144;i++){
      const z=.38+.62*seed(i+5),u=seed(2*i),v=seed(i+2);
      const x=(u*1100+t*17*z+12*sin(i+t*z)+1100)%1100-140;
      if(winter>.02){
        c.globalAlpha=winter;
        oval(c,x,479+(v*346+t*z*47)%346,2.4*z,2.4*z,'#fffff1dd');
      }
      if(bloom>.02 && i<40){
        c.globalAlpha=bloom;
        oval(c,x,480+(v*351+t*z*33)%351,5*z,2*z,'#ffd8cf',t+i);
      }
      if(autumn>.02 && i<36){
        c.globalAlpha=autumn*.88;
        oval(c,x,504+(v*320+t*z*48)%320,8*z,3*z,i%2?'#b64b25':'#d18127',t*1.7+i);
      }
      if(summer>.03 && i<40){
        c.globalAlpha=summer*(.56+.4*cos(i+t*1.8));
        oval(c,x,708+v*96+sin(t+i)*10,1.8*z,1.6*z,'#f8ed92');
      }
      if(rain>.02){
        c.globalAlpha=rain;
        const h=490+((v*345+t*z*485)%345);
        c.strokeStyle='#e1f0fba3';c.lineWidth=z*1.4;
        c.beginPath();c.moveTo(x-.37*h+200,h);c.lineTo(x-.37*h+200-z*8,h+z*20);c.stroke();
      }
    }
    c.globalAlpha=1;c.fillStyle=texture;c.fillRect(0,-210,745,1060);
  };
}
