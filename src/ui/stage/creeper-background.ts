/**
 * 《爬山虎的脚》从教材的两幅叶墙看进同一个茎节。六个接触点在墙的坐标里，
 * 茎和叶柄被弯曲的细丝牵过去。没触墙的另一簇向下萎缩，不能让它也长圆片。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, dot, grain, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'creeper'}>['art'];
const { sin, cos, round } = Math;
// 触墙的一簇留在页顶滑杆下方、题名右上角，竖屏也能数清六个圆片。
// 前两列为墙上的定点，后两列为弯曲时两个控制点的纵向位移，避开相邻的圆片。
const ends=[
  [575,119,-47,-31],[640,142,-31,-9],[694,174,-19,-3],
  [706,214,37,12],[664,246,54,22],[600,266,63,30],
];

function lamina(light:string,dark:string) {
  const c=layer(306,310);
  c.scale(3,3); c.translate(51,16); c.lineJoin='round';
  const path=new Path2D('M0 0 Q-19 -19 -27 -9 L-42 -8 L-39 2 L-49 5 L-41 11 L-36 20 L-46 27 L-39 30 L-45 38 Q-29 41 -27 52 L-17 49 L-19 58 L-13 57 Q-5 66 1 85 Q7 67 14 62 L18 53 L26 55 L28 47 L44 38 L38 32 L49 28 L36 19 L36 14 L45 7 L38 2 L42 -5 L28 -8 Q19 -18 0 0');
  shape(c,path,wash(c,-9,83,light,dark),dark,.8);
  c.clip(path);
  shape(c,'M0 0 L36 -11 L41 17 L34 30 L18 43 L1 81Z','#fbfc9626');
  shape(c,'M0 1 L-49 10 L-41 21 L-17 48Z','#1037181f');
  for (const [x,y] of [[1,82],[-43,34],[44,30],[-40,-6],[38,-2]]) {
    const vein=new Path2D(); vein.moveTo(0,0);
    vein.quadraticCurveTo(x*.55,y*.47,x,y); stroke(c,vein,'#f7f0ace5',x===1?1.16:.7);
    if (y>12) for (let i=0;i<4;i++) for (const dir of [-1,1]) {
      const v=.21+i*.163;
      c.beginPath(); c.moveTo(x*v,y*v);
      c.quadraticCurveTo(x*(v+.09)+dir*y*.123,y*(v+.079)-dir*x*.103,
        x*(v+.24)+dir*y*.19,y*(v+.2)-dir*x*.17);
      c.strokeStyle='#f8f4bd78'; c.lineWidth=.62; c.stroke();
    }
  }
  for (let j=0;j<371;j++) dot(c,seed(j)*96-48,seed(j+14)*88-9,.7+seed(j+54),.51,j%2?'#f8ffd217':'#0d371017');
  return c.canvas;
}

function wall() {
  const c=layer(1000,410);
  c.fillStyle=wash(c,0,378,'#e0e8c4','#eee7c9','#bed098');
  c.fillRect(0,0,1000,410);
  for (let i=0;i<39;i++) {
    const x=14+seed(i)*563,y=seed(i+26)*411,r=129*seed(i+114)+24;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,i%3?'#82934c6b':'#fff9cdd4'); g.addColorStop(1,'#99b86b00');
    dot(c,x,y,r,r,g);
  }
  c.save(); c.translate(583,0); c.transform(1,-.135,-.013,1,0,0);
  c.fillStyle=wash(c,0,470,'#eeead7','#d4d0b6','#c8c8b0');
  c.fillRect(0,-10,450,524);
  for (let j=0;j<7;j++) {
    const y=35+j*79,x=j%2?77:243;
    stroke(c,`M0 ${y} H450 M${x} ${y}v79 M${x+294} ${y}v79`,'#7f796363',3.5);
    stroke(c,`M0 ${y+2} H450 M${x+2} ${y}v79 M${x+296} ${y}v79`,'#fffde7c4',2.4);
  }
  c.fillStyle='#847e562b'; c.fillRect(0,0,6,441);
  for (let i=0;i<1701;i++) dot(c,seed(7*i)*450,seed(5*i+11)*499,.6+seed(13*i)*4,seed(i)*1.6,
    i%4?'#6e765221':'#fbf6d29f');
  c.restore();
  c.fillStyle=grain(c); c.fillRect(0,0,1000,410);
  return c.canvas;
}

// 只在茎节与墙面间插值。先触墙，再长圆片，最后缩短两者的距离。
function fingers(c:Pen,d:number,art:Art,x:number,y:number,pull:number,age:number) {
  const branch=x+66-29*pull, joint=y-13;
  const extend=ease(art.buds*2.3,art.threads,d);
  const red=(a:number,b:number)=>round(mix(a,b,age));
  const color='rgb('+red(194,93)+','+red(81,95)+','+red(55,82)+')';
  const rim=age>.5?'#535345':'#853f2b';
  const fork=new Path2D(`M${x} ${y} q14 -21 ${branch-x} ${joint-y}`);
  stroke(c,fork,rim,8.7); stroke(c,fork,color,6.3); stroke(c,fork,'#f9c987bf',1.6);
  for (let i=0;i<ends.length;i++) {
    const [u,v,bend1,bend2]=ends[i];
    const reach=ease(art.threads+.003*i,art.touch,d);
    const pad=ease(art.touch+.003*i,art.pads,d);
    const x1=branch+5*cos(i),y1=joint+(i-2.5)*1.15;
    const x2=mix(x1,mix(495+(u-560)*.38,u,reach),extend);
    const y2=mix(y1,mix(181+(v-185)*.46,v,reach),extend);
    const path=new Path2D(); path.moveTo(x1,y1);
    path.bezierCurveTo(mix(x1,x2,.26)-23*pull,mix(y1,y2,.26)+pull*bend1,
      mix(x1,x2,.69)-15*pull,mix(y1,y2,.69)+pull*bend2,x2,y2);
    c.save(); c.translate(4,7); stroke(c,path,'#64441a23',5.7); c.restore();
    stroke(c,path,rim,5.2); stroke(c,path,color,3.9);
    c.save(); c.translate(0,-1.2); stroke(c,path,'#fad89aaa',1.25); c.restore();
    dot(c,x2,y2,3,3,color);
    if (pad<.001) continue;
    c.save(); c.translate(x2,y2); c.scale(pad,pad);
    dot(c,2,4,10,12,'#3b311850',-.16);
    dot(c,0,0,9.3,11,color,-.15);
    dot(c,-.8,-1,7.1,8.6,'rgb('+red(225,151)+','+red(127,154)+','+red(77,136)+')',-.15);
    dot(c,-3,-4.6,3,1.7,'#fffcd9c9',-.54);
    c.restore();
  }
}

export function createCreeperPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art,page:number) {
  const c=brush(canvas), stone=wall();
  const leaves=[lamina('#9aba4a','#265833'),lamina('#d4de67','#659137'),lamina('#728f3c','#274c29'),
    lamina('#efab6d','#ac4329')];
  const close=layer(1240,510);
  close.lineCap=close.lineJoin='round';
  close.scale(1.24,1.24); close.translate(100,0);
  function leaf(p:Pen,i:number,x:number,y:number,k:number,a:number) {
    p.save(); p.translate(x,y); p.rotate(a); p.scale(k,k);
    p.drawImage(leaves[i],-51,-16,102,103); p.restore();
  }
  function shoot(d:number,t:number,zoom:number) {
    const p=close, age=ease(art.wilt+.02,.973,d), wilt=ease(art.close+.042,art.wilt,d);
    const pull=ease(art.bend,art.close,d);
    const x=310+166*pull,y=194-17*pull;
    p.drawImage(stone,-100,0);
    p.save(); p.translate(407,161); p.scale(.76+.24*zoom,.76+.24*zoom); p.translate(-407,-161);
    const shadow=wash(p,0,360,'#894327','#ab5a33','#75402d');
    const stem=wash(p,0,355,'#759443','#9c9946','#617535');
    const stalk=new Path2D(`M309 -113 C328 -5 ${x+15} ${y-72} ${x} ${y} S327 314 362 563`);
    p.save(); p.translate(6,2); stroke(p,stalk,'#614f3121',21); p.restore();
    stroke(p,stalk,'#624626',17); stroke(p,stalk,shadow,14.6);
    p.save(); p.globalAlpha=.36+.64*age; stroke(p,stalk,stem,14.5); p.restore();
    p.save(); p.translate(-3,0); stroke(p,stalk,'#fff5ac80',3.4); p.restore();
    const petiole=new Path2D(`M${x} ${y} C${x-74} ${y+3} 187 30 109 69`);
    stroke(p,petiole,'#73432d',8); stroke(p,petiole,'#a88b45',6.7); stroke(p,petiole,'#edc879',1.8);
    leaf(p,1,-14,12,1.8,.31+.04*sin(t*1.4));
    leaf(p,0,109,69,2.24,-.12+.028*sin(t*1.56));
    leaf(p,2,154,326,1.78,-.57+.019*cos(t*1.11));
    leaf(p,0,31,278,1.35,.08);
    // 另一个节上的细丝没有碰到墙，和着墙的一簇分开，便于对照。
    p.save(); p.globalAlpha=1-ease(art.wilt,.916,d);
    const a=.75, b=1-a;
    p.translate(309*b*b*b+984*b*b*a+3*(x+15)*a*a*b+x*a*a*a,
      -113*b*b*b-15*b*b*a+3*(y-72)*a*a*b+y*a*a*a);
    p.scale(-1,1); p.rotate(.83*wilt);
    stroke(p,'M0 0 Q20 19 38 0','#894d2d',5.4);
    for (let i=0;i<4;i++) {
      const right=46+i*6,top=-17+i*11+12*wilt;
      stroke(p,`M30 6 Q${right} 0 ${right+13} ${top}`,'#b35a34',2.9);
      dot(p,right+13,top,2.4,2.4,'#ae5336');
    }
    p.restore();
    dot(p,x,y,14,11,'#8c7535'); dot(p,x-2,y-3,11,7.7,'#c29446');
    fingers(p,d,art,x,y,pull,age);
    p.restore();
  }
  // 叶尖向下，风先到左边，再到右边。叶片转动，底下仍有完整的原书叶墙。
  function patio(p:Pen,d:number,t:number,wind:number) {
    const bud=ease(.025,art.buds,d), spring=ease(art.buds,.187,d);
    for (let i=0;i<18;i++) {
      const x=(i%9)*131+seed(i+1)*31-13,y=i<9?-22:46+27*seed(i+16);
      const phase=t*1.94-x*.009;
      const a=.13*(seed(i)-.49)+(.037+wind*.21)*sin(phase);
      const k=1.11+seed(i+11)*.39+.037*cos(phase);
      if (i===14 || i===13 || i===15) {
        p.save(); p.globalAlpha=bud;
        leaf(p,3,x,y,(.53+.81*spring)*k,a); p.globalAlpha*=spring;
        leaf(p,1,x,y,(.53+.81*spring)*k,a); p.restore();
      } else leaf(p,i%3,x,y,k,a);
    }
  }
  return (time:number,t:number,d:number,manual:boolean,_presence=1,foot=0) => {
    c.fillStyle='#fffef9'; c.fillRect(0,0,1000,1414);
    const zoom=ease(.246,art.threads,d), bloom=ease(.037,.106,d);
    const wind=manual?ease(.1,.203,d)*ease(.29,.25,d):ease(16.8,17.8,time)*ease(19.38,18.55,time);
    const wide=1+d*.36+zoom*.11;
    c.drawImage(ink,page*746,0,746,821,-10-505*(wide-1),-5-117*(wide-1),1020*wide,1124*wide);
    if (zoom<1) {
      c.save(); c.globalAlpha=(1-zoom)*(.33+.65*bloom); patio(c,d,t,wind); c.restore();
    }
    if (zoom>0) {
      shoot(d,t,zoom);
      c.save(); c.globalAlpha=ease(.04,.8,zoom);
      c.drawImage(close.canvas,0,page?-2:-5,1000,page?417:365);
      c.fillStyle=wash(c,page?272:203,page?401:354,'#fffef900','#fffef9b8','#fffef9');
      c.fillRect(0,page?272:203,1000,page?129:151);
      c.fillStyle=wash(c,page?419:369,642,'#fffef9','#fffef900');
      c.fillRect(0,page?401:354,1000,294); c.restore();
    }
    if (page) {
      c.save(); c.beginPath(); c.ellipse(780,483,126,101,0,0,Math.PI*2); c.clip();
      c.drawImage(ink,0,821,390,259,507,276,469,312);
      if (foot*zoom>0) {
        c.globalAlpha=foot*zoom;
        c.drawImage(close.canvas,492,374,421,219);
      }
      c.restore();
    } else if (foot>0) {
      c.save(); c.globalAlpha=foot;
      c.beginPath(); c.rect(0,1187,1000,171); c.clip();
      c.translate(546,1197);
      if (zoom<1) {
        c.save(); c.scale(.48,.7); patio(c,d,t,wind); c.restore();
      }
      if (zoom>0) {
        c.globalAlpha*=ease(.04,.8,zoom);
        c.drawImage(close.canvas,-134,-24,589,219);
      }
      c.restore();
      const g=c.createLinearGradient(544,0,705,0);
      g.addColorStop(0,'#fffef9'); g.addColorStop(1,'#fffef900');
      c.fillStyle=g; c.fillRect(408,1187,303,168);
      c.fillStyle=wash(c,1187,1216,'#fffef9','#fffef900'); c.fillRect(408,1187,594,32);
    }
  };
}
