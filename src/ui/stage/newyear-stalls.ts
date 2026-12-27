/**
 * 《北京的春节》街面上的近物。灯的悬线、纸壳、投影、流苏共用一个悬点，
 * 走马灯的剪影在纸内绕转。日常铺面和门口原画都从这里取光。
 */
import { dot, leaf, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

const { sin,cos,PI }=Math;

export function glow(p:Pen,x:number,y:number,r:number,strength:number){
  if(strength<=0)return;
  p.save();p.globalAlpha*=strength;p.globalCompositeOperation='screen';
  const g=p.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#ffd168');g.addColorStop(.31,'#ff7c31a8');g.addColorStop(1,'#ff5a1600');
  dot(p,x,y,r,r,g);p.restore();
}

export function lantern(p:Pen,x:number,y:number,z:number,t:number,lit:number,kind=0) {
  p.save();p.translate(x,y);p.scale(z,z);
  p.rotate(.054*sin(1.49*t)+.033*sin(2.21*t+1));
  stroke(p,'M0 -93V6','#47252c',1.7);
  const round=kind===0;
  const outline=round?'M-17 0C-67 2 -61 70 -16 73H16C61 70 67 2 17 0Z':'M-26 -5L-42 6V69L-26 84H26L42 69V6L26 -5Z';
  shape(p,outline,wash(p,1,79,'#8c261c','#e8472b','#bf281b','#92221a'),'#75291b',1.8);
  if(lit>0){
    p.save();p.globalAlpha*=lit;
    const g=p.createRadialGradient(0,38,2,0,38,51);
    g.addColorStop(0,'#fff1af');g.addColorStop(.58,'#ffb749');g.addColorStop(1,'#f44321');
    shape(p,outline,g);p.restore();
  }
  if(kind===2){
    p.save();p.beginPath();p.rect(-38,9,76,58);p.clip();
    for(let j=0;j<4;j++){
      const a=PI*.5*j+t*1.33;
      if(cos(a)<0)continue;
      p.save();p.translate(48*sin(a),37);p.scale(.91*cos(a),.88);
      const c='#8b3625ce';
      shape(p,'M-22 -5L-7 -9 10 -7 17 -17 16 -22 26 -12 29 -5 21 -7 16 6 25 14 22 16 13 10 9 4 -9 4 -17 14 -26 16 -19 10 -15 0 -29 -11Z',c);
      dot(p,-1,-16,4,4,c);stroke(p,'M-5 -5L-2 -12 5 -8 14 -9',c,3.8);
      p.restore();
    }
    p.restore();
  }
  for(let i=-2;i<=2;i++){
    const k=i*8;
    stroke(p,'M'+k+' 1Q'+(k*(round?4.77:2.8))+' 34 '+k+' 72','#7f2d224c',1.6);
  }
  for(const h of [0,round?73:81]){
    dot(p,0,h,round?22:31,5,'#713924');
    stroke(p,'M-19 '+(h+1)+'h38','#f3c378',2.4);
  }
  p.translate(0,round?77:84);p.rotate(.134*sin(2.39*t+1.59));
  for(let j=-2;j<=2;j++)stroke(p,'M0 0l'+(j*3)+' '+(26+2*cos(j)),'#cf4318',2.6);
  glow(p,0,-39,121,lit*.44);
  p.restore();
}

export function provisions(p:Pen,ink:HTMLCanvasElement,t:number,kitchen:number,pickle:number,nuts:number,sugar:number) {
  p.save();p.translate(298+52*kitchen,320);
  dot(p,26,59,219,20,'#552b163b');
  shape(p,'M-286 31L200 28 241 57 -340 65Z','#b98256','#80583f',2);
  shape(p,'M-293 62L228 51 227 76 -319 82Z','#7b432c');
  if(kitchen>0){
    p.save();p.globalAlpha*=Math.min(1,1.45*kitchen);
    p.drawImage(ink,-328,-131,536,219);
    for(let j=0;j<18;j++){
      const u=(seed(j)+t*.228)%1;
      dot(p,-68+58*sin(j*7)+21*cos(u*4+t*.46),-39-u*105,11+20*u,14+17*u,'#fff8e61a');
    }
    p.restore();
  }
  if(pickle>0){
    p.save();p.globalAlpha*=Math.min(1,1.56*pickle);p.translate(113,-75);
    shape(p,'M-48 -27Q-74 36 -48 113Q0 131 49 113Q74 34 48 -27Z',wash(p,-20,120,'#b4d5c3b3','#8f8d36','#455e31'),'#d2dfd8',2.2);
    p.save();p.translate(0,24);
    for(let j=0;j<17;j++){
      const x=(j%4-1.5)*23+8*cos(j),y=11+Math.floor(j/4)*21-17;
      p.save();p.translate(x,y);p.rotate(cos(j)*2);
      shape(p,'M0 -15Q18 -6 10 9Q1 14 -9 9Q-12 1 0 -15',
        pickle<.48?'#ede3bb':j%2?'#a3bc68':'#79b45c','#55703b99',1.4);
      stroke(p,'M0 -10Q-7 -2 -5 7','#f8f6bf9c',2.4);p.restore();
    }
    p.restore();
    stroke(p,'M-42 -21Q-54 24 -42 105','#ffffff97',5);
    dot(p,0,-27,56,14,'#bbb696');
    shape(p,'M-53 -39H53L63 -4 29 -11 4 -2 -28 -10 -64 -3Z','#b54327');
    stroke(p,'M-54 -28Q1 -21 54 -29','#f4d483',2.6);p.restore();
  }
  if(nuts>0)for(let j=0;j<4;j++){
    p.save();p.globalAlpha*=nuts;p.translate(-301+134*j,16+5*cos(j));
    shape(p,'M-67 -15Q-56 34 3 33Q58 33 66 -15Z','#ae7544','#75412b',2);
    dot(p,0,-16,69,21,'#64402d');
    for(let k=0;k<39;k++){
      const x=111*seed(k+j*67)-56,y=-21+31*seed(k)-37*(1-(x*x/3136));
      dot(p,x,y,5+8*seed(k+4),6,['#a1431d','#ceae79','#c68433','#63301c'][j],k*.39);
      dot(p,x-2,y-3,4,1.48,'#fff7d687',.19);
    }
    p.restore();
  }
  if(sugar>0){
    p.save();p.globalAlpha*=sugar;
    for(let j=0;j<6;j++){
      const x=-169+34*j;
      stroke(p,'M'+x+' 26l'+(j-3)*6+' -91','#eac076',6);
      dot(p,x+(j-3)*6,-65,14+seed(j)*14,18,j%2?'#dfab57':'#f4cd74');
    }
    for(let i=0;i<3;i++)leaf(p,-241+i*31,23,104,19,-2.01,'#759840');
    p.restore();
  }
  p.restore();
}

// 初一的铺子还上着门板，庙外已经有了小摊。孩子走近后，风车的轴心仍在竹竿上。
export function fair(p:Pen,t:number,people:number) {
  shape(p,'M164 357L518 351 657 395 252 406Z','#3d31349a');
  for(const x of [193,519]){
    stroke(p,'M'+x+' 47v316','#674531',10);
    stroke(p,'M'+(x+3)+' 74v272','#dfae5e',2);
  }
  shape(p,'M136 137L200 50 521 47 577 132 537 156 188 161Z',
    wash(p,51,147,'#bc5e3e','#da6b41','#812e20'),'#693d30',3);
  for(let j=0;j<9;j++){
    const x=136+49*j;
    shape(p,'M'+x+' 129l49 -1v34q-18 23 -49 3Z',j%2?'#b33322':'#e8ae63','#843623',1.86);
    stroke(p,'M'+(x+24)+' 129L'+(218+36*j)+' 54','#ffd58288',1.9);
  }
  stroke(p,'M168 50L550 47','#55352b',10);
  stroke(p,'M165 48L550 45','#daba75',3);
  shape(p,'M184 294L517 289 572 308 219 319Z','#ddac69','#69432e',3);
  shape(p,'M216 317L571 306 563 374 205 385Z',
    wash(p,319,385,'#323944','#4d635d','#475857'),'#503323',2.55);
  for(let j=0;j<7;j++){
    const x=297+j*35,y=290+11*sin(j*5);
    dot(p,x,y,16,10,j%2?'#be3b28':'#f3af29');dot(p,x+1,y-3,8,4,'#fff0ada8');
  }
  for(let j=0;j<3;j++) {
    const x=235+j*102,angle=(j-1)*.33+.039*sin(1.5*t-j*.43);
    p.save();p.translate(x+39,305);p.rotate(angle);
    const h=109-j%2*34;
    stroke(p,'M0 0V-'+h,'#5a3d2f',6);
    stroke(p,'M2 0V-'+h,'#e5c472',2.7);
    p.translate(0,-h);p.rotate(t*(1.95+1.5*people)+.52*sin(1.7*t)+j);
    for(let k=0;k<4;k++){
      p.rotate(PI/2);
      shape(p,'M0 0L-30 -32Q6 -63 20 -39Z',k%2?'#d4482d':j%2?'#6a99a3':'#e4b32b','#814526',1.65);
      shape(p,'M0 0Q-27 -13 -30 -32L0 -18Z',k%2?'#ffb43b':'#ec7045');
      stroke(p,'M-26 -35Q-10 -47 6 -44','#ffedbe',2);
    }
    dot(p,0,0,7,7,'#fff7bf');p.restore();
  }
}

export function broom(p:Pen,t:number) {
  const s=sin(3*t);
  for(let j=0;j<23;j++){
    const x=351+seed(j)*264+46*s,y=387+seed(24+j)*55;
    dot(p,x,y,6,2.6,j%3?'#a13729':'#e5ad58',sin(j*.21));
  }
  p.save();p.translate(451,43);p.rotate(.215*s-.137);
  stroke(p,'M0 -5V226','#6b4937',14);
  stroke(p,'M4 -6V219','#d5a769',4);
  shape(p,'M-13 206L13 203Q25 306 70 364Q-2 384 -59 351Z','#bc8a43','#6b4c32',3);
  for(let j=-9;j<=9;j++){
    const x=j*7;
    stroke(p,'M'+j+' 213Q'+(x*.5)+' 295 '+(x+6)+' '+(361+seed(j+27)*9),
      j%2?'#896330':'#edc578',2.8);
  }
  for(let j=0;j<3;j++)stroke(p,'M-16 '+(211+4*j)+'l34 -2','#943629',3);
  p.restore();
}
