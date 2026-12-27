/**
 * 《晓出净慈寺送林子方》和《荷花》共用的圆叶、露珠和蜻蜓。叶脉烘在各自的画布上，翅膀按实时时钟振动。
 */
import { layer } from './garden-art.ts';
import { dot, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

const { cos, sin, PI } = Math;

export function lotusPad(n: number) {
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

export function dragonfly(c: Pen,t: number) {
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
