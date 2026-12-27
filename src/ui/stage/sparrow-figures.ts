/**
 * 《麻雀》从跨页水彩中分出猎狗的身体、四肢和头，从原页和小图取俯冲、护雏两个姿态。
 * 脚步只跟随前进距离，停下的猎狗不会原地踏步。抖动只加在老麻雀的羽毛上。
 */
import { ease } from './garden-art.ts';
import { cut, seed, shape, stroke, type Pen } from './scene-watercolor.ts';

type Cast = ReturnType<typeof sparrowFigures>;
const { sin } = Math;

export function sparrowFigures(ink:HTMLImageElement) {
  const dog=(path:string)=>cut(ink,335,782,326,186,path);
  const mother=(path:string)=>cut(ink,89,1081,126,117,path);
  const midair=(path:string)=>cut(ink,1185,670,100,120,path);
  return {
    trunk:dog('M66 42Q78 13 109 15L177 33Q188 25 218 37L253 40 262 78Q221 79 203 102L171 103Q151 103 130 76Q109 56 101 77L77 80Z'),
    tail:dog('M83 21Q59 11 42 20Q24 25 6 22Q16 36 45 24Q57 21 76 31Z'),
    head:dog('M245 40L258 40Q271 35 292 43L299 56 320 62 315 77 307 83 285 83 276 79 251 79Z'),
    rear:dog('M66 42Q73 20 95 21Q126 31 106 81L100 95 67 112Q54 120 58 141L66 148 63 155 54 154 45 149 46 115Q69 98 76 81Z'),
    fore:dog('M174 90Q165 61 208 44L219 81 196 106Q204 126 228 157L246 171 240 176 231 174 198 153 168 111Z'),
    young:mother('M82 92Q85 74 98 78L106 78 122 93 121 103 106 110Q82 113 82 92Z'),
    wing:midair('M28 66Q23 42 38 11L44 15 49 22 54 32 58 42 56 65 45 74Z'),
    flying:midair('M13 78Q15 57 32 60L42 63Q62 56 80 36Q68 62 51 73L61 78 75 79 77 86 61 85 42 93 33 105 25 106 37 92 30 90 21 98 26 88Z'),
    mother:mother('M4 53L14 54Q23 46 31 50L39 41 64 29 70 1 76 6 79 29 83 67Q80 80 73 88L76 93 73 112 81 111 78 114 46 117 50 114 65 110 69 94 61 93 40 108 49 107 47 110 24 111 32 108 54 93Q20 98 14 73L6 73 10 64Z'),
  };
}

function pivot(c:Pen,image:HTMLCanvasElement,x:number,y:number,angle:number) {
  c.save(); c.translate(x,y); c.rotate(angle); c.drawImage(image,-x,-y); c.restore();
}

export function dog(c:Pen,b:Cast,t:number,step:number,sniff:number,alert:number) {
  const gait=sin(step)*.34, low=.32*sniff-.095*alert+.013*sin(t*2.4);
  c.save(); c.translate(-167,-172);
  c.save(); c.translate(-19,-4); c.scale(1,.97);
  pivot(c,b.fore,196,72,-gait-.17); c.restore();
  c.save(); c.translate(32,-7); c.scale(.96,.97);
  pivot(c,b.rear,93,57,-gait+.07); c.restore();
  pivot(c,b.tail,81,25,-.14+.44*alert+.038*sin(4*t));
  c.drawImage(b.trunk,0,0);
  pivot(c,b.rear,92,57,gait-.12);
  pivot(c,b.fore,193,76,gait+.095);
  c.translate(248,57); c.rotate(low);
  if(alert>0) {
    shape(c,`M21 14L64 17 57 ${23+8*alert} 32 ${21+7*alert}Z`,'#643932');
    stroke(c,`M23 16Q44 ${25+11*alert} 61 ${22+8*alert}`,'#bca79c',4);
  }
  c.drawImage(b.head,-248,-57);
  c.restore();
}

export function chick(c:Pen,b:Cast,t:number,flutter:number) {
  c.save(); c.translate(-102,-108);
  c.drawImage(b.young,0,0);
  for(let i=0;i<12;i++){
    const x=91+seed(i)*14;
    stroke(c,`M${x} 83l${-1+2*seed(i+2)} ${-5-3*seed(i+4)}`,i%3?'#765041a8':'#eccb8eaa',.85);
  }
  shape(c,'M91 87l-9 3 9 1Z','#efbc4c','#c58438',.7);
  if(flutter>0) {
    c.save(); c.translate(104,94);
    c.rotate(-.84+flutter*.84*sin(t*17)); c.scale(.28,.24); c.rotate(1.83);
    c.drawImage(b.wing,-39,-67); c.restore();
  }
  c.restore();
}

export function protect(c:Pen,b:Cast,t:number,fall:number,guard:number,tremble:number) {
  c.save();
  const landing=ease(.81,1,fall), beat=sin(17*t), ruffle=sin(38*t)*tremble;
  if (landing<1) {
    c.save(); c.globalAlpha*=1-landing;
    c.translate(-38,-93); c.rotate(-.51*(1-fall));
    c.drawImage(b.flying,0,0);
    pivot(c,b.wing,39,66,-.47+.58*beat);
    c.restore();
  }
  if (landing>0) {
    c.globalAlpha*=landing;
    c.translate(-42,-112);
    pivot(c,b.wing,41,65,-.68+.61*guard+.037*ruffle);
    c.drawImage(b.mother,0,0);
    c.translate(48,67); c.rotate(1.12-.66*guard+.07*ruffle);
    c.drawImage(b.wing,-38,-69);
  }
  c.restore();
}
