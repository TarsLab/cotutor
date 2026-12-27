/**
 * 《彩色的梦》原页。把同一张蜡笔画分成铅笔底稿、草地、花、天、树、太阳和溪水。
 * 只在建景时读一次原像素，手指划过的地方露出书上自己的笔触。两页各有完整的一次上色。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, mix, seed, shape, songbird, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer:'crayons' }>['art'];
const { sin, cos, PI } = Math;
const width=716, height=1017;

function colors(ink: HTMLImageElement, next: boolean) {
  const p=layer(width,height);
  p.drawImage(ink,next?width:0,0,width,height,0,0,width,height);
  // 花在右页，小屋在左页。沿原画边缘各借一小片，让前一页也能点红野花。
  if(next) {
    const cottage=cut(ink,0,392,184,350,
      'M0 19Q114 -21 139 73Q160 142 66 174V211L145 208L178 258L158 264V330L89 343L58 298L44 337L38 273L19 279L43 212L51 212V171Q24 170 0 157Z');
    p.drawImage(cottage,0,450,178,348);
    // 借小屋时把挡在屋前的树梢还回去，屋脚贴着山坡。
    const treetops=cut(ink,width,723,144,86,'M0 86L49 23L62 50L89 60L114 9L141 74V86Z');
    p.drawImage(treetops,0,723);
  } else {
    // 课下注释正好落在原画的深色树梢上。把前坡提到树前，让小字印在浅绿的草地上。
    p.save();
    p.clip(new Path2D('M0 881C89 851 261 872 348 885Q428 900 480 1017H0Z'));
    p.fillStyle=wash(p,864,1017,'#dded9e','#d1e889','#9acf51');
    p.fillRect(0,850,484,168);
    for(let j=0;j<2700;j++) dot(p,488*seed(j),866+151*seed(j+45),1+4*seed(j+113),.74,
      j%2?'#75983728':'#f6f5c03d',-.34);
    p.restore();
    const buds=cut(ink,946,776,284,241,
      'M11 217L17 194Q-7 156 30 164Q46 138 66 163L65 173Q109 172 145 170Q109 139 151 134Q158 94 181 117Q213 115 212 147L253 176L265 141Q205 132 248 108L244 94Q227 98 225 79Q179 69 203 47L218 46Q196 5 239 21L246 33Q279 13 268 49Q298 61 269 75L284 143V241H162L66 219L45 231Z');
    p.drawImage(buds,306,823,206,194);
  }
  // 只为各自覆盖的行分配画布。草坡和树林在原画中互相穿插。
  const slices=[[648,height],[755,height],[0,824],[648,height],[366,795],[766,height]].map(([y,end])=>{
    const ctx=layer(width,end-y);
    return { y,ctx,bitmap:ctx.createImageData(width,end-y) };
  });
  const original=p.getImageData(0,0,width,height).data;
  const sketch=p.createImageData(width,height);
  for (let i=0;i<width*height;i++) {
    const k=4*i, r=original[k], g=original[k+1], b=original[k+2];
    const x=i%width, y=Math.floor(i/width);
    // 笔尖、屋顶也是红色，只把草地里的红色先交给野花。
    let part:number;
    const yellow=next && y>=692 && x>514+.258*(y-700) && x<542+.43*(y-700) && r>164 && g>147;
    if (x<181 && y>=385 && y<785 && r>g*.93 && (r>b*1.04 || (r>225 && y>546))) part=4;
    else if (!next && y>785 && x>490 && x<598 && b>r-8 && b>g*.88 && r<187) part=5;
    else if (next && y<821 && (yellow || (x>534 && r>g*1.18))) part=2;
    else if (yellow) part=3;
    else if (y>758 && r>g*1.2 && r>b*1.06) part=1;
    else if (y<650 || (y<822 && g>r*.9 && b>155 && b>g*.73)) part=2;
    else if ((g-b<68 && r<162) || g<130) part=3;
    else part=0;
    const {y:top,bitmap}=slices[part];
    const a=k-4*top*width;
    bitmap.data[a]=r; bitmap.data[a+1]=g; bitmap.data[a+2]=b; bitmap.data[a+3]=255;
    // 用邻近笔触的色差做铅笔稿，纸纹只有淡灰，云、树梢和花瓣边缘更清楚。
    let line=0;
    if(x>1 && y>1) for(const diff of [8,8*width]) {
      const edge=Math.abs(r-original[k-diff])+Math.abs(g-original[k+1-diff])+Math.abs(b-original[k+2-diff]);
      line=Math.max(line,edge);
    }
    sketch.data[k]=102; sketch.data[k+1]=108; sketch.data[k+2]=108;
    sketch.data[k+3]=Math.min(115,Math.max(0,line-57)*.54)+(255-g)*.11;
  }
  p.putImageData(sketch,0,0);
  return { draft:p.canvas, panels:slices.map(({y,ctx,bitmap})=>{
    ctx.putImageData(bitmap,0,0);
    return { y, canvas:ctx.canvas };
  }) };
}

function pencil(c: Pen,x: number,y: number,angle: number,hue: string) {
  c.save(); c.translate(x,y); c.rotate(angle);
  shape(c,'M0 0L48 -19H273Q287 -1 273 19H48Z','#ffe3a0','#92623588',1);
  shape(c,'M48 -19H274V19H48Q38 13 48 7Q40 0 48 -6Q40 -12 48 -19ZM0 0L14 -6Q20 0 14 6Z',hue);
  shape(c,'M48 -19H274V-6H48Q40 -12 48 -19Z','#ffffff42');
  shape(c,'M48 7H274V19H48Q38 13 48 7Z','#46272b31');
  stroke(c,'M49 -6H272M49 7H272','#8a503f66',1.1);
  stroke(c,'M251 -19V19M264 -19V19','#fff5c3',4);
  for(let i=0;i<16;i++) dot(c,58+181*seed(i+33),14-26*seed(i),2+6*seed(i+13),.61,'#fff6cc75',.013);
  c.restore();
}

// 标题读完先见一把长短不一的笔。“打开”时它们依次跃起，留下最先涂草地的那一支。
function handful(c: Pen,q: number,hues: string[]) {
  if(q>=1) return;
  for(let j=0;j<5;j++) {
    const out=ease(.36+.052*j,.79+.052*j,q), hop=sin(PI*out);
    const x=368+23*j+47*seed(j)+335*out, y=725+49*j-85*hop;
    c.save(); c.translate(x,y); c.rotate(.35-j*.12+.23*hop);
    c.scale(.79+.2*seed(11+j),.85);
    dot(c,143,26+7*hop,131,6,'#8d693129');
    pencil(c,0,0,0,hues[[2,4,3,1,5][j]]);
    c.restore();
  }
}

// 按笔尖经过的那条边裁出笔迹。先去、再回，天空由下往上铺色。
function trace(c: Pen, pass: number, k: number) {
  const edge=new Path2D();
  const vertical=pass===2 || pass===5;
  const reverse=pass===1 || pass===2;
  const start=vertical?(reverse?824:766):reverse?716:0;
  const front=mix(start,vertical?(reverse?-12:1032):reverse?-8:724,k);
  edge.moveTo(vertical?0:start,vertical?start:0);
  for(let i=0; i<=(vertical?720:1020); i+=4) {
    const v=front+(vertical?14:7)*sin(i*.051)+7*seed(i+1)+3*sin(i*.237);
    edge.lineTo(vertical?i:v,vertical?v:i);
  }
  edge.lineTo(vertical?720:start,vertical?start:1020);
  c.clip(edge);
}

export function createCrayonsPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art, index: number) {
  const c=brush(canvas), paper=grain(c), {draft,panels}=colors(ink,index===1);
  const blank=wash(c,0,1414,'#fffef8','#fdfbf2');
  const hues=['#76aa3f','#ef5244','#378ede','#288862','#f4493f','#48b8ce'];
  return (_time: number,t: number,d: number) => {
    const amounts=[ease(art.green,art.red,d),ease(art.red,art.blue,d),ease(art.blue,.54,d),
      ease(.54,art.sun,d),ease(art.sun,.812,d),ease(.871,1,d)];
    c.fillStyle=blank; c.fillRect(0,0,1000,1414);
    c.save(); c.scale(1000/width,1414/height);
    c.drawImage(draft,0,0);
    for(const [i,p] of panels.entries()) {
      const k=amounts[i];
      if(!k) continue;
      c.save();
      if(k<1) {
        if(i===4) {
          c.beginPath(); c.arc(48,488,k*333,0,2*PI); c.clip();
        } else trace(c,i,k);
      }
      c.drawImage(p.canvas,0,p.y); c.restore();
    }
    // 雪松间的小鸟落在树梢，和笔尖分开走，避免继续涂上小屋时把它一笔擦掉。
    if(d>.604) {
      const land=ease(.604,.68,d), leave=ease(.84,.931,d);
      c.save();
      const perch=index?211:250;
      if(index===0)
        stroke(c,'M220 719Q244 743 268 731','#38613d',2.5);
      c.translate(perch-(44+perch)*(1-land)+590*leave,
        (index?724:734)-21*sin(PI*land)-24*leave-149*ease(.44,1,leave));
      c.scale(.9,.9);
      songbird(c,'blue',t,1-ease(.74,1,land)+ease(0,.18,leave));
      c.restore();
    }
    if(amounts[5]>0) {
      c.save();
      if(index) {
        // 溪水在左页流向近处，续页沿两株雪松的空隙流出。水面落在铅笔尖之后。
        trace(c,5,amounts[5]);
        shape(c,'M155 780Q160 844 205 889Q232 942 189 1020H246Q232 1000 230 972Q240 918 217 890Q169 844 161 780Z',
          wash(c,780,1017,'#caf1ec','#85cbda','#afeced'),'#f7fff3',1);
      }
      c.globalAlpha=amounts[5];
      for(let i=0;i<22;i++) {
        const u=(t*.22+seed(i))%1;
        const x=index?161+63*ease(0,.64,u):502+sin(3*u)*43;
        const px=x+u*(seed(i+1)-.5)*(index?16:44),py=801+u*222;
        dot(c,px,py,.85,1.6+3*u,'#ffffffc9',-.19+.47*u);
        if(i%4===0) {
          dot(c,px,py,2+4*u,3+4*u,'#8459b4bf',-.19+.47*u);
          dot(c,px-1,py-2,1.4,1.9,'#edd8f9');
        }
      }
      c.restore();
    }
    if(amounts[4]>.16) {
      c.save(); c.globalAlpha=amounts[4]*.7;
      for(let j=0;j<12;j++) {
        const a=j*PI/6+.07*sin(t*.76);
        const x=54+103*cos(a),y=490+103*sin(a);
        c.beginPath(); c.moveTo(x,y); c.lineTo(x+(12+4*sin(t*2+j))*cos(a),y+16*sin(a));
        c.strokeStyle='#f8ac45'; c.lineWidth=3; c.stroke();
      }
      c.restore();
    }
    handful(c,d/art.green,hues);
    if(amounts[5]<1) {
      const i=amounts.findIndex(k=>k<1), k=amounts[i];
      const tip=[
        [16+681*k,825+16*sin(32*k),-.28],
        [694-656*k,846+18*cos(28*k),-.27],
        [137+44*sin(18*k),804-771*k,2.67],
        [8+682*k,781+35*sin(20*k),.13],
        [50+113*k,489+106*k,2.64],
        [index?159+63*ease(0,.64,k):507+41*sin(3*k),781+k*237,index?2.95:.32],
      ][i];
      const lift=i===0 && !k?37*sin(PI*ease(.03,art.green,d)):0;
      const enter=[0,art.red,art.blue,.54,art.sun,.861][i];
      const exit=[art.red,art.blue,.54,art.sun,.812,.994][i];
      const contact=(i?ease(enter,enter+.012,d):1)*(1-ease(exit-.013,exit,d));
      c.save();
      c.globalAlpha=contact;
      pencil(c,tip[0]+5*cos(2*t),tip[1]-lift+4*sin(3*t)-32*(1-contact),tip[2]+.048*sin(2*t),hues[i]);
      c.restore();
    }
    c.restore();
    c.fillStyle=paper; c.fillRect(0,0,1000,1414);
  };
}
