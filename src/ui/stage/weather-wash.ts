/**
 * 三下《暴风雨来临之前》和《我们奇妙的世界》的云层。散开的水色只在入画时生成，
 * 远近两层以不同速度推进。静止的树和暗下来的云可以分开观察。
 */
import { layer } from './garden-art.ts';
import { dot, grain, seed, type Pen } from './scene-watercolor.ts';

function mass(dark:boolean) {
  const c=layer(660,264);
  const color=dark?['#b2becb','#95aaba','#8c9eae']:['#f4f7fc','#fafbff','#c8dceb'];
  for(let i=0;i<37;i++){
    const k=i*11, x=106+438*seed(k+2), y=108+63*seed(k+5);
    const r=47+(1-Math.abs(x-330)/230)*49;
    const g=c.createRadialGradient(x,y,2,x,y,r);
    const paint=color[y<125?0:y<146?1:2];
    g.addColorStop(0,paint+'e8');g.addColorStop(.64,paint+'8c');g.addColorStop(1,paint+'00');
    dot(c,x,y,r,r,g);
    for(let j=0;j<24;j++){
      const n=i*24+j;
      dot(c,x+(seed(n)-.5)*r*1.8,y+(seed(n+3)-.5)*r*1.55,r*seed(n+68)*.29+4,5+r*.24,paint+'2f',n);
    }
  }
  return c.canvas;
}

// 按原图宽度合成天空和纸纹。只有光照改变时才重画，只留当前色调的一张底图。
// 书页上的字、动物和叶片仍用各自的原始分辨率。
export function weatherPaper(height=1414) {
  const c=layer(720,Math.ceil(height*.72)), texture=grain(c);
  c.scale(.72,c.canvas.height/height);
  let last=NaN;
  return (dest:Pen,tone:number,draw:(p:Pen)=>void) => {
    if (tone !== last) {
      c.save();draw(c);c.restore();
      c.fillStyle=texture;c.fillRect(0,0,1000,height);
      last=tone;
    }
    dest.drawImage(c.canvas,0,0,1000,height);
  };
}

// 每组云团之间的距离固定。远近两层分别画成能接起来的云带，逐帧只平移和调深浅。
const repeat=1984;
function strip(m:HTMLCanvasElement,close:boolean,dark:boolean) {
  const p=layer(repeat/2,184);
  p.scale(.5,.5);
  const s=close?1.45:.76;
  p.globalAlpha=dark ? (close ? .61 : .47) : (close ? .46 : .63);
  for(let i=close?7:0;i<(close?12:7);i++){
    const x=(135+316*i)%repeat-501-(dark?414:346)*s;
    const y=(close?-64+65*seed(i):-55+126*seed(i))-(dark?47:0);
    for(const dx of [0,repeat])p.drawImage(m,x+dx,y,(dark?807:730)*s,(dark?270:257)*s);
  }
  return p.canvas;
}

export function weatherWash() {
  const bands=[false,true].flatMap(dark=>{
    const cloud=mass(dark);
    return [false,true].map(close=>({dark,close,ink:strip(cloud,close,dark)}));
  });
  return (c:Pen,t:number,slide:number,depth:number,lightness=1) => {
    c.save();
    for(const {dark,close,ink} of bands){
      const alpha=dark?depth:lightness*(1-.87*depth);
      if(alpha<.002)continue;
      const dx=(close?4.8:1.9)*t+((close?542:171)+(dark?188:0))*slide;
      const start=dx%repeat;
      c.globalAlpha=alpha;
      for(let x=start>0?start-repeat:start;x<1000;x+=repeat)c.drawImage(ink,x,0,repeat,368);
    }
    c.restore();
  };
}
