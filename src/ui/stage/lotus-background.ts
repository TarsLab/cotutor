/**
 * 《晓出净慈寺送林子方》原页。把教材里的荷花和墨叶分别托在水面上。
 * 抬高视点后，荷叶俯角变大，近叶向外让开，远处的叶子在水天交界处越排越密。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { layer } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{ renderer:'lotus' }>['art'];
const { cos,sin,PI }=Math;

function pad(n: number) {
  const p=layer(331,289);
  p.translate(163,145);
  const leaf=new Path2D(), split=-1.95+.31*n;
  leaf.moveTo(0,0);
  for(let j=0;j<=88;j++) {
    const a=split+j/88*(2*PI-.12);
    const r=125+14*sin(5*a+n)+8*sin(9*a+2*n)+4*seed(44*n+j);
    leaf.lineTo(r*cos(a),r*sin(a)*.92);
  }
  leaf.closePath();
  const hues=[['#a2c771','#437c4e','#285742'],['#93b991','#2e7759','#155346'],
    ['#b8d078','#65964f','#3a6b47'],['#a2bd84','#517953','#2b5344']][n%4];
  shape(p,leaf,wash(p,-126,121,...hues),'#204d3a85',4);
  p.clip(leaf);
  for(let i=0;i<285;i++) {
    const a=74*seed(i)*PI, r=148*Math.sqrt(seed(i+85));
    dot(p,r*cos(a),r*sin(a),11+seed(i+23)*22,6+seed(i+47)*17,i%2?'#143c3211':'#e5f49610',a);
  }
  for(let j=0;j<15;j++) {
    p.save(); p.rotate(split+j*.42);
    stroke(p,'M-2 0Q44 5 77 0T143 8','#d7df9080',2.5);
    stroke(p,'M71 2Q87 12 92 21M45 1L75 -14M98 -1L115 -13','#d2e3a85a',1.5);
    p.restore();
  }
  dot(p,0,0,13,10,'#c5cc7d');
  for(let j=0;j<3;j++) {
    const x=70-8*j,y=22-j*21;
    dot(p,x,y,10-j*3,11-j*3,'#0c493ab0'); dot(p,x-3,y-4,9-j*3,9-j*3,'#cbe9cfbf');
    dot(p,x-5,y-6,3-j,4-j,'#fff');
  }
  return p.canvas;
}

function dragonfly(c: Pen,t: number) {
  c.save();
  c.rotate(.14*sin(t*2.38)-.42);
  for(const sign of [-1,1]) {
    c.save(); c.scale(1,sign*(.78+.2*sin(t*26)));
    shape(c,'M0 0Q-37 -39 -14 -47Q-6 -47 0 0M3 0Q3 -57 23 -46Q33 -38 3 0Z',
      '#f3fbeb9e','#548b817a',1.2);
    stroke(c,'M0 0L-13 -43M4 0L20 -42','#6893879c',.85); c.restore();
  }
  shape(c,'M10 2L-45 1L-57 -2L-3 -4L14 -3Z','#b44d2e');
  dot(c,0,0,10,6,'#ca6235');
  dot(c,12,0,6,7,'#813d27');
  dot(c,14,-4,3,3,'#e7b862');
  c.restore();
}

function distance() {
  const p=layer(1120,261);
  shape(p,'M0 99Q75 65 173 117Q245 70 270 87Q379 146 490 124Q683 97 759 118Q864 54 956 109Q1060 85 1120 102V243H0Z',
    wash(p,71,219,'#aacaba','#dbebe0','#f6f8e7'));
  shape(p,'M0 83Q162 146 236 144Q295 142 369 176L600 209Q861 169 996 126Q1031 114 1120 133V250H0Z',
    wash(p,82,231,'#81aa9d','#a9c5ae','#e3ebd7'));
  for(let i=0;i<156;i++) {
    const x=1120*seed(i);
    dot(p,x,158+44*sin(PI*x/1092),14+16*seed(34+i),7+9*seed(112+i),'#2b766614');
  }
  for(let j=0;j<5;j++) {
    const y=148-j*11,w=21-j*2;
    p.fillStyle='#557d74ac'; p.fillRect(206-w*.55,y-11,w*1.1,15);
    shape(p,'M'+(206-w)+' '+(y-8)+'q'+w+' 0 '+w+' -10q0 7 '+w+' 10Z','#4e736e');
  }
  stroke(p,'M206 98V73','#56736a',2);
  return p.canvas;
}

export function createLotusPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  const c=brush(canvas),paper=grain(c),ridge=distance();
  const pads=Array.from({length:6},(_,i)=>pad(i));
  const bloom=liftPaper(cut(ink,280,775,210,151,
    'M3 96Q13 60 49 64Q43 10 100 30Q130 -11 164 28L164 42L198 27Q194 80 141 105Q97 123 50 119Q12 122 3 96Z'),187,227);
  const darkLeaf=liftPaper(cut(ink,324,857,346,125,
    'M20 80Q11 10 104 15Q141 19 166 20C296 -26 356 27 319 63C350 96 306 116 253 109Q200 123 148 109C96 133 18 126 20 80Z'),164,211);
  // 原画左上是水里的倒影。花、花苞、墨叶各取实物，花梗下端藏到近叶后面。
  const side=liftPaper(cut(ink,0,615,218,195,
    'M0 0Q83 10 96 56Q197 11 217 132Q158 203 0 195Z'),177,226);
  const pink=liftPaper(cut(ink,47,816,144,130,
    'M12 84Q-5 13 66 11Q83 1 96 37Q129 14 128 62L102 84L140 102Q117 131 88 105Q24 118 12 84Z'),189,228);
  const bud=liftPaper(cut(ink,219,732,53,48,'M4 44Q-1 -5 47 11Q51 41 30 46Z'),196,235);
  const sky=wash(c,0,1414,'#e2f0ea','#f9fbf4','#fff9e9','#c5e1db');
  const halo=c.createRadialGradient(808,590,23,808,590,232);
  halo.addColorStop(0,'#fff1c4'); halo.addColorStop(1,'#fff1c400');
  return (_time: number,t: number,d: number) => {
    const h=mix(1064,art.horizon,d);
    const wind=sin(t*1.09)+.29*sin(1.88*t);
    c.fillStyle=sky; c.fillRect(0,0,1000,1414);
    dot(c,808,590,225,225,halo); dot(c,808,590,50,50,'#f8bd8285');
    c.save(); c.globalAlpha=.69;
    c.drawImage(ridge,-97+28*d,h-210,1120,261); c.restore();
    c.fillStyle=wash(c,h,1414,'#e4ebd5','#b2d9cd','#dfece2','#aed6c9');
    c.fillRect(0,h,1000,1414-h);
    for(let j=0;j<63;j++) {
      const x=1000*seed(j), y=h+seed(j+81)*(1414-h);
      dot(c,x+9*sin(t+j),y,18+43*seed(j+36),1.5,x>650?'#ffefbdae':'#f4fff59a');
    }
    for(let row=0;row<art.rows;row++) {
      // 等深的叶群投到纸上，越近跨度越大，升高时看见原先藏在前一排后面的空隙。
      const z=(row+1)/art.rows, scale=z*z, y=h+scale*(128+306*d);
      const radius=13+scale*(114-47*d), step=radius*1.29;
      const count=Math.ceil(590/step)+2;
      for(let j=-count;j<=count;j++) {
        const n=row*113+j+68;
        const x=500+j*step+step*(1.09*seed(n)-.51)-d*scale*99+wind*z*5;
        const v=y+radius*(seed(n+100)-.52)*1.07;
        const r=radius*(.89+.74*seed(n+44));
        const b=r*(.21+.3*d+.19*seed(n+17));
        c.save(); c.translate(x,v);
        c.globalAlpha=.33+.67*z;
        c.rotate(.085*sin(t+seed(n+21)*6.2)*z);
        dot(c,0,b*.55,r*.86,b*.64,'#2d796247');
        c.drawImage(pads[n%6],-r,-b,2*r,2*b);
        if(seed(n+74)>.923) {
          c.rotate(.39*(seed(n+523)-.5));
          const height=r*(.57+.81*seed(n+247));
          stroke(c,'M0 0Q-4 '+(-height*.55)+' 3 '+(-height),'#385f43ad',1.8);
          c.translate(3,-height); c.scale(seed(n+233)>.5?1:-1,1);
          if(n%4===0) c.drawImage(bud,-r*.22,-r*.35,r*.44,r*.4);
          else if(n%4===1) c.drawImage(pink,-r*.41,-r*.53,r*.85,r*.74);
          else c.drawImage(bloom,-r*.47,-r*.49,r,r*.72);
        }
        c.restore();
      }
    }
    for(let i=0;i<8;i++) ring(c,94+837*seed(i),1210+173*seed(i+43),88,16,.26*t+seed(i),'#fbffffd6');
    c.save();
    c.translate(116-106*d,1060+146*d);
    const scale=1-.38*d;
    c.scale(scale,scale);
    stroke(c,'M-68 317Q-100 202 7 -11M71 304Q42 174 122 15','#476d54bd',5);
    c.drawImage(pink,-124+4*wind,-116,225,204);
    c.drawImage(bud,84+5*wind,-55,75,73);
    c.drawImage(side,-158+3*wind,11,335,312);
    c.restore();
    const size=486-286*d, bx=548+156*d+7*wind, by=1007+153*d+5*cos(t);
    c.save(); c.translate(bx,by);
    stroke(c,'M-31 470Q-69 222 3 26','#507969c4',9-4*d);
    c.rotate(.024*wind); c.scale(size/210,size/210);
    c.drawImage(bloom,-105,-70);
    for(let j=0;j<9;j++) {
      const a=3.42+.28*j;
      dot(c,-10+19*cos(a),6+20*sin(a),2,1.8,j%2?'#e4af47':'#ffe2a4');
    }
    c.restore();
    const w=688-316*d, lx=662+177*d;
    const ly=1053+138*d+8*sin(t*.8);
    c.save(); c.translate(lx,ly); c.scale(w/346,w/346);
    c.rotate(.013*wind); c.drawImage(darkLeaf,-173,0);
    for(let i=0;i<3;i++) {
      const x=39+17*i+4*wind,y=60-9*i,r=8-2*i;
      dot(c,x,y+1,r+1,r*.82,'#103b348c');
      dot(c,x,y-1,r,r*.86,'#c2e4c2c9');
      dot(c,x-2+sin(t),y-3,r*.38,r*.25,'#fffef2');
    }
    c.restore();
    c.save(); c.translate(91-153*d,1294+82*d); c.rotate(.34+.04*wind);
    c.drawImage(pads[3],-291,-164,582,375); c.restore();
    c.save(); c.translate(672+64*d+103*sin(t*.69),by-.33*size-18+25*cos(t*1.39));
    c.scale(1-.51*d,1-.51*d); dragonfly(c,t); c.restore();
    c.fillStyle=paper; c.fillRect(0,0,1000,1414);
  };
}
