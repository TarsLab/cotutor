/**
 * 《挑山工》同一段台阶上的两个人。脚落在整数级，支撑脚保持在石面，膝盖随身体送上去。
 * 过拐点时扁担先转向纵深，再落到另一侧肩膀。两头的木凳和西瓜各自跟着原来的绳结走。
 */
import { ease } from './garden-art.ts';
import { dot, mix, shape, stroke, type Pen } from './scene-watercolor.ts';

const { abs, sin, cos, floor, PI }=Math;
export const scaleAt=(k:number)=>1/(1+.022*k);
export function stepAt(k:number,u:number) {
  const z=scaleAt(k);
  return [520-2.6*k+299*u*z,456-21.7*k/(1+.018*k)];
}
// 两边留出货物的宽度。过道中央稍偏右是游人走的直线。
export function trail(k:number,carrier:boolean) {
  return carrier ? .606*(1-2*abs(1-((k-1)/7.5+2)%2)) : .273;
}

function leg(c:Pen,side:number,x:number,y:number,dir:number,swing:number) {
  const hx=side*7, hy=-51, dy=y-hy, dx=x-hx;
  // 由大腿、小腿长度和两个关节的距离求屈膝，腿在纵深方向的投影随朝向缩短。
  const length=Math.max(1,Math.hypot(dx,dy));
  const bend=Math.sqrt(Math.max(0,29*29-length*length*.25))*(dir*.63+side*.23);
  const knee=(hx+x)/2+bend*dy/length, high=(hy+y)/2-bend*dx/length;
  const limb='M'+hx+' '+hy+'L'+knee+' '+high+'L'+x+' '+(y-5);
  stroke(c,limb,'#1d3036',12.8);
  stroke(c,limb,side<0?'#34464c':'#405153',9.7);
  stroke(c,'M'+(hx+3)+' '+hy+'L'+(knee+3)+' '+high,'#617075',2);
  stroke(c,'M'+x+' '+(y-8)+'l0 6','#cf986c',7);
  c.save(); c.translate(x,y); c.rotate(swing*dir*.45);
  const toe=9*dir+3*side;
  stroke(c,'M'+(-side*3)+' -3L'+toe+' -2','#231e17',7.5);
  stroke(c,'M'+(-side*3)+' 0L'+toe+' 1','#e6c797',2);
  c.restore();
}

function load(c:Pen,x:number,y:number,melon:boolean,rock:number,ratio:number) {
  c.save(); c.translate(x,y); c.rotate(rock); c.scale(ratio,ratio);
  stroke(c,'M-18 49L0 0L18 49M0 0L-12 51','#503727',2);
  if(melon){
    shape(c,'M-23 47H23L15 65L-15 64Z','#936331','#432820',2);
    for(let i=0;i<5;i++) {
      const a=i<3?(i-1)*14:(i-3.5)*15,b=i<3?44:34;
      dot(c,a,b,8.6,8.9,'#345535',.15);
      dot(c,a-1,b-1,6.8,7.8,'#85a14a',.1);
      for(const k of [-1,1])stroke(c,'M'+a+' '+(b-8)+'q'+(8*k)+' 8 1 15','#385b38',1.8);
    }
    for(let i=-17;i<=17;i+=6)stroke(c,'M'+i+' 49l'+(-i*.2)+' 14','#503b20',1.6);
    stroke(c,'M-22 48H22M-18 59H18','#dbac5b',3);
  }else{
    for(let i=0;i<3;i++){
      c.save(); c.translate(3-i*3,30+i*10); c.rotate((i-1)*.11);
      stroke(c,'M-16 16V0H16V16M-16 8H16','#53331e',5);
      stroke(c,'M-16 15V0H16V15M-16 8H16','#c48748',2.4);
      shape(c,'M-22 -5H22L23 0H-21Z','#d8a467','#66452c',1.2);c.restore();
    }
  }
  stroke(c,'M0 0L-22 48M0 0L20 48','#dab170',1.5); c.restore();
}

