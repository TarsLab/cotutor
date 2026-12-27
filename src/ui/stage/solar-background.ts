/**
 * 《太阳》。实拍日面保留在原图位置，水循环另用岸石作参照。水面下降先露出湿痕，
 * 水蒸气无色，遇冷以后才有小水滴。降雨与随后谈到的风分别由讲稿控制。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, leaf, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'solar'}>['art'];
const {sin,cos}=Math;

function clouds(dark:boolean) {
  const c=layer(365,175);
  const light=dark?['#5e7888','#6f8797','#acbec3']:['#aecad0','#dfebe9','#fffff7'];
  for(let j=0;j<3;j++){
    for(let i=0;i<83;i++){
      const k=seed(i+12),x=55+253*k,y=114+13*seed(i+1)-24*sin(k*3.13)-15*j;
      c.globalAlpha=.27+seed(i+269)*.25;
      dot(c,x,y,18+34*seed(i),12+26*seed(i+15),light[j],.21*cos(i));
    }
  }
  return c.canvas;
}

function stone() {
  const q=layer(200,164);
  shape(q,'M4 148L22 58L47 30L88 11L148 26L181 76L196 143Z',wash(q,22,131,'#a5a884','#706e56','#4d6261'));
  shape(q,'M4 148L22 57L47 32L88 12L83 65L61 104L68 152Z','#777f6c');
  shape(q,'M45 31L89 10L147 26L156 44L91 61L21 58Z','#ccbe8c');
  shape(q,'M83 62L162 44L179 73L144 143L121 114Z','#74675699');
  stroke(q,'M30 59L74 62L121 56M71 36L92 41L105 55','#fff2c883',3);
  for(let j=0;j<264;j++) {
    const x=28+130*seed(j),y=91+51*seed(j+1);
    dot(q,x,y-28,seed(32+j)*3.5,1.7,j%3?'#333c3438':'#b6dbc277',j*.03);
  }
  return q.canvas;
}

function bank(p:Pen,u:number,shade:string) {
  const path=new Path2D();
  path.moveTo(-5,500);
  for(let x=-5;x<1020;x+=10) {
    const y=396+49*sin(x/98+u)+9*cos(x/19+u)+31*seed(x)+17*sin(x/27+u);
    path.lineTo(x,y);
  }
  path.lineTo(1030,500);path.closePath();p.fillStyle=shade;p.fill(path);
}

export function createSolarPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number) {
  const c=brush(canvas), q=layer(315,284),paper=grain(c);
  q.beginPath();q.roundRect(0,0,315,284,17);q.clip();
  q.drawImage(ink,0,0,315,284);
  const veil=softEdge(1000,644,[[0,1],[.94,1],[1,0]]);
  if(i){
    veil.reserve(556,331,560,421,.146,.84);
    veil.reserve(225,606,152,46,.21,.77);
  }
  const p=veil.pen, vapor=clouds(false), storm=clouds(true), rock=stone();
  const sunny=layer(290,290);
  const glow=sunny.createRadialGradient(145,145,28,145,145,138);
  glow.addColorStop(0,'#fff8cbe8');glow.addColorStop(1,'#fff48d00');
  dot(sunny,145,145,141,141,glow);dot(sunny,145,145,38,38,'#fffee4');
  return (_time:number,t:number,d:number,_manual:boolean,presence=1) => {
    const fire=ease(a.fire-.06,a.fire,d)*(1-ease(a.fire,a.shore,d));
    const shore=ease(.229,a.shore,d), heat=ease(.354,a.heat,d);
    const fall=ease(a.heat,a.vapour,d),cold=ease(a.vapour,a.cool,d);
    const wind=ease(.765,a.wind,d)*(1-ease(a.wind,a.clear,d));
    const cloud=ease(a.cool,a.cloud,d)*(1-ease(.748,a.clear,d));
    const rain=ease(.69,a.rain,d)*(1-ease(.747,.777,d));
    const returnWater=ease(a.rain,a.wind,d), dark=ease(.659,.699,d)*(1-ease(.744,a.wind,d));
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    if(!i) {
      // 日面的几何尺寸不随体积数字变化，只在耀斑附近加强一点光。
      c.drawImage(q.canvas,81,645);
      if(fire) {
        c.save();c.globalAlpha=(.46+.21*sin(t*1.86))*fire;c.globalCompositeOperation='screen';
        c.drawImage(sunny.canvas,76,587,181,181);c.restore();
      }
    }
    const shown=i?1:shore*presence;
    if(shown>0){
      p.clearRect(0,0,1000,644);
      p.fillStyle=wash(p,0,444,'#7eb9d0','#cce7e3','#fff1c3');p.fillRect(0,0,1000,528);
      const sx=i?79:286;
      p.drawImage(sunny.canvas,sx-145,3-34*heat,290,290);
      p.globalAlpha=dark*.51;p.fillStyle='#3e5e7a';p.fillRect(0,0,1000,479);p.globalAlpha=1;
      if(heat>0&&fall<1){
        p.save();p.globalAlpha=.36*heat*(1-fall);
        shape(p,`M${sx-21} 142L${sx-138} 508L${sx+182} 509L${sx+23} 138Z`,wash(p,169,495,'#ffffc2','#ffe39130'));
        p.restore();
      }
      // 蒸发阶段只有水位的变化。出现凝结后才把细滴聚成云。
      const drops=ease(a.cool,.6,d)*(1-ease(.604,a.cloud,d));
      if(drops>0){
        p.save();p.globalAlpha=drops;
        for(let j=0;j<78;j++)dot(p,165*seed(j+145),46+109*seed(j),.9+2*seed(22+j),2.45,'#fff');
        p.restore();
      }
      if(cloud>0) for(let j=0;j<6;j++){
        const x=(j-1)*234+(i?-97:51)+31*sin(j+t*.24)+177*wind;
        const y=33*seed(j)+38*cold-22;
        p.save();p.globalAlpha=cloud;
        p.drawImage(vapor,x,y);p.globalAlpha=cloud*dark;
        p.drawImage(storm,x,y);p.restore();
      }
      const x=i?69:345;
      const y=487+(i?52:66)*fall-41*returnWater;
      p.save();p.translate(0,-42+34*fall);bank(p,.51+.32*shore,'#6d948b');p.translate(0,61);bank(p,2.15+fall*.24,'#4e7661');p.restore();
      p.fillStyle=wash(p,460,597,'#9b9970','#5a8064');p.fillRect(0,456,1000,173);
      const w=i?106:237;
      p.drawImage(rock,x-w/2,423,w,153);
      // 石头固定。露出来的区段比干石略深，回水从下方重新盖过湿痕。
      p.fillStyle=wash(p,y,615,'#7fb7b5','#3f838c','#276575');p.fillRect(0,y,1000,646-y);
      p.save();p.globalAlpha=.33;p.translate(x-w/2,2*y-423);p.scale(1,-1);
      p.beginPath();p.rect(0,0,w,y-423);p.clip();p.drawImage(rock,0,0,w,153);p.restore();
      for(let j=0;j<101;j++){
        const k=seed(74+j),v=seed(j);
        dot(p,975*v+11*sin(t*.64+j),mix(y,635,k),1+44*k,.5+k,
          j%2?'#23576260':'#e7ffff9b',.018*sin(j+t));
      }
      for(let j=0;j<3;j++)ring(p,x,y,1.17*w,15,t*.27+j*.313,'#fffbcc');
      if(rain>0) {
        p.save();p.globalAlpha=rain;
        for(let j=0;j<273;j++){
          const v=seed(j+42),h=(seed(j)+t*(1.22+.29*v))%1;
          const rx=seed(365+j)*1055-52*h,ry=119+h*(y-119+88*v);
          stroke(p,`M${rx} ${ry}l-2 19`,'#fffef4b8',1+v);
          if(j<51)ring(p,1022*seed(j),y+v*74,21,4,h,'#fafdeb');
        }
        p.restore();
      }
      for(let j=0;j<26;j++){
        const u=seed(j);
        leaf(p,4+j*1.6,629,62+48*u,5+7*u,-1.9+.81*u+.21*wind*sin(t*4+j),j%2?'#3f6335':'#819347');
      }
      p.fillStyle=paper;p.fillRect(0,0,1000,644);
      c.save();c.globalAlpha=shown;
      if(i)c.drawImage(veil.finish(),0,0);
      else {
        c.beginPath();c.roundRect(76,637,320,288,18);c.clip();
        c.drawImage(veil.finish(),75,637,446,288);
      }
      c.restore();
    }
  };
}
