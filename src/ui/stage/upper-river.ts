/**
 * 课本原页的江湖远近景。反光随水面流动，近处的浪纹更宽、更快。
 * 船、月和山本身仍由各篇定位，倒影用同一横坐标，避免镜头转动时和原物各走各的。
 */
import { dot, seed, stroke, type Pen } from './scene-watercolor.ts';

const { sin, cos } = Math;

export function ripples(c:Pen,t:number,w:number,y:number,h:number,amount=96,
    light='#fff6d67d',dark='#31556544',wind=1){
  c.save();c.translate(0,y);
  c.beginPath();c.rect(0,0,w,h);c.clip();
  for(let j=0;j<amount;j++){
    const u=seed(j+4),v=.21+.79*u;
    const x=seed(j*9.7+32)*(w+35)-17+wind*v*12*sin(t*.84+j);
    const width=(.15+seed(j+77))*(8+u*w*.037);
    const phase=wind*sin(j+t*.89);
    const h0=h*u+phase*2;
    c.strokeStyle=j%3===0?dark:light;c.lineWidth=1+v*1.47;
    c.beginPath();c.moveTo(x,h0);
    c.quadraticCurveTo(x+width*.5,h0+phase*3,x+width,h0-.8*v);
    c.stroke();
  }
  c.restore();
}

export function glitter(c:Pen,t:number,x:number,y:number,w:number,h:number,
    color='#ffefb4',swell=1) {
  c.save();const alpha=c.globalAlpha;
  for(let j=0;j<34;j++){
    const u=j/34, shimmer=cos(t*1.74+j*2.5);
    const dx=sin(j*4.87+t*1.14)*w*(u+.14)*swell;
    const dx2=w*(.21+.22*shimmer+.31*seed(13+j));
    c.globalAlpha=alpha*(1-.52*u)*(.66+.34*cos(j+t*1.23));
    dot(c,x+dx,y+h*u,Math.max(1,dx2),.7+h*.011,color,.025*shimmer);
  }
  c.restore();
}

// 雁影的弧线各有一瞬停顿。以肩为轴，翼尖在上拍多收拢一点。
export function distantBird(c:Pen,x:number,y:number,s:number,t:number,color='#3d4548'){
  c.save();c.translate(x,y);c.scale(s,s);
  const rise=-4-6*sin(t*4),bend=rise*.49-4;
  stroke(c,'M-19 '+rise+'Q-8 '+bend+' 0 1Q6 '+(bend-.7)+' 16 '+(rise+2),color,2.7);
  dot(c,-1,0,3.6,1.9,color);c.restore();
}