export function climber(c:Pen,k:number,carrier:boolean,shirt:number,rest:number) {
  const [x,y]=stepAt(k,trail(k,carrier)),s=scaleAt(k);
  const turn=(k-1.16)/7.5;
  const dir=carrier ? Math.tanh(5*sin(Math.max(.42,turn*PI))) : -.065;
  const pace=k*PI, bob=abs(sin(pace));
  c.save(); c.translate(x,y); c.scale(s,s);
  dot(c,0,0,31,5.4,'#50392250',0);
  for(const side of [-1,1]){
    const home=side>0?0:1;
    const base=floor((k-home)/2)*2+home;
    const u=ease(.19,1.75,k-base), rise=sin(PI*u);
    const [xa,ya]=stepAt(base,trail(base,carrier)),[xb,yb]=stepAt(base+2,trail(base+2,carrier));
    const jx=(mix(xa,xb,u)-x)/s+side*6;
    const jy=(mix(ya,yb,u)-y)/s-9*rise;
    leg(c,side,mix(jx,side*10,rest),mix(jy,0,rest),dir,rise);
  }
  c.translate(0,3*bob+rest*9);
  const lean=carrier?dir*14:0;
  const build=carrier?'#b33323':'#206584',skin=carrier?'#965431':'#bd8555';
  c.save();c.translate(0,-50);c.rotate(lean*.019);
  const sleeve='M-15 0L-11 -36Q-14 -44 -5 -47L11 -44L15 -9L10 4Z';
  shape(c,sleeve,build,'#463627',2.4);
  shape(c,'M-10 -44L0 -39L2 -3L-12 -5Z',carrier?'#e05433':'#3b96ad');
  if(carrier && shirt>0){
    c.save();c.globalAlpha*=shirt;
    shape(c,'M-16 -43L-6 -48L-9 -9L-3 8L-19 4ZM16 -43L6 -48L9 -7L15 9L20 6Z','#ede2be','#a69877',1); c.restore();
  }
  if(!carrier) {
    shape(c,'M-11 -37Q0 -45 11 -37L12 -11H-12Z','#223e4d','#43778b',2);
    stroke(c,'M-9 -26H10','#cc9254',2.6);
  }
  stroke(c,'M0 -47L1 -54',skin,11);
  c.translate(2*dir,-55);
  dot(c,0,-3,11,13,skin,-.2);
  dot(c,-1,-9,11,9,'#302820',.1);
  if(carrier) {
    dot(c,dir*5,-3,2.45,3,'#c57741',.2);
    stroke(c,'M-10 -12Q-4 -16 6 -13','#74503c',2);
  }else{
    dot(c,0,-7,17,4.7,'#805a28',.02); dot(c,0,-9,19,5,'#ebc268',.1);dot(c,0,-15,11,7,'#f5d68b',0);
    stroke(c,'M-9 -12L11 -11','#956137',2);
  }
  c.restore();
  const swing=sin(pace)*13*(1-rest);
  if(carrier){
    const shoulder=lean-5*dir;
    const end=82*dir+11*cos(turn*PI), lift=-95-2*bob;
    const l=lift+9+sin(pace*2)*2, r=lift+8-sin(pace*2)*2;
    const sway=.064*cos(pace)+.055*cos(turn*PI);
    load(c,shoulder-end,l+5,false,sway,.94);
    stroke(c,'M'+(shoulder-end)+' '+(l+5)+'Q'+shoulder+' '+(lift-11)+' '+(shoulder+end)+' '+(r-5),'#4c3020',5.2);
    stroke(c,'M'+(shoulder-end)+' '+(l+4)+'Q'+shoulder+' '+(lift-13)+' '+(shoulder+end)+' '+(r-6),'#e0ac5f',2);
    load(c,shoulder+end,r-5,true,sway,.91);
    stroke(c,'M'+(lean-9*dir)+' -86q'+(-16*dir)+' 13 '+(swing-13*dir)+' 27',skin,7.5);
    stroke(c,'M'+(lean+6*dir)+' -86l'+(16*dir)+' 9l'+(13*dir)+' -18',skin,7.2);
    dot(c,lean+34*dir,-94,4,5,'#bf7b47',0);
  }else{
    stroke(c,'M-11 -85L-19 -68L'+(-20+swing*.41)+' -57',skin,6.6);
    const tip=23+swing*.28;
    stroke(c,'M'+tip+' -75L'+(tip+4)+' '+(2-abs(swing)),'#455629',4);
    stroke(c,'M11 -86L16 -70L'+tip+' -69',skin,6.4);
  }
  c.restore();
}
