/**
 * 《江雪》原页动景。图集从上到下是雪天、江岸和右上角的山。岸边芦苇与船
 * 在同一张水墨里，沿墨迹分开，船移走后用上下游的水纹补回去。山径上始终无人。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'snow' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

// 下列轮廓以第二幅图左上角为原点。雪岸保留纸白，船底则透出水色。
function cut(ink: HTMLImageElement, contour: string, x: number, y: number, w: number, h: number) {
  const p = layer(w,h);
  p.translate(-x,-y);
  p.clip(new Path2D(contour));
  p.drawImage(ink,0,-1033);
  return p.canvas;
}

function channel(ink: HTMLImageElement) {
  const p = layer(747,330);
  // 原画右下方无舟。将水色在远处压紧，靠近岸边时才拉开波纹。
  for(let y=0;y<330;y++) {
    const v=y/330, wobble=sin(y*1.37)*4+sin(y*.17)*14;
    p.drawImage(ink,311,1669+83*Math.sqrt(v),431,1, wobble-23,y,795,1);
  }
  const g = p.createLinearGradient(0,0,0,330);
  g.addColorStop(0,'#fff0'); g.addColorStop(.16,'#fff8');
  g.addColorStop(.45,'#fffc'); g.addColorStop(.83,'#fff9'); g.addColorStop(1,'#fff0');
  p.globalCompositeOperation = 'destination-in';
  p.fillStyle = g; p.fillRect(0,0,747,330);
  return p.canvas;
}

// 舟在原纸上只有指甲大小。走近后补几笔斗笠、蓑草、篷骨，轮廓仍沿原画取点。
function fisherman(p: Pen) {
  p.save();
  p.lineCap='round'; p.lineWidth=.5;
  p.fillStyle='#322e38';
  p.fill(new Path2D('M263 515Q323 521 381 515L379 512Q386 515 390 515Q379 523 318 521L277 519Z'));
  p.fill(new Path2D('M354 500L364 500L365 504L363 506L368 508L372 513L363 516L347 515Z'));
  p.fillStyle='#55505a';
  p.fill(new Path2D('M354 500L363 502Q359 509 364 515L345 514Q351 510 354 500'));
  p.fillStyle='#2d2933';
  p.fill(new Path2D('M346 498L361 493L373 502Q360 499 346 498'));
  p.strokeStyle='#fffc';
  p.stroke(new Path2D('M348 497L361 493L368 498 M350 498Q363 499 372 502 M269 515Q323 521 378 515'));
  for(let i=0;i<17;i++){
    p.strokeStyle=i%3===0 ? '#1d1b25a0' : '#efe7d893';
    p.lineWidth=.18+.19*(1+cos(i*3.3))*.5;
    p.beginPath(); p.moveTo(354+i*.48,500.5+i*.06);
    p.quadraticCurveTo(352+i*.56,508+sin(i),345+i*1.18,514+1.3*cos(i*21)); p.stroke();
  }
  p.lineWidth=.47;
  p.strokeStyle='#373740aa';
  p.stroke(new Path2D('M289 514Q292 487 303 514 M308 499 Q312 502 313 515 M322 499Q325 502 326 515 M336 498Q340 501 340 514'));
  p.strokeStyle='#fff9'; p.lineWidth=.88;
  p.stroke(new Path2D('M288 513Q290 498 296 499L341 498 M344 504L341 515'));
  p.restore();
}

function ripples(p: Pen, t: number, x: number, y: number, scale: number) {
  p.save(); p.translate(x,y); p.scale(scale,scale);
  for (let i=0;i<32;i++) {
    const f = (i*0.317+t*.24)%1;
    p.strokeStyle = i%4 ? '#635e66' : '#fff';
    p.globalAlpha = .23*sin(f*PI);
    p.lineWidth = .3 + f * .33;
    p.beginPath();
    p.ellipse((i*17)%109-50, .5+i%3, 5+f*24, .2+f*2.2, -.015, .24, PI-.18);
    p.stroke();
  }
  p.restore();
}

function flurries(p: Pen,t: number,z: number,flakes: number) {
  // 三层落雪有各自的速度。推近时近处雪花向两边让开，远雪的落向不跟着手指反转。
  for (let i=0;i<flakes;i++) {
    const d = (i%3+1)/3, v = d*d;
    const y = (i*191.31 + t*(24+66*v+i%17))%1460 - 24;
    const x = 480+(((i*433.17+1700-t*(7+14*v))%1140+1140)%1140-570)*(1+.43*v*z)+16*sin(t*.87+i);
    const r = (1.1+2.7*v)*(1+.24*sin(i*71+t));
    p.fillStyle = (i%5===0 || (y>310 && y<900 && x>260)) ? '#95afc34a' : '#ffffffdc';
    p.beginPath(); p.ellipse(x,y,r,r*1.12,.3,0,2*PI); p.fill();
  }
}

export function createSnowPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  canvas.width=1250; canvas.height=1766;
  const p=canvas.getContext('2d')!;
  p.scale(1.25,1.25);
  const river=channel(ink);
  const shore=cut(ink,'M0 482 Q66 449 132 436 Q179 436 183 484 Q256 493 216 571 Q316 583 402 612 L481 631 Q390 647 269 627 L194 653 Q302 667 314 706 Q410 712 456 754 L408 775 H0Z',0,426,482,349);
  const boat=cut(ink,'M262 515 L288 514 Q288 497 297 498 L345 499 L362 493 L374 502 L366 502 L366 509 L375 508 L372 514 L384 513 L377 509 L392 515 Q375 522 340 523 L279 521Z',262,492,131,33);
  const reeds=cut(ink,'M576 649 Q630 547 707 566 L703 646 L632 657Z',576,547,131,111);
  const pole=new Path2D('M366 506 Q403 507 437 515 Q400 509 366 507Z');
  return (_time: number,t: number,z: number) => {
    p.fillStyle='#fff'; p.fillRect(0,0,1000,1413);
    p.drawImage(ink,0,0,743,820,-15-41*z,-18-6*z,1060+60*z,1175);
    p.save();
    p.globalCompositeOperation='multiply';
    p.drawImage(ink,0,1808,324,266,562+66*z,115-40*z,481+45*z,395+37*z);
    p.globalAlpha=.51;
    p.drawImage(ink,0,1808,324,266,360-39*z,690-46*z,670,482);
    p.restore();
    // 岸线比舟退得快，远山只平移少许。山脚留出江面，船靠近时可以看到钓线。
    const approach=(art.approach-1)*z, scale=1.18+approach;
    const x=467-39*z+2*cos(t*.56), y=1118+25*z+1.5*sin(t*1.23);
    p.save();
    p.globalCompositeOperation='multiply';
    p.drawImage(ink,0,1323,580,199, -20-203*z,792-121*z,830+255*z,283+103*z);
    p.drawImage(river,-122-85*z,996-60*z,1300+155*z,490+90*z);
    p.restore();
    // 水面的碎影随波散开，近岸的水纹移动得更快。
    for(let i=0;i<90;i++) {
      const d=((i*61)%89)/89;
      const u=(i*397)%1120-60+(9+24*d)*sin(t*.49+i)+z*80*d;
      const v=1024+d*371+sin(i+t*1.12)*2;
      p.fillStyle=i%3 ? '#ffffff99' : '#938d9d32';
      p.beginPath(); p.ellipse(u,v,6+(i%29)*(.55+d),.47+d*.92,.01*sin(i),0,2*PI); p.fill();
    }
    p.save();
    p.translate(x,y); p.scale(scale,scale); p.rotate(.009*sin(t*1.23));
    p.translate(-327,-521);
    p.fillStyle='#55505c'; p.fill(pole);
    p.strokeStyle='#5a596394'; p.lineWidth=.32;
    p.beginPath(); p.moveTo(436,515); p.quadraticCurveTo(437+sin(t),522,435,529); p.stroke();
    p.drawImage(boat,262,492);
    p.globalAlpha=ease(.18,.93,z)*.88;
    fisherman(p);
    p.restore();
    ripples(p,t,x,y,scale);
    p.save();
    p.globalCompositeOperation='multiply';
    p.drawImage(reeds,763+285*z,1120+55*z,230+125*z,195+98*z);
    p.restore();
    const near=1.42+1.12*z;
    p.drawImage(shore,-16-1020*z,970+44*z,482*near,349*near);
    flurries(p,t,z,art.flakes);
  };
}
